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

async function safeAddColumn(db, table, columnDef) {
  try {
    await db.execute(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
  } catch (err) {
    const msg = String((err && err.message) || "").toLowerCase();
    if (!msg.includes("duplicate column")) {
      // ignore only duplicate column errors
      console.warn(`[schema migrate] ${table}.${columnDef}:`, msg);
    }
  }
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
      timeline_json TEXT NOT NULL DEFAULT '[]',
      testimonials_json TEXT NOT NULL DEFAULT '[]',
      tech_stack_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS ghostsec_page (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      subtitle_es TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      about TEXT NOT NULL DEFAULT '',
      banner TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#dc2626',
      whatsapp_channel_url TEXT NOT NULL DEFAULT '',
      website_url TEXT NOT NULL DEFAULT '',
      discord_url TEXT NOT NULL DEFAULT '',
      manual_followers INTEGER NOT NULL DEFAULT 0,
      show_stats INTEGER NOT NULL DEFAULT 1,
      min_followers_threshold INTEGER NOT NULL DEFAULT 50,
      features_json TEXT NOT NULL,
      rules_json TEXT NOT NULL DEFAULT '[]',
      team_json TEXT NOT NULL DEFAULT '[]',
      changelog_json TEXT NOT NULL DEFAULT '[]',
      faqs_json TEXT NOT NULL DEFAULT '[]',
      links_json TEXT NOT NULL,
      gallery_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS ghostsec_stats_cache (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      channel_url TEXT NOT NULL DEFAULT '',
      followers INTEGER NOT NULL DEFAULT 0,
      raw_text TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'none',
      fetched_at INTEGER NOT NULL DEFAULT 0,
      last_error TEXT NOT NULL DEFAULT ''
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
      tags_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'published',
      publish_at TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS guestbook_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      message TEXT NOT NULL,
      website TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      emailed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS visitor_daily (
      day TEXT PRIMARY KEY,
      visits INTEGER NOT NULL DEFAULT 0,
      unique_visitors INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS visitor_tokens (
      day TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      PRIMARY KEY (day, token_hash)
    )`,
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL DEFAULT 'admin',
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS auth_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      totp_secret TEXT NOT NULL DEFAULT '',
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

  // Non-destructive column upgrades for existing databases deployed on v1
  await Promise.all([
    safeAddColumn(db, "profile_settings", "timeline_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "profile_settings", "testimonials_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "profile_settings", "tech_stack_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "ghostsec_page", "subtitle_es TEXT NOT NULL DEFAULT ''"),
    safeAddColumn(db, "ghostsec_page", "about TEXT NOT NULL DEFAULT ''"),
    safeAddColumn(db, "ghostsec_page", "whatsapp_channel_url TEXT NOT NULL DEFAULT ''"),
    safeAddColumn(db, "ghostsec_page", "website_url TEXT NOT NULL DEFAULT ''"),
    safeAddColumn(db, "ghostsec_page", "discord_url TEXT NOT NULL DEFAULT ''"),
    safeAddColumn(db, "ghostsec_page", "manual_followers INTEGER NOT NULL DEFAULT 0"),
    safeAddColumn(db, "ghostsec_page", "show_stats INTEGER NOT NULL DEFAULT 1"),
    safeAddColumn(db, "ghostsec_page", "min_followers_threshold INTEGER NOT NULL DEFAULT 50"),
    safeAddColumn(db, "ghostsec_page", "rules_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "ghostsec_page", "team_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "ghostsec_page", "changelog_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "ghostsec_page", "faqs_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "journal_posts", "tags_json TEXT NOT NULL DEFAULT '[]'"),
    safeAddColumn(db, "journal_posts", "status TEXT NOT NULL DEFAULT 'published'"),
    safeAddColumn(db, "journal_posts", "publish_at TEXT NOT NULL DEFAULT ''")
  ]);

  const metaCheck = await db.execute({
    sql: "SELECT key FROM seed_meta WHERE key = ?",
    args: ["initial_seed_v1"]
  });

  if (forceSeed || metaCheck.rows.length === 0) {
    await seedDefaults(db, { overwrite: forceSeed });
  }

  // Ensure v2 defaults populate new empty GhostSec / profile fields once on upgraded DBs
  const v2Check = await db.execute({
    sql: "SELECT key FROM seed_meta WHERE key = ?",
    args: ["seed_v2_fields"]
  });
  if (forceSeed || v2Check.rows.length === 0) {
    await backfillV2Fields(db);
  }
}

async function backfillV2Fields(db) {
  const now = new Date().toISOString();
  await db.batch(
    [
      {
        sql: `UPDATE profile_settings SET
          avatar = CASE WHEN avatar IN ('assets/avatar.png', '') THEN ? ELSE avatar END,
          timeline_json = CASE WHEN timeline_json = '[]' THEN ? ELSE timeline_json END,
          testimonials_json = CASE WHEN testimonials_json = '[]' THEN ? ELSE testimonials_json END,
          tech_stack_json = CASE WHEN tech_stack_json = '[]' THEN ? ELSE tech_stack_json END
        WHERE id = 1`,
        args: [
          SEED_PROFILE.avatar,
          JSON.stringify(SEED_PROFILE.timeline),
          JSON.stringify(SEED_PROFILE.testimonials),
          JSON.stringify(SEED_PROFILE.techStack)
        ]
      },
      {
        sql: `UPDATE ghostsec_page SET
          tagline = CASE WHEN tagline = '' OR tagline LIKE '%silent engineering%' THEN ? ELSE tagline END,
          subtitle_es = CASE WHEN subtitle_es = '' THEN ? ELSE subtitle_es END,
          about = CASE WHEN about = '' THEN ? ELSE about END,
          banner = CASE WHEN banner = 'assets/banners/ghostsec.jpg' THEN ? ELSE banner END,
          whatsapp_channel_url = CASE WHEN whatsapp_channel_url = '' THEN ? ELSE whatsapp_channel_url END,
          website_url = CASE WHEN website_url = '' THEN ? ELSE website_url END,
          discord_url = CASE WHEN discord_url = '' THEN ? ELSE discord_url END,
          rules_json = CASE WHEN rules_json = '[]' THEN ? ELSE rules_json END,
          team_json = CASE WHEN team_json = '[]' THEN ? ELSE team_json END,
          changelog_json = CASE WHEN changelog_json = '[]' THEN ? ELSE changelog_json END,
          faqs_json = CASE WHEN faqs_json = '[]' THEN ? ELSE faqs_json END
        WHERE id = 1`,
        args: [
          SEED_GHOSTSEC.tagline,
          SEED_GHOSTSEC.subtitleEs,
          SEED_GHOSTSEC.about,
          SEED_GHOSTSEC.banner,
          SEED_GHOSTSEC.whatsappChannelUrl,
          SEED_GHOSTSEC.websiteUrl,
          SEED_GHOSTSEC.discordUrl,
          JSON.stringify(SEED_GHOSTSEC.rules),
          JSON.stringify(SEED_GHOSTSEC.team),
          JSON.stringify(SEED_GHOSTSEC.changelog),
          JSON.stringify(SEED_GHOSTSEC.faqs)
        ]
      },
      {
        sql: "INSERT OR REPLACE INTO seed_meta (key, applied_at) VALUES (?, ?)",
        args: ["seed_v2_fields", now]
      }
    ],
    "write"
  );
}

export async function seedDefaults(db, { overwrite = false } = {}) {
  const now = new Date().toISOString();
  const mode = overwrite ? "INSERT OR REPLACE" : "INSERT OR IGNORE";

  const batch = [
    {
      sql: `${mode} INTO profile_settings (
        id, site_title, site_description, name, display_names_json, handle,
        avatar, status, discord_user_id, discord_invite, email, bio,
        commissions_label, discord_label, socials_json, timeline_json,
        testimonials_json, tech_stack_json, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        JSON.stringify(SEED_PROFILE.timeline),
        JSON.stringify(SEED_PROFILE.testimonials),
        JSON.stringify(SEED_PROFILE.techStack),
        now
      ]
    },
    {
      sql: `${mode} INTO ghostsec_page (
        id, name, tagline, subtitle_es, description, about, banner, accent_color,
        whatsapp_channel_url, website_url, discord_url, manual_followers,
        show_stats, min_followers_threshold, features_json, rules_json,
        team_json, changelog_json, faqs_json, links_json, gallery_json, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        SEED_GHOSTSEC.name,
        SEED_GHOSTSEC.tagline,
        SEED_GHOSTSEC.subtitleEs,
        SEED_GHOSTSEC.description,
        SEED_GHOSTSEC.about,
        SEED_GHOSTSEC.banner,
        SEED_GHOSTSEC.accentColor,
        SEED_GHOSTSEC.whatsappChannelUrl,
        SEED_GHOSTSEC.websiteUrl,
        SEED_GHOSTSEC.discordUrl,
        SEED_GHOSTSEC.manualFollowers,
        SEED_GHOSTSEC.showStats ? 1 : 0,
        SEED_GHOSTSEC.minFollowersThreshold,
        JSON.stringify(SEED_GHOSTSEC.features),
        JSON.stringify(SEED_GHOSTSEC.rules),
        JSON.stringify(SEED_GHOSTSEC.team),
        JSON.stringify(SEED_GHOSTSEC.changelog),
        JSON.stringify(SEED_GHOSTSEC.faqs),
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
        content_json, tags_json, status, publish_at, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        post.id,
        post.title,
        post.url,
        post.date,
        post.dateLabel,
        post.readTime,
        post.excerpt,
        JSON.stringify(post.content),
        JSON.stringify(post.tags || []),
        post.status || "published",
        post.publishAt || "",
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
    avatar: String(row.avatar || "assets/logo.png"),
    status: String(row.status || "offline"),
    discordUserId: String(row.discord_user_id || ""),
    discordInvite: String(row.discord_invite || ""),
    email: String(row.email || ""),
    bio: String(row.bio || ""),
    commissionsLabel: String(row.commissions_label || "commissions"),
    discordLabel: String(row.discord_label || "discord server"),
    socials: safeJsonParse(row.socials_json, []),
    timeline: safeJsonParse(row.timeline_json, []),
    testimonials: safeJsonParse(row.testimonials_json, []),
    techStack: safeJsonParse(row.tech_stack_json, []),
    updatedAt: String(row.updated_at || "")
  };
}

export function mapGhostSecRow(row) {
  if (!row) return null;
  return {
    name: String(row.name || "GhostSec"),
    tagline: String(row.tagline || ""),
    subtitleEs: String(row.subtitle_es || ""),
    description: String(row.description || ""),
    about: String(row.about || ""),
    banner: String(row.banner || "assets/banners/ghostsec.webp"),
    accentColor: String(row.accent_color || "#dc2626"),
    whatsappChannelUrl: String(row.whatsapp_channel_url || ""),
    websiteUrl: String(row.website_url || ""),
    discordUrl: String(row.discord_url || ""),
    manualFollowers: Number(row.manual_followers || 0),
    showStats: row.show_stats === undefined ? true : Number(row.show_stats) !== 0,
    minFollowersThreshold: Number(row.min_followers_threshold ?? 50),
    features: safeJsonParse(row.features_json, []),
    rules: safeJsonParse(row.rules_json, []),
    team: safeJsonParse(row.team_json, []),
    changelog: safeJsonParse(row.changelog_json, []),
    faqs: safeJsonParse(row.faqs_json, []),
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
    tags: safeJsonParse(row.tags_json, []),
    status: String(row.status || "published"),
    publishAt: String(row.publish_at || ""),
    sortOrder: Number(row.sort_order || 0),
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || "")
  };
}

export function mapGuestbookRow(row) {
  return {
    id: Number(row.id),
    name: String(row.name || ""),
    message: String(row.message || ""),
    website: String(row.website || ""),
    status: String(row.status || "pending"),
    createdAt: String(row.created_at || "")
  };
}

export function mapContactMessageRow(row) {
  return {
    id: Number(row.id),
    name: String(row.name || ""),
    email: String(row.email || ""),
    subject: String(row.subject || ""),
    message: String(row.message || ""),
    isRead: Number(row.is_read || 0) !== 0,
    emailed: Number(row.emailed || 0) !== 0,
    createdAt: String(row.created_at || "")
  };
}
