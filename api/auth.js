import {
  checkLoginRateLimit,
  createAdminSession,
  destroyAdminSession,
  getAdminSession,
  getAuthConfig,
  issuePreLoginCsrf,
  recordFailedLogin,
  resetLoginRateLimit,
  safeEqualString,
  verifyPassword,
  verifyPreLoginCsrf
} from "./_lib/auth.js";
import { isDbConfigured } from "./_lib/db.js";
import {
  checkSameOrigin,
  getQuery,
  handleApiError,
  readJsonBody,
  sendJson
} from "./_lib/http.js";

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

      if (action === "session" || !action) {
        const session = await getAdminSession(req);
        if (session) {
          return sendJson(res, 200, {
            authenticated: true,
            configured: true,
            csrfToken: session.csrfToken,
            expiresAt: session.expiresAt
          });
        }
      }

      const csrfToken = issuePreLoginCsrf(req, res);
      return sendJson(res, 200, {
        authenticated: false,
        configured: true,
        csrfToken
      });
    }

    if (req.method === "POST" && action === "login") {
      const cfg = getAuthConfig();
      if (!cfg.configured) {
        return sendJson(res, 503, { error: cfg.error });
      }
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

      await resetLoginRateLimit(req);
      const session = await createAdminSession(req, res);
      return sendJson(res, 200, {
        authenticated: true,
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
        }
      }
      await destroyAdminSession(req, res);
      const freshCsrf = cfg.configured ? issuePreLoginCsrf(req, res) : null;
      return sendJson(res, 200, { authenticated: false, csrfToken: freshCsrf });
    }

    return sendJson(res, 405, { error: "Method atau action tidak diizinkan." });
  } catch (err) {
    return handleApiError(res, err);
  }
}
