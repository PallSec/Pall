import { logAudit } from "./_lib/audit.js";
import { requireAdmin } from "./_lib/auth.js";
import { ensureDatabase, mapProfileRow } from "./_lib/db.js";
import { handleApiError, readJsonBody, sendJson } from "./_lib/http.js";
import { validateProfileInput } from "./_lib/validate.js";

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const db = await ensureDatabase();
      const result = await db.execute("SELECT * FROM profile_settings WHERE id = 1");
      return sendJson(res, 200, { profile: mapProfileRow(result.rows[0]) });
    }

    if (req.method === "PUT" || req.method === "POST") {
      const session = await requireAdmin(req, res, { checkCsrf: true });
      if (!session) return;

      const body = await readJsonBody(req, 128 * 1024);
      const check = validateProfileInput(body);
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const now = new Date().toISOString();
      const db = await ensureDatabase();
      await db.execute({
        sql: `INSERT OR REPLACE INTO profile_settings (
          id, site_title, site_description, name, display_names_json, handle,
          avatar, status, discord_user_id, discord_invite, email, bio,
          commissions_label, discord_label, socials_json, timeline_json,
          testimonials_json, tech_stack_json, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          d.siteTitle,
          d.siteDescription,
          d.name,
          JSON.stringify(d.displayNames),
          d.handle,
          d.avatar,
          d.status,
          d.discordUserId,
          d.discordInvite,
          d.email,
          d.bio,
          d.commissionsLabel,
          d.discordLabel,
          JSON.stringify(d.socials),
          JSON.stringify(d.timeline),
          JSON.stringify(d.testimonials),
          JSON.stringify(d.techStack),
          now
        ]
      });

      await logAudit(db, { action: "update", entity: "profile", entityId: "1" });
      const updated = await db.execute("SELECT * FROM profile_settings WHERE id = 1");
      return sendJson(res, 200, { profile: mapProfileRow(updated.rows[0]) });
    }

    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, PUT" });
  } catch (err) {
    return handleApiError(res, err);
  }
}
