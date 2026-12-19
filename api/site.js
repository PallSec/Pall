import {
  ensureDatabase,
  mapGhostSecRow,
  mapJournalRow,
  mapProfileRow,
  mapProjectRow
} from "./_lib/db.js";
import { handleApiError, sendJson } from "./_lib/http.js";
import { isPostPublishedNow } from "./_lib/validate.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  }

  try {
    const db = await ensureDatabase();
    const [profileRes, ghostRes, projectsRes, journalRes, visitRes] = await Promise.all([
      db.execute("SELECT * FROM profile_settings WHERE id = 1"),
      db.execute("SELECT * FROM ghostsec_page WHERE id = 1"),
      db.execute("SELECT * FROM projects ORDER BY sort_order ASC, created_at ASC"),
      db.execute("SELECT * FROM journal_posts ORDER BY sort_order ASC, date DESC, created_at DESC"),
      db.execute("SELECT COALESCE(SUM(visits), 0) AS total_visits, COALESCE(SUM(unique_visitors), 0) AS total_unique FROM visitor_daily")
    ]);

    const publishedPosts = journalRes.rows
      .map(mapJournalRow)
      .filter((post) => isPostPublishedNow(post));

    const statsRow = visitRes.rows[0] || {};

    return sendJson(res, 200, {
      profile: mapProfileRow(profileRes.rows[0]),
      ghostsec: mapGhostSecRow(ghostRes.rows[0]),
      projects: projectsRes.rows.map(mapProjectRow),
      journal: publishedPosts,
      visitors: {
        visits: Number(statsRow.total_visits || 0),
        unique: Number(statsRow.total_unique || 0)
      }
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
