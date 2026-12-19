import { logAudit } from "./_lib/audit.js";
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

      const body = await readJsonBody(req, 128 * 1024);
      const check = validateGhostSecInput(body);
      if (!check.ok) return sendJson(res, 400, { error: check.error });

      const d = check.data;
      const now = new Date().toISOString();
      const db = await ensureDatabase();
      await db.execute({
        sql: `INSERT OR REPLACE INTO ghostsec_page (
          id, name, tagline, subtitle_es, description, about, banner, accent_color,
          whatsapp_channel_url, website_url, discord_url, manual_followers,
          show_stats, min_followers_threshold, features_json, rules_json,
          team_json, changelog_json, faqs_json, links_json, gallery_json, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          d.name, d.tagline, d.subtitleEs, d.description, d.about, d.banner, d.accentColor,
          d.whatsappChannelUrl, d.websiteUrl, d.discordUrl, d.manualFollowers,
          d.showStats ? 1 : 0, d.minFollowersThreshold,
          JSON.stringify(d.features), JSON.stringify(d.rules),
          JSON.stringify(d.team), JSON.stringify(d.changelog), JSON.stringify(d.faqs),
          JSON.stringify(d.links), JSON.stringify(d.gallery), now
        ]
      });

      await logAudit(db, {
        action: "update",
        entity: "ghostsec",
        entityId: "1",
        details: `showStats=${d.showStats}, min=${d.minFollowersThreshold}`
      });
      const updated = await db.execute("SELECT * FROM ghostsec_page WHERE id = 1");
      return sendJson(res, 200, { ghostsec: mapGhostSecRow(updated.rows[0]) });
    }

    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, PUT" });
  } catch (err) {
    return handleApiError(res, err);
  }
}
