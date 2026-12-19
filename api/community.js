import crypto from "node:crypto";
import { logAudit } from "./_lib/audit.js";
import {
  checkAndBumpPublicRateLimit,
  getAdminSession,
  requireAdmin
} from "./_lib/auth.js";
import { ensureDatabase, mapGuestbookRow } from "./_lib/db.js";
import {
  checkSameOrigin,
  getClientIp,
  getQuery,
  handleApiError,
  readJsonBody,
  sendJson
} from "./_lib/http.js";
import {
  isValidGuestbookStatus,
  validateContactMessage,
  validateGuestbookEntry
} from "./_lib/validate.js";

function getTodayBucket() {
  return new Date().toISOString().slice(0, 10);
}

function buildDailyVisitorHash(ip, ua, day) {
  const secret = process.env.SESSION_SECRET || "pall-anon-daily-salt";
  return crypto
    .createHmac("sha256", `${secret}:${day}`)
    .update(`${ip}|${String(ua || "").slice(0, 120)}`)
    .digest("hex")
    .slice(0, 32);
}

async function trySendContactEmail({ name, email, subject, message }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false, reason: "resend_not_configured" };

  const toEmail = process.env.CONTACT_TO_EMAIL || "vallrzki@gmail.com";
  const fromEmail = process.env.CONTACT_FROM_EMAIL || "PallxXx Portfolio <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject: `[PallxXx] ${subject}`,
        text: `Nama: ${name}\nEmail: ${email}\nSubjek: ${subject}\n\n${message}`
      })
    });
    return { sent: res.ok, reason: res.ok ? "ok" : `resend_${res.status}` };
  } catch {
    return { sent: false, reason: "resend_network_error" };
  }
}

export default async function handler(req, res) {
  const query = getQuery(req);
  const action = String(query.action || "").toLowerCase();

  try {
    // ── CONTACT FORM ──
    if (action === "contact") {
      if (req.method !== "POST") {
        return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "POST" });
      }
      if (!checkSameOrigin(req)) {
        return sendJson(res, 403, { error: "Origin permintaan tidak diizinkan." });
      }
      const db = await ensureDatabase();
      const limit = await checkAndBumpPublicRateLimit(db, req, { scope: "contact", max: 5, windowMs: 10 * 60 * 1000 });
      if (!limit.allowed) {
        return sendJson(
          res,
          429,
          { error: `Terlalu banyak pesan dikirim. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit.` },
          { "Retry-After": String(limit.retryAfterSeconds) }
        );
      }

      const body = await readJsonBody(req, 16 * 1024);
      const check = validateContactMessage(body);
      if (!check.ok) return sendJson(res, 400, { error: check.error });
      if (check.spam) {
        return sendJson(res, 200, { ok: true, message: "Pesan terkirim." });
      }

      const now = new Date().toISOString();
      const mailResult = await trySendContactEmail(check.data);

      const ins = await db.execute({
        sql: `INSERT INTO contact_messages (name, email, subject, message, is_read, emailed, created_at)
              VALUES (?, ?, ?, ?, 0, ?, ?)`,
        args: [
          check.data.name,
          check.data.email,
          check.data.subject,
          check.data.message,
          mailResult.sent ? 1 : 0,
          now
        ]
      });

      return sendJson(res, 201, {
        ok: true,
        id: Number(ins.lastInsertRowid || 0),
        emailed: mailResult.sent,
        message: mailResult.sent
          ? "Pesan berhasil terkirim ke inbox dan email."
          : "Pesan tersimpan di inbox admin. Terima kasih!"
      });
    }

    // ── GUESTBOOK ──
    if (action === "guestbook") {
      const db = await ensureDatabase();

      if (req.method === "GET") {
        const showAll = query.all === "1" && Boolean(await getAdminSession(req));
        const sql = showAll
          ? "SELECT id, name, message, website, status, created_at FROM guestbook_entries ORDER BY id DESC LIMIT 100"
          : "SELECT id, name, message, website, status, created_at FROM guestbook_entries WHERE status = 'approved' ORDER BY id DESC LIMIT 50";
        const result = await db.execute(sql);
        return sendJson(res, 200, { entries: result.rows.map(mapGuestbookRow) });
      }

      if (req.method === "POST") {
        if (!checkSameOrigin(req)) {
          return sendJson(res, 403, { error: "Origin permintaan tidak diizinkan." });
        }
        const limit = await checkAndBumpPublicRateLimit(db, req, { scope: "guestbook", max: 5, windowMs: 10 * 60 * 1000 });
        if (!limit.allowed) {
          return sendJson(
            res,
            429,
            { error: "Terlalu banyak kiriman buku tamu. Tunggu beberapa menit." },
            { "Retry-After": String(limit.retryAfterSeconds) }
          );
        }

        const body = await readJsonBody(req, 8 * 1024);
        const check = validateGuestbookEntry(body);
        if (!check.ok) return sendJson(res, 400, { error: check.error });
        if (check.spam) {
          return sendJson(res, 201, { ok: true, status: "pending", message: "Terima kasih! Pesan menunggu moderasi." });
        }

        const now = new Date().toISOString();
        const ins = await db.execute({
          sql: `INSERT INTO guestbook_entries (name, message, website, status, created_at)
                VALUES (?, ?, ?, 'pending', ?)`,
          args: [check.data.name, check.data.message, check.data.website || "", now]
        });

        return sendJson(res, 201, {
          ok: true,
          id: Number(ins.lastInsertRowid || 0),
          status: "pending",
          message: "Pesan diterima! Akan tampil setelah disetujui admin."
        });
      }

      if (req.method === "PUT") {
        const session = await requireAdmin(req, res, { checkCsrf: true });
        if (!session) return;
        const body = await readJsonBody(req, 4096);
        const targetId = Number(query.id || body.id);
        const status = isValidGuestbookStatus(body.status) ? String(body.status).toLowerCase() : "approved";
        if (!Number.isInteger(targetId) || targetId <= 0) {
          return sendJson(res, 400, { error: "ID buku tamu tidak valid." });
        }
        const result = await db.execute({
          sql: "UPDATE guestbook_entries SET status = ? WHERE id = ?",
          args: [status, targetId]
        });
        if (!result.rowsAffected) return sendJson(res, 404, { error: "Entri tidak ditemukan." });
        await logAudit(db, { action: `guestbook_${status}`, entity: "guestbook", entityId: String(targetId) });
        return sendJson(res, 200, { ok: true, id: targetId, status });
      }

      if (req.method === "DELETE") {
        const session = await requireAdmin(req, res, { checkCsrf: true });
        if (!session) return;
        const body = query.id ? {} : await readJsonBody(req, 4096);
        const targetId = Number(query.id || body.id);
        if (!Number.isInteger(targetId) || targetId <= 0) {
          return sendJson(res, 400, { error: "ID buku tamu tidak valid." });
        }
        const result = await db.execute({
          sql: "DELETE FROM guestbook_entries WHERE id = ?",
          args: [targetId]
        });
        if (!result.rowsAffected) return sendJson(res, 404, { error: "Entri tidak ditemukan." });
        await logAudit(db, { action: "delete", entity: "guestbook", entityId: String(targetId) });
        return sendJson(res, 200, { deleted: true, id: targetId });
      }

      return sendJson(res, 405, { error: "Method not allowed" });
    }

    // ── PRIVATE VISITOR COUNTER (no raw IP stored) ──
    if (action === "analytics") {
      const db = await ensureDatabase();

      if (req.method === "POST") {
        const day = getTodayBucket();
        const ip = getClientIp(req);
        const ua = req.headers ? req.headers["user-agent"] || "" : "";
        const tokenHash = buildDailyVisitorHash(ip, ua, day);

        const cutoff = new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10);
        await db.execute({ sql: "DELETE FROM visitor_tokens WHERE day < ?", args: [cutoff] });

        const seen = await db.execute({
          sql: "SELECT token_hash FROM visitor_tokens WHERE day = ? AND token_hash = ?",
          args: [day, tokenHash]
        });
        const isUnique = seen.rows.length === 0 ? 1 : 0;
        if (isUnique) {
          await db.execute({
            sql: "INSERT OR IGNORE INTO visitor_tokens (day, token_hash) VALUES (?, ?)",
            args: [day, tokenHash]
          });
        }

        await db.execute({
          sql: `INSERT INTO visitor_daily (day, visits, unique_visitors)
                VALUES (?, 1, ?)
                ON CONFLICT(day) DO UPDATE SET
                  visits = visits + 1,
                  unique_visitors = unique_visitors + ?`,
          args: [day, isUnique, isUnique]
        });
      } else if (req.method !== "GET") {
        return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, POST" });
      }

      const sumRes = await db.execute(
        "SELECT COALESCE(SUM(visits), 0) AS total_visits, COALESCE(SUM(unique_visitors), 0) AS total_unique FROM visitor_daily"
      );
      const todayRes = await db.execute({
        sql: "SELECT visits, unique_visitors FROM visitor_daily WHERE day = ?",
        args: [getTodayBucket()]
      });

      const sumRow = sumRes.rows[0] || {};
      const todayRow = todayRes.rows[0] || {};

      return sendJson(res, 200, {
        visits: Number(sumRow.total_visits || 0),
        unique: Number(sumRow.total_unique || 0),
        todayVisits: Number(todayRow.visits || 0),
        todayUnique: Number(todayRow.unique_visitors || 0)
      });
    }

    return sendJson(res, 400, { error: "Parameter action tidak valid." });
  } catch (err) {
    return handleApiError(res, err);
  }
}
