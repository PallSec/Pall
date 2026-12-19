import { requireAdmin } from "./_lib/auth.js";
import { ensureDatabase, mapGhostSecRow } from "./_lib/db.js";
import { handleApiError, readJsonBody, sendJson } from "./_lib/http.js";
import { validateGhostSecInput } from "./_lib/validate.js";

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const db = await ensureDatabase();
      const result = await db.execute("SELECT * FROM ghostsec_page WHERE id = 1");
      return sendJson(res, 200, { ghostsec: mapGhostSecRow(result.rows[0]) });
    }

    if (req.method === "PUT" || req.method === "POST") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      const body = await readJsonBody(req);
      const check = validateGhostSecInput(body);
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const now = new Date().toISOString();
      const db = await ensureDatabase();
      await db.execute({
        sql: `INSERT OR REPLACE INTO ghostsec_page (
          id, name, tagline, description, banner, accent_color,
          features_json, links_json, gallery_json, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          d.name,
          d.tagline,
          d.description,
          d.banner,
          d.accentColor,
          JSON.stringify(d.features),
          JSON.stringify(d.links),
          JSON.stringify(d.gallery),
          now
        ]
      });

      const updated = await db.execute("SELECT * FROM ghostsec_page WHERE id = 1");
      return sendJson(res, 200, { ghostsec: mapGhostSecRow(updated.rows[0]) });
    }

    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, PUT" });
  } catch (err) {
    return handleApiError(res, err);
  }
}
