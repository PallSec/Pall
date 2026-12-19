import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  SEED_GHOSTSEC,
  SEED_JOURNAL,
  SEED_PROFILE,
  SEED_PROJECTS
} from "./seed-data.js";

let clientInstance = null;
let clientUrl = "";
let schemaReadyPromise = null;

export function isDbConfigured() {
  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  if (!url) return false;
  if (url.startsWith("file:")) return true;
  if (url.includes("your-database-name")) return false;
  return Boolean((process.env.TURSO_AUTH_TOKEN || "").trim());
}

export async function getDb() {
  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  if (!isDbConfigured()) {
    const err = new Error("Database not configured");
    err.code = "DB_NOT_CONFIGURED";
    throw err;
  }

  if (clientInstance && clientUrl === url) {
    return clientInstance;
  }

  if (url.startsWith("file:")) {
    const { createClient } = await import("@libsql/client");
    const filePath = url.slice(5);
    if (filePath && filePath !== ":memory:") {
      mkdirSync(dirname(resolve(filePath)), { recursive: true });
    }
    clientInstance = createClient({ url });
  } else {
    const { createClient } = await import("@libsql/client/web");
    clientInstance = createClient({
      url,
      authToken: (process.env.TURSO_AUTH_TOKEN || "").trim()
    });
  }
  clientUrl = url;
  schemaReadyPromise = null;
  return clientInstance;
}

export async function ensureDatabase() {
  const db = await getDb();
  if (!schemaReadyPromise) {
    schemaReadyPromise = initSchemaAndSeed(db).catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
  return db;
}

export async function initSchemaAndSeed(db, { forceSeed = false } = {}) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS seed_meta (
      key TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS profile_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      site_title TEXT NOT NULL,
      site_description TEXT NOT NULL,
      name TEXT NOT NULL,
      display_names_json TEXT NOT NULL,
      handle TEXT NOT NULL,
      avatar TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'offline',
      discord_user_id TEXT NOT NULL,
      discord_invite TEXT NOT NULL,
      email TEXT NOT NULL,
      bio TEXT NOT NULL,
      commissions_label TEXT NOT NULL DEFAULT 'commissions',
      discord_label TEXT NOT NULL DEFAULT 'discord server',
      socials_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS ghostsec_page (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      banner TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#dc2626',
      features_json TEXT NOT NULL,
      links_json TEXT NOT NULL,
      gallery_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL DEFAULT '',
      metric TEXT NOT NULL DEFAULT '',
      metric_label TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      stats_json TEXT NOT NULL DEFAULT '[]',
      more_stats_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS journal_posts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL DEFAULT '',
      date_label TEXT NOT NULL DEFAULT '',
      read_time TEXT NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      content_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      csrf_token TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS auth_rate_limits (
      ip_hash TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      window_start INTEGER NOT NULL,
      locked_until INTEGER NOT NULL DEFAULT 0
    )`
  ];

  await db.batch(statements, "write");

  const metaCheck = await db.execute({
    sql: "SELECT key FROM seed_meta WHERE key = ?",
    args: ["initial_seed_v1"]
  });

  if (forceSeed || metaCheck.rows.length === 0) {
    await seedDefaults(db, { overwrite: forceSeed });
  }
}

export async function seedDefaults(db, { overwrite = false } = {}) {
  const now = new Date().toISOString();
  const mode = overwrite ? "INSERT OR REPLACE" : "INSERT OR IGNORE";

  const batch = [
    {
      sql: `${mode} INTO profile_settings (
        id, site_title, site_description, name, display_names_json, handle,
        avatar, status, discord_user_id, discord_invite, email, bio,
        commissions_label, discord_label, socials_json, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        SEED_PROFILE.siteTitle,
        SEED_PROFILE.siteDescription,
        SEED_PROFILE.name,
        JSON.stringify(SEED_PROFILE.displayNames),
        SEED_PROFILE.handle,
        SEED_PROFILE.avatar,
        SEED_PROFILE.status,
        SEED_PROFILE.discordUserId,
        SEED_PROFILE.discordInvite,
        SEED_PROFILE.email,
        SEED_PROFILE.bio,
        SEED_PROFILE.commissionsLabel,
        SEED_PROFILE.discordLabel,
        JSON.stringify(SEED_PROFILE.socials),
        now
      ]
    },
    {
      sql: `${mode} INTO ghostsec_page (
        id, name, tagline, description, banner, accent_color,
        features_json, links_json, gallery_json, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        SEED_GHOSTSEC.name,
        SEED_GHOSTSEC.tagline,
        SEED_GHOSTSEC.description,
        SEED_GHOSTSEC.banner,
        SEED_GHOSTSEC.accentColor,
        JSON.stringify(SEED_GHOSTSEC.features),
        JSON.stringify(SEED_GHOSTSEC.links),
        JSON.stringify(SEED_GHOSTSEC.gallery),
        now
      ]
    }
  ];

  for (const project of SEED_PROJECTS) {
    batch.push({
      sql: `${mode} INTO projects (
        id, title, url, source_url, date, metric, metric_label, image,
        description, stats_json, more_stats_json, tags_json, sort_order,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        project.id,
        project.title,
        project.url,
        project.sourceUrl,
        project.date,
        project.metric,
        project.metricLabel,
        project.image,
        project.description,
        JSON.stringify(project.stats),
        JSON.stringify(project.moreStats),
        JSON.stringify(project.tags),
        project.sortOrder,
        now,
        now
      ]
    });
  }

  for (const post of SEED_JOURNAL) {
    batch.push({
      sql: `${mode} INTO journal_posts (
        id, title, url, date, date_label, read_time, excerpt,
        content_json, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        post.id,
        post.title,
        post.url,
        post.date,
        post.dateLabel,
        post.readTime,
        post.excerpt,
        JSON.stringify(post.content),
        post.sortOrder,
        now,
        now
      ]
    });
  }

  batch.push({
    sql: "INSERT OR REPLACE INTO seed_meta (key, applied_at) VALUES (?, ?)",
    args: ["initial_seed_v1", now]
  });

  await db.batch(batch, "write");
}

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function mapProfileRow(row) {
  if (!row) return null;
  return {
    siteTitle: String(row.site_title || ""),
    siteDescription: String(row.site_description || ""),
    name: String(row.name || ""),
    displayNames: safeJsonParse(row.display_names_json, ["PallxXx", "sipall"]),
    handle: String(row.handle || ""),
    avatar: String(row.avatar || "assets/avatar.png"),
    status: String(row.status || "offline"),
    discordUserId: String(row.discord_user_id || ""),
    discordInvite: String(row.discord_invite || ""),
    email: String(row.email || ""),
    bio: String(row.bio || ""),
    commissionsLabel: String(row.commissions_label || "commissions"),
    discordLabel: String(row.discord_label || "discord server"),
    socials: safeJsonParse(row.socials_json, []),
    updatedAt: String(row.updated_at || "")
  };
}

export function mapGhostSecRow(row) {
  if (!row) return null;
  return {
    name: String(row.name || "GhostSec"),
    tagline: String(row.tagline || ""),
    description: String(row.description || ""),
    banner: String(row.banner || "assets/banners/ghostsec.jpg"),
    accentColor: String(row.accent_color || "#dc2626"),
    features: safeJsonParse(row.features_json, []),
    links: safeJsonParse(row.links_json, []),
    gallery: safeJsonParse(row.gallery_json, []),
    updatedAt: String(row.updated_at || "")
  };
}

export function mapProjectRow(row) {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    url: String(row.url || ""),
    sourceUrl: String(row.source_url || ""),
    date: String(row.date || ""),
    metric: String(row.metric || ""),
    metricLabel: String(row.metric_label || ""),
    image: String(row.image || ""),
    description: String(row.description || ""),
    stats: safeJsonParse(row.stats_json, []),
    moreStats: safeJsonParse(row.more_stats_json, []),
    tags: safeJsonParse(row.tags_json, []),
    sortOrder: Number(row.sort_order || 0),
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || "")
  };
}

export function mapJournalRow(row) {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    url: String(row.url || ""),
    date: String(row.date || ""),
    dateLabel: String(row.date_label || ""),
    readTime: String(row.read_time || ""),
    excerpt: String(row.excerpt || ""),
    content: safeJsonParse(row.content_json, []),
    sortOrder: Number(row.sort_order || 0),
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || "")
  };
}
