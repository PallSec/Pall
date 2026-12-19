import { requireAdmin } from "./_lib/auth.js";
import { ensureDatabase, mapProjectRow } from "./_lib/db.js";
import { getQuery, handleApiError, readJsonBody, sendJson } from "./_lib/http.js";
import { isValidSlug, slugify, validateProjectInput } from "./_lib/validate.js";

export default async function handler(req, res) {
  const query = getQuery(req);

  try {
    if (req.method === "GET") {
      const db = await ensureDatabase();
      if (query.id) {
        const id = slugify(query.id);
        const result = await db.execute({
          sql: "SELECT * FROM projects WHERE id = ?",
          args: [id]
        });
        if (!result.rows.length) {
          return sendJson(res, 404, { error: "Proyek tidak ditemukan." });
        }
        return sendJson(res, 200, { project: mapProjectRow(result.rows[0]) });
      }
      const result = await db.execute(
        "SELECT * FROM projects ORDER BY sort_order ASC, created_at ASC"
      );
      return sendJson(res, 200, { projects: result.rows.map(mapProjectRow) });
    }

    if (req.method === "POST") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      const body = await readJsonBody(req);
      const check = validateProjectInput(body, { isUpdate: false });
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const db = await ensureDatabase();
      const existing = await db.execute({
        sql: "SELECT id FROM projects WHERE id = ?",
        args: [d.id]
      });
      if (existing.rows.length) {
        return sendJson(res, 409, { error: `Proyek dengan ID "${d.id}" sudah ada.` });
      }

      const now = new Date().toISOString();
      await db.execute({
        sql: `INSERT INTO projects (
          id, title, url, source_url, date, metric, metric_label, image,
          description, stats_json, more_stats_json, tags_json, sort_order,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          d.id,
          d.title,
          d.url,
          d.sourceUrl,
          d.date,
          d.metric,
          d.metricLabel,
          d.image,
          d.description,
          JSON.stringify(d.stats),
          JSON.stringify(d.moreStats),
          JSON.stringify(d.tags),
          d.sortOrder,
          now,
          now
        ]
      });

      const created = await db.execute({
        sql: "SELECT * FROM projects WHERE id = ?",
        args: [d.id]
      });
      return sendJson(res, 201, { project: mapProjectRow(created.rows[0]) });
    }

    if (req.method === "PUT") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      const body = await readJsonBody(req);
      const targetId = slugify(query.id || body.originalId || body.id || "");
      if (!isValidSlug(targetId)) {
        return sendJson(res, 400, { error: "ID proyek tidak valid." });
      }

      const check = validateProjectInput({ ...body, id: body.id || targetId }, { isUpdate: true });
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const db = await ensureDatabase();
      const existing = await db.execute({
        sql: "SELECT id FROM projects WHERE id = ?",
        args: [targetId]
      });
      if (!existing.rows.length) {
        return sendJson(res, 404, { error: "Proyek tidak ditemukan." });
      }

      if (d.id !== targetId) {
        const conflict = await db.execute({
          sql: "SELECT id FROM projects WHERE id = ?",
          args: [d.id]
        });
        if (conflict.rows.length) {
          return sendJson(res, 409, { error: `ID "${d.id}" sudah dipakai proyek lain.` });
        }
      }

      const now = new Date().toISOString();
      await db.execute({
        sql: `UPDATE projects SET
          id = ?, title = ?, url = ?, source_url = ?, date = ?, metric = ?,
          metric_label = ?, image = ?, description = ?, stats_json = ?,
          more_stats_json = ?, tags_json = ?, sort_order = ?, updated_at = ?
        WHERE id = ?`,
        args: [
          d.id,
          d.title,
          d.url,
          d.sourceUrl,
          d.date,
          d.metric,
          d.metricLabel,
          d.image,
          d.description,
          JSON.stringify(d.stats),
          JSON.stringify(d.moreStats),
          JSON.stringify(d.tags),
          d.sortOrder,
          now,
          targetId
        ]
      });

      const updated = await db.execute({
        sql: "SELECT * FROM projects WHERE id = ?",
        args: [d.id]
      });
      return sendJson(res, 200, { project: mapProjectRow(updated.rows[0]) });
    }

    if (req.method === "DELETE") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      let body = {};
      if (!query.id) {
        body = await readJsonBody(req, 4096);
      }
      const targetId = slugify(query.id || body.id || "");
      if (!isValidSlug(targetId)) {
        return sendJson(res, 400, { error: "ID proyek tidak valid." });
      }

      const db = await ensureDatabase();
      const result = await db.execute({
        sql: "DELETE FROM projects WHERE id = ?",
        args: [targetId]
      });
      if (!result.rowsAffected) {
        return sendJson(res, 404, { error: "Proyek tidak ditemukan." });
      }
      return sendJson(res, 200, { deleted: true, id: targetId });
    }

    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, POST, PUT, DELETE" });
  } catch (err) {
    return handleApiError(res, err);
  }
}
