(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const state = {
    csrfToken: "",
    activeTab: "dashboard",
    totpEnabled: false,
    totpSetup: null,
    summary: null,
    projects: [],
    journal: [],
    ghostsec: null,
    profile: null,
    messages: [],
    guestbook: [],
    audit: [],
    dragType: null,
    dragId: null
  };

  let toastTimer = null;
  function toast(msg, kind = "success") {
    const el = $("#admin-toast");
    if (!el) return;
    el.textContent = msg;
    el.className = `toast ${kind === "error" ? "is-error" : "is-success"}`;
    el.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { el.hidden = true; }, 3400);
  }

  async function api(url, { method = "GET", body, raw = false } = {}) {
    const headers = { Accept: "application/json" };
    if (method !== "GET" && state.csrfToken) headers["X-CSRF-Token"] = state.csrfToken;
    let payload;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(url, { method, headers, body: payload, credentials: "same-origin" });
    if (raw) return res;
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json.error || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = json;
      throw err;
    }
    return json;
  }

  /* ---------- client-side image compression ---------- */
  async function compressImage(file, maxWidth = 1400, quality = 0.82) {
    if (!file || !/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      throw new Error("Pilih file PNG, JPEG, atau WebP.");
    }
    if (file.size > 12 * 1024 * 1024) throw new Error("Ukuran asli maksimal 12 MB.");
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, w, h);
    let dataUrl = canvas.toDataURL("image/webp", quality);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    return dataUrl;
  }

  async function handleImageUpload(file, targetInput) {
    try {
      toast("Mengompres & mengunggah gambar…");
      const dataUrl = await compressImage(file);
      const res = await api("/api/admin/upload", {
        method: "POST",
        body: { filename: file.name, data: dataUrl }
      });
      if (targetInput) targetInput.value = res.url;
      toast(`Upload sukses (${Math.round((res.size || 0) / 1024)} KB)`);
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function safeJsonParse(raw, fallback, label) {
    const s = String(raw || "").trim();
    if (!s) return fallback;
    try {
      return JSON.parse(s);
    } catch {
      throw new Error(`Format JSON pada "${label}" tidak valid.`);
    }
  }

  /* ---------- auth & boot ---------- */
  function showLogin(opts = {}) {
    $("#login-view").hidden = false;
    $("#dashboard-view").hidden = true;
    const warn = $("#setup-warning");
    if (warn) {
      if (opts.warning) { warn.textContent = opts.warning; warn.hidden = false; }
      else warn.hidden = true;
    }
    const totpField = $("#totp-field");
    if (totpField) totpField.hidden = !opts.totpRequired;
  }

  function showDashboard() {
    $("#login-view").hidden = true;
    $("#dashboard-view").hidden = false;
    switchTab(state.activeTab);
    loadAllData();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    $$(".dash-tab").forEach((btn) => {
      const act = btn.dataset.adminTab === tab;
      btn.classList.toggle("active", act);
      if (act) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    $$(".dash-panel").forEach((panel) => {
      panel.hidden = panel.id !== `panel-${tab}`;
    });
  }

  async function loadAdminVersion() {
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      if (!res.ok) return;
      const info = await res.json();
      const ver = String(info.version || "2.1.0").replace(/\.0$/, "");
      const commit = String(info.commit || "local").slice(0, 7);
      const env = String(info.env || "");
      const tag = commit !== "local" ? commit : ver;
      const el = $("#admin-version");
      if (el) {
        const parts = [`v${ver}`, commit];
        if (env) parts.push(env);
        el.textContent = parts.join(" · ");
        if (info.deployedAt) el.title = `Deploy: ${info.deployedAt}`;
      }
      ["#login-logo", "#dash-logo"].forEach((sel) => {
        const img = $(sel);
        if (img && (img.getAttribute("src") || "").includes("logo.png")) {
          img.src = `/assets/logo.png?v=${encodeURIComponent(tag)}`;
        }
      });
    } catch {
      /* offline or local static mode */
    }
  }

  async function boot() {
    ["#login-logo", "#dash-logo"].forEach((sel) => {
      const el = $(sel);
      if (el) {
        el.addEventListener("error", function onErr() {
          el.removeEventListener("error", onErr);
          el.src = "/assets/icon.png?v=2.1";
        });
      }
    });
    loadAdminVersion();

    try {
      const session = await api("/api/auth/session");
      state.csrfToken = session.csrfToken || "";
      state.totpEnabled = Boolean(session.totpEnabled);
      if (session.authenticated) {
        showDashboard();
      } else {
        showLogin({
          warning: !session.configured ? session.error : "",
          totpRequired: Boolean(session.totpRequired)
        });
      }
    } catch (err) {
      showLogin({ warning: `Gagal menghubungi API: ${err.message}` });
    }
  }

  async function loadAllData() {
    await Promise.all([
      loadSummary(),
      loadProjects(),
      loadJournal(),
      loadGhostSec(),
      loadProfile(),
      loadInbox(),
      loadAudit()
    ]);
  }

  async function loadSummary() {
    try {
      state.summary = await api("/api/admin/summary");
      state.totpEnabled = Boolean(state.summary.totpEnabled);
      renderSummary();
      renderSecurity();
    } catch (err) {
      if (err.status === 401) showLogin();
    }
  }

  async function loadProjects() {
    const res = await api("/api/projects");
    state.projects = Array.isArray(res.projects) ? res.projects : [];
    renderProjectsList();
  }

  async function loadJournal() {
    const res = await api("/api/journal?all=1");
    state.journal = Array.isArray(res.posts) ? res.posts : [];
    renderJournalList();
  }

  async function loadGhostSec() {
    const res = await api("/api/ghostsec");
    state.ghostsec = res.ghostsec || {};
    renderGhostSecForm();
  }

  async function loadProfile() {
    const res = await api("/api/profile");
    state.profile = res.profile || {};
    renderProfileForm();
  }

  async function loadInbox() {
    const [mRes, gRes] = await Promise.all([
      api("/api/admin/messages"),
      api("/api/guestbook?all=1")
    ]);
    state.messages = Array.isArray(mRes.messages) ? mRes.messages : [];
    state.guestbook = Array.isArray(gRes.entries) ? gRes.entries : [];
    renderInbox();
  }

  async function loadAudit() {
    const res = await api("/api/admin/audit");
    state.audit = Array.isArray(res.logs) ? res.logs : [];
    renderSecurity();
  }

  /* ---------- renderers ---------- */
  function renderSummary() {
    const host = $("#dashboard-summary");
    if (!host || !state.summary) return;
    const s = state.summary;
    const days = (s.visitors && s.visitors.recentDays) || [];
    const maxV = Math.max(1, ...days.map((d) => d.visits || 0));

    host.innerHTML =
      `<div class="summary-grid">` +
      `<div class="kpi-card"><span>Total Kunjungan</span><strong>${esc(s.visitors.total)}</strong><small>${esc(s.visitors.unique)} unik (tanpa IP mentah)</small></div>` +
      `<div class="kpi-card"><span>Pesan Belum Dibaca</span><strong>${esc(s.unreadMessages)}</strong><small>Form kontak masuk</small></div>` +
      `<div class="kpi-card"><span>Moderasi Buku Tamu</span><strong>${esc(s.pendingGuestbook)}</strong><small>Menunggu persetujuan</small></div>` +
      `<div class="kpi-card"><span>Proyek &amp; Artikel</span><strong>${esc(s.projectCount)} / ${esc(s.journalCount.published)}</strong><small>${esc(s.journalCount.draft)} draft tersimpan</small></div>` +
      `<div class="kpi-card"><span>Pengikut WA GhostSec</span><strong>${s.ghostsecStats.followers !== null ? esc(s.ghostsecStats.followers) : "—"}</strong><small>${esc(s.ghostsecStats.source || "belum diambil")}</small></div>` +
      `<div class="kpi-card"><span>Status Keamanan</span><strong>${s.totpEnabled ? "2FA ON" : "1FA"}</strong><small>${esc(s.auditCount)} log · Blob: ${s.blobConfigured ? "ON" : "OFF"} · Email: ${s.resendConfigured ? "ON" : "OFF"}</small></div>` +
      `</div>` +
      `<div class="field-grid-2">` +
      `<div class="admin-section-card"><h3>Kunjungan 7 Hari Terakhir</h3>` +
      (days.length
        ? `<div class="mini-bars">${days.map((d) => `<div class="mini-bar-row"><span>${esc(d.day)}</span><div class="mini-bar-track"><div class="mini-bar-fill" style="width:${Math.round(((d.visits || 0) / maxV) * 100)}%"></div></div><span>${esc(d.visits)} (${esc(d.unique)})</span></div>`).join("")}</div>`
        : `<p class="muted">Belum ada data kunjungan.</p>`) +
      `</div>` +
      `<div class="admin-section-card"><h3>Artikel Terbaru</h3>` +
      (s.recentPosts && s.recentPosts.length
        ? `<ul style="margin:0;padding-left:18px;font-size:13px">${s.recentPosts.map((p) => `<li style="margin-bottom:6px">${esc(p.title)} <span class="status-pill is-${esc(p.status)}">${esc(p.status)}</span></li>`).join("")}</ul>`
        : `<p class="muted">Belum ada artikel.</p>`) +
      `</div></div>`;
  }

  function renderProjectsList() {
    const host = $("#projects-list");
    if (!host) return;
    if (!state.projects.length) {
      host.innerHTML = `<p class="muted">Belum ada proyek. Klik "+ Tambah Proyek".</p>`;
      return;
    }
    host.innerHTML = state.projects
      .map(
        (p) =>
          `<article class="item-card glass drag-card" draggable="true" data-drag-type="projects" data-drag-id="${esc(p.id)}">` +
          `<div class="item-meta"><span class="status-pill">☰ #${esc(p.sortOrder)}</span><span class="muted">${esc(p.date || "")}</span></div>` +
          `<h3>${esc(p.title)}</h3>` +
          `<p>${esc((p.description || "").slice(0, 120))}${(p.description || "").length > 120 ? "…" : ""}</p>` +
          `<div class="item-actions">` +
          `<button type="button" class="btn btn-ghost btn-sm" data-edit-project="${esc(p.id)}">Edit</button>` +
          `<button type="button" class="btn btn-danger-ghost btn-sm" data-delete-project="${esc(p.id)}">Hapus</button>` +
          `</div></article>`
      )
      .join("");
  }

  function renderJournalList() {
    const host = $("#journal-list");
    if (!host) return;
    if (!state.journal.length) {
      host.innerHTML = `<p class="muted">Belum ada artikel journal.</p>`;
      return;
    }
    host.innerHTML = state.journal
      .map(
        (p) =>
          `<article class="item-card glass drag-card" draggable="true" data-drag-type="journal" data-drag-id="${esc(p.id)}">` +
          `<div class="item-meta"><span class="status-pill is-${esc(p.status || "published")}">☰ ${esc(p.status || "published")}</span><span class="muted">${esc(p.date || "")}${p.publishAt ? " · jadwal: " + esc(p.publishAt.slice(0, 16)) : ""}</span></div>` +
          `<h3>${esc(p.title)}</h3>` +
          `<p>${esc((p.excerpt || "").slice(0, 120))}</p>` +
          `<div class="item-actions">` +
          `<button type="button" class="btn btn-ghost btn-sm" data-edit-journal="${esc(p.id)}">Edit</button>` +
          `<button type="button" class="btn btn-danger-ghost btn-sm" data-delete-journal="${esc(p.id)}">Hapus</button>` +
          `</div></article>`
      )
      .join("");
  }

  function renderGhostSecForm() {
    const form = $("#ghostsec-form");
    if (!form || !state.ghostsec) return;
    const g = state.ghostsec;
    form.innerHTML =
      `<div class="field-grid-2">` +
      `<div class="field"><label for="gs-name">Nama</label><input id="gs-name" value="${esc(g.name || "GhostSec")}"></div>` +
      `<div class="field"><label for="gs-accent">Warna Aksen (#hex)</label><input id="gs-accent" value="${esc(g.accentColor || "#dc2626")}"></div>` +
      `</div>` +
      `<div class="field-grid-2">` +
      `<div class="field"><label for="gs-tagline">Tagline Utama (ID)</label><input id="gs-tagline" value="${esc(g.tagline || "")}"></div>` +
      `<div class="field"><label for="gs-sub-es">Subtitle Bahasa Spanyol</label><input id="gs-sub-es" value="${esc(g.subtitleEs || "")}"></div>` +
      `</div>` +
      `<div class="field"><label for="gs-banner">Banner URL / Path</label><input id="gs-banner" value="${esc(g.banner || "")}">` +
      `<div class="upload-row"><input type="file" id="gs-banner-file" accept="image/png,image/jpeg,image/webp"><small class="muted">Upload &amp; auto-kompres ke Vercel Blob</small></div></div>` +
      `<div class="field"><label for="gs-desc">Deskripsi Utama</label><textarea id="gs-desc" rows="3">${esc(g.description || "")}</textarea></div>` +
      `<div class="field"><label for="gs-about">Tentang GhostSec</label><textarea id="gs-about" rows="3">${esc(g.about || "")}</textarea></div>` +
      `<div class="field-grid-3">` +
      `<div class="field"><label for="gs-wa">URL Saluran WhatsApp</label><input id="gs-wa" value="${esc(g.whatsappChannelUrl || "")}"></div>` +
      `<div class="field"><label for="gs-web">URL Website</label><input id="gs-web" value="${esc(g.websiteUrl || "")}"></div>` +
      `<div class="field"><label for="gs-dc">URL Discord</label><input id="gs-dc" value="${esc(g.discordUrl || "")}"></div>` +
      `</div>` +
      `<div class="field-grid-3">` +
      `<div class="field"><label for="gs-manual">Followers Manual (Fallback)</label><input id="gs-manual" type="number" min="0" value="${esc(g.manualFollowers || 0)}"></div>` +
      `<div class="field"><label for="gs-min">Ambang Minimum Tampil (≥ 50 disarankan)</label><input id="gs-min" type="number" min="0" value="${esc(g.minFollowersThreshold ?? 50)}"></div>` +
      `<div class="field"><label style="display:flex;align-items:center;gap:8px;margin-top:24px"><input id="gs-show-stats" type="checkbox"${g.showStats !== false ? " checked" : ""}> Tampilkan kartu statistik WA</label></div>` +
      `</div>` +
      `<div class="field"><label for="gs-features">Fitur &amp; Layanan (JSON Array: {title,text,icon})</label><textarea id="gs-features" rows="5">${esc(JSON.stringify(g.features || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="gs-rules">Aturan Komunitas (1 aturan per baris)</label><textarea id="gs-rules" rows="4">${esc((g.rules || []).join("\n"))}</textarea></div>` +
      `<div class="field"><label for="gs-team">Tim (JSON Array: {name,role,bio})</label><textarea id="gs-team" rows="4">${esc(JSON.stringify(g.team || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="gs-changelog">Changelog / Pengumuman (JSON Array: {date,title,text})</label><textarea id="gs-changelog" rows="4">${esc(JSON.stringify(g.changelog || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="gs-faqs">FAQ (JSON Array: {q,a})</label><textarea id="gs-faqs" rows="5">${esc(JSON.stringify(g.faqs || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="gs-links">Link Tambahan (JSON Array: {label,url,kind})</label><textarea id="gs-links" rows="4">${esc(JSON.stringify(g.links || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="gs-gallery">Galeri (JSON Array: {image,caption})</label><textarea id="gs-gallery" rows="4">${esc(JSON.stringify(g.gallery || [], null, 2))}</textarea></div>` +
      `<div class="form-actions"><button type="submit" class="btn btn-primary">Simpan GhostSec</button></div>`;
  }

  function renderProfileForm() {
    const form = $("#profile-form");
    if (!form || !state.profile) return;
    const p = state.profile;
    form.innerHTML =
      `<div class="field-grid-2">` +
      `<div class="field"><label for="pf-names">Nama Rotasi (pisahkan koma)</label><input id="pf-names" value="${esc((p.displayNames || []).join(", "))}"></div>` +
      `<div class="field"><label for="pf-email">Email</label><input id="pf-email" type="email" value="${esc(p.email || "")}"></div>` +
      `</div>` +
      `<div class="field-grid-2">` +
      `<div class="field"><label for="pf-title">Judul Situs (Title)</label><input id="pf-title" value="${esc(p.siteTitle || "PallxXx · sipall")}"></div>` +
      `<div class="field"><label for="pf-site-desc">Meta Deskripsi</label><input id="pf-site-desc" value="${esc(p.siteDescription || "")}"></div>` +
      `</div>` +
      `<div class="field"><label for="pf-bio">Bio</label><textarea id="pf-bio" rows="2">${esc(p.bio || "")}</textarea></div>` +
      `<div class="field-grid-3">` +
      `<div class="field"><label for="pf-dc-user">Nama Utama</label><input id="pf-dc-user" value="${esc(p.name || "sipall")}"></div>` +
      `<div class="field"><label for="pf-dc-handle">Discord Handle</label><input id="pf-dc-handle" value="${esc(p.handle || "@vallxyc")}"></div>` +
      `<div class="field"><label for="pf-dc-id">Discord User ID</label><input id="pf-dc-id" value="${esc(p.discordUserId || "")}"></div>` +
      `</div>` +
      `<div class="field"><label for="pf-dc-invite">Discord Server Invite URL</label><input id="pf-dc-invite" value="${esc(p.discordInvite || "")}"></div>` +
      `<div class="field"><label for="pf-socials">Socials (JSON Array)</label><textarea id="pf-socials" rows="4">${esc(JSON.stringify(p.socials || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="pf-tech">Tech Stack (JSON Array: {name,icon})</label><textarea id="pf-tech" rows="4">${esc(JSON.stringify(p.techStack || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="pf-timeline">Timeline (JSON Array: {year,title,text})</label><textarea id="pf-timeline" rows="4">${esc(JSON.stringify(p.timeline || [], null, 2))}</textarea></div>` +
      `<div class="field"><label for="pf-testi">Testimoni (JSON Array: {name,role,quote})</label><textarea id="pf-testi" rows="4">${esc(JSON.stringify(p.testimonials || [], null, 2))}</textarea></div>` +
      `<div class="form-actions"><button type="submit" class="btn btn-primary">Simpan Profil</button></div>`;
  }

  function renderInbox() {
    const host = $("#inbox-content");
    if (!host) return;
    const msgsHtml = state.messages.length
      ? state.messages
          .map(
            (m) =>
              `<div class="inbox-item">` +
              `<div class="inbox-head"><div><strong>${esc(m.name)}</strong> &lt;${esc(m.email)}&gt; — <em>${esc(m.subject)}</em></div>` +
              `<span class="status-pill is-${m.isRead ? "approved" : "unread"}">${m.isRead ? "dibaca" : "baru"}${m.emailed ? " · emailed" : ""}</span></div>` +
              `<p style="margin:6px 0;font-size:13.5px;white-space:pre-wrap">${esc(m.message)}</p>` +
              `<small class="muted">${esc(m.createdAt.slice(0, 19).replace("T", " "))}</small>` +
              `<div class="inbox-actions">` +
              `<button type="button" class="btn btn-ghost btn-sm" data-msg-status="${esc(m.id)}" data-status="read">Tandai Dibaca</button>` +
              `<button type="button" class="btn btn-ghost btn-sm" data-msg-status="${esc(m.id)}" data-status="unread">Belum Dibaca</button>` +
              `<button type="button" class="btn btn-danger-ghost btn-sm" data-msg-del="${esc(m.id)}">Hapus</button>` +
              `</div></div>`
          )
          .join("")
      : `<p class="muted">Belum ada pesan kontak.</p>`;

    const gbHtml = state.guestbook.length
      ? state.guestbook
          .map(
            (g) =>
              `<div class="inbox-item">` +
              `<div class="inbox-head"><strong>${esc(g.name)}</strong><span class="status-pill is-${esc(g.status)}">${esc(g.status)}</span></div>` +
              `<p style="margin:6px 0;font-size:13.5px">${esc(g.message)}</p>` +
              `<small class="muted">${esc(g.createdAt.slice(0, 19).replace("T", " "))}</small>` +
              `<div class="inbox-actions">` +
              `<button type="button" class="btn btn-primary btn-sm" data-gb-status="${esc(g.id)}" data-status="approved">Setujui</button>` +
              `<button type="button" class="btn btn-ghost btn-sm" data-gb-status="${esc(g.id)}" data-status="rejected">Tolak</button>` +
              `<button type="button" class="btn btn-danger-ghost btn-sm" data-gb-del="${esc(g.id)}">Hapus</button>` +
              `</div></div>`
          )
          .join("")
      : `<p class="muted">Belum ada entri buku tamu.</p>`;

    host.innerHTML =
      `<div class="admin-section-card"><h3>Pesan Kontak (${state.messages.length})</h3>${msgsHtml}</div>` +
      `<div class="admin-section-card"><h3>Moderasi Buku Tamu (${state.guestbook.length})</h3>${gbHtml}</div>`;
  }

  function renderSecurity() {
    const host = $("#security-content");
    if (!host) return;
    const setupBox = state.totpSetup
      ? `<div class="totp-secret-box" style="margin:10px 0"><strong>Secret Base32:</strong> ${esc(state.totpSetup.secret)}<br><strong>URI:</strong> ${esc(state.totpSetup.otpauthUri)}</div>` +
        `<div class="upload-row"><input id="totp-enable-code" placeholder="Kode 6 digit dari Authenticator" maxlength="6" style="max-width:220px"><button type="button" class="btn btn-primary btn-sm" id="totp-enable-btn">Verifikasi &amp; Aktifkan 2FA</button></div>`
      : "";

    const auditRows = state.audit.length
      ? state.audit
          .map(
            (l) =>
              `<tr><td>${esc((l.createdAt || "").slice(0, 19).replace("T", " "))}</td><td><code>${esc(l.action)}</code></td><td>${esc(l.entity)}</td><td>${esc(l.entityId)}</td><td>${esc(l.details)}</td></tr>`
          )
          .join("")
      : `<tr><td colspan="5" class="muted">Belum ada log aktivitas.</td></tr>`;

    host.innerHTML =
      `<div class="admin-section-card"><h3>2FA TOTP (Authenticator App)</h3>` +
      `<p class="muted">Status saat ini: <span class="status-pill is-${state.totpEnabled ? "approved" : "pending"}">${state.totpEnabled ? "AKTIF" : "NONAKTIF"}</span></p>` +
      (!state.totpEnabled
        ? `<button type="button" class="btn btn-primary btn-sm" id="totp-setup-btn">Setup 2FA Baru</button>${setupBox}`
        : `<div class="upload-row"><input type="password" id="totp-disable-pw" placeholder="Password admin untuk menonaktifkan 2FA" style="max-width:280px"><button type="button" class="btn btn-danger-ghost btn-sm" id="totp-disable-btn">Nonaktifkan 2FA</button></div>`) +
      `</div>` +
      `<div class="admin-section-card"><h3>Sesi &amp; Backup Data</h3>` +
      `<div class="upload-row">` +
      `<button type="button" class="btn btn-ghost btn-sm" id="export-backup-btn">⬇ Ekspor JSON Backup</button>` +
      `<label class="btn btn-ghost btn-sm" style="cursor:pointer">⬆ Impor JSON Backup<input type="file" id="import-backup-file" accept="application/json" hidden></label>` +
      `<button type="button" class="btn btn-danger-ghost btn-sm" id="logout-all-btn">Cabut Semua Sesi Admin</button>` +
      `</div></div>` +
      `<div class="admin-section-card"><h3>Audit Log (${state.audit.length})</h3>` +
      `<div class="audit-table-wrap"><table class="audit-table"><thead><tr><th>Waktu</th><th>Aksi</th><th>Entitas</th><th>ID</th><th>Detail</th></tr></thead><tbody>${auditRows}</tbody></table></div></div>`;
  }

  /* ---------- modals: project & journal editor ---------- */
  function openProjectModal(proj = null) {
    const isEdit = Boolean(proj);
    const p = proj || { id: "", title: "", url: "", sourceUrl: "", date: "2026", metric: "", metricLabel: "", image: "", description: "", tags: [], stats: [], moreStats: [], sortOrder: state.projects.length + 1 };
    $("#editor-modal-root").innerHTML =
      `<div class="modal-backdrop"><div class="modal-card glass" role="dialog" aria-modal="true">` +
      `<div class="modal-head"><h3>${isEdit ? "Edit Proyek" : "Tambah Proyek"}</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>Tutup</button></div>` +
      `<form id="project-editor-form" data-orig-id="${esc(isEdit ? p.id : "")}" class="form-stack">` +
      `<div class="field-grid-2"><div class="field"><label>Judul</label><input name="title" value="${esc(p.title)}" required></div>` +
      `<div class="field"><label>ID / Slug</label><input name="id" value="${esc(p.id)}" placeholder="otomatis dari judul"></div></div>` +
      `<div class="field-grid-2"><div class="field"><label>URL Proyek</label><input name="url" value="${esc(p.url || "")}"></div>` +
      `<div class="field"><label>URL Source Code</label><input name="sourceUrl" value="${esc(p.sourceUrl || "")}"></div></div>` +
      `<div class="field-grid-3"><div class="field"><label>Tahun/Tanggal</label><input name="date" value="${esc(p.date || "2026")}"></div>` +
      `<div class="field"><label>Metric</label><input name="metric" value="${esc(p.metric || "")}"></div>` +
      `<div class="field"><label>Label Metric</label><input name="metricLabel" value="${esc(p.metricLabel || "")}"></div></div>` +
      `<div class="field"><label>Gambar Banner</label><input name="image" id="pe-image" value="${esc(p.image || "")}">` +
      `<div class="upload-row"><input type="file" id="pe-image-file" accept="image/png,image/jpeg,image/webp"><small class="muted">Upload &amp; kompres otomatis</small></div></div>` +
      `<div class="field"><label>Deskripsi</label><textarea name="description" rows="3">${esc(p.description || "")}</textarea></div>` +
      `<div class="field"><label>Tags (pisahkan koma, mis: web, tools, bot, typescript)</label><input name="tags" value="${esc((p.tags || []).join(", "))}"></div>` +
      `<div class="field"><label>Stats (JSON Array: {value,label})</label><textarea name="stats" rows="3">${esc(JSON.stringify(p.stats || [], null, 2))}</textarea></div>` +
      `<div class="form-actions"><button type="submit" class="btn btn-primary">Simpan Proyek</button></div>` +
      `</form></div></div>`;
  }

  function openJournalModal(post = null) {
    const isEdit = Boolean(post);
    const p = post || { id: "", title: "", url: "", date: new Date().toISOString().slice(0, 10), dateLabel: "", readTime: "", excerpt: "", tags: [], status: "published", publishAt: "", content: [], sortOrder: state.journal.length + 1 };
    const publishLocal = p.publishAt ? p.publishAt.slice(0, 16) : "";
    $("#editor-modal-root").innerHTML =
      `<div class="modal-backdrop"><div class="modal-card glass" role="dialog" aria-modal="true">` +
      `<div class="modal-head"><h3>${isEdit ? "Edit Artikel" : "Tambah Artikel"}</h3><button type="button" class="btn btn-ghost btn-sm" data-close-modal>Tutup</button></div>` +
      `<form id="journal-editor-form" data-orig-id="${esc(isEdit ? p.id : "")}" class="form-stack">` +
      `<div class="field-grid-2"><div class="field"><label>Judul</label><input name="title" value="${esc(p.title)}" required></div>` +
      `<div class="field"><label>ID / Slug</label><input name="id" value="${esc(p.id)}" placeholder="otomatis dari judul"></div></div>` +
      `<div class="field-grid-3"><div class="field"><label>Tanggal</label><input name="date" type="date" value="${esc(p.date || "")}"></div>` +
      `<div class="field"><label>Status</label><select name="status"><option value="published"${p.status !== "draft" ? " selected" : ""}>published</option><option value="draft"${p.status === "draft" ? " selected" : ""}>draft</option></select></div>` +
      `<div class="field"><label>Jadwal Publish (opsional)</label><input name="publishAt" type="datetime-local" value="${esc(publishLocal)}"></div></div>` +
      `<div class="field-grid-2"><div class="field"><label>Label Tanggal</label><input name="dateLabel" value="${esc(p.dateLabel || "")}"></div>` +
      `<div class="field"><label>Tags (pisahkan koma)</label><input name="tags" value="${esc((p.tags || []).join(", "))}"></div></div>` +
      `<div class="field"><label>URL Eksternal (opsional)</label><input name="url" value="${esc(p.url || "")}"></div>` +
      `<div class="field"><label>Ringkasan / Excerpt</label><textarea name="excerpt" rows="2">${esc(p.excerpt || "")}</textarea></div>` +
      `<div class="field"><label>Isi Artikel (Markdown, pisahkan paragraf dengan baris kosong)</label><textarea name="content" rows="9">${esc((p.content || []).join("\n\n"))}</textarea></div>` +
      `<div class="form-actions"><button type="submit" class="btn btn-primary">Simpan Artikel</button></div>` +
      `</form></div></div>`;
  }

  function closeModal() {
    $("#editor-modal-root").innerHTML = "";
  }

  /* ---------- event binding ---------- */
  document.addEventListener("click", async (e) => {
    const t = e.target;

    if (t.id === "pw-toggle") {
      const inp = $("#admin-password");
      if (inp) {
        const show = inp.type === "password";
        inp.type = show ? "text" : "password";
        t.textContent = show ? "Tutup" : "Lihat";
      }
      return;
    }

    const tabBtn = t.closest("[data-admin-tab]");
    if (tabBtn) { switchTab(tabBtn.dataset.adminTab); return; }

    if (t.id === "refresh-summary-btn") { await loadSummary(); toast("Ringkasan diperbarui."); return; }

    if (t.id === "logout-btn") {
      try {
        const res = await api("/api/auth/logout", { method: "POST" });
        state.csrfToken = res.csrfToken || "";
        showLogin();
      } catch (err) { toast(err.message, "error"); }
      return;
    }

    if (t.id === "logout-all-btn") {
      if (!window.confirm("Cabut semua sesi admin aktif sekarang?")) return;
      try {
        const res = await api("/api/auth/logout-all", { method: "POST" });
        state.csrfToken = res.csrfToken || "";
        showLogin();
        toast("Semua sesi dicabut.");
      } catch (err) { toast(err.message, "error"); }
      return;
    }

    if (t.id === "refresh-wa-stats-btn") {
      const box = $("#wa-stats-status");
      if (box) { box.textContent = "Mengambil statistik saluran WhatsApp..."; box.hidden = false; }
      try {
        const res = await api("/api/ghostsec-stats", { method: "POST" });
        if (box) {
          box.textContent = `Followers: ${res.followers ?? 0} | Sumber: ${res.source} | Error: ${res.error || "tidak ada"}`;
        }
        toast("Statistik WA diperbarui.");
        loadSummary();
      } catch (err) {
        if (box) box.textContent = `Gagal: ${err.message}`;
        toast(err.message, "error");
      }
      return;
    }

    if (t.id === "new-project-btn") { openProjectModal(null); return; }
    if (t.id === "new-journal-btn") { openJournalModal(null); return; }
    if (t.matches("[data-close-modal]")) { closeModal(); return; }

    const editProj = t.closest("[data-edit-project]");
    if (editProj) { openProjectModal(state.projects.find((x) => x.id === editProj.dataset.editProject)); return; }
    const delProj = t.closest("[data-delete-project]");
    if (delProj && window.confirm("Hapus proyek ini?")) {
      await api(`/api/projects/${encodeURIComponent(delProj.dataset.deleteProject)}`, { method: "DELETE" });
      toast("Proyek dihapus.");
      await Promise.all([loadProjects(), loadSummary(), loadAudit()]);
      return;
    }

    const editJ = t.closest("[data-edit-journal]");
    if (editJ) { openJournalModal(state.journal.find((x) => x.id === editJ.dataset.editJournal)); return; }
    const delJ = t.closest("[data-delete-journal]");
    if (delJ && window.confirm("Hapus artikel ini?")) {
      await api(`/api/journal/${encodeURIComponent(delJ.dataset.deleteJournal)}`, { method: "DELETE" });
      toast("Artikel dihapus.");
      await Promise.all([loadJournal(), loadSummary(), loadAudit()]);
      return;
    }

    const msgStatus = t.closest("[data-msg-status]");
    if (msgStatus) {
      await api("/api/admin/messages", { method: "PUT", body: { id: msgStatus.dataset.msgStatus, status: msgStatus.dataset.status } });
      await Promise.all([loadInbox(), loadSummary(), loadAudit()]);
      toast("Status pesan diperbarui.");
      return;
    }
    const msgDel = t.closest("[data-msg-del]");
    if (msgDel && window.confirm("Hapus pesan ini?")) {
      await api(`/api/admin/messages?id=${encodeURIComponent(msgDel.dataset.msgDel)}`, { method: "DELETE" });
      await Promise.all([loadInbox(), loadSummary(), loadAudit()]);
      toast("Pesan dihapus.");
      return;
    }

    const gbStatus = t.closest("[data-gb-status]");
    if (gbStatus) {
      await api("/api/guestbook", { method: "PUT", body: { id: gbStatus.dataset.gbStatus, status: gbStatus.dataset.status } });
      await Promise.all([loadInbox(), loadSummary(), loadAudit()]);
      toast("Moderasi buku tamu disimpan.");
      return;
    }
    const gbDel = t.closest("[data-gb-del]");
    if (gbDel && window.confirm("Hapus entri buku tamu ini?")) {
      await api(`/api/guestbook/${encodeURIComponent(gbDel.dataset.gbDel)}`, { method: "DELETE" });
      await Promise.all([loadInbox(), loadSummary(), loadAudit()]);
      toast("Entri dihapus.");
      return;
    }

    if (t.id === "totp-setup-btn") {
      try {
        state.totpSetup = await api("/api/auth/totp-setup", { method: "POST" });
        renderSecurity();
      } catch (err) { toast(err.message, "error"); }
      return;
    }
    if (t.id === "totp-enable-btn") {
      try {
        await api("/api/auth/totp-enable", { method: "POST", body: { code: $("#totp-enable-code").value.trim() } });
        state.totpEnabled = true;
        state.totpSetup = null;
        toast("2FA TOTP berhasil diaktifkan!");
        await Promise.all([loadSummary(), loadAudit()]);
      } catch (err) { toast(err.message, "error"); }
      return;
    }
    if (t.id === "totp-disable-btn") {
      try {
        await api("/api/auth/totp-disable", { method: "POST", body: { password: $("#totp-disable-pw").value } });
        state.totpEnabled = false;
        toast("2FA TOTP dinonaktifkan.");
        await Promise.all([loadSummary(), loadAudit()]);
      } catch (err) { toast(err.message, "error"); }
      return;
    }

    if (t.id === "export-backup-btn") {
      try {
        const res = await api("/api/admin/export", { raw: true });
        if (!res.ok) throw new Error("Gagal ekspor backup.");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `pallxxx-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast("Backup JSON diunduh.");
      } catch (err) { toast(err.message, "error"); }
    }
  });

  document.addEventListener("change", async (e) => {
    if (e.target.id === "gs-banner-file" && e.target.files[0]) {
      await handleImageUpload(e.target.files[0], $("#gs-banner"));
    }
    if (e.target.id === "pe-image-file" && e.target.files[0]) {
      await handleImageUpload(e.target.files[0], $("#pe-image"));
    }
    if (e.target.id === "import-backup-file" && e.target.files[0]) {
      try {
        const text = await e.target.files[0].text();
        const parsed = JSON.parse(text);
        if (!window.confirm("Impor backup JSON ini? Data yang ada dengan ID sama akan ditimpa.")) return;
        const res = await api("/api/admin/import", { method: "POST", body: parsed });
        toast(`Import selesai: ${res.imported.projects} proyek, ${res.imported.journal} artikel.`);
        await loadAllData();
      } catch (err) { toast(err.message, "error"); }
      e.target.value = "";
    }
  });

  /* ---------- drag & drop reordering ---------- */
  document.addEventListener("dragstart", (e) => {
    const card = e.target.closest(".drag-card");
    if (!card) return;
    state.dragType = card.dataset.dragType;
    state.dragId = card.dataset.dragId;
    card.classList.add("is-dragging");
  });
  document.addEventListener("dragover", (e) => {
    const card = e.target.closest(".drag-card");
    if (!card || card.dataset.dragType !== state.dragType) return;
    e.preventDefault();
    card.classList.add("is-drop-target");
  });
  document.addEventListener("dragleave", (e) => {
    const card = e.target.closest(".drag-card");
    if (card) card.classList.remove("is-drop-target");
  });
  document.addEventListener("dragend", () => {
    $$(".drag-card").forEach((c) => c.classList.remove("is-dragging", "is-drop-target"));
  });
  document.addEventListener("drop", async (e) => {
    const target = e.target.closest(".drag-card");
    if (!target || target.dataset.dragType !== state.dragType || !state.dragId) return;
    e.preventDefault();
    const targetId = target.dataset.dragId;
    if (targetId === state.dragId) return;
    const arr = state.dragType === "projects" ? state.projects : state.journal;
    const from = arr.findIndex((x) => x.id === state.dragId);
    const to = arr.findIndex((x) => x.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = arr.splice(from, 1);
    arr.splice(to, 0, moved);
    const ids = arr.map((x) => x.id);
    if (state.dragType === "projects") renderProjectsList();
    else renderJournalList();
    try {
      await api("/api/admin/reorder", { method: "POST", body: { type: state.dragType, ids } });
      toast("Urutan disimpan.");
      loadAudit();
    } catch (err) { toast(err.message, "error"); }
  });

  /* ---------- form submits ---------- */
  document.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;

    if (form.id === "login-form") {
      const errBox = $("#login-error");
      errBox.hidden = true;
      try {
        const res = await api("/api/auth/login", {
          method: "POST",
          body: {
            password: $("#admin-password").value,
            totpCode: $("#admin-totp") ? $("#admin-totp").value.trim() : ""
          }
        });
        state.csrfToken = res.csrfToken || "";
        state.totpEnabled = Boolean(res.totpEnabled);
        $("#admin-password").value = "";
        showDashboard();
      } catch (err) {
        if (err.data && err.data.totpRequired) $("#totp-field").hidden = false;
        errBox.textContent = err.message;
        errBox.hidden = false;
      }
      return;
    }

    if (form.id === "project-editor-form") {
      try {
        const fd = new FormData(form);
        const origId = form.dataset.origId;
        const body = {
          id: fd.get("id") || undefined,
          title: fd.get("title"),
          url: fd.get("url"),
          sourceUrl: fd.get("sourceUrl"),
          date: fd.get("date"),
          metric: fd.get("metric"),
          metricLabel: fd.get("metricLabel"),
          image: fd.get("image"),
          description: fd.get("description"),
          tags: String(fd.get("tags") || "").split(",").map((x) => x.trim()).filter(Boolean),
          stats: safeJsonParse(fd.get("stats"), [], "Stats")
        };
        await api(origId ? `/api/projects/${encodeURIComponent(origId)}` : "/api/projects", {
          method: origId ? "PUT" : "POST",
          body
        });
        closeModal();
        toast("Proyek tersimpan.");
        await Promise.all([loadProjects(), loadSummary(), loadAudit()]);
      } catch (err) { toast(err.message, "error"); }
      return;
    }

    if (form.id === "journal-editor-form") {
      try {
        const fd = new FormData(form);
        const origId = form.dataset.origId;
        const rawPub = String(fd.get("publishAt") || "").trim();
        const body = {
          id: fd.get("id") || undefined,
          title: fd.get("title"),
          url: fd.get("url"),
          date: fd.get("date"),
          dateLabel: fd.get("dateLabel"),
          status: fd.get("status"),
          publishAt: rawPub ? new Date(rawPub).toISOString() : "",
          excerpt: fd.get("excerpt"),
          tags: String(fd.get("tags") || "").split(",").map((x) => x.trim()).filter(Boolean),
          content: String(fd.get("content") || "").split(/\n{2,}/).map((x) => x.trim()).filter(Boolean)
        };
        await api(origId ? `/api/journal/${encodeURIComponent(origId)}` : "/api/journal", {
          method: origId ? "PUT" : "POST",
          body
        });
        closeModal();
        toast("Artikel tersimpan.");
        await Promise.all([loadJournal(), loadSummary(), loadAudit()]);
      } catch (err) { toast(err.message, "error"); }
      return;
    }

    if (form.id === "ghostsec-form") {
      try {
        const body = {
          name: $("#gs-name").value,
          accentColor: $("#gs-accent").value,
          tagline: $("#gs-tagline").value,
          subtitleEs: $("#gs-sub-es").value,
          banner: $("#gs-banner").value,
          description: $("#gs-desc").value,
          about: $("#gs-about").value,
          whatsappChannelUrl: $("#gs-wa").value,
          websiteUrl: $("#gs-web").value,
          discordUrl: $("#gs-dc").value,
          manualFollowers: Number($("#gs-manual").value || 0),
          minFollowersThreshold: Number($("#gs-min").value || 0),
          showStats: $("#gs-show-stats").checked,
          features: safeJsonParse($("#gs-features").value, [], "Fitur"),
          rules: $("#gs-rules").value.split("\n").map((x) => x.trim()).filter(Boolean),
          team: safeJsonParse($("#gs-team").value, [], "Tim"),
          changelog: safeJsonParse($("#gs-changelog").value, [], "Changelog"),
          faqs: safeJsonParse($("#gs-faqs").value, [], "FAQ"),
          links: safeJsonParse($("#gs-links").value, [], "Link"),
          gallery: safeJsonParse($("#gs-gallery").value, [], "Galeri")
        };
        await api("/api/ghostsec", { method: "PUT", body });
        toast("Halaman GhostSec tersimpan.");
        await Promise.all([loadGhostSec(), loadAudit()]);
      } catch (err) { toast(err.message, "error"); }
      return;
    }

    if (form.id === "profile-form") {
      try {
        const body = {
          siteTitle: $("#pf-title").value,
          siteDescription: $("#pf-site-desc").value,
          displayNames: $("#pf-names").value.split(",").map((x) => x.trim()).filter(Boolean),
          email: $("#pf-email").value,
          bio: $("#pf-bio").value,
          name: $("#pf-dc-user").value,
          handle: $("#pf-dc-handle").value,
          discordUserId: $("#pf-dc-id").value,
          discordInvite: $("#pf-dc-invite").value,
          avatar: (state.profile && state.profile.avatar) || "assets/logo.png",
          status: (state.profile && state.profile.status) || "offline",
          commissionsLabel: (state.profile && state.profile.commissionsLabel) || "commissions",
          discordLabel: (state.profile && state.profile.discordLabel) || "discord server",
          socials: safeJsonParse($("#pf-socials").value, [], "Socials"),
          techStack: safeJsonParse($("#pf-tech").value, [], "Tech Stack"),
          timeline: safeJsonParse($("#pf-timeline").value, [], "Timeline"),
          testimonials: safeJsonParse($("#pf-testi").value, [], "Testimonials")
        };
        await api("/api/profile", { method: "PUT", body });
        toast("Profil tersimpan.");
        await Promise.all([loadProfile(), loadAudit()]);
      } catch (err) { toast(err.message, "error"); }
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
