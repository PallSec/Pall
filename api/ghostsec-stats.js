import { logAudit } from "./_lib/audit.js";
import { requireAdmin } from "./_lib/auth.js";
import { ensureDatabase, mapGhostSecRow } from "./_lib/db.js";
import { sendJson } from "./_lib/http.js";
import { WHATSAPP_CHANNEL_URL } from "./_lib/seed-data.js";

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit
const FETCH_TIMEOUT_MS = 5000;

function isAllowedWhatsAppChannelUrl(value) {
  try {
    const parsed = new URL(String(value || ""));
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "whatsapp.com" || parsed.hostname === "www.whatsapp.com") &&
      parsed.pathname.startsWith("/channel/")
    );
  } catch {
    return false;
  }
}

export function parseCompactFollowerCount(raw) {
  if (!raw) return null;
  const cleaned = String(raw).trim().toUpperCase().replace(/\s+/g, "");
  const match = cleaned.match(/^([\d.,]+)([KMB])?$/);
  if (!match) return null;

  let numStr = match[1];
  const suffix = match[2] || "";

  if (suffix) {
    // 1.2K or 1,2K -> decimal
    numStr = numStr.replace(",", ".");
  } else {
    // 1,234 or 1.234 (thousands separators)
    if (/[.,]\d{3}\b/.test(numStr)) {
      numStr = numStr.replace(/[.,]/g, "");
    } else {
      numStr = numStr.replace(",", ".");
    }
  }

  const base = Number.parseFloat(numStr);
  if (!Number.isFinite(base) || base < 0) return null;

  const mult = suffix === "B" ? 1e9 : suffix === "M" ? 1e6 : suffix === "K" ? 1e3 : 1;
  const total = Math.round(base * mult);
  return Number.isFinite(total) && total <= 500_000_000 ? total : null;
}

export function extractFollowersFromHtml(html) {
  if (!html || typeof html !== "string") return null;

  const metaRegex = /<meta[^>]+(?:property|name)=["'](?:og:description|twitter:description|description)["'][^>]*>/gi;
  const candidates = [];
  let m;
  while ((m = metaRegex.exec(html)) !== null) {
    const tag = m[0];
    const contentMatch = tag.match(/content=["']([^"']+)["']/i);
    if (contentMatch) candidates.push(contentMatch[1]);
  }

  const patterns = [
    /(?:•|·|\||-)\s*([\d.,]+\s*[KMB]?)\s*(?:followers?|pengikut|seguidores)/i,
    /([\d.,]+\s*[KMB]?)\s*(?:followers?|pengikut|seguidores)/i
  ];

  for (const text of candidates) {
    const decoded = text
      .replace(/&bull;|&#8226;|&#x2022;/gi, "•")
      .replace(/&amp;/gi, "&")
      .replace(/&nbsp;|&#160;/gi, " ");
    for (const rx of patterns) {
      const hit = decoded.match(rx);
      if (hit && hit[1]) {
        const parsed = parseCompactFollowerCount(hit[1]);
        if (parsed !== null) return parsed;
      }
    }
  }

  return null;
}

async function fetchLiveWhatsAppFollowers(channelUrl) {
  if (!isAllowedWhatsAppChannelUrl(channelUrl)) {
    return { ok: false, error: "invalid_channel_url" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(channelUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GhostSecStatsBot/1.0; +https://www.ghostsec.web.id)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9,id;q=0.8"
      }
    });
    if (!res.ok) {
      return { ok: false, error: `http_${res.status}` };
    }
    const html = await res.text();
    const count = extractFollowersFromHtml(html.slice(0, 250_000));
    if (count === null) {
      return { ok: false, error: "parse_empty" };
    }
    return { ok: true, count };
  } catch (err) {
    return { ok: false, error: err && err.name === "AbortError" ? "timeout" : "fetch_failed" };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  const isRefresh = req.method === "POST";
  if (req.method !== "GET" && req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, POST" });
  }

  if (isRefresh) {
    const session = await requireAdmin(req, res, { checkCsrf: true });
    if (!session) return;
  }

  try {
    const db = await ensureDatabase();
    const [ghostRes, cacheRes] = await Promise.all([
      db.execute("SELECT * FROM ghostsec_page WHERE id = 1"),
      db.execute("SELECT * FROM ghostsec_stats_cache WHERE id = 1")
    ]);

    const ghost = mapGhostSecRow(ghostRes.rows[0]);
    const cacheRow = cacheRes.rows[0] || null;
    const now = Date.now();
    const channelUrl = isAllowedWhatsAppChannelUrl(ghost.whatsappChannelUrl)
      ? ghost.whatsappChannelUrl
      : WHATSAPP_CHANNEL_URL;

    const cachedCount = cacheRow && cacheRow.followers !== null ? Number(cacheRow.followers) : null;
    const cachedAtMs = cacheRow ? Number(cacheRow.fetched_at || 0) : 0;
    const cachedSource = cacheRow ? String(cacheRow.source || "cache") : "";
    const cacheFresh = !isRefresh && cachedCount !== null && now - cachedAtMs < CACHE_TTL_MS;

    let effectiveCount = cachedCount;
    let source = cachedSource || "none";
    let updatedAt = cachedAtMs ? new Date(cachedAtMs).toISOString() : null;
    let fetchError = null;

    if (!cacheFresh) {
      const live = await fetchLiveWhatsAppFollowers(channelUrl);
      if (live.ok) {
        effectiveCount = live.count;
        source = "whatsapp_live";
        updatedAt = new Date(now).toISOString();
        await db.execute({
          sql: `INSERT OR REPLACE INTO ghostsec_stats_cache (id, channel_url, followers, source, fetched_at, last_error)
                VALUES (1, ?, ?, ?, ?, '')`,
          args: [channelUrl, effectiveCount, source, now]
        });
      } else {
        fetchError = live.error;
        if (cachedCount !== null) {
          effectiveCount = cachedCount;
          source = "cache_fallback";
        } else if (ghost.manualFollowers > 0) {
          effectiveCount = ghost.manualFollowers;
          source = "manual_fallback";
          updatedAt = ghost.updatedAt || new Date(now).toISOString();
        } else {
          effectiveCount = 0;
          source = "unavailable";
        }
        await db.execute({
          sql: `INSERT OR REPLACE INTO ghostsec_stats_cache (id, channel_url, followers, source, fetched_at, last_error)
                VALUES (1, ?, ?, ?, ?, ?)`,
          args: [channelUrl, cachedCount, cachedSource || "manual_fallback", cachedAtMs || 0, fetchError]
        });
      }
    } else {
      source = "cache";
    }

    if (isRefresh) {
      await logAudit(db, {
        action: "refresh_stats",
        entity: "ghostsec_stats",
        details: `count=${effectiveCount}, source=${source}, err=${fetchError || "none"}`
      });
    }

    const threshold = Math.max(0, Number(ghost.minFollowersThreshold) || 0);
    const displayCount = effectiveCount !== null && effectiveCount > 0
      ? effectiveCount
      : Number(ghost.manualFollowers) || 0;
    const displaySource = effectiveCount > 0 ? source : ghost.manualFollowers > 0 ? "manual_fallback" : source;
    const visible = Boolean(ghost.showStats) && displayCount >= threshold && displayCount > 0;

    const headers = isRefresh
      ? {}
      : { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" };

    return sendJson(
      res,
      200,
      {
        channelUrl,
        visible,
        showStats: Boolean(ghost.showStats),
        minThreshold: threshold,
        followers: isRefresh || visible ? displayCount : null,
        source: displaySource,
        updatedAt,
        manualFollowers: isRefresh ? Number(ghost.manualFollowers) || 0 : undefined,
        error: isRefresh ? fetchError : undefined
      },
      headers
    );
  } catch {
    return sendJson(
      res,
      200,
      {
        channelUrl: WHATSAPP_CHANNEL_URL,
        visible: false,
        showStats: true,
        minThreshold: 50,
        followers: null,
        source: "fallback_error",
        updatedAt: null
      },
      { "Cache-Control": "no-store" }
    );
  }
}
