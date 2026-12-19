(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (char) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });

  function safeImg(url, fallback) {
    const raw = String(url || "").trim();
    if (!raw) return fallback || "/assets/avatar.png";
    const compact = raw.replace(/\s+/g, "").toLowerCase();
    if (
      compact.startsWith("javascript:") ||
      compact.startsWith("vbscript:") ||
      compact.startsWith("data:") ||
      raw.startsWith("//")
    ) {
      return fallback || "/assets/avatar.png";
    }
    if (raw.startsWith("assets/")) return "/" + raw;
    if (raw.startsWith("/assets/")) return raw;
    try {
      const p = new URL(raw);
      if (p.protocol === "https:" || p.protocol === "http:") return p.toString();
    } catch {
      /* invalid */
    }
    return fallback || "/assets/avatar.png";
  }

  function safeHex(val) {
    return /^#[0-9a-fA-F]{6}$/.test(String(val || "").trim())
      ? String(val).trim().toLowerCase()
      : "#dc2626";
  }

  const state = {
    authenticated: false,
    csrfToken: "",
    activeTab: "projects",
    projects: [],
    journal: [],
    ghostsec: null,
    profile: null
  };

  let toastTimer = null;
  function showToast(message, type = "success") {
    const el = $("#admin-toast");
    if (!el) return;
    el.textContent = message;
    el.className = "toast " + (type === "error" ? "is-error" : "is-success");
    el.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.hidden = true;
    }, 3400);
  }

  async function apiFetch(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = {
      Accept: "application/json",
      ...(options.headers || {})
    };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (method !== "GET" && state.csrfToken) {
      headers["X-CSRF-Token"] = state.csrfToken;
    }

    const res = await fetch(url, {
      method,
      headers,
      credentials: "same-origin",
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined
    });

    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (res.status === 401 && url !== "/api/auth/login") {
      state.authenticated = false;
      renderAuthState();
      await initSession();
    }

    return { ok: res.ok, status: res.status, data };
  }

  function attachLogoFallback(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("error", function onErr() {
      el.removeEventListener("error", onErr);
      el.src = "/assets/icon.png";
    });
  }

  /* ---------- auth & session ---------- */
  function renderAuthState() {
    $("#login-view").hidden = state.authenticated;
    $("#dashboard-view").hidden = !state.authenticated;
  }

  async function initSession() {
    const warning = $("#setup-warning");
    const loginErr = $("#login-error");
    if (warning) warning.hidden = true;
    if (loginErr) loginErr.hidden = true;

    const { ok, data } = await apiFetch("/api/auth/session");
    if (!ok) {
      if (warning) {
        warning.textContent = "Tidak dapat menghubungi server autentikasi.";
        warning.hidden = false;
      }
      state.authenticated = false;
      renderAuthState();
      return;
    }

    if (data.csrfToken) state.csrfToken = data.csrfToken;

    if (data.configured === false && warning) {
      warning.textContent = data.error || "Environment variable belum lengkap.";
      warning.hidden = false;
      $("#login-submit").disabled = true;
    } else {
      $("#login-submit").disabled = false;
    }

    state.authenticated = Boolean(data.authenticated);
    renderAuthState();

    if (state.authenticated) {
      await loadAllData();
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const errEl = $("#login-error");
    const submitBtn = $("#login-submit");
    const pwInput = $("#admin-password");
    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Memverifikasi…";

    try {
      if (!state.csrfToken) {
        const csrfRes = await apiFetch("/api/auth/csrf");
        if (csrfRes.data.csrfToken) state.csrfToken = csrfRes.data.csrfToken;
      }

      const { ok, data } = await apiFetch("/api/auth/login", {
        method: "POST",
        body: { password: pwInput.value }
      });

      if (!ok) {
        errEl.textContent = data.error || "Login gagal.";
        errEl.hidden = false;
        return;
      }

      pwInput.value = "";
      state.authenticated = true;
      if (data.csrfToken) state.csrfToken = data.csrfToken;
      renderAuthState();
      showToast("Berhasil masuk sebagai admin.");
      await loadAllData();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Masuk ke Dashboard";
    }
  }

  async function handleLogout() {
    const { data } = await apiFetch("/api/auth/logout", { method: "POST" });
    state.authenticated = false;
    state.csrfToken = (data && data.csrfToken) || "";
    renderAuthState();
    showToast("Berhasil keluar.");
  }

  /* ---------- data loading ---------- */
  async function loadAllData() {
    const { ok, data } = await apiFetch("/api/site");
    if (!ok) {
      showToast(data.error || "Gagal memuat data database.", "error");
      return;
    }
    state.projects = Array.isArray(data.projects) ? data.projects : [];
    state.journal = Array.isArray(data.journal) ? data.journal : [];
    state.ghostsec = data.ghostsec || null;
    state.profile = data.profile || null;
    renderProjectsList();
    renderJournalList();
    renderGhostSecForm();
    renderProfileForm();
  }

  /* ---------- tabs ---------- */
  function switchTab(tab) {
    state.activeTab = tab;
    $$(".dash-tab").forEach((btn) => {
      const active = btn.getAttribute("data-admin-tab") === tab;
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    $$(".dash-panel").forEach((panel) => {
      panel.hidden = panel.id !== "panel-" + tab;
    });
  }

  /* ---------- modal helpers ---------- */
  function closeEditorModal() {
    $("#editor-modal-root").innerHTML = "";
  }

  function confirmDelete(title, message, onConfirm) {
    const root = $("#editor-modal-root");
    root.innerHTML =
      '<div class="modal-backdrop" data-close-editor>' +
      '<div class="modal-dialog modal-sm" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus">' +
      '<div class="modal-header"><h3>' +
      esc(title) +
      '</h3><button type="button" class="btn btn-ghost btn-sm" data-close-editor>Tutup</button></div>' +
      '<div class="modal-body"><p style="margin:0;color:rgba(255,255,255,0.78)">' +
      esc(message) +
      "</p></div>" +
      '<div class="modal-footer">' +
      '<button type="button" class="btn btn-ghost" data-close-editor>Batal</button>' +
      '<button type="button" class="btn btn-accent" id="confirm-delete-btn">Hapus</button>' +
      "</div></div></div>";
    $("#confirm-delete-btn").addEventListener("click", async () => {
      const btn = $("#confirm-delete-btn");
      btn.disabled = true;
      await onConfirm();
      closeEditorModal();
    });
  }

  /* ---------- Projects CRUD ---------- */
  function renderProjectsList() {
    const container = $("#projects-list");
    if (!state.projects.length) {
      container.innerHTML =
        '<div class="item-empty">Belum ada proyek. Klik "+ Tambah Proyek" untuk mulai.</div>';
      return;
    }
    container.innerHTML = state.projects
      .map(
        (p) =>
          '<article class="item-card">' +
          '<img class="item-card-banner" src="' +
          esc(safeImg(p.image, "/assets/banners/project-pallsec.jpg")) +
          '" alt="' +
          esc(p.title) +
          '">' +
          '<div class="item-card-body">' +
          '<div class="item-card-meta"><span>' +
          esc(p.id) +
          "</span><span>·</span><span>" +
          esc(p.date || "-") +
          "</span>" +
          (p.metric ? "<span>·</span><span>" + esc(p.metric + " " + (p.metricLabel || "")) + "</span>" : "") +
          "</div>" +
          '<h3 class="item-card-title">' +
          esc(p.title) +
          "</h3>" +
          '<p class="item-card-desc">' +
          esc(p.description || "") +
          "</p>" +
          "</div>" +
          '<div class="item-card-actions">' +
          '<button type="button" class="btn btn-sm" data-edit-project="' +
          esc(p.id) +
          '">Edit</button>' +
          '<button type="button" class="btn btn-danger-ghost btn-sm" data-del-project="' +
          esc(p.id) +
          '">Hapus</button>' +
          "</div></article>"
      )
      .join("");
  }

  function statsRowsHtml(stats, cls) {
    return (Array.isArray(stats) ? stats : [])
      .map(
        (s) =>
          '<div class="repeater-row ' +
          cls +
          '">' +
          '<div class="field-grid cols-2">' +
          '<div class="field"><label>Nilai</label><input type="text" data-k="value" value="' +
          esc(s.value || "") +
          '" placeholder="mis. 2,000+"></div>' +
          '<div class="field"><label>Label</label><input type="text" data-k="label" value="' +
          esc(s.label || "") +
          '" placeholder="mis. pengguna"></div>' +
          "</div>" +
          '<div class="repeater-row-actions"><button type="button" class="btn btn-danger-ghost btn-sm" data-remove-row>Hapus baris</button></div>' +
          "</div>"
      )
      .join("");
  }

  function openProjectEditor(project) {
    const isEdit = Boolean(project);
    const p = project || {
      id: "",
      title: "",
      url: "",
      sourceUrl: "",
      date: new Date().getFullYear().toString(),
      metric: "",
      metricLabel: "",
      image: "assets/banners/project-pallsec.jpg",
      description: "",
      stats: [],
      moreStats: [],
      tags: [],
      sortOrder: state.projects.length
    };

    const root = $("#editor-modal-root");
    root.innerHTML =
      '<div class="modal-backdrop" data-close-editor>' +
      '<div class="modal-dialog" role="dialog" aria-modal="true" aria-label="' +
      (isEdit ? "Edit Proyek" : "Tambah Proyek") +
      '">' +
      '<div class="modal-header"><h3>' +
      (isEdit ? "Edit Proyek" : "Tambah Proyek Baru") +
      '</h3><button type="button" class="btn btn-ghost btn-sm" data-close-editor>Tutup</button></div>' +
      '<form id="project-editor-form" class="modal-body">' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="proj-title">Judul *</label><input id="proj-title" type="text" required value="' +
      esc(p.title) +
      '"></div>' +
      '<div class="field"><label for="proj-id">ID / Slug</label><input id="proj-id" type="text" placeholder="otomatis dari judul" value="' +
      esc(p.id) +
      '"><small>Huruf kecil, angka, tanda hubung (-).</small></div>' +
      "</div>" +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="proj-url">URL Proyek</label><input id="proj-url" type="url" placeholder="https://..." value="' +
      esc(p.url) +
      '"></div>' +
      '<div class="field"><label for="proj-src">URL Source Code (opsional)</label><input id="proj-src" type="url" placeholder="https://github.com/..." value="' +
      esc(p.sourceUrl || "") +
      '"></div>' +
      "</div>" +
      '<div class="field"><label for="proj-img">URL Banner</label><input id="proj-img" type="text" placeholder="assets/banners/... atau https://..." value="' +
      esc(p.image) +
      '"><img id="proj-img-preview" class="preview-box" src="' +
      esc(safeImg(p.image, "/assets/banners/project-pallsec.jpg")) +
      '" alt="Preview banner"></div>' +
      '<div class="field-grid cols-3">' +
      '<div class="field"><label for="proj-date">Tanggal / Tahun</label><input id="proj-date" type="text" value="' +
      esc(p.date) +
      '"></div>' +
      '<div class="field"><label for="proj-metric">Metrik Utama</label><input id="proj-metric" type="text" placeholder="mis. 2,000+" value="' +
      esc(p.metric) +
      '"></div>' +
      '<div class="field"><label for="proj-metric-label">Label Metrik</label><input id="proj-metric-label" type="text" placeholder="mis. servers" value="' +
      esc(p.metricLabel) +
      '"></div>' +
      "</div>" +
      '<div class="field"><label for="proj-desc">Deskripsi</label><textarea id="proj-desc">' +
      esc(p.description) +
      "</textarea></div>" +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="proj-tags">Tags (pisah koma)</label><input id="proj-tags" type="text" placeholder="typescript, discord, docker" value="' +
      esc((p.tags || []).join(", ")) +
      '"></div>' +
      '<div class="field"><label for="proj-sort">Urutan</label><input id="proj-sort" type="number" value="' +
      esc(p.sortOrder || 0) +
      '"></div>' +
      "</div>" +
      '<div class="repeater">' +
      '<div class="repeater-head"><h3>Statistik Utama</h3><button type="button" class="btn btn-sm" id="add-stat-btn">+ Baris</button></div>' +
      '<div id="proj-stats-rows" class="form-stack">' +
      statsRowsHtml(p.stats, "stat-row") +
      "</div></div>" +
      '<div class="repeater">' +
      '<div class="repeater-head"><h3>Statistik Tambahan (More Stats)</h3><button type="button" class="btn btn-sm" id="add-more-stat-btn">+ Baris</button></div>' +
      '<div id="proj-more-stats-rows" class="form-stack">' +
      statsRowsHtml(p.moreStats, "more-stat-row") +
      "</div></div>" +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-ghost" data-close-editor>Batal</button>' +
      '<button type="submit" class="btn btn-primary">' +
      (isEdit ? "Simpan Perubahan" : "Buat Proyek") +
      "</button></div></form></div></div>";

    $("#proj-img").addEventListener("input", (e) => {
      $("#proj-img-preview").src = safeImg(e.target.value, "/assets/banners/project-pallsec.jpg");
    });

    $("#add-stat-btn").addEventListener("click", () => {
      $("#proj-stats-rows").insertAdjacentHTML("beforeend", statsRowsHtml([{ value: "", label: "" }], "stat-row"));
    });
    $("#add-more-stat-btn").addEventListener("click", () => {
      $("#proj-more-stats-rows").insertAdjacentHTML("beforeend", statsRowsHtml([{ value: "", label: "" }], "more-stat-row"));
    });

    $("#project-editor-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const readRows = (sel) =>
        $$(sel)
          .map((row) => ({
            value: $('[data-k="value"]', row).value.trim(),
            label: $('[data-k="label"]', row).value.trim()
          }))
          .filter((item) => item.value || item.label);

      const payload = {
        originalId: isEdit ? p.id : undefined,
        id: $("#proj-id").value.trim(),
        title: $("#proj-title").value.trim(),
        url: $("#proj-url").value.trim(),
        sourceUrl: $("#proj-src").value.trim(),
        image: $("#proj-img").value.trim(),
        date: $("#proj-date").value.trim(),
        metric: $("#proj-metric").value.trim(),
        metricLabel: $("#proj-metric-label").value.trim(),
        description: $("#proj-desc").value,
        tags: $("#proj-tags").value
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        sortOrder: Number($("#proj-sort").value || 0),
        stats: readRows("#proj-stats-rows .stat-row"),
        moreStats: readRows("#proj-more-stats-rows .more-stat-row")
      };

      const url = isEdit ? "/api/projects/" + encodeURIComponent(p.id) : "/api/projects";
      const method = isEdit ? "PUT" : "POST";
      const { ok, data } = await apiFetch(url, { method, body: payload });
      if (!ok) {
        showToast(data.error || "Gagal menyimpan proyek.", "error");
        return;
      }
      closeEditorModal();
      showToast(isEdit ? "Proyek diperbarui." : "Proyek ditambahkan.");
      await loadAllData();
    });
  }

  /* ---------- Journal CRUD ---------- */
  function renderJournalList() {
    const container = $("#journal-list");
    if (!state.journal.length) {
      container.innerHTML =
        '<div class="item-empty">Belum ada artikel journal. Klik "+ Tambah Artikel" untuk mulai.</div>';
      return;
    }
    container.innerHTML = state.journal
      .map(
        (post) =>
          '<article class="item-card">' +
          '<div class="item-card-body">' +
          '<div class="item-card-meta"><span>' +
          esc(post.date || "-") +
          "</span><span>·</span><span>" +
          esc(post.readTime || "") +
          "</span></div>" +
          '<h3 class="item-card-title">' +
          esc(post.title) +
          "</h3>" +
          '<p class="item-card-desc">' +
          esc(post.excerpt || "") +
          "</p>" +
          "</div>" +
          '<div class="item-card-actions">' +
          '<button type="button" class="btn btn-sm" data-edit-journal="' +
          esc(post.id) +
          '">Edit</button>' +
          '<button type="button" class="btn btn-danger-ghost btn-sm" data-del-journal="' +
          esc(post.id) +
          '">Hapus</button>' +
          "</div></article>"
      )
      .join("");
  }

  function openJournalEditor(post) {
    const isEdit = Boolean(post);
    const j = post || {
      id: "",
      title: "",
      url: "",
      date: new Date().toISOString().slice(0, 10),
      dateLabel: "baru",
      readTime: "3 min read",
      excerpt: "",
      content: [],
      sortOrder: 0
    };

    const root = $("#editor-modal-root");
    root.innerHTML =
      '<div class="modal-backdrop" data-close-editor>' +
      '<div class="modal-dialog" role="dialog" aria-modal="true" aria-label="' +
      (isEdit ? "Edit Artikel" : "Tambah Artikel") +
      '">' +
      '<div class="modal-header"><h3>' +
      (isEdit ? "Edit Artikel Journal" : "Artikel Journal Baru") +
      '</h3><button type="button" class="btn btn-ghost btn-sm" data-close-editor>Tutup</button></div>' +
      '<form id="journal-editor-form" class="modal-body">' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="j-title">Judul *</label><input id="j-title" type="text" required value="' +
      esc(j.title) +
      '"></div>' +
      '<div class="field"><label for="j-id">ID / Slug</label><input id="j-id" type="text" placeholder="otomatis dari judul" value="' +
      esc(j.id) +
      '"></div>' +
      "</div>" +
      '<div class="field-grid cols-3">' +
      '<div class="field"><label for="j-date">Tanggal</label><input id="j-date" type="date" value="' +
      esc(j.date) +
      '"></div>' +
      '<div class="field"><label for="j-date-label">Label Tanggal</label><input id="j-date-label" type="text" placeholder="mis. hari ini" value="' +
      esc(j.dateLabel) +
      '"></div>' +
      '<div class="field"><label for="j-read">Waktu Baca</label><input id="j-read" type="text" placeholder="mis. 4 min read" value="' +
      esc(j.readTime) +
      '"></div>' +
      "</div>" +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="j-url">URL Eksternal (opsional)</label><input id="j-url" type="url" placeholder="https://..." value="' +
      esc(j.url) +
      '"></div>' +
      '<div class="field"><label for="j-sort">Urutan</label><input id="j-sort" type="number" value="' +
      esc(j.sortOrder || 0) +
      '"></div>' +
      "</div>" +
      '<div class="field"><label for="j-excerpt">Ringkasan (Excerpt)</label><textarea id="j-excerpt">' +
      esc(j.excerpt) +
      "</textarea></div>" +
      '<div class="field"><label for="j-content">Isi Artikel</label><textarea id="j-content" style="min-height:180px" placeholder="Pisahkan setiap paragraf dengan satu baris kosong...">' +
      esc((Array.isArray(j.content) ? j.content : []).join("\n\n")) +
      "</textarea><small>Setiap blok yang dipisah baris kosong akan menjadi satu paragraf.</small></div>" +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-ghost" data-close-editor>Batal</button>' +
      '<button type="submit" class="btn btn-primary">' +
      (isEdit ? "Simpan Artikel" : "Terbitkan Artikel") +
      "</button></div></form></div></div>";

    $("#journal-editor-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        originalId: isEdit ? j.id : undefined,
        id: $("#j-id").value.trim(),
        title: $("#j-title").value.trim(),
        date: $("#j-date").value.trim(),
        dateLabel: $("#j-date-label").value.trim(),
        readTime: $("#j-read").value.trim(),
        url: $("#j-url").value.trim(),
        sortOrder: Number($("#j-sort").value || 0),
        excerpt: $("#j-excerpt").value,
        content: $("#j-content").value
          .split(/\n{2,}/)
          .map((s) => s.trim())
          .filter(Boolean)
      };

      const url = isEdit ? "/api/journal/" + encodeURIComponent(j.id) : "/api/journal";
      const method = isEdit ? "PUT" : "POST";
      const { ok, data } = await apiFetch(url, { method, body: payload });
      if (!ok) {
        showToast(data.error || "Gagal menyimpan artikel.", "error");
        return;
      }
      closeEditorModal();
      showToast(isEdit ? "Artikel diperbarui." : "Artikel ditambahkan.");
      await loadAllData();
    });
  }

  /* ---------- GhostSec Editor ---------- */
  function ghostFeatureRowHtml(f) {
    const icons = ["shield", "lock", "discordBot", "terminal", "layers", "code", "globe", "devices"];
    const opts = icons
      .map(
        (name) =>
          '<option value="' +
          name +
          '"' +
          (f.icon === name ? " selected" : "") +
          ">" +
          name +
          "</option>"
      )
      .join("");
    return (
      '<div class="repeater-row ghost-feat-row">' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label>Judul Fitur</label><input type="text" data-k="title" value="' +
      esc(f.title || "") +
      '"></div>' +
      '<div class="field"><label>Ikon</label><select data-k="icon">' +
      opts +
      "</select></div></div>" +
      '<div class="field"><label>Deskripsi</label><textarea data-k="text" style="min-height:68px">' +
      esc(f.text || "") +
      "</textarea></div>" +
      '<div class="repeater-row-actions"><button type="button" class="btn btn-danger-ghost btn-sm" data-remove-row>Hapus fitur</button></div>' +
      "</div>"
    );
  }

  function ghostLinkRowHtml(l) {
    const kinds = ["website", "discord", "email", "github", "link"];
    const opts = kinds
      .map(
        (k) =>
          '<option value="' + k + '"' + (l.kind === k ? " selected" : "") + ">" + k + "</option>"
      )
      .join("");
    return (
      '<div class="repeater-row ghost-link-row">' +
      '<div class="field-grid cols-3">' +
      '<div class="field"><label>Label Tombol</label><input type="text" data-k="label" value="' +
      esc(l.label || "") +
      '"></div>' +
      '<div class="field"><label>URL / mailto:</label><input type="text" data-k="url" value="' +
      esc(l.url || "") +
      '"></div>' +
      '<div class="field"><label>Jenis</label><select data-k="kind">' +
      opts +
      "</select></div></div>" +
      '<div class="repeater-row-actions"><button type="button" class="btn btn-danger-ghost btn-sm" data-remove-row>Hapus tombol</button></div>' +
      "</div>"
    );
  }

  function ghostGalleryRowHtml(g) {
    return (
      '<div class="repeater-row ghost-gal-row">' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label>URL Gambar</label><input type="text" data-k="image" value="' +
      esc(g.image || "") +
      '" placeholder="assets/banners/... atau https://..."></div>' +
      '<div class="field"><label>Keterangan</label><input type="text" data-k="caption" value="' +
      esc(g.caption || "") +
      '"></div></div>' +
      '<div class="repeater-row-actions"><button type="button" class="btn btn-danger-ghost btn-sm" data-remove-row>Hapus gambar</button></div>' +
      "</div>"
    );
  }

  function renderGhostSecForm() {
    const form = $("#ghostsec-form");
    const g = state.ghostsec || {
      name: "GhostSec",
      tagline: "",
      description: "",
      banner: "assets/banners/ghostsec.jpg",
      accentColor: "#dc2626",
      features: [],
      links: [],
      gallery: []
    };
    const accent = safeHex(g.accentColor);

    form.innerHTML =
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="gs-name">Nama Halaman</label><input id="gs-name" type="text" required value="' +
      esc(g.name) +
      '"></div>' +
      '<div class="field"><label for="gs-accent-hex">Warna Aksen</label>' +
      '<div class="color-row"><input id="gs-accent-picker" type="color" value="' +
      esc(accent) +
      '"><input id="gs-accent-hex" type="text" value="' +
      esc(accent) +
      '" placeholder="#dc2626"></div></div></div>' +
      '<div class="field"><label for="gs-tagline">Tagline</label><input id="gs-tagline" type="text" value="' +
      esc(g.tagline) +
      '"></div>' +
      '<div class="field"><label for="gs-desc">Deskripsi Lengkap</label><textarea id="gs-desc" style="min-height:110px">' +
      esc(g.description) +
      "</textarea></div>" +
      '<div class="field"><label for="gs-banner">Banner Utama (path lokal atau https://)</label><input id="gs-banner" type="text" value="' +
      esc(g.banner) +
      '"><img id="gs-banner-preview" class="preview-box" src="' +
      esc(safeImg(g.banner, "/assets/banners/ghostsec.jpg")) +
      '" alt="Preview banner GhostSec"></div>' +
      '<div class="repeater"><div class="repeater-head"><h3>Fitur / Layanan</h3><button type="button" class="btn btn-sm" id="add-gs-feat">+ Fitur</button></div>' +
      '<div id="gs-features-list" class="form-stack">' +
      (g.features || []).map(ghostFeatureRowHtml).join("") +
      "</div></div>" +
      '<div class="repeater"><div class="repeater-head"><h3>Tombol Link</h3><button type="button" class="btn btn-sm" id="add-gs-link">+ Link</button></div>' +
      '<div id="gs-links-list" class="form-stack">' +
      (g.links || []).map(ghostLinkRowHtml).join("") +
      "</div></div>" +
      '<div class="repeater"><div class="repeater-head"><h3>Galeri Gambar</h3><button type="button" class="btn btn-sm" id="add-gs-gal">+ Gambar</button></div>' +
      '<div id="gs-gallery-list" class="form-stack">' +
      (g.gallery || []).map(ghostGalleryRowHtml).join("") +
      "</div></div>" +
      '<div class="form-footer"><button type="submit" class="btn btn-accent">Simpan Halaman GhostSec</button></div>';

    $("#gs-accent-picker").addEventListener("input", (e) => {
      $("#gs-accent-hex").value = e.target.value;
    });
    $("#gs-accent-hex").addEventListener("input", (e) => {
      if (/^#[0-9a-fA-F]{6}$/.test(e.target.value.trim())) {
        $("#gs-accent-picker").value = e.target.value.trim();
      }
    });
    $("#gs-banner").addEventListener("input", (e) => {
      $("#gs-banner-preview").src = safeImg(e.target.value, "/assets/banners/ghostsec.jpg");
    });
    $("#add-gs-feat").addEventListener("click", () => {
      $("#gs-features-list").insertAdjacentHTML("beforeend", ghostFeatureRowHtml({ icon: "shield" }));
    });
    $("#add-gs-link").addEventListener("click", () => {
      $("#gs-links-list").insertAdjacentHTML("beforeend", ghostLinkRowHtml({ kind: "website" }));
    });
    $("#add-gs-gal").addEventListener("click", () => {
      $("#gs-gallery-list").insertAdjacentHTML("beforeend", ghostGalleryRowHtml({}));
    });

    form.onsubmit = async (e) => {
      e.preventDefault();
      const features = $$("#gs-features-list .ghost-feat-row")
        .map((r) => ({
          title: $('[data-k="title"]', r).value.trim(),
          text: $('[data-k="text"]', r).value.trim(),
          icon: $('[data-k="icon"]', r).value
        }))
        .filter((f) => f.title || f.text);

      const links = $$("#gs-links-list .ghost-link-row")
        .map((r) => ({
          label: $('[data-k="label"]', r).value.trim(),
          url: $('[data-k="url"]', r).value.trim(),
          kind: $('[data-k="kind"]', r).value
        }))
        .filter((l) => l.label && l.url);

      const gallery = $$("#gs-gallery-list .ghost-gal-row")
        .map((r) => ({
          image: $('[data-k="image"]', r).value.trim(),
          caption: $('[data-k="caption"]', r).value.trim()
        }))
        .filter((gItem) => gItem.image);

      const payload = {
        name: $("#gs-name").value.trim(),
        tagline: $("#gs-tagline").value.trim(),
        description: $("#gs-desc").value,
        banner: $("#gs-banner").value.trim(),
        accentColor: $("#gs-accent-hex").value.trim(),
        features,
        links,
        gallery
      };

      const { ok, data } = await apiFetch("/api/ghostsec", { method: "PUT", body: payload });
      if (!ok) {
        showToast(data.error || "Gagal menyimpan GhostSec.", "error");
        return;
      }
      state.ghostsec = data.ghostsec;
      showToast("Halaman GhostSec berhasil disimpan.");
    };
  }

  /* ---------- Profile Editor ---------- */
  function socialRowHtml(s) {
    const brands = ["github", "discord", "youtube", "x", "spotify"];
    const opts = brands
      .map(
        (b) =>
          '<option value="' + b + '"' + (s.brand === b ? " selected" : "") + ">" + b + "</option>"
      )
      .join("");
    return (
      '<div class="repeater-row social-row">' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label>Label</label><input type="text" data-k="label" value="' +
      esc(s.label || "") +
      '"></div>' +
      '<div class="field"><label>Handle / Teks</label><input type="text" data-k="handle" value="' +
      esc(s.handle || "") +
      '"></div></div>' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label>URL (kosongkan jika copy)</label><input type="text" data-k="url" value="' +
      esc(s.url || "") +
      '"></div>' +
      '<div class="field"><label>Ikon Brand</label><select data-k="brand">' +
      opts +
      "</select></div></div>" +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
      '<label class="checkbox-inline"><input type="checkbox" data-k="copy"' +
      (s.copy ? " checked" : "") +
      "> Mode salin teks (tanpa link)</label>" +
      '<button type="button" class="btn btn-danger-ghost btn-sm" data-remove-row>Hapus link</button>' +
      "</div></div>"
    );
  }

  function renderProfileForm() {
    const form = $("#profile-form");
    const p = state.profile || {
      siteTitle: "PallxXx · sipall",
      siteDescription: "",
      name: "sipall",
      displayNames: ["PallxXx", "sipall"],
      handle: "@vallxyc",
      avatar: "assets/avatar.png",
      status: "offline",
      discordUserId: "1439528480692764845",
      discordInvite: "https://discord.gg/HsMWT9pbny",
      email: "vallrzki@gmail.com",
      bio: "",
      commissionsLabel: "commissions",
      discordLabel: "discord server",
      socials: []
    };

    const statusOpts = ["online", "idle", "dnd", "offline"]
      .map((st) => '<option value="' + st + '"' + (p.status === st ? " selected" : "") + ">" + st + "</option>")
      .join("");

    form.innerHTML =
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="pf-site-title">Judul Situs (&lt;title&gt;)</label><input id="pf-site-title" type="text" value="' +
      esc(p.siteTitle) +
      '"></div>' +
      '<div class="field"><label for="pf-email">Email Kontak</label><input id="pf-email" type="email" value="' +
      esc(p.email) +
      '"></div></div>' +
      '<div class="field"><label for="pf-site-desc">Meta Deskripsi Situs</label><input id="pf-site-desc" type="text" value="' +
      esc(p.siteDescription) +
      '"></div>' +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="pf-names">Nama Rotasi Home (pisah koma)</label><input id="pf-names" type="text" value="' +
      esc((p.displayNames || ["PallxXx", "sipall"]).join(", ")) +
      '"><small>Berganti otomatis tiap 3.5 detik.</small></div>' +
      '<div class="field"><label for="pf-name">Display Name Fallback</label><input id="pf-name" type="text" value="' +
      esc(p.name) +
      '"></div></div>' +
      '<div class="field-grid cols-3">' +
      '<div class="field"><label for="pf-handle">Username Handle</label><input id="pf-handle" type="text" value="' +
      esc(p.handle) +
      '"></div>' +
      '<div class="field"><label for="pf-did">Discord User ID</label><input id="pf-did" type="text" value="' +
      esc(p.discordUserId) +
      '"></div>' +
      '<div class="field"><label for="pf-status">Status Fallback</label><select id="pf-status">' +
      statusOpts +
      "</select></div></div>" +
      '<div class="field"><label for="pf-invite">Link Server Discord</label><input id="pf-invite" type="url" value="' +
      esc(p.discordInvite) +
      '"></div>' +
      '<div class="field"><label for="pf-avatar">Avatar Fallback URL</label>' +
      '<div style="display:flex;gap:12px;align-items:center">' +
      '<img id="pf-avatar-preview" class="preview-avatar" src="' +
      esc(safeImg(p.avatar, "/assets/avatar.png")) +
      '" alt="Preview avatar">' +
      '<input id="pf-avatar" type="text" style="flex:1" value="' +
      esc(p.avatar) +
      '"></div></div>' +
      '<div class="field"><label for="pf-bio">Bio</label><textarea id="pf-bio" style="min-height:100px">' +
      esc(p.bio) +
      "</textarea></div>" +
      '<div class="field-grid cols-2">' +
      '<div class="field"><label for="pf-comm-label">Label Tombol Commissions</label><input id="pf-comm-label" type="text" value="' +
      esc(p.commissionsLabel) +
      '"></div>' +
      '<div class="field"><label for="pf-disc-label">Label Tombol Discord</label><input id="pf-disc-label" type="text" value="' +
      esc(p.discordLabel) +
      '"></div></div>' +
      '<div class="repeater"><div class="repeater-head"><h3>Link Sosial (Tab Contact)</h3><button type="button" class="btn btn-sm" id="add-social-btn">+ Link Sosial</button></div>' +
      '<div id="pf-socials-list" class="form-stack">' +
      (p.socials || []).map(socialRowHtml).join("") +
      "</div></div>" +
      '<div class="form-footer"><button type="submit" class="btn btn-primary">Simpan Profil &amp; Sosial</button></div>';

    $("#pf-avatar").addEventListener("input", (e) => {
      $("#pf-avatar-preview").src = safeImg(e.target.value, "/assets/avatar.png");
    });
    $("#add-social-btn").addEventListener("click", () => {
      $("#pf-socials-list").insertAdjacentHTML("beforeend", socialRowHtml({ brand: "github", copy: false }));
    });

    form.onsubmit = async (e) => {
      e.preventDefault();
      const socials = $$("#pf-socials-list .social-row")
        .map((r) => ({
          label: $('[data-k="label"]', r).value.trim(),
          handle: $('[data-k="handle"]', r).value.trim(),
          url: $('[data-k="url"]', r).value.trim(),
          brand: $('[data-k="brand"]', r).value,
          copy: $('[data-k="copy"]', r).checked
        }))
        .filter((s) => s.label);

      const payload = {
        siteTitle: $("#pf-site-title").value.trim(),
        siteDescription: $("#pf-site-desc").value.trim(),
        email: $("#pf-email").value.trim(),
        displayNames: $("#pf-names").value
          .split(",")
          .map((n) => n.trim())
          .filter(Boolean),
        name: $("#pf-name").value.trim(),
        handle: $("#pf-handle").value.trim(),
        discordUserId: $("#pf-did").value.trim(),
        status: $("#pf-status").value,
        discordInvite: $("#pf-invite").value.trim(),
        avatar: $("#pf-avatar").value.trim(),
        bio: $("#pf-bio").value,
        commissionsLabel: $("#pf-comm-label").value.trim(),
        discordLabel: $("#pf-disc-label").value.trim(),
        socials
      };

      const { ok, data } = await apiFetch("/api/profile", { method: "PUT", body: payload });
      if (!ok) {
        showToast(data.error || "Gagal menyimpan profil.", "error");
        return;
      }
      state.profile = data.profile;
      showToast("Profil & link sosial berhasil disimpan.");
    };
  }

  /* ---------- event binding ---------- */
  function bindEvents() {
    $("#login-form").addEventListener("submit", handleLogin);
    $("#logout-btn").addEventListener("click", handleLogout);

    $("#pw-toggle").addEventListener("click", () => {
      const inp = $("#admin-password");
      const btn = $("#pw-toggle");
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      btn.textContent = show ? "Sembunyi" : "Lihat";
    });

    $("#new-project-btn").addEventListener("click", () => openProjectEditor(null));
    $("#new-journal-btn").addEventListener("click", () => openJournalEditor(null));

    document.addEventListener("click", (e) => {
      const target = e.target instanceof Element ? e.target : document.body;

      const tabBtn = target.closest("[data-admin-tab]");
      if (tabBtn) {
        switchTab(tabBtn.getAttribute("data-admin-tab"));
        return;
      }

      if (target.closest("[data-remove-row]")) {
        const row = target.closest(".repeater-row");
        if (row) row.remove();
        return;
      }

      if (target.classList.contains("modal-backdrop") || target.closest("[data-close-editor]")) {
        closeEditorModal();
        return;
      }

      const editProj = target.closest("[data-edit-project]");
      if (editProj) {
        const found = state.projects.find((p) => p.id === editProj.getAttribute("data-edit-project"));
        if (found) openProjectEditor(found);
        return;
      }

      const delProj = target.closest("[data-del-project]");
      if (delProj) {
        const id = delProj.getAttribute("data-del-project");
        const found = state.projects.find((p) => p.id === id);
        confirmDelete(
          "Hapus Proyek?",
          `Proyek "${found ? found.title : id}" akan dihapus permanen dari database.`,
          async () => {
            const { ok, data } = await apiFetch("/api/projects/" + encodeURIComponent(id), {
              method: "DELETE"
            });
            if (!ok) {
              showToast(data.error || "Gagal menghapus proyek.", "error");
              return;
            }
            showToast("Proyek dihapus.");
            await loadAllData();
          }
        );
        return;
      }

      const editJ = target.closest("[data-edit-journal]");
      if (editJ) {
        const found = state.journal.find((p) => p.id === editJ.getAttribute("data-edit-journal"));
        if (found) openJournalEditor(found);
        return;
      }

      const delJ = target.closest("[data-del-journal]");
      if (delJ) {
        const id = delJ.getAttribute("data-del-journal");
        const found = state.journal.find((p) => p.id === id);
        confirmDelete(
          "Hapus Artikel?",
          `Artikel "${found ? found.title : id}" akan dihapus permanen dari database.`,
          async () => {
            const { ok, data } = await apiFetch("/api/journal/" + encodeURIComponent(id), {
              method: "DELETE"
            });
            if (!ok) {
              showToast(data.error || "Gagal menghapus artikel.", "error");
              return;
            }
            showToast("Artikel dihapus.");
            await loadAllData();
          }
        );
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeEditorModal();
    });
  }

  function init() {
    attachLogoFallback("login-logo");
    attachLogoFallback("dash-logo");
    bindEvents();
    initSession();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
