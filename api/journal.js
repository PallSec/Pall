import { logAudit } from "./_lib/audit.js";
import { getAdminSession, requireAdmin } from "./_lib/auth.js";
import { ensureDatabase, mapJournalRow } from "./_lib/db.js";
import { getQuery, handleApiError, readJsonBody, sendJson } from "./_lib/http.js";
import { isPostPublishedNow, isValidSlug, slugify, validateJournalInput } from "./_lib/validate.js";

export default async function handler(req, res) {
  const query = getQuery(req);

  try {
    if (req.method === "GET") {
      const db = await ensureDatabase();
      const includeDrafts = query.all === "1" && Boolean(await getAdminSession(req));

      if (query.id) {
        const id = slugify(query.id);
        const result = await db.execute({ sql: "SELECT * FROM journal_posts WHERE id = ?", args: [id] });
        if (!result.rows.length) {
          return sendJson(res, 404, { error: "Artikel journal tidak ditemukan." });
        }
        const mapped = mapJournalRow(result.rows[0]);
        if (!includeDrafts && !isPostPublishedNow(mapped)) {
          return sendJson(res, 404, { error: "Artikel journal tidak ditemukan." });
        }
        return sendJson(res, 200, { post: mapped });
      }

      const result = await db.execute(
        "SELECT * FROM journal_posts ORDER BY sort_order ASC, date DESC, created_at DESC"
      );
      let posts = result.rows.map(mapJournalRow);
      if (!includeDrafts) {
        posts = posts.filter((p) => isPostPublishedNow(p));
      }
      return sendJson(res, 200, { posts });
    }

    if (req.method === "POST") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      const body = await readJsonBody(req, 128 * 1024);
      const check = validateJournalInput(body, { isUpdate: false });
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const db = await ensureDatabase();
      const existing = await db.execute({ sql: "SELECT id FROM journal_posts WHERE id = ?", args: [d.id] });
      if (existing.rows.length) {
        return sendJson(res, 409, { error: `Artikel dengan ID "${d.id}" sudah ada.` });
      }

      const now = new Date().toISOString();
      await db.execute({
        sql: `INSERT INTO journal_posts (
          id, title, url, date, date_label, read_time, excerpt,
          content_json, tags_json, status, publish_at, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          d.id, d.title, d.url, d.date, d.dateLabel, d.readTime, d.excerpt,
          JSON.stringify(d.content), JSON.stringify(d.tags), d.status, d.publishAt,
          d.sortOrder, now, now
        ]
      });

      await logAudit(db, {
        action: "create",
        entity: "journal",
        entityId: d.id,
        details: `${d.title} (${d.status})`
      });
      const created = await db.execute({ sql: "SELECT * FROM journal_posts WHERE id = ?", args: [d.id] });
      return sendJson(res, 201, { post: mapJournalRow(created.rows[0]) });
    }

    if (req.method === "PUT") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      const body = await readJsonBody(req, 128 * 1024);
      const targetId = slugify(query.id || body.originalId || body.id || "");
      if (!isValidSlug(targetId)) {
        return sendJson(res, 400, { error: "ID artikel tidak valid." });
      }

      const check = validateJournalInput({ ...body, id: body.id || targetId }, { isUpdate: true });
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const db = await ensureDatabase();
      const existing = await db.execute({ sql: "SELECT id FROM journal_posts WHERE id = ?", args: [targetId] });
      if (!existing.rows.length) {
        return sendJson(res, 404, { error: "Artikel journal tidak ditemukan." });
      }

      if (d.id !== targetId) {
        const conflict = await db.execute({ sql: "SELECT id FROM journal_posts WHERE id = ?", args: [d.id] });
        if (conflict.rows.length) {
          return sendJson(res, 409, { error: `ID "${d.id}" sudah dipakai artikel lain.` });
        }
      }

      const now = new Date().toISOString();
      await db.execute({
        sql: `UPDATE journal_posts SET
          id = ?, title = ?, url = ?, date = ?, date_label = ?, read_time = ?,
          excerpt = ?, content_json = ?, tags_json = ?, status = ?, publish_at = ?,
          sort_order = ?, updated_at = ?
        WHERE id = ?`,
        args: [
          d.id, d.title, d.url, d.date, d.dateLabel, d.readTime, d.excerpt,
          JSON.stringify(d.content), JSON.stringify(d.tags), d.status, d.publishAt,
          d.sortOrder, now, targetId
        ]
      });

      await logAudit(db, {
        action: "update",
        entity: "journal",
        entityId: d.id,
        details: `${d.title} (${d.status})`
      });
      const updated = await db.execute({ sql: "SELECT * FROM journal_posts WHERE id = ?", args: [d.id] });
      return sendJson(res, 200, { post: mapJournalRow(updated.rows[0]) });
    }

    if (req.method === "DELETE") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      let body = {};
      if (!query.id) body = await readJsonBody(req, 4096);
      const targetId = slugify(query.id || body.id || "");
      if (!isValidSlug(targetId)) {
        return sendJson(res, 400, { error: "ID artikel tidak valid." });
      }

      const db = await ensureDatabase();
      const result = await db.execute({ sql: "DELETE FROM journal_posts WHERE id = ?", args: [targetId] });
      if (!result.rowsAffected) {
        return sendJson(res, 404, { error: "Artikel journal tidak ditemukan." });
      }
      await logAudit(db, { action: "delete", entity: "journal", entityId: targetId });
      return sendJson(res, 200, { deleted: true, id: targetId });
    }

    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, POST, PUT, DELETE" });
  } catch (err) {
    return handleApiError(res, err);
  }
}
