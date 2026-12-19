import crypto from "node:crypto";
import { logAudit } from "./_lib/audit.js";
import { getTotpState, requireAdmin } from "./_lib/auth.js";
import {
  ensureDatabase,
  mapContactMessageRow,
  mapGhostSecRow,
  mapGuestbookRow,
  mapJournalRow,
  mapProfileRow,
  mapProjectRow
} from "./_lib/db.js";
import { getQuery, handleApiError, readJsonBody, sendJson } from "./_lib/http.js";
import {
  detectImageMime,
  isValidSlug,
  slugify,
  validateGhostSecInput,
  validateJournalInput,
  validateProfileInput,
  validateProjectInput
} from "./_lib/validate.js";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export default async function handler(req, res) {
  const query = getQuery(req);
  const action = String(query.action || "").toLowerCase();

  try {
    const isRead = req.method === "GET";
    const session = await requireAdmin(req, res, { checkCsrf: !isRead });
    if (!session) return;

    const db = await ensureDatabase();

    // ── DASHBOARD SUMMARY ──
    if (action === "summary" && req.method === "GET") {
      const [visitsRes, weekRes, msgRes, gbRes, projRes, journalRes, recentRes, auditRes, statsRes, totp] =
        await Promise.all([
          db.execute("SELECT COALESCE(SUM(visits),0) AS v, COALESCE(SUM(unique_visitors),0) AS u FROM visitor_daily"),
          db.execute("SELECT day, visits, unique_visitors FROM visitor_daily ORDER BY day DESC LIMIT 7"),
          db.execute("SELECT COUNT(*) AS unread FROM contact_messages WHERE is_read = 0"),
          db.execute("SELECT COUNT(*) AS pending FROM guestbook_entries WHERE status = 'pending'"),
          db.execute("SELECT COUNT(*) AS total FROM projects"),
          db.execute("SELECT status, COUNT(*) AS cnt FROM journal_posts GROUP BY status"),
          db.execute("SELECT id, title, date_label, status, updated_at FROM journal_posts ORDER BY updated_at DESC LIMIT 5"),
          db.execute("SELECT COUNT(*) AS total FROM audit_logs"),
          db.execute("SELECT followers, source, fetched_at FROM ghostsec_stats_cache WHERE id = 1"),
          getTotpState(db)
        ]);

      let publishedPosts = 0;
      let draftPosts = 0;
      for (const r of journalRes.rows) {
        if (String(r.status) === "draft") draftPosts += Number(r.cnt || 0);
        else publishedPosts += Number(r.cnt || 0);
      }

      const vRow = visitsRes.rows[0] || {};
      const stRow = statsRes.rows[0] || {};

      return sendJson(res, 200, {
        visitors: {
          total: Number(vRow.v || 0),
          unique: Number(vRow.u || 0),
          recentDays: weekRes.rows.map((r) => ({
            day: String(r.day),
            visits: Number(r.visits || 0),
            unique: Number(r.unique_visitors || 0)
          }))
        },
        unreadMessages: Number((msgRes.rows[0] || {}).unread || 0),
        pendingGuestbook: Number((gbRes.rows[0] || {}).pending || 0),
        projectCount: Number((projRes.rows[0] || {}).total || 0),
        journalCount: { published: publishedPosts, draft: draftPosts },
        recentPosts: recentRes.rows.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          dateLabel: String(r.date_label || ""),
          status: String(r.status || "published"),
          updatedAt: String(r.updated_at || "")
        })),
        auditCount: Number((auditRes.rows[0] || {}).total || 0),
        totpEnabled: totp.enabled,
        blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
        resendConfigured: Boolean(process.env.RESEND_API_KEY),
        ghostsecStats: {
          followers: stRow.followers !== undefined && stRow.followers !== null ? Number(stRow.followers) : null,
          source: String(stRow.source || ""),
          updatedAt: stRow.fetched_at ? new Date(Number(stRow.fetched_at)).toISOString() : null
        }
      });
    }

    // ── CONTACT MESSAGES ──
    if (action === "messages") {
      if (req.method === "GET") {
        const resMsgs = await db.execute(
          "SELECT id, name, email, subject, message, is_read, emailed, created_at FROM contact_messages ORDER BY id DESC LIMIT 100"
        );
        return sendJson(res, 200, { messages: resMsgs.rows.map(mapContactMessageRow) });
      }
      if (req.method === "PUT") {
        const body = await readJsonBody(req, 4096);
        const id = Number(query.id || body.id);
        if (!Number.isInteger(id) || id <= 0) return sendJson(res, 400, { error: "ID pesan tidak valid." });
        const isRead = body.isRead !== undefined ? (body.isRead ? 1 : 0) : body.status === "unread" ? 0 : 1;
        await db.execute({ sql: "UPDATE contact_messages SET is_read = ? WHERE id = ?", args: [isRead, id] });
        await logAudit(db, { action: isRead ? "message_read" : "message_unread", entity: "contact_message", entityId: String(id) });
        return sendJson(res, 200, { ok: true, id, isRead: Boolean(isRead) });
      }
      if (req.method === "DELETE") {
        const body = query.id ? {} : await readJsonBody(req, 4096);
        const id = Number(query.id || body.id);
        if (!Number.isInteger(id) || id <= 0) return sendJson(res, 400, { error: "ID pesan tidak valid." });
        await db.execute({ sql: "DELETE FROM contact_messages WHERE id = ?", args: [id] });
        await logAudit(db, { action: "delete", entity: "contact_message", entityId: String(id) });
        return sendJson(res, 200, { deleted: true, id });
      }
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    // ── AUDIT LOG ──
    if (action === "audit" && req.method === "GET") {
      const resLogs = await db.execute(
        "SELECT id, action, entity, entity_id, details, created_at FROM audit_logs ORDER BY id DESC LIMIT 120"
      );
      return sendJson(res, 200, {
        logs: resLogs.rows.map((r) => ({
          id: Number(r.id),
          action: String(r.action),
          entity: String(r.entity),
          entityId: String(r.entity_id || ""),
          details: String(r.details || ""),
          createdAt: String(r.created_at || "")
        }))
      });
    }

    // ── BACKUP EXPORT (no secrets!) ──
    if (action === "export" && req.method === "GET") {
      const [profileRes, ghostRes, projectsRes, journalRes, gbRes] = await Promise.all([
        db.execute("SELECT * FROM profile_settings WHERE id = 1"),
        db.execute("SELECT * FROM ghostsec_page WHERE id = 1"),
        db.execute("SELECT * FROM projects ORDER BY sort_order ASC, created_at ASC"),
        db.execute("SELECT * FROM journal_posts ORDER BY sort_order ASC, date DESC"),
          db.execute("SELECT id, name, message, website, status, created_at FROM guestbook_entries ORDER BY id DESC")
      ]);
      await logAudit(db, { action: "export", entity: "backup", details: "Ekspor JSON backup" });
      return sendJson(
        res,
        200,
        {
          version: 2,
          exportedAt: new Date().toISOString(),
          profile: mapProfileRow(profileRes.rows[0]),
          ghostsec: mapGhostSecRow(ghostRes.rows[0]),
          projects: projectsRes.rows.map(mapProjectRow),
          journal: journalRes.rows.map(mapJournalRow),
          guestbook: gbRes.rows.map(mapGuestbookRow)
        },
        { "Content-Disposition": 'attachment; filename="pallxxx-backup.json"' }
      );
    }

    // ── BACKUP IMPORT ──
    if (action === "import" && req.method === "POST") {
      const body = await readJsonBody(req, 512 * 1024);
      const now = new Date().toISOString();
      const imported = { profile: false, ghostsec: false, projects: 0, journal: 0 };

      if (body.profile && typeof body.profile === "object") {
        const check = validateProfileInput(body.profile);
        if (!check.ok) return sendJson(res, 400, { error: `Profil invalid: ${check.error}` });
        const d = check.data;
        await db.execute({
          sql: `INSERT OR REPLACE INTO profile_settings (
            id, site_title, site_description, name, display_names_json, handle,
            avatar, status, discord_user_id, discord_invite, email, bio,
            commissions_label, discord_label, socials_json, timeline_json,
            testimonials_json, tech_stack_json, updated_at
          ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            d.siteTitle, d.siteDescription, d.name, JSON.stringify(d.displayNames), d.handle,
            d.avatar, d.status, d.discordUserId, d.discordInvite, d.email, d.bio,
            d.commissionsLabel, d.discordLabel, JSON.stringify(d.socials),
            JSON.stringify(d.timeline), JSON.stringify(d.testimonials), JSON.stringify(d.techStack), now
          ]
        });
        imported.profile = true;
      }

      if (body.ghostsec && typeof body.ghostsec === "object") {
        const check = validateGhostSecInput(body.ghostsec);
        if (!check.ok) return sendJson(res, 400, { error: `GhostSec invalid: ${check.error}` });
        const d = check.data;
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
            JSON.stringify(d.features), JSON.stringify(d.rules), JSON.stringify(d.team),
            JSON.stringify(d.changelog), JSON.stringify(d.faqs), JSON.stringify(d.links),
            JSON.stringify(d.gallery), now
          ]
        });
        imported.ghostsec = true;
      }

      if (Array.isArray(body.projects)) {
        for (let i = 0; i < Math.min(body.projects.length, 50); i++) {
          const check = validateProjectInput(body.projects[i], { isUpdate: true });
          if (!check.ok) return sendJson(res, 400, { error: `Proyek #${i + 1}: ${check.error}` });
          const d = check.data;
          await db.execute({
            sql: `INSERT OR REPLACE INTO projects (
              id, title, url, source_url, date, metric, metric_label, image,
              description, stats_json, more_stats_json, tags_json, sort_order,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              d.id, d.title, d.url, d.sourceUrl, d.date, d.metric, d.metricLabel, d.image,
              d.description, JSON.stringify(d.stats), JSON.stringify(d.moreStats),
              JSON.stringify(d.tags), Number.isFinite(d.sortOrder) ? d.sortOrder : i + 1,
              now, now
            ]
          });
          imported.projects++;
        }
      }

      if (Array.isArray(body.journal)) {
        for (let i = 0; i < Math.min(body.journal.length, 100); i++) {
          const check = validateJournalInput(body.journal[i], { isUpdate: true });
          if (!check.ok) return sendJson(res, 400, { error: `Artikel #${i + 1}: ${check.error}` });
          const d = check.data;
          await db.execute({
            sql: `INSERT OR REPLACE INTO journal_posts (
              id, title, url, date, date_label, read_time, excerpt,
              content_json, tags_json, status, publish_at, sort_order, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              d.id, d.title, d.url, d.date, d.dateLabel, d.readTime, d.excerpt,
              JSON.stringify(d.content), JSON.stringify(d.tags), d.status, d.publishAt,
              Number.isFinite(d.sortOrder) ? d.sortOrder : i + 1, now, now
            ]
          });
          imported.journal++;
        }
      }

      await logAudit(db, {
        action: "import",
        entity: "backup",
        details: `profile=${imported.profile}, ghostsec=${imported.ghostsec}, projects=${imported.projects}, journal=${imported.journal}`
      });

      return sendJson(res, 200, { ok: true, imported });
    }

    // ── DRAG & DROP REORDER ──
    if (action === "reorder" && req.method === "POST") {
      const body = await readJsonBody(req, 16 * 1024);
      const type = String(body.type || "");
      const ids = Array.isArray(body.ids) ? body.ids.map((x) => slugify(x)).filter(isValidSlug) : [];
      if ((type !== "projects" && type !== "journal") || !ids.length) {
        return sendJson(res, 400, { error: "Parameter type/ids tidak valid." });
      }
      const table = type === "projects" ? "projects" : "journal_posts";
      for (let i = 0; i < ids.length; i++) {
        await db.execute({
          sql: `UPDATE ${table} SET sort_order = ? WHERE id = ?`,
          args: [i + 1, ids[i]]
        });
      }
      await logAudit(db, {
        action: "reorder",
        entity: type,
        details: `${ids.length} item diurutkan ulang`
      });
      return sendJson(res, 200, { ok: true, type, count: ids.length });
    }

    // ── IMAGE UPLOAD (Vercel Blob + magic-byte validation) ──
    if (action === "upload" && req.method === "POST") {
      const body = await readJsonBody(req, 3.2 * 1024 * 1024);
      const rawData = typeof body.data === "string" ? body.data : "";
      if (!rawData) return sendJson(res, 400, { error: "Data gambar kosong." });

      const base64Part = rawData.includes(",") ? rawData.split(",").pop() : rawData;
      const buf = Buffer.from(base64Part, "base64");
      if (!buf.length || buf.length > MAX_UPLOAD_BYTES) {
        return sendJson(res, 400, { error: "Ukuran gambar maksimal 2 MB." });
      }

      const detected = detectImageMime(buf);
      if (!detected) {
        return sendJson(res, 400, { error: "Format file tidak valid. Hanya PNG, JPEG, atau WebP." });
      }

      const token = process.env.BLOB_READ_WRITE_TOKEN;
      if (!token) {
        return sendJson(res, 501, {
          error: "BLOB_READ_WRITE_TOKEN belum diatur di Vercel. Tambahkan token Vercel Blob atau tempel URL gambar secara manual."
        });
      }

      const cleanName = slugify(String(body.filename || "image").replace(/\.[^.]+$/, "")) || "image";
      const blobPath = `uploads/${cleanName}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${detected.ext}`;

      const uploadRes = await fetch(`https://blob.vercel-storage.com/${encodeURIComponent(blobPath)}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": detected.mime,
          "x-api-version": "7",
          "x-content-type": detected.mime
        },
        body: buf
      });

      if (!uploadRes.ok) {
        return sendJson(res, 502, { error: "Gagal mengunggah ke Vercel Blob. Periksa token BLOB_READ_WRITE_TOKEN." });
      }

      const uploaded = await uploadRes.json();
      await logAudit(db, {
        action: "upload",
        entity: "media",
        details: `${blobPath} (${detected.mime}, ${buf.length}B)`
      });

      return sendJson(res, 201, {
        url: uploaded.url,
        mime: detected.mime,
        size: buf.length
      });
    }

    return sendJson(res, 400, { error: "Action admin tidak dikenal." });
  } catch (err) {
    return handleApiError(res, err);
  }
}
