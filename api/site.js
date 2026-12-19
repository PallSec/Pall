import {
  ensureDatabase,
  mapGhostSecRow,
  mapJournalRow,
  mapProfileRow,
  mapProjectRow
} from "./_lib/db.js";
import { handleApiError, sendJson } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  }

  try {
    const db = await ensureDatabase();
    const [profileRes, ghostRes, projectsRes, journalRes] = await Promise.all([
      db.execute("SELECT * FROM profile_settings WHERE id = 1"),
      db.execute("SELECT * FROM ghostsec_page WHERE id = 1"),
      db.execute("SELECT * FROM projects ORDER BY sort_order ASC, created_at ASC"),
      db.execute("SELECT * FROM journal_posts ORDER BY sort_order ASC, date DESC, created_at DESC")
    ]);

    return sendJson(res, 200, {
      profile: mapProfileRow(profileRes.rows[0]),
      ghostsec: mapGhostSecRow(ghostRes.rows[0]),
      projects: projectsRes.rows.map(mapProjectRow),
      journal: journalRes.rows.map(mapJournalRow)
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
