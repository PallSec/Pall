import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual
} from "node:crypto";
import { ensureDatabase } from "./db.js";
import {
  checkSameOrigin,
  clearCookie,
  getClientIp,
  parseCookies,
  sendJson,
  setCookie
} from "./http.js";

export const SESSION_COOKIE = "pall_session";
export const PRE_CSRF_COOKIE = "pall_csrf";

function getSessionTtlSeconds() {
  const hours = Number(process.env.SESSION_TTL_HOURS || "24");
  if (!Number.isFinite(hours) || hours <= 0) return 24 * 3600;
  return Math.min(hours, 168) * 3600;
}

function getRateLimitConfig() {
  const maxAttempts = Number(process.env.LOGIN_MAX_ATTEMPTS || "5");
  const windowMinutes = Number(process.env.LOGIN_WINDOW_MINUTES || "15");
  return {
    maxAttempts: Number.isFinite(maxAttempts) && maxAttempts > 0 ? Math.trunc(maxAttempts) : 5,
    windowMs:
      (Number.isFinite(windowMinutes) && windowMinutes > 0 ? windowMinutes : 15) * 60 * 1000
  };
}

export function getAuthConfig() {
  const passwordHash = (process.env.ADMIN_PASSWORD_HASH || "").trim();
  const sessionSecret = (process.env.SESSION_SECRET || "").trim();
  if (!passwordHash || !passwordHash.startsWith("scrypt:")) {
    return {
      configured: false,
      error:
        'ADMIN_PASSWORD_HASH belum dikonfigurasi. Jalankan `npm run hash-password -- "password"` dan simpan di environment variable.'
    };
  }
  if (sessionSecret.length < 24 || sessionSecret.startsWith("replace_with_")) {
    return {
      configured: false,
      error: "SESSION_SECRET belum dikonfigurasi (minimal 24 karakter acak)."
    };
  }
  return { configured: true, passwordHash, sessionSecret };
}

export function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = scryptSync(String(password), salt, 64);
  return `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || !password) return false;
  const parts = String(storedHash || "").split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const saltHex = parts[1];
  const hashHex = parts[2];
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) return false;

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length < 8 || expected.length < 32) return false;

  const actual = scryptSync(password, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function sha256Hex(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function hmacSign(secret, data) {
  return createHmac("sha256", secret).update(String(data)).digest("base64url");
}

export function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return timingSafeEqual(bufA, bufB);
}

export function hashRateLimitKey(req, scope = "public") {
  const secret = (process.env.SESSION_SECRET || "pall-fallback-rl-salt").trim();
  const ip = getClientIp(req);
  return createHmac("sha256", secret).update(`${scope}:${ip}`).digest("hex");
}

export async function checkAndBumpPublicRateLimit(db, req, { scope, max = 5, windowMs = 600_000 }) {
  const key = hashRateLimitKey(req, `pub:${scope}`);
  const now = Date.now();
  const res = await db.execute({
    sql: "SELECT attempts, window_start, locked_until FROM auth_rate_limits WHERE ip_hash = ?",
    args: [key]
  });
  const row = res.rows[0];
  let attempts = 0;
  let windowStart = now;

  if (row) {
    const lockedUntil = Number(row.locked_until || 0);
    if (lockedUntil > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000))
      };
    }
    if (now - Number(row.window_start || 0) <= windowMs) {
      attempts = Number(row.attempts || 0);
      windowStart = Number(row.window_start);
    }
  }

  attempts += 1;
  const lockedUntil = attempts > max ? now + windowMs : 0;
  await db.execute({
    sql: `INSERT OR REPLACE INTO auth_rate_limits (ip_hash, attempts, window_start, locked_until)
          VALUES (?, ?, ?, ?)`,
    args: [key, attempts, windowStart, lockedUntil]
  });

  if (lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000))
    };
  }
  return { allowed: true };
}

export function issuePreLoginCsrf(req, res) {
  const cfg = getAuthConfig();
  if (!cfg.configured) return null;
  const nonce = randomBytes(24).toString("base64url");
  const ts = String(Date.now());
  const payload = `${nonce}.${ts}`;
  const sig = hmacSign(cfg.sessionSecret, `precsrf:${payload}`);
  const token = `${payload}.${sig}`;
  setCookie(res, req, PRE_CSRF_COOKIE, token, {
    maxAge: 3600,
    httpOnly: true,
    sameSite: "Lax"
  });
  return token;
}

export function verifyPreLoginCsrf(req) {
  const cfg = getAuthConfig();
  if (!cfg.configured) return false;
  const cookies = parseCookies(req);
  const cookieToken = cookies[PRE_CSRF_COOKIE] || "";
  const headerToken = String((req.headers && req.headers["x-csrf-token"]) || "");
  if (!cookieToken || !headerToken) return false;
  if (!safeEqualString(cookieToken, headerToken)) return false;

  const parts = cookieToken.split(".");
  if (parts.length !== 3) return false;
  const [nonce, tsStr, sig] = parts;
  const ts = Number(tsStr);
  if (!nonce || !Number.isFinite(ts)) return false;
  if (Date.now() - ts > 3600 * 1000 || ts > Date.now() + 60_000) return false;

  const expectedSig = hmacSign(cfg.sessionSecret, `precsrf:${nonce}.${tsStr}`);
  return safeEqualString(sig, expectedSig);
}

function createSignedToken(secret, expMs) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: "admin",
      jti: randomBytes(16).toString("hex"),
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(expMs / 1000)
    })
  ).toString("base64url");
  const sig = hmacSign(secret, `${header}.${payload}`);
  return `${header}.${payload}.${sig}`;
}

function verifySignedToken(secret, token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = hmacSign(secret, `${header}.${payload}`);
  if (!safeEqualString(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded || decoded.sub !== "admin" || !decoded.exp) return null;
    if (decoded.exp * 1000 <= Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function createAdminSession(req, res) {
  const cfg = getAuthConfig();
  const db = await ensureDatabase();
  const ttlSec = getSessionTtlSeconds();
  const now = Date.now();
  const expMs = now + ttlSec * 1000;

  const token = createSignedToken(cfg.sessionSecret, expMs);
  const tokenHash = sha256Hex(token);
  const csrfToken = randomBytes(24).toString("base64url");

  await db.execute({
    sql: "DELETE FROM admin_sessions WHERE expires_at <= ?",
    args: [now]
  });

  await db.execute({
    sql: "INSERT INTO admin_sessions (token_hash, csrf_token, created_at, expires_at) VALUES (?, ?, ?, ?)",
    args: [tokenHash, csrfToken, now, expMs]
  });

  setCookie(res, req, SESSION_COOKIE, token, {
    maxAge: ttlSec,
    httpOnly: true,
    sameSite: "Lax"
  });
  clearCookie(res, req, PRE_CSRF_COOKIE);

  return { csrfToken, expiresAt: expMs };
}

export async function getAdminSession(req) {
  const cfg = getAuthConfig();
  if (!cfg.configured) return null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE] || "";
  if (!token) return null;
  if (!verifySignedToken(cfg.sessionSecret, token)) return null;

  const db = await ensureDatabase();
  const tokenHash = sha256Hex(token);
  const result = await db.execute({
    sql: "SELECT token_hash, csrf_token, expires_at FROM admin_sessions WHERE token_hash = ?",
    args: [tokenHash]
  });
  const row = result.rows[0];
  if (!row) return null;
  if (Number(row.expires_at) <= Date.now()) {
    await db.execute({
      sql: "DELETE FROM admin_sessions WHERE token_hash = ?",
      args: [tokenHash]
    });
    return null;
  }
  return {
    tokenHash: String(row.token_hash),
    csrfToken: String(row.csrf_token),
    expiresAt: Number(row.expires_at)
  };
}

export async function destroyAdminSession(req, res) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE] || "";
  if (token) {
    try {
      const db = await ensureDatabase();
      await db.execute({
        sql: "DELETE FROM admin_sessions WHERE token_hash = ?",
        args: [sha256Hex(token)]
      });
    } catch {
      /* ignore */
    }
  }
  clearCookie(res, req, SESSION_COOKIE);
  clearCookie(res, req, PRE_CSRF_COOKIE);
}

export async function destroyAllAdminSessions(res, req) {
  const db = await ensureDatabase();
  await db.execute("DELETE FROM admin_sessions");
  clearCookie(res, req, SESSION_COOKIE);
  clearCookie(res, req, PRE_CSRF_COOKIE);
}

export async function getTotpState(db) {
  const envSecret = (process.env.ADMIN_TOTP_SECRET || "").trim();
  const res = await db.execute("SELECT totp_enabled, totp_secret FROM auth_settings WHERE id = 1");
  const row = res.rows[0];
  if (row) {
    return {
      enabled: Number(row.totp_enabled || 0) !== 0,
      secret: String(row.totp_secret || "") || envSecret
    };
  }
  return {
    enabled: Boolean(envSecret),
    secret: envSecret
  };
}

export async function saveTotpState(db, { enabled, secret }) {
  await db.execute({
    sql: `INSERT OR REPLACE INTO auth_settings (id, totp_enabled, totp_secret, updated_at)
          VALUES (1, ?, ?, ?)`,
    args: [enabled ? 1 : 0, String(secret || ""), new Date().toISOString()]
  });
}

export async function requireAdmin(req, res, { checkCsrf = true } = {}) {
  const cfg = getAuthConfig();
  if (!cfg.configured) {
    sendJson(res, 503, { error: cfg.error });
    return null;
  }

  const session = await getAdminSession(req);
  if (!session) {
    sendJson(res, 401, { error: "Sesi admin tidak valid atau sudah berakhir. Silakan login kembali." });
    return null;
  }

  if (checkCsrf) {
    if (!checkSameOrigin(req)) {
      sendJson(res, 403, { error: "Origin permintaan tidak diizinkan." });
      return null;
    }
    const headerToken = String((req.headers && req.headers["x-csrf-token"]) || "");
    if (!safeEqualString(headerToken, session.csrfToken)) {
      sendJson(res, 403, { error: "Token CSRF tidak valid. Muat ulang halaman admin." });
      return null;
    }
  }

  return session;
}

function hashClientIp(req, secret) {
  const ip = getClientIp(req);
  return createHmac("sha256", secret).update(`rl:${ip}`).digest("hex");
}

export async function checkLoginRateLimit(req) {
  const cfg = getAuthConfig();
  const db = await ensureDatabase();
  const { windowMs } = getRateLimitConfig();
  const ipHash = hashClientIp(req, cfg.sessionSecret);
  const now = Date.now();

  const res = await db.execute({
    sql: "SELECT attempts, window_start, locked_until FROM auth_rate_limits WHERE ip_hash = ?",
    args: [ipHash]
  });
  const row = res.rows[0];
  if (!row) return { allowed: true };

  const lockedUntil = Number(row.locked_until || 0);
  if (lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000))
    };
  }

  const windowStart = Number(row.window_start || 0);
  if (now - windowStart > windowMs) {
    await db.execute({
      sql: "DELETE FROM auth_rate_limits WHERE ip_hash = ?",
      args: [ipHash]
    });
    return { allowed: true };
  }

  return { allowed: true };
}

export async function recordFailedLogin(req) {
  const cfg = getAuthConfig();
  const db = await ensureDatabase();
  const { maxAttempts, windowMs } = getRateLimitConfig();
  const ipHash = hashClientIp(req, cfg.sessionSecret);
  const now = Date.now();

  const res = await db.execute({
    sql: "SELECT attempts, window_start FROM auth_rate_limits WHERE ip_hash = ?",
    args: [ipHash]
  });
  const row = res.rows[0];
  let attempts = 1;
  let windowStart = now;

  if (row && now - Number(row.window_start || 0) <= windowMs) {
    attempts = Number(row.attempts || 0) + 1;
    windowStart = Number(row.window_start);
  }

  const lockedUntil = attempts >= maxAttempts ? now + windowMs : 0;

  await db.execute({
    sql: `INSERT OR REPLACE INTO auth_rate_limits (ip_hash, attempts, window_start, locked_until)
          VALUES (?, ?, ?, ?)`,
    args: [ipHash, attempts, windowStart, lockedUntil]
  });

  return {
    attempts,
    remaining: Math.max(0, maxAttempts - attempts),
    lockedUntil
  };
}

export async function resetLoginRateLimit(req) {
  const cfg = getAuthConfig();
  const db = await ensureDatabase();
  const ipHash = hashClientIp(req, cfg.sessionSecret);
  await db.execute({
    sql: "DELETE FROM auth_rate_limits WHERE ip_hash = ?",
    args: [ipHash]
  });
}
