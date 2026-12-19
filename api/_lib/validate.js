const SLUG_RE = /^[a-z0-9][a-z0-9-_]{0,63}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const EMAIL_RE = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/;
const DISCORD_ID_RE = /^\d{15,22}$/;
const ICON_SLUG_RE = /^[a-zA-Z0-9-]{1,40}$/;

const ALLOWED_STATUS = new Set(["online", "idle", "dnd", "offline"]);
const ALLOWED_LINK_KINDS = new Set(["website", "discord", "email", "github", "link"]);

export function cleanText(value, maxLen = 500, { multiline = false } = {}) {
  let str = String(value == null ? "" : value);
  if (multiline) {
    str = str.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  } else {
    str = str.replace(/[\u0000-\u001F\u007F]/g, " ");
  }
  return str.trim().slice(0, maxLen);
}

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function isValidSlug(value) {
  return SLUG_RE.test(String(value || ""));
}

export function sanitizeUrl(
  value,
  { allowEmpty = true, allowRelative = true, allowMailto = false } = {}
) {
  const raw = cleanText(value, 600);
  if (!raw) {
    if (allowEmpty) return { ok: true, value: "" };
    return { ok: false, error: "URL wajib diisi." };
  }

  // Block dangerous schemes regardless of whitespace/case
  const lowerCompact = raw.replace(/\s+/g, "").toLowerCase();
  if (
    lowerCompact.startsWith("javascript:") ||
    lowerCompact.startsWith("vbscript:") ||
    lowerCompact.startsWith("data:") ||
    lowerCompact.startsWith("blob:") ||
    lowerCompact.startsWith("file:")
  ) {
    return { ok: false, error: "Skema URL tidak diizinkan." };
  }

  // Protocol-relative URLs are ambiguous; reject
  if (raw.startsWith("//")) {
    return { ok: false, error: "Gunakan https:// lengkap, bukan URL relatif protokol." };
  }

  if (allowRelative && (raw.startsWith("assets/") || raw.startsWith("/assets/") || raw.startsWith("./assets/"))) {
    if (raw.includes("..")) {
      return { ok: false, error: "Path aset tidak valid." };
    }
    return { ok: true, value: raw.replace(/^\.\//, "") };
  }

  if (allowMailto && raw.toLowerCase().startsWith("mailto:")) {
    const emailPart = raw.slice(7).split("?")[0].trim();
    if (!EMAIL_RE.test(emailPart)) {
      return { ok: false, error: "Alamat mailto: tidak valid." };
    }
    return { ok: true, value: "mailto:" + emailPart };
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Hanya URL http:// atau https:// yang diizinkan." };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: "Format URL tidak valid." };
  }
}

export function sanitizeImageUrl(value, { allowEmpty = true } = {}) {
  return sanitizeUrl(value, { allowEmpty, allowRelative: true, allowMailto: false });
}

function sanitizeStatsArray(input, maxItems = 12) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const item of input.slice(0, maxItems)) {
    if (!item || typeof item !== "object") continue;
    const val = cleanText(item.value, 40);
    const label = cleanText(item.label, 60);
    if (!val && !label) continue;
    out.push({ value: val, label });
  }
  return out;
}

function sanitizeTagsArray(input, maxItems = 12) {
  if (typeof input === "string") {
    input = input.split(",");
  }
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const tag of input.slice(0, maxItems)) {
    const cleaned = cleanText(tag, 32).toLowerCase();
    if (cleaned) out.push(cleaned);
  }
  return Array.from(new Set(out));
}

export function validateProjectInput(body, { isUpdate = false } = {}) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Payload proyek tidak valid." };
  }

  const title = cleanText(body.title, 120);
  if (!title) return { ok: false, error: "Judul proyek wajib diisi." };

  const rawId = cleanText(body.id || "", 64);
  const id = rawId ? slugify(rawId) : slugify(title);
  if (!isValidSlug(id)) {
    return { ok: false, error: "ID/slug proyek tidak valid (huruf kecil, angka, -, _)." };
  }
  if (isUpdate && !rawId) {
    return { ok: false, error: "ID proyek wajib disertakan saat update." };
  }

  const urlCheck = sanitizeUrl(body.url, { allowEmpty: true, allowRelative: false });
  if (!urlCheck.ok) return { ok: false, error: "URL proyek: " + urlCheck.error };

  const srcCheck = sanitizeUrl(body.sourceUrl, { allowEmpty: true, allowRelative: false });
  if (!srcCheck.ok) return { ok: false, error: "Source URL: " + srcCheck.error };

  const imgCheck = sanitizeImageUrl(body.image, { allowEmpty: true });
  if (!imgCheck.ok) return { ok: false, error: "URL banner: " + imgCheck.error };

  const sortOrder = Number.isFinite(Number(body.sortOrder))
    ? Math.max(-999, Math.min(9999, Math.trunc(Number(body.sortOrder))))
    : 0;

  return {
    ok: true,
    data: {
      id,
      title,
      url: urlCheck.value,
      sourceUrl: srcCheck.value,
      date: cleanText(body.date, 32),
      metric: cleanText(body.metric, 32),
      metricLabel: cleanText(body.metricLabel, 48),
      image: imgCheck.value || "assets/banners/project-pallsec.jpg",
      description: cleanText(body.description, 1500, { multiline: true }),
      stats: sanitizeStatsArray(body.stats, 8),
      moreStats: sanitizeStatsArray(body.moreStats, 12),
      tags: sanitizeTagsArray(body.tags, 12),
      sortOrder
    }
  };
}

export function validateJournalInput(body, { isUpdate = false } = {}) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Payload journal tidak valid." };
  }

  const title = cleanText(body.title, 180);
  if (!title) return { ok: false, error: "Judul artikel wajib diisi." };

  const rawId = cleanText(body.id || "", 64);
  const id = rawId ? slugify(rawId) : slugify(title);
  if (!isValidSlug(id)) {
    return { ok: false, error: "ID/slug artikel tidak valid." };
  }
  if (isUpdate && !rawId) {
    return { ok: false, error: "ID artikel wajib disertakan saat update." };
  }

  const urlCheck = sanitizeUrl(body.url, { allowEmpty: true, allowRelative: false });
  if (!urlCheck.ok) return { ok: false, error: "URL artikel: " + urlCheck.error };

  let contentArr = [];
  if (Array.isArray(body.content)) {
    contentArr = body.content
      .slice(0, 60)
      .map((p) => cleanText(p, 4000, { multiline: true }))
      .filter(Boolean);
  } else if (typeof body.content === "string") {
    contentArr = body.content
      .split(/\n{2,}/)
      .slice(0, 60)
      .map((p) => cleanText(p, 4000, { multiline: true }))
      .filter(Boolean);
  }

  const date = cleanText(body.date, 32);
  const sortOrder = Number.isFinite(Number(body.sortOrder))
    ? Math.max(-999, Math.min(9999, Math.trunc(Number(body.sortOrder))))
    : 0;

  return {
    ok: true,
    data: {
      id,
      title,
      url: urlCheck.value,
      date: date || new Date().toISOString().slice(0, 10),
      dateLabel: cleanText(body.dateLabel, 48) || date || "baru",
      readTime: cleanText(body.readTime, 32) || "3 min read",
      excerpt: cleanText(body.excerpt, 600, { multiline: true }),
      content: contentArr,
      sortOrder
    }
  };
}

export function validateGhostSecInput(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Payload GhostSec tidak valid." };
  }

  const name = cleanText(body.name, 80);
  if (!name) return { ok: false, error: "Nama halaman GhostSec wajib diisi." };

  const bannerCheck = sanitizeImageUrl(body.banner, { allowEmpty: true });
  if (!bannerCheck.ok) return { ok: false, error: "URL banner GhostSec: " + bannerCheck.error };

  const rawAccent = cleanText(body.accentColor, 16);
  const accentColor = HEX_COLOR_RE.test(rawAccent) ? rawAccent.toLowerCase() : "#dc2626";

  const features = [];
  if (Array.isArray(body.features)) {
    for (const f of body.features.slice(0, 16)) {
      if (!f || typeof f !== "object") continue;
      const title = cleanText(f.title, 80);
      const text = cleanText(f.text, 400, { multiline: true });
      const rawIcon = cleanText(f.icon, 40);
      const icon = ICON_SLUG_RE.test(rawIcon) ? rawIcon : "shield";
      if (!title && !text) continue;
      features.push({ title, text, icon });
    }
  }

  const links = [];
  if (Array.isArray(body.links)) {
    for (const link of body.links.slice(0, 12)) {
      if (!link || typeof link !== "object") continue;
      const label = cleanText(link.label, 60);
      if (!label) continue;
      const urlCheck = sanitizeUrl(link.url, {
        allowEmpty: false,
        allowRelative: false,
        allowMailto: true
      });
      if (!urlCheck.ok) {
        return { ok: false, error: `Link "${label}": ${urlCheck.error}` };
      }
      const rawKind = cleanText(link.kind, 24).toLowerCase();
      const kind = ALLOWED_LINK_KINDS.has(rawKind) ? rawKind : "link";
      links.push({ label, url: urlCheck.value, kind });
    }
  }

  const gallery = [];
  if (Array.isArray(body.gallery)) {
    for (const item of body.gallery.slice(0, 12)) {
      if (!item || typeof item !== "object") continue;
      const imgCheck = sanitizeImageUrl(item.image, { allowEmpty: false });
      if (!imgCheck.ok) {
        return { ok: false, error: "URL gambar galeri: " + imgCheck.error };
      }
      gallery.push({
        image: imgCheck.value,
        caption: cleanText(item.caption, 120)
      });
    }
  }

  return {
    ok: true,
    data: {
      name,
      tagline: cleanText(body.tagline, 180),
      description: cleanText(body.description, 2000, { multiline: true }),
      banner: bannerCheck.value || "assets/banners/ghostsec.jpg",
      accentColor,
      features,
      links,
      gallery
    }
  };
}

export function validateProfileInput(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Payload profil tidak valid." };
  }

  const email = cleanText(body.email, 254);
  if (email && !EMAIL_RE.test(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }

  const discordUserId = cleanText(body.discordUserId, 32);
  if (discordUserId && !DISCORD_ID_RE.test(discordUserId)) {
    return { ok: false, error: "Discord User ID harus berupa angka (15–22 digit)." };
  }

  const inviteCheck = sanitizeUrl(body.discordInvite, { allowEmpty: true, allowRelative: false });
  if (!inviteCheck.ok) return { ok: false, error: "Link server Discord: " + inviteCheck.error };

  const avatarCheck = sanitizeImageUrl(body.avatar, { allowEmpty: true });
  if (!avatarCheck.ok) return { ok: false, error: "URL avatar: " + avatarCheck.error };

  let displayNames = [];
  if (Array.isArray(body.displayNames)) {
    displayNames = body.displayNames.map((n) => cleanText(n, 40)).filter(Boolean).slice(0, 6);
  } else if (typeof body.displayNames === "string") {
    displayNames = body.displayNames
      .split(",")
      .map((n) => cleanText(n, 40))
      .filter(Boolean)
      .slice(0, 6);
  }
  if (!displayNames.length) displayNames = ["PallxXx", "sipall"];

  const rawStatus = cleanText(body.status, 16).toLowerCase();
  const status = ALLOWED_STATUS.has(rawStatus) ? rawStatus : "offline";

  const socials = [];
  if (Array.isArray(body.socials)) {
    for (const s of body.socials.slice(0, 12)) {
      if (!s || typeof s !== "object") continue;
      const label = cleanText(s.label, 48);
      const handle = cleanText(s.handle, 80);
      if (!label) continue;
      const copy = Boolean(s.copy);
      const urlCheck = sanitizeUrl(s.url, { allowEmpty: true, allowRelative: false });
      if (!urlCheck.ok) return { ok: false, error: `Link sosial "${label}": ${urlCheck.error}` };
      const rawBrand = cleanText(s.brand, 32).toLowerCase();
      const brand = ICON_SLUG_RE.test(rawBrand) ? rawBrand : "github";
      socials.push({ label, handle, url: copy ? "" : urlCheck.value, brand, copy });
    }
  }

  return {
    ok: true,
    data: {
      siteTitle: cleanText(body.siteTitle, 100) || "PallxXx · sipall",
      siteDescription: cleanText(body.siteDescription, 280),
      name: cleanText(body.name, 60) || "sipall",
      displayNames,
      handle: cleanText(body.handle, 60) || "@vallxyc",
      avatar: avatarCheck.value || "assets/avatar.png",
      status,
      discordUserId: discordUserId || "1439528480692764845",
      discordInvite: inviteCheck.value,
      email,
      bio: cleanText(body.bio, 1200, { multiline: true }),
      commissionsLabel: cleanText(body.commissionsLabel, 48) || "commissions",
      discordLabel: cleanText(body.discordLabel, 48) || "discord server",
      socials
    }
  };
}
