import { ensureDatabase, mapGhostSecRow, mapJournalRow, mapProfileRow } from "./_lib/db.js";
import { getQuery } from "./_lib/http.js";
import { isPostPublishedNow, slugify } from "./_lib/validate.js";

function xmlEscape(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text, maxLen = 42, maxLines = 2) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxLen) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxLen - 1)}…`;
  }
  return lines;
}

function buildOrigin(req) {
  const host = (req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || "www.ghostsec.web.id";
  const proto = (req.headers && req.headers["x-forwarded-proto"]) || (String(host).startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end("Method not allowed");
    return;
  }

  const query = getQuery(req);
  const kind = String(query.kind || "rss").toLowerCase();
  const origin = buildOrigin(req);

  if (kind === "rss") {
    try {
      const db = await ensureDatabase();
      const [profileRes, journalRes] = await Promise.all([
        db.execute("SELECT * FROM profile_settings WHERE id = 1"),
        db.execute("SELECT * FROM journal_posts ORDER BY date DESC, created_at DESC LIMIT 30")
      ]);
      const profile = mapProfileRow(profileRes.rows[0]);
      const posts = journalRes.rows.map(mapJournalRow).filter((p) => isPostPublishedNow(p));
      const siteTitle = `${(profile.displayNames && profile.displayNames[0]) || "PallxXx"} · Journal`;

      const itemsXml = posts
        .map((post) => {
          const link = `${origin}/#journal/${encodeURIComponent(post.id)}`;
          const pubDate = new Date(post.publishAt || post.date || Date.now()).toUTCString();
          const desc = post.excerpt || (post.content && post.content[0]) || "";
          return `    <item>
      <title>${xmlEscape(post.title)}</title>
      <link>${xmlEscape(link)}</link>
      <guid isPermaLink="true">${xmlEscape(link)}</guid>
      <pubDate>${xmlEscape(pubDate)}</pubDate>
      <description>${xmlEscape(desc)}</description>
      ${(post.tags || []).map((t) => `<category>${xmlEscape(t)}</category>`).join("")}
    </item>`;
        })
        .join("\n");

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(siteTitle)}</title>
    <link>${xmlEscape(origin)}</link>
    <description>${xmlEscape(profile.subtitle || "Catatan teknis, proyek, dan komunitas GhostSec.")}</description>
    <language>id</language>
    <atom:link href="${xmlEscape(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=3600");
      res.end(xml);
      return;
    } catch {
      res.statusCode = 500;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Failed to generate RSS feed");
      return;
    }
  }

  // ── DYNAMIC OG IMAGE (SVG 1200x630) ──
  const page = String(query.page || "home").toLowerCase();
  const id = slugify(query.id || "");

  let badge = "PALLXXX · SIPALL";
  let title = "PallxXx — Creative Coder & GhostSec";
  let subtitle = "Portfolio, proyek web & bot, journal teknis, dan komunitas.";
  let accent = "#dc2626";

  try {
    const db = await ensureDatabase();
    if (page === "ghostsec") {
      const gRes = await db.execute("SELECT * FROM ghostsec_page WHERE id = 1");
      const ghost = mapGhostSecRow(gRes.rows[0]);
      badge = "KOMUNITAS · GHOSTSEC";
      title = ghost.name || "GhostSec";
      subtitle = ghost.tagline || "Tindakan Adalah Kunci Dasar Semua Kesuksesan";
      accent = ghost.accentColor || "#dc2626";
    } else if (page === "journal" && id) {
      const jRes = await db.execute({ sql: "SELECT * FROM journal_posts WHERE id = ?", args: [id] });
      if (jRes.rows.length) {
        const post = mapJournalRow(jRes.rows[0]);
        if (isPostPublishedNow(post)) {
          badge = `JOURNAL · ${post.dateLabel || post.date || "ARTIKEL"}`;
          title = post.title;
          subtitle = post.excerpt || `${post.readTime || "2 min"} baca`;
        }
      }
    } else if (page === "projects") {
      badge = "PROJECTS · SHOWCASE";
      title = "Proyek PallxXx";
      subtitle = "Website, bot Discord, dan tools pilihan.";
    }
  } catch {
    // fallback default SVG
  }

  const titleLines = wrapText(title, 34, 2);
  const subLines = wrapText(subtitle, 62, 2);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="g" cx="85%" cy="15%" r="60%">
      <stop offset="0%" stop-color="${xmlEscape(accent)}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="line" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${xmlEscape(accent)}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#27272a" stop-opacity="0.2"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#09090b"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <rect x="44" y="44" width="1112" height="542" rx="28" fill="#111113" fill-opacity="0.72" stroke="#27272a" stroke-width="1.5"/>
  <circle cx="118" cy="126" r="10" fill="${xmlEscape(accent)}"/>
  <text x="142" y="133" fill="#a1a1aa" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="600" letter-spacing="3">${xmlEscape(badge)}</text>
  ${titleLines
    .map(
      (line, idx) =>
        `<text x="108" y="${262 + idx * 74}" fill="#f4f4f5" font-family="Inter, system-ui, sans-serif" font-size="60" font-weight="700" letter-spacing="-1.5">${xmlEscape(line)}</text>`
    )
    .join("\n  ")}
  ${subLines
    .map(
      (line, idx) =>
        `<text x="108" y="${418 + idx * 42}" fill="#a1a1aa" font-family="Inter, system-ui, sans-serif" font-size="30" font-weight="400">${xmlEscape(line)}</text>`
    )
    .join("\n  ")}
  <rect x="108" y="512" width="380" height="4" rx="2" fill="url(#line)"/>
  <text x="1092" y="524" text-anchor="end" fill="#71717a" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="500">ghostsec.web.id</text>
</svg>`;

  res.statusCode = 200;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.end(svg);
}
