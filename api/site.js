import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  ensureDatabase,
  mapGhostSecRow,
  mapJournalRow,
  mapProfileRow,
  mapProjectRow
} from "./_lib/db.js";
import { getQuery, handleApiError, sendJson } from "./_lib/http.js";
import { isPostPublishedNow } from "./_lib/validate.js";

const BOOT_TIME = new Date().toISOString();

function readAppVersion() {
  try {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8"));
    return String(pkg.version || "2.1.0");
  } catch {
    return "2.1.0";
  }
}

function getVersionInfo() {
  const version = readAppVersion();
  const fullSha = String(process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || "").trim();
  const commit = fullSha ? fullSha.slice(0, 7) : "local";
  const branch = String(process.env.VERCEL_GIT_COMMIT_REF || process.env.GIT_BRANCH || "local").trim();
  const env = String(process.env.VERCEL_ENV || process.env.NODE_ENV || "development").trim();
  const deployedAt = String(process.env.VERCEL_DEPLOYED_AT || process.env.BUILD_TIME || BOOT_TIME);
  const cacheName = `pallxxx-${commit}`;

  return {
    version,
    commit,
    commitFull: fullSha || "local",
    branch,
    env,
    deployedAt,
    cacheName
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  }

  const query = getQuery(req);
  if (String(query.action || "").toLowerCase() === "version") {
    return sendJson(res, 200, getVersionInfo(), {
      "Cache-Control": "no-store, max-age=0"
    });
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
      version: getVersionInfo(),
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
