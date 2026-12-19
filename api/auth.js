import { logAudit } from "./_lib/audit.js";
import {
  checkLoginRateLimit,
  createAdminSession,
  destroyAdminSession,
  destroyAllAdminSessions,
  getAdminSession,
  getAuthConfig,
  getTotpState,
  issuePreLoginCsrf,
  recordFailedLogin,
  requireAdmin,
  resetLoginRateLimit,
  safeEqualString,
  saveTotpState,
  verifyPassword,
  verifyPreLoginCsrf
} from "./_lib/auth.js";
import { ensureDatabase, isDbConfigured } from "./_lib/db.js";
import {
  checkSameOrigin,
  getQuery,
  handleApiError,
  readJsonBody,
  sendJson
} from "./_lib/http.js";
import { buildOtpAuthUri, generateTotpSecret, verifyTotp } from "./_lib/totp.js";

export default async function handler(req, res) {
  const query = getQuery(req);
  const action = String(query.action || "").toLowerCase();

  try {
    if (req.method === "GET" && (action === "csrf" || action === "session" || !action)) {
      const cfg = getAuthConfig();
      const dbOk = isDbConfigured();

      if (!cfg.configured || !dbOk) {
        return sendJson(res, 200, {
          authenticated: false,
          configured: false,
          dbConfigured: dbOk,
          authConfigured: cfg.configured,
          error: !dbOk
            ? "Database Turso belum dikonfigurasi (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN)."
            : cfg.error
        });
      }

      const db = await ensureDatabase();
      const totp = await getTotpState(db);

      if (action === "session" || !action) {
        const session = await getAdminSession(req);
        if (session) {
          return sendJson(res, 200, {
            authenticated: true,
            configured: true,
            totpEnabled: totp.enabled,
            csrfToken: session.csrfToken,
            expiresAt: session.expiresAt
          });
        }
      }

      const csrfToken = issuePreLoginCsrf(req, res);
      return sendJson(res, 200, {
        authenticated: false,
        configured: true,
        totpRequired: totp.enabled,
        csrfToken
      });
    }

    if (req.method === "POST" && action === "login") {
      const cfg = getAuthConfig();
      if (!cfg.configured) return sendJson(res, 503, { error: cfg.error });
      if (!isDbConfigured()) {
        return sendJson(res, 503, {
          error: "Database belum dikonfigurasi. Tambahkan TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN."
        });
      }

      if (!checkSameOrigin(req)) {
        return sendJson(res, 403, { error: "Origin permintaan tidak diizinkan." });
      }
      if (!verifyPreLoginCsrf(req)) {
        return sendJson(res, 403, { error: "Token CSRF login tidak valid. Muat ulang halaman." });
      }

      const limit = await checkLoginRateLimit(req);
      if (!limit.allowed) {
        return sendJson(
          res,
          429,
          {
            error: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit.`
          },
          { "Retry-After": String(limit.retryAfterSeconds) }
        );
      }

      const body = await readJsonBody(req, 4096);
      const password = typeof body.password === "string" ? body.password : "";
      if (!password) {
        return sendJson(res, 400, { error: "Password wajib diisi." });
      }

      const db = await ensureDatabase();
      const totp = await getTotpState(db);

      if (!verifyPassword(password, cfg.passwordHash)) {
        const failed = await recordFailedLogin(req);
        if (failed.lockedUntil > Date.now()) {
          const retrySec = Math.max(1, Math.ceil((failed.lockedUntil - Date.now()) / 1000));
          return sendJson(
            res,
            429,
            {
              error: `Terlalu banyak percobaan gagal. Login dikunci sementara selama ${Math.ceil(retrySec / 60)} menit.`
            },
            { "Retry-After": String(retrySec) }
          );
        }
        return sendJson(res, 401, {
          error: `Password salah. Sisa percobaan sebelum terkunci: ${failed.remaining}.`
        });
      }

      if (totp.enabled && totp.secret) {
        const code = String(body.totpCode || "").trim();
        if (!code) {
          return sendJson(res, 401, {
            error: "Masukkan kode 2FA 6 digit dari aplikasi Authenticator.",
            totpRequired: true
          });
        }
        if (!verifyTotp(totp.secret, code)) {
          const failed = await recordFailedLogin(req);
          if (failed.lockedUntil > Date.now()) {
            const retrySec = Math.max(1, Math.ceil((failed.lockedUntil - Date.now()) / 1000));
            return sendJson(
              res,
              429,
              {
                error: `Terlalu banyak kode 2FA gagal. Login dikunci sementara selama ${Math.ceil(retrySec / 60)} menit.`
              },
              { "Retry-After": String(retrySec) }
            );
          }
          return sendJson(res, 401, {
            error: `Kode 2FA tidak valid. Sisa percobaan: ${failed.remaining}.`,
            totpRequired: true
          });
        }
      }

      await resetLoginRateLimit(req);
      const session = await createAdminSession(req, res);
      await logAudit(db, {
        action: "login",
        entity: "auth",
        details: totp.enabled ? "Login admin + 2FA TOTP" : "Login admin"
      });
      return sendJson(res, 200, {
        authenticated: true,
        totpEnabled: totp.enabled,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt
      });
    }

    if (req.method === "POST" && action === "logout") {
      if (!checkSameOrigin(req)) {
        return sendJson(res, 403, { error: "Origin permintaan tidak diizinkan." });
      }
      const cfg = getAuthConfig();
      if (cfg.configured && isDbConfigured()) {
        const session = await getAdminSession(req);
        if (session) {
          const headerToken = String((req.headers && req.headers["x-csrf-token"]) || "");
          if (!safeEqualString(headerToken, session.csrfToken)) {
            return sendJson(res, 403, { error: "Token CSRF tidak valid." });
          }
          const db = await ensureDatabase();
          await logAudit(db, { action: "logout", entity: "auth" });
        }
      }
      await destroyAdminSession(req, res);
      const freshCsrf = cfg.configured ? issuePreLoginCsrf(req, res) : null;
      return sendJson(res, 200, { authenticated: false, csrfToken: freshCsrf });
    }

    if (req.method === "POST" && action === "logout-all") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;
      const db = await ensureDatabase();
      await logAudit(db, { action: "logout_all", entity: "auth", details: "Semua sesi admin dicabut" });
      await destroyAllAdminSessions(res, req);
      const cfg = getAuthConfig();
      const freshCsrf = cfg.configured ? issuePreLoginCsrf(req, res) : null;
      return sendJson(res, 200, { authenticated: false, allRevoked: true, csrfToken: freshCsrf });
    }

    if (req.method === "POST" && action === "totp-setup") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;
      const db = await ensureDatabase();
      const secret = generateTotpSecret();
      await saveTotpState(db, { enabled: false, secret });
      return sendJson(res, 200, {
        secret,
        otpauthUri: buildOtpAuthUri({ secret, account: "admin", issuer: "PallxXx Admin" })
      });
    }

    if (req.method === "POST" && action === "totp-enable") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;
      const body = await readJsonBody(req, 4096);
      const db = await ensureDatabase();
      const current = await getTotpState(db);
      if (!current.secret) {
        return sendJson(res, 400, { error: "Jalankan setup 2FA terlebih dahulu." });
      }
      if (!verifyTotp(current.secret, body.code)) {
        return sendJson(res, 400, { error: "Kode 6 digit tidak cocok. Pastikan jam HP akurat." });
      }
      await saveTotpState(db, { enabled: true, secret: current.secret });
      await logAudit(db, { action: "enable_2fa", entity: "auth", details: "2FA TOTP diaktifkan" });
      return sendJson(res, 200, { totpEnabled: true });
    }

    if (req.method === "POST" && action === "totp-disable") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;
      const body = await readJsonBody(req, 4096);
      const cfg = getAuthConfig();
      if (!verifyPassword(String(body.password || ""), cfg.passwordHash)) {
        return sendJson(res, 401, { error: "Password admin salah." });
      }
      const db = await ensureDatabase();
      await saveTotpState(db, { enabled: false, secret: "" });
      await logAudit(db, { action: "disable_2fa", entity: "auth", details: "2FA TOTP dinonaktifkan" });
      return sendJson(res, 200, { totpEnabled: false });
    }

    return sendJson(res, 405, { error: "Method atau action tidak diizinkan." });
  } catch (err) {
    return handleApiError(res, err);
  }
}
