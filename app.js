(function () {
  "use strict";

  const BASE_CFG = window.SITE_CONFIG;
  if (!BASE_CFG) return;

  const DEFAULT_DISCORD_USER_ID = "1439528480692764845";
  const DEFAULT_DISCORD_INVITE = "https://discord.gg/HsMWT9pbny";
  const DEFAULT_EMAIL = "vallrzki@gmail.com";
  const DEFAULT_WA_URL = "https://whatsapp.com/channel/0029VbEWeCPC1Fu92Afpvo2L";
  const DEFAULT_GHOST_WEBSITE = "https://www.ghostsec.web.id";
  const DEFAULT_DISPLAY_NAMES = ["PallxXx", "sipall"];
  const ROTATE_INTERVAL_MS = 3500;
  const SITE_ORIGIN = "https://www.ghostsec.web.id";

  const TABS = ["home", "music", "projects", "journal", "ghostsec", "more"];
  const TAB_LABELS = {
    home: "home",
    music: "music",
    projects: "projects",
    journal: "journal",
    ghostsec: "GhostSec",
    more: "more"
  };

  const I18N = {
    id: {
      home_tagline: "membangun web, bot Discord & GhostSec",
      copy_user: "salin",
      copied: "tersalin!",
      listening_now: "Sedang mendengarkan di Spotify",
      visitors_label: "kunjungan",
      unique_label: "unik",
      tech_stack: "tech stack",
      timeline: "perjalanan",
      testimonials: "testimoni",
      all_tags: "semua",
      search_posts: "Cari artikel journal...",
      no_posts: "Tidak ada artikel yang cocok.",
      read_more: "baca artikel",
      share_link: "salin link",
      related_posts: "artikel terkait",
      wa_followers: "pengikut saluran WhatsApp",
      wa_follow: "Ikuti saluran",
      join_discord: "Join Discord",
      ghost_website: "Website",
      ghost_about: "tentang ghostsec",
      ghost_features: "fitur & layanan",
      ghost_rules: "aturan komunitas",
      ghost_team: "tim",
      ghost_changelog: "changelog & pengumuman",
      ghost_faq: "pertanyaan umum (faq)",
      ghost_gallery: "banner & galeri",
      contact_form_title: "kirim pesan langsung",
      send_btn: "Kirim pesan",
      sending: "Mengirim...",
      gb_title: "buku tamu",
      gb_sub: "tinggalkan catatan singkat (ditampilkan setelah moderasi admin)",
      gb_submit: "Kirim catatan",
      gb_empty: "Belum ada catatan yang disetujui. Jadilah yang pertama!",
      mini_player: "Spotify Player",
      cmd_placeholder: "Ketik perintah, tab, proyek, atau artikel...",
      cmd_hint: "Enter untuk buka · Esc untuk tutup",
      konami_on: "Mode GhostSec aktif!",
      konami_off: "Mode GhostSec nonaktif.",
      back: "kembali",
      source: "source",
      visit: "kunjungi"
    },
    en: {
      home_tagline: "building web apps, Discord bots & GhostSec",
      copy_user: "copy",
      copied: "copied!",
      listening_now: "Listening on Spotify",
      visitors_label: "visits",
      unique_label: "unique",
      tech_stack: "tech stack",
      timeline: "timeline",
      testimonials: "testimonials",
      all_tags: "all",
      search_posts: "Search journal posts...",
      no_posts: "No matching posts found.",
      read_more: "read post",
      share_link: "copy link",
      related_posts: "related posts",
      wa_followers: "WhatsApp channel followers",
      wa_follow: "Follow channel",
      join_discord: "Join Discord",
      ghost_website: "Website",
      ghost_about: "about ghostsec",
      ghost_features: "features & services",
      ghost_rules: "community rules",
      ghost_team: "team",
      ghost_changelog: "changelog & announcements",
      ghost_faq: "frequently asked questions",
      ghost_gallery: "banners & gallery",
      contact_form_title: "send a direct message",
      send_btn: "Send message",
      sending: "Sending...",
      gb_title: "guestbook",
      gb_sub: "leave a short note (shown after admin moderation)",
      gb_submit: "Post note",
      gb_empty: "No approved notes yet. Be the first!",
      mini_player: "Spotify Player",
      cmd_placeholder: "Type a command, tab, project, or post...",
      cmd_hint: "Enter to open · Esc to close",
      konami_on: "GhostSec mode activated!",
      konami_off: "GhostSec mode disabled.",
      back: "back",
      source: "source",
      visit: "visit"
    }
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const DATA = JSON.parse(JSON.stringify(BASE_CFG));

  let savedLang = "id";
  try {
    const raw = window.localStorage.getItem("pall_lang");
    if (raw === "en" || raw === "id") savedLang = raw;
  } catch {
    /* ignore */
  }

  const state = {
    tab: "home",
    lang: savedLang,
    projectIndex: 0,
    projectTag: "all",
    journalQuery: "",
    journalTag: "all",
    moreView: "main",
    modal: null,
    playerOpen: false,
    playerMinimized: false,
    mobileMenuOpen: false,
    postId: null,
    lightbox: null,
    cmdOpen: false,
    cmdIndex: 0,
    cmdQuery: "",
    liveDiscord: null,
    lanyardLoading: true,
    siteLoading: true,
    statsLoading: true,
    ghostStats: null,
    ghostOpenFaq: 0,
    guestbook: [],
    guestbookLoaded: false,
    visitors: { visits: 0, unique: 0 },
    dataSource: "config",
    konami: false
  };

  let rotatorTimer = null;
  let typingTimer = null;
  let rotatorIndex = 0;
  let konamiBuf = [];
  const KONAMI = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
    "b", "a"
  ];

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.id[key] || key;

  /* ---------- security & escaping helpers ---------- */
  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (char) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });

  const safeSlugId = (value) => {
    const s = String(value == null ? "" : value).trim();
    return /^[a-zA-Z0-9_-]+$/.test(s) ? s : "";
  };

  function safeHref(url, { allowMailto = true, allowRelative = true } = {}) {
    const raw = String(url == null ? "" : url).trim();
    if (!raw) return "#";
    const compact = raw.replace(/\s+/g, "").toLowerCase();
    if (
      compact.startsWith("javascript:") ||
      compact.startsWith("vbscript:") ||
      compact.startsWith("data:") ||
      compact.startsWith("blob:") ||
      compact.startsWith("file:")
    ) {
      return "#";
    }
    if (raw.startsWith("//")) return "#";
    if (allowRelative && (raw.startsWith("?") || raw.startsWith("#") || raw === "./" || raw === "/rss.xml")) {
      return raw;
    }
    if (
      allowRelative &&
      (raw.startsWith("assets/") || raw.startsWith("/assets/") || raw.startsWith("./assets/")) &&
      !raw.includes("..")
    ) {
      return raw.replace(/^\.\//, "");
    }
    if (allowMailto && raw.toLowerCase().startsWith("mailto:")) {
      const addr = raw.slice(7).split("?")[0].trim();
      if (/^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/.test(addr)) return raw;
      return "#";
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
    } catch {
      /* invalid */
    }
    return "#";
  }

  function safeImgUrl(url, fallback = "assets/avatar.png") {
    const raw = String(url == null ? "" : url).trim();
    if (!raw) return fallback;
    const compact = raw.replace(/\s+/g, "").toLowerCase();
    if (
      compact.startsWith("javascript:") ||
      compact.startsWith("vbscript:") ||
      compact.startsWith("data:") ||
      compact.startsWith("blob:") ||
      compact.startsWith("file:")
    ) {
      return fallback;
    }
    if (raw.startsWith("//")) return fallback;
    if (
      (raw.startsWith("assets/") || raw.startsWith("/assets/") || raw.startsWith("./assets/")) &&
      !raw.includes("..")
    ) {
      return raw.replace(/^\.\//, "");
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
    } catch {
      /* invalid */
    }
    return fallback;
  }

  function safeHexColor(value, fallback = "#dc2626") {
    const raw = String(value == null ? "" : value).trim();
    return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : fallback;
  }

  function hexToRgba(hex, alpha) {
    const clean = safeHexColor(hex, "#dc2626").slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function externalAttrs(url, opts) {
    const cleaned = safeHref(url, opts);
    if (cleaned === "#") return 'href="#"';
    if (cleaned.toLowerCase().startsWith("mailto:") || cleaned === "/rss.xml") {
      return `href="${esc(cleaned)}"`;
    }
    return `target="_blank" rel="noopener noreferrer" href="${esc(cleaned)}"`;
  }

  function normalizeTab(raw) {
    const key = String(raw || "").trim().toLowerCase();
    return TABS.includes(key) ? key : "home";
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function localClock() {
    const now = new Date();
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
    } catch {
      /* ignore */
    }
    area.remove();
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function showToast(msg) {
    const root = $("#toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    root.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      window.setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  let appVersionTag = "2.1";
  let updateToastShown = false;

  function versionedLocalAsset(path) {
    if (!path || /^https?:\/\//i.test(path)) return path;
    const base = path.split("?")[0];
    return `${base}?v=${encodeURIComponent(appVersionTag)}`;
  }

  function applyVersionInfo(info) {
    if (!info || typeof info !== "object") return;
    const ver = String(info.version || "2.1.0").replace(/\.0$/, "");
    const commit = String(info.commit || "local").slice(0, 7);
    const env = String(info.env || "");
    appVersionTag = commit !== "local" ? commit : ver;

    const foot = $("#site-version");
    if (foot) {
      const label = `v${ver} · ${commit}`;
      foot.textContent = env && env !== "production" ? `${label} · ${env}` : label;
      foot.title = info.deployedAt ? `Deploy: ${info.deployedAt}` : label;
    }

    const navLogo = $("#nav-logo");
    if (navLogo && (navLogo.getAttribute("src") || "").includes("assets/logo.png")) {
      navLogo.src = versionedLocalAsset("assets/logo.png");
    }
    const splashLogo = $(".splash-logo");
    if (splashLogo) {
      splashLogo.src = versionedLocalAsset("assets/logo.png");
    }
    const fav = $("#site-favicon");
    if (fav && (fav.getAttribute("href") || "").includes("assets/favicon-32.png")) {
      fav.href = versionedLocalAsset("assets/favicon-32.png");
    }

    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "SYNC_VERSION" });
    }
  }

  async function fetchVersionInfo() {
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      if (!res.ok) return;
      const info = await res.json();
      applyVersionInfo(info);
    } catch {
      /* offline or local static preview */
    }
  }

  function showUpdateToast(onReload) {
    if (updateToastShown) return;
    const root = $("#toast-root");
    if (!root) return;
    updateToastShown = true;
    const el = document.createElement("div");
    el.className = "toast-item toast-update";
    const span = document.createElement("span");
    span.textContent = "Versi baru tersedia, muat ulang";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-update-btn";
    btn.textContent = "Muat ulang";
    btn.addEventListener("click", () => {
      btn.disabled = true;
      btn.textContent = "Memuat…";
      onReload();
    });
    el.appendChild(span);
    el.appendChild(btn);
    root.appendChild(el);
  }

  function formatNumber(n) {
    try {
      return new Intl.NumberFormat(state.lang === "en" ? "en-US" : "id-ID").format(Number(n) || 0);
    } catch {
      return String(n || 0);
    }
  }

  /* ---------- XSS-safe Markdown renderer ---------- */
  function inlineMd(escaped) {
    return escaped
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
        const href = safeHref(url.replace(/&amp;/g, "&"), { allowMailto: true, allowRelative: true });
        if (href === "#") return label;
        const rel = href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a href="${esc(href)}"${rel}>${label}</a>`;
      });
  }

  function renderMarkdownBlocks(blocks) {
    const list = Array.isArray(blocks) ? blocks : String(blocks || "").split(/\n{2,}/);
    const out = [];
    for (const raw of list) {
      const text = String(raw || "").trim();
      if (!text) continue;
      if (text.startsWith("```") && text.endsWith("```") && text.length > 6) {
        const code = text.replace(/^```[a-zA-Z0-9_-]*\n?/, "").replace(/\n?```$/, "");
        out.push(`<pre><code>${esc(code)}</code></pre>`);
        continue;
      }
      const lines = text.split("\n");
      let i = 0;
      while (i < lines.length) {
        const line = lines[i].trim();
        if (!line) {
          i++;
          continue;
        }
        if (/^###\s+/.test(line)) {
          out.push(`<h4>${inlineMd(esc(line.replace(/^###\s+/, "")))}</h4>`);
          i++;
        } else if (/^##\s+/.test(line)) {
          out.push(`<h3>${inlineMd(esc(line.replace(/^##\s+/, "")))}</h3>`);
          i++;
        } else if (/^#\s+/.test(line)) {
          out.push(`<h2>${inlineMd(esc(line.replace(/^#\s+/, "")))}</h2>`);
          i++;
        } else if (/^>\s?/.test(line)) {
          out.push(`<blockquote>${inlineMd(esc(line.replace(/^>\s?/, "")))}</blockquote>`);
          i++;
        } else if (/^[-*]\s+/.test(line)) {
          const items = [];
          while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
            items.push(`<li>${inlineMd(esc(lines[i].trim().replace(/^[-*]\s+/, "")))}</li>`);
            i++;
          }
          out.push(`<ul>${items.join("")}</ul>`);
        } else {
          const para = [];
          while (
            i < lines.length &&
            lines[i].trim() &&
            !/^(#{1,3}\s+|>\s?|[-*]\s+)/.test(lines[i].trim())
          ) {
            para.push(inlineMd(esc(lines[i].trim())));
            i++;
          }
          out.push(`<p>${para.join("<br>")}</p>`);
        }
      }
    }
    return out.join("");
  }

  /* ---------- inline icons ---------- */
  const ICONS = {
    home: '<path d="M224,120v96a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a15.87,15.87,0,0,1,4.69-11.32l80-80a16,16,0,0,1,22.62,0l80,80A15.87,15.87,0,0,1,224,120Z"/>',
    music: '<path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24ZM72,128a8,8,0,0,1-16,0,72.08,72.08,0,0,1,72-72,8,8,0,0,1,0,16A56.06,56.06,0,0,0,72,128Zm32,0a24,24,0,1,1,24,24A24,24,0,0,1,104,128Zm24,72a8,8,0,0,1,0-16,56.06,56.06,0,0,0,56-56,8,8,0,0,1,16,0A72.08,72.08,0,0,1,128,200Z"/>',
    folder: '<path d="M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z"/>',
    journal: '<path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM80,208H48V48H80Zm96-56H112a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H112a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Z"/>',
    shield: '<path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm-34.34,69.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z"/>',
    dots: '<path d="M156,128a28,28,0,1,1-28-28A28,28,0,0,1,156,128ZM48,100a28,28,0,1,0,28,28A28,28,0,0,0,48,100Zm160,0a28,28,0,1,0,28,28A28,28,0,0,0,208,100Z"/>',
    menu: '<path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"/>',
    globe: '<path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm87.63,96H175.8c-1.41-28.46-10.27-55.47-25.12-77A88.2,88.2,0,0,1,215.63,120ZM128,215.89c-18.73-20.27-30.09-49-31.77-79.89h63.54C158.09,166.87,146.73,195.62,128,215.89ZM96.23,120c1.68-30.87,13-59.62,31.77-79.89,18.73,20.27,30.09,49,31.77,79.89Zm9.09-77C90.47,64.53,81.61,91.54,80.2,120H40.37A88.2,88.2,0,0,1,105.32,43ZM40.37,136H80.2c1.41,28.46,10.27,55.47,25.12,77A88.2,88.2,0,0,1,40.37,136Zm110.31,77c14.85-21.56,23.71-48.57,25.12-77h39.83A88.2,88.2,0,0,1,150.68,213Z"/>',
    arrowRight: '<path d="M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z"/>',
    arrowLeft: '<path d="M228,128a12,12,0,0,1-12,12H69l51.52,51.51a12,12,0,0,1-17,17l-72-72a12,12,0,0,1,0-17l72-72a12,12,0,0,1,17,17L69,116H216A12,12,0,0,1,228,128Z"/>',
    arrowUpRight: '<path d="M204,64V168a12,12,0,0,1-24,0V93L72.49,200.49a12,12,0,0,1-17-17L163,76H88a12,12,0,0,1,0-24H192A12,12,0,0,1,204,64Z"/>',
    chevronDown: '<path d="M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z"/>',
    close: '<path d="M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z"/>',
    minus: '<path d="M224,128a12,12,0,0,1-12,12H44a12,12,0,0,1,0-24H212A12,12,0,0,1,224,128Z"/>',
    mail: '<path d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-8,144H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z"/>',
    copy: '<path d="M184,64H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H184a8,8,0,0,0,8-8V72A8,8,0,0,0,184,64Zm-8,144H48V80H176ZM224,40V184a8,8,0,0,1-16,0V48H72a8,8,0,0,1,0-16H216A8,8,0,0,1,224,40Z"/>',
    share: '<path d="M237.66,106.35l-80-80A8,8,0,0,0,144,32V72.35c-25.94,2.22-54.59,14.92-78.16,34.91-28.38,24.08-46.05,55.11-49.76,87.37a12,12,0,0,0,20.68,9.58h0c11-11.71,50.14-48.74,107.24-52V192a8,8,0,0,0,13.66,5.65l80-80A8,8,0,0,0,237.66,106.35Z"/>',
    search: '<path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/>',
    whatsapp: '<path d="M187.58,144.84l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88,40,40,0,0,0,40-40A8,8,0,0,0,187.58,144.84ZM128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Z"/>',
    briefcase: '<path d="M152,112a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h32A8,8,0,0,1,152,112Zm80-40V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V72A16,16,0,0,1,40,56H80V48a24,24,0,0,1,24-24h48a24,24,0,0,1,24,24v8h40A16,16,0,0,1,232,72ZM96,56h64V48a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8Zm120,57.61V72H40v41.61A184,184,0,0,0,128,136,184,184,0,0,0,216,113.61Z"/>',
    devices: '<path d="M120,76V188a4,4,0,0,1-4,4H96v16h15.73a8.18,8.18,0,0,1,8.25,7.47,8,8,0,0,1-8,8.53H64.27A8.18,8.18,0,0,1,56,216.53,8,8,0,0,1,64,208H80V192H32A24,24,0,0,1,8,168V96A24,24,0,0,1,32,72h84A4,4,0,0,1,120,76ZM248,48V208a16,16,0,0,1-16,16H152a16,16,0,0,1-16-16V48a16,16,0,0,1,16-16h80A16,16,0,0,1,248,48ZM203.9,181.57a12,12,0,1,0-10.34,10.33A12,12,0,0,0,203.9,181.57ZM224,103.47A8.18,8.18,0,0,0,215.73,96H168.27a8.18,8.18,0,0,0-8.25,7.47,8,8,0,0,0,8,8.53h48A8,8,0,0,0,224,103.47Zm0-32A8.18,8.18,0,0,0,215.73,64H168.27A8.18,8.18,0,0,0,160,71.47,8,8,0,0,0,168,80h48A8,8,0,0,0,224,71.47Z"/>',
    chat: '<path d="M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24ZM84,140a12,12,0,1,1,12-12A12,12,0,0,1,84,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,172,140Z"/>',
    discordBot: '<path d="M200,48H136V16a8,8,0,0,0-16,0V48H56A32,32,0,0,0,24,80V192a32,32,0,0,0,32,32H200a32,32,0,0,0,32-32V80A32,32,0,0,0,200,48ZM172,96a12,12,0,1,1-12,12A12,12,0,0,1,172,96ZM96,184H80a16,16,0,0,1,0-32H96ZM84,120a12,12,0,1,1,12-12A12,12,0,0,1,84,120Zm60,64H112V152h32Zm32,0H160V152h16a16,16,0,0,1,0,32Z"/>',
    browserWindow: '<path d="M216,40H72A16,16,0,0,0,56,56V72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V184h16a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM184,88v16H40V88Zm32,80H200V88a16,16,0,0,0-16-16H72V56H216Z"/>',
    layers: '<path d="M220,169.09l-92,53.65L36,169.09A8,8,0,0,0,28,182.91l96,56a8,8,0,0,0,8.06,0l96-56A8,8,0,1,0,220,169.09Z"/><path d="M220,121.09l-92,53.65L36,121.09A8,8,0,0,0,28,134.91l96,56a8,8,0,0,0,8.06,0l96-56A8,8,0,1,0,220,121.09Z"/><path d="M28,86.91l96,56a8,8,0,0,0,8.06,0l96-56a8,8,0,0,0,0-13.82l-96-56a8,8,0,0,0-8.06,0l-96,56a8,8,0,0,0,0,13.82Z"/>',
    crypto: '<path d="M176,152a16,16,0,0,1-16,16H112V136h48A16,16,0,0,1,176,152Zm64-24A104,104,0,1,1,136,24,104.11,104.11,0,0,1,240,128Z"/>',
    card: '<path d="M224,48H32A16,16,0,0,0,16,64V192a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48ZM32,88V64H224V88Z"/>',
    invoice: '<path d="M216,40H40A16,16,0,0,0,24,56V208a8,8,0,0,0,11.58,7.15L64,200.94l28.42,14.21a8,8,0,0,0,7.16,0L128,200.94l28.42,14.21a8,8,0,0,0,7.16,0L192,200.94l28.42,14.21A8,8,0,0,0,232,208V56A16,16,0,0,0,216,40Z"/>',
    gpu: '<path d="M232,48H16a8,8,0,0,0-8,8V208a8,8,0,0,0,16,0V192H232a16,16,0,0,0,16-16V64A16,16,0,0,0,232,48Z"/>',
    cpu: '<path d="M104,104h48v48H104Zm136,48a8,8,0,0,1-8,8H216v40a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V56A16,16,0,0,1,56,40H200a16,16,0,0,1,16,16V144h16A8,8,0,0,1,240,152Z"/>',
    memory: '<path d="M232,56H24A16,16,0,0,0,8,72V200a8,8,0,0,0,16,0V184H232v16a8,8,0,0,0,16,0V72A16,16,0,0,0,232,56Z"/>',
    circuit: '<path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Z"/>',
    storage: '<path d="M208,40H48A16,16,0,0,0,32,56v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V56A16,16,0,0,0,208,40Zm0,96H48a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V152A16,16,0,0,0,208,136Z"/>',
    palette: '<path d="M200.77,53.89A103.27,103.27,0,0,0,128,24,104,104,0,0,0,24,128c0,43,26.58,79.06,69.36,94.17A32,32,0,0,0,136,192a16,16,0,0,1,16-16h46.21A31.81,31.81,0,0,0,229.41,151.12,104.43,104.43,0,0,0,232,127.12,103.28,103.28,0,0,0,200.77,53.89Z"/>',
    font: '<path d="M232,56V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56Z"/>',
    terminal: '<path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM125,134.25l-40,32a8,8,0,1,1-10-12.5L107.19,128,75,102.25a8,8,0,1,1,10-12.5l40,32a8,8,0,0,1,0,12.5ZM176,168H136a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Z"/>',
    code: '<path d="M72,92,24,128l48,36V140l-24-20,24-20Zm40-44h16L160,168h-16Zm72,44V92l-48,36,48,36,24-20-24-20,24-20Z"/>',
    rss: '<path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM76,192a12,12,0,1,1,12-12A12,12,0,0,1,76,192Zm40,0a48.05,48.05,0,0,0-48-48,8,8,0,0,1,0-16,64.07,64.07,0,0,1,64,64,8,8,0,0,1-16,0Zm40,0a88.1,88.1,0,0,0-88-88,8,8,0,0,1,0-16,104.11,104.11,0,0,1,104,104,8,8,0,0,1-16,0Z"/>',
    appGrid: '<path d="M80,56H56A16,16,0,0,0,40,72V96a16,16,0,0,0,16,16H80a16,16,0,0,0,16-16V72A16,16,0,0,0,80,56Zm60,0H116a16,16,0,0,0-16,16V96a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V72A16,16,0,0,0,140,56Zm60,0H176a16,16,0,0,0-16,16V96a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V72A16,16,0,0,0,200,56ZM80,144H56a16,16,0,0,0-16,16v24a16,16,0,0,0,16,16H80a16,16,0,0,0,16-16V160A16,16,0,0,0,80,144Zm60,0H116a16,16,0,0,0-16,16v24a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V160A16,16,0,0,0,140,144Zm60,0H176a16,16,0,0,0-16,16v24a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V160A16,16,0,0,0,200,144Z"/>'
  };

  const icon = (name, cls) =>
    `<svg class="${esc(cls || "")}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.code}</svg>`;

  const ALLOWED_BRAND_FILES = new Set([
    "amd", "asus", "betterauth", "brave", "bun", "clickhouse", "dbeaver",
    "discord", "docker", "drizzle", "figma", "github", "go", "insomnia",
    "msi", "nextdotjs", "nvidia", "obs", "postgresql", "postman", "prisma",
    "python", "react", "redis", "rust", "sharex", "spotify", "steelseries",
    "tailscale", "tailwindcss", "tauri", "terminal", "typescript", "warp",
    "wireshark", "x", "youtube"
  ]);

  const brandIcon = (slug, cls) => {
    const clean = safeSlugId(String(slug || "").toLowerCase());
    if (!clean || !ALLOWED_BRAND_FILES.has(clean)) return icon("globe", cls);
    return `<img class="icon-img ${esc(cls || "")}" src="assets/icons/${esc(clean)}.svg" alt="" width="16" height="16" loading="lazy" aria-hidden="true">`;
  };

  const TAG_ICONS = {
    bun: "bun", typescript: "typescript", "node.js": "terminal", discord: "discord",
    postgresql: "postgresql", docker: "docker", python: "python", redis: "redis",
    "next.js": "nextdotjs", nextjs: "nextdotjs", "tailwind css": "tailwindcss",
    prisma: "prisma", clickhouse: "clickhouse", react: "react", drizzle: "drizzle",
    "better auth": "betterauth", go: "go", rust: "rust", tauri: "tauri",
    wireshark: "wireshark", cli: "terminal", bot: "discordBot", web: "globe", tools: "terminal"
  };

  function tagIcon(name) {
    const slug = TAG_ICONS[String(name).toLowerCase()];
    if (slug && ALLOWED_BRAND_FILES.has(slug)) return brandIcon(slug);
    return icon(slug || "code");
  }

  const PILL_BRANDS = {
    Warp: "warp", Docker: "docker", Wireshark: "wireshark",
    "Beekeeper Studio": "dbeaver", Postman: "postman", Insomnia: "insomnia",
    Figma: "figma", Discord: "discord", OBS: "obs", ShareX: "sharex",
    Tailscale: "tailscale", "SteelSeries GG": "steelseries"
  };

  function pillIcon(name) {
    return PILL_BRANDS[name] ? brandIcon(PILL_BRANDS[name]) : icon("appGrid");
  }

  function statusLabelText(status) {
    if (status === "dnd") return "do not disturb";
    if (status === "online") return "online";
    if (status === "idle") return "idle";
    return "offline";
  }

  function statusBadge(status) {
    const map = {
      dnd: { label: "Do not disturb", color: "#f23f43", inner: '<rect x="5.5" y="9" width="13" height="6" rx="3" fill="#0c0b0d"/>' },
      online: { label: "Online", color: "#23a55a", inner: '<circle cx="12" cy="12" r="4.6" fill="#0c0b0d"/>' },
      idle: { label: "Idle", color: "#f0b232", inner: '<path d="M15.5 6.5a6.5 6.5 0 1 0 2 8 5.5 5.5 0 0 1-2-8z" fill="#0c0b0d"/>' },
      offline: { label: "Offline", color: "#80848e", inner: '<circle cx="12" cy="12" r="4.2" fill="#0c0b0d"/>' }
    };
    const v = map[status] || map.offline;
    return `<span class="status-badge" role="img" aria-label="${esc(v.label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${v.color}"/>${v.inner}</svg></span>`;
  }

  /* ---------- display name rotator ---------- */
  function getDisplayNames() {
    const names = Array.isArray(DATA.profile && DATA.profile.displayNames)
      ? DATA.profile.displayNames.map((n) => String(n || "").trim()).filter(Boolean)
      : [];
    return names.length ? names : DEFAULT_DISPLAY_NAMES.slice();
  }

  function stopNameRotator() {
    if (rotatorTimer) window.clearTimeout(rotatorTimer);
    if (typingTimer) window.clearTimeout(typingTimer);
    rotatorTimer = null;
    typingTimer = null;
  }

  function startNameRotator() {
    stopNameRotator();
    const names = getDisplayNames();
    rotatorIndex = 0;
    const textEl = document.getElementById("profile-name-text");
    if (!textEl) return;
    textEl.textContent = names[0];
    if (names.length < 2) return;

    const scheduleNext = () => {
      rotatorTimer = window.setTimeout(() => {
        const el = document.getElementById("profile-name-text");
        if (!el) return;
        const cur = getDisplayNames();
        rotatorIndex = (rotatorIndex + 1) % cur.length;
        const nextWord = cur[rotatorIndex];
        if (prefersReducedMotion()) {
          el.textContent = nextWord;
          scheduleNext();
          return;
        }
        el.classList.add("is-fading");
        typingTimer = window.setTimeout(() => {
          const targetEl = document.getElementById("profile-name-text");
          if (!targetEl) return;
          targetEl.textContent = "";
          targetEl.classList.remove("is-fading");
          let i = 0;
          const step = () => {
            const liveEl = document.getElementById("profile-name-text");
            if (!liveEl) return;
            i++;
            liveEl.textContent = nextWord.slice(0, i);
            if (i < nextWord.length) typingTimer = window.setTimeout(step, 65);
            else scheduleNext();
          };
          step();
        }, 260);
      }, ROTATE_INTERVAL_MS);
    };
    scheduleNext();
  }

  /* ---------- Lanyard Discord + Spotify widget ---------- */
  function discordAvatarUrl(user, fallback) {
    const id = user && user.id ? String(user.id).trim() : "";
    const avatar = user && user.avatar ? String(user.avatar).trim() : "";
    if (/^\d{15,22}$/.test(id) && /^[a-zA-Z0-9_]+$/.test(avatar)) {
      const ext = avatar.startsWith("a_") ? "gif" : "png";
      return `https://cdn.discordapp.com/avatars/${id}/${avatar}.${ext}?size=256`;
    }
    return safeImgUrl(fallback, "assets/avatar.png");
  }

  function lanyardActivity(data) {
    const acts = Array.isArray(data && data.activities) ? data.activities : [];
    const main = acts.find((a) => a && a.type !== 4 && a.type !== 2);
    if (main) {
      const name = String(main.name || "").trim();
      const stateText = String(main.state || "").trim();
      if (main.type === 1) return `streaming ${name}`;
      if (main.type === 3) return `watching ${name}`;
      if (main.type === 5) return `competing in ${name}`;
      return name + (stateText ? ` · ${stateText}` : "");
    }
    if (data && data.listening_to_spotify && data.spotify) {
      return `listening to ${String(data.spotify.song || "")} — ${String(data.spotify.artist || "")}`;
    }
    return "";
  }

  function renderSpotifyLiveHtml() {
    const sp = state.liveDiscord && state.liveDiscord.spotify;
    if (!sp || !sp.song) return "";
    const art = safeImgUrl(sp.album_art_url, "assets/music/cover-daddy-issues.png");
    const url = safeHref(sp.track_id ? `https://open.spotify.com/track/${sp.track_id}` : "", {
      allowMailto: false,
      allowRelative: false
    });
    return (
      `<a class="spotify-live-card" ${externalAttrs(url)}>` +
      `<img class="spotify-live-cover" src="${esc(art)}" alt="" width="44" height="44" loading="lazy">` +
      `<div class="spotify-live-meta">` +
      `<span class="spotify-live-kicker">${brandIcon("spotify")} ${esc(t("listening_now"))}</span>` +
      `<p class="spotify-live-title">${esc(sp.song)}</p>` +
      `<p class="spotify-live-artist">${esc(sp.artist || "")}</p>` +
      `</div>` +
      icon("arrowUpRight", "arrow") +
      `</a>`
    );
  }

  function applyDiscordToDom() {
    const p = DATA.profile || {};
    const live = state.liveDiscord;
    const status = (live && live.status) || p.status || "offline";
    const avatarSrc = (live && live.avatar) || safeImgUrl(p.avatar, "assets/avatar.png");
    const displayName = (live && live.displayName) || p.name || "sipall";
    const handle = (live && live.handle) || p.handle || "@vallxyc";
    const activity = (live && live.activity) || "";

    const badge = document.querySelector(".status-badge");
    if (badge) badge.outerHTML = statusBadge(status);

    const avatarEl = document.getElementById("profile-avatar");
    if (avatarEl && avatarEl.getAttribute("src") !== avatarSrc) avatarEl.src = avatarSrc;

    // IMPORTANT: Favicon stays locked to the site logo! Never overwrite with Discord avatar.

    const handleEl = document.getElementById("profile-handle");
    if (handleEl) handleEl.textContent = handle;

    const statusLineEl = document.getElementById("discord-status-line");
    if (statusLineEl) {
      statusLineEl.textContent = `${displayName} · ${statusLabelText(status)}`;
      statusLineEl.setAttribute("data-status", status);
    }

    const titleEl = document.getElementById("card-title");
    if (titleEl) titleEl.textContent = activity || "no activity";

    const artistEl = document.getElementById("card-artist");
    if (artistEl) {
      artistEl.textContent = activity
        ? `discord · ${statusLabelText(status)}`
        : `discord status: ${statusLabelText(status)}`;
    }

    const spotWrap = document.getElementById("home-spotify-live");
    if (spotWrap) spotWrap.innerHTML = renderSpotifyLiveHtml();
  }

  async function updateDiscordStatus() {
    const rawId = (DATA.profile && DATA.profile.discordUserId) || DEFAULT_DISCORD_USER_ID;
    const id = /^\d{15,22}$/.test(String(rawId).trim()) ? String(rawId).trim() : DEFAULT_DISCORD_USER_ID;
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5500);
      const res = await fetch(`https://api.lanyard.rest/v1/users/${encodeURIComponent(id)}`, {
        signal: controller.signal
      });
      window.clearTimeout(timeout);
      if (!res.ok) throw new Error("bad status");
      const json = await res.json();
      if (!json || !json.success || !json.data) throw new Error("bad data");
      const d = json.data;
      const user = d.discord_user || {};
      const status = ["online", "idle", "dnd", "offline"].includes(d.discord_status)
        ? d.discord_status
        : "offline";
      state.liveDiscord = {
        status,
        avatar: discordAvatarUrl(user, DATA.profile && DATA.profile.avatar),
        displayName: user.global_name || user.display_name || user.username || DATA.profile.name || "sipall",
        handle: user.username ? `@${user.username}` : DATA.profile.handle || "@vallxyc",
        activity: lanyardActivity(d),
        spotify: d.listening_to_spotify && d.spotify ? d.spotify : null
      };
    } catch {
      /* fallback */
    } finally {
      state.lanyardLoading = false;
      applyDiscordToDom();
    }
  }

  /* ---------- API hydration, GhostSec WA stats & analytics ---------- */
  function mergeServerData(payload) {
    if (!payload || typeof payload !== "object") return;
    if (payload.profile && typeof payload.profile === "object") {
      const p = payload.profile;
      DATA.profile.displayNames =
        Array.isArray(p.displayNames) && p.displayNames.length ? p.displayNames : DEFAULT_DISPLAY_NAMES.slice();
      DATA.profile.name = DATA.profile.displayNames[1] || DATA.profile.displayNames[0] || "sipall";
      DATA.profile.handle = p.handle || p.discordHandle || DATA.profile.handle;
      DATA.profile.discordUserId = p.discordUserId || DEFAULT_DISCORD_USER_ID;
      DATA.profile.discordInvite = p.discordInvite || DEFAULT_DISCORD_INVITE;
      DATA.profile.email = p.email || DEFAULT_EMAIL;
      DATA.profile.bio = p.bio !== undefined ? p.bio : DATA.profile.bio;
      if (Array.isArray(p.timeline) && p.timeline.length) DATA.profile.timeline = p.timeline;
      if (Array.isArray(p.testimonials) && p.testimonials.length) DATA.profile.testimonials = p.testimonials;
      if (Array.isArray(p.techStack) && p.techStack.length) DATA.profile.techStack = p.techStack;
      if (p.music && typeof p.music === "object") {
        DATA.music = { ...DATA.music, ...p.music };
      }
      if (DATA.more && DATA.more.contact) {
        DATA.more.contact.email = DATA.profile.email;
        if (Array.isArray(p.socials) && p.socials.length) DATA.more.contact.socials = p.socials;
      }
    }
    if (payload.ghostsec && typeof payload.ghostsec === "object") {
      DATA.ghostsec = { ...DATA.ghostsec, ...payload.ghostsec };
    }
    if (Array.isArray(payload.projects)) DATA.projects = payload.projects;
    if (Array.isArray(payload.journal)) DATA.journal.posts = payload.journal;
    if (payload.visitors && typeof payload.visitors === "object") {
      state.visitors = {
        visits: Number(payload.visitors.visits || 0),
        unique: Number(payload.visitors.unique || 0)
      };
    }
    state.dataSource = "api";
  }

  async function hydrateFromApi() {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch("/api/site", {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      window.clearTimeout(timeout);
      if (!res.ok) throw new Error("api unavailable");
      const json = await res.json();
      if (json && json.version) applyVersionInfo(json.version);
      mergeServerData(json);
    } catch {
      state.dataSource = "config";
    } finally {
      state.siteLoading = false;
      rerenderAll();
    }
  }

  async function fetchGhostSecStats() {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 6000);
      const res = await fetch("/api/ghostsec-stats", { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok) throw new Error("stats unavailable");
      state.ghostStats = await res.json();
    } catch {
      state.ghostStats = {
        visible: false,
        followers: null,
        channelUrl: (DATA.ghostsec && DATA.ghostsec.whatsappChannelUrl) || DEFAULT_WA_URL,
        source: "offline"
      };
    } finally {
      state.statsLoading = false;
      updateGhostStatsDom();
    }
  }

  function animateCountUp(el, target) {
    if (!el) return;
    if (prefersReducedMotion() || target <= 0) {
      el.textContent = formatNumber(target);
      return;
    }
    const start = performance.now();
    const duration = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatNumber(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = formatNumber(target);
    };
    requestAnimationFrame(tick);
  }

  function updateGhostStatsDom() {
    const host = $("#ghost-stats-host");
    if (!host) return;
    const g = DATA.ghostsec || {};
    const waUrl = safeHref(g.whatsappChannelUrl || DEFAULT_WA_URL, { allowMailto: false, allowRelative: false });
    if (state.statsLoading) {
      host.innerHTML =
        '<div class="ghost-stats-card"><div class="ghost-stats-main">' +
        '<span class="skeleton skeleton-line" style="width:96px;height:28px;margin-bottom:6px"></span>' +
        '<span class="skeleton skeleton-line" style="width:180px"></span>' +
        "</div></div>";
      return;
    }
    const s = state.ghostStats;
    if (!s || !s.visible || !s.followers) {
      host.innerHTML = "";
      return;
    }
    const updatedLabel = s.updatedAt
      ? `update: ${new Date(s.updatedAt).toLocaleDateString(state.lang === "en" ? "en-US" : "id-ID")}`
      : "";
    host.innerHTML =
      `<div class="ghost-stats-card">` +
      `<div class="ghost-stats-main">` +
      `<span class="ghost-stats-num" id="ghost-wa-count">0</span>` +
      `<span class="ghost-stats-label">${esc(t("wa_followers"))}</span>` +
      (updatedLabel ? `<span class="ghost-stats-meta">${esc(updatedLabel)}</span>` : "") +
      `</div>` +
      `<a class="glass btn-glass ghost-cta ghost-cta-wa" ${externalAttrs(waUrl)}>` +
      icon("whatsapp") +
      `<span>${esc(t("wa_follow"))}</span>` +
      icon("arrowUpRight", "arrow") +
      `</a></div>`;
    animateCountUp($("#ghost-wa-count"), Number(s.followers));
  }

  async function trackVisitOnce() {
    try {
      if (window.sessionStorage.getItem("pall_visited") === "1") return;
      window.sessionStorage.setItem("pall_visited", "1");
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch("/api/analytics", { method: "POST" });
      if (res.ok) {
        const json = await res.json();
        state.visitors = {
          visits: Number(json.visits || 0),
          unique: Number(json.unique || 0)
        };
        const pill = $("#visitor-pill-text");
        if (pill && state.visitors.visits > 0) {
          pill.textContent = `${formatNumber(state.visitors.visits)} ${t("visitors_label")} · ${formatNumber(state.visitors.unique)} ${t("unique_label")}`;
        }
      }
    } catch {
      /* silent */
    }
  }

  async function loadGuestbook() {
    try {
      const res = await fetch("/api/guestbook");
      if (res.ok) {
        const json = await res.json();
        state.guestbook = Array.isArray(json.entries) ? json.entries : [];
      }
    } catch {
      state.guestbook = [];
    } finally {
      state.guestbookLoaded = true;
      if (state.tab === "more" && state.moreView === "guestbook") refreshMore();
    }
  }

  /* ---------- header / navbar ---------- */
  function renderHeader() {
    const items = [
      { id: "home", label: "home", icon: "home", href: "./" },
      { id: "music", label: "music", icon: "music", href: "?tab=music" },
      { id: "projects", label: "projects", icon: "folder", href: "?tab=projects" },
      { id: "journal", label: "journal", icon: "journal", href: "?tab=journal" },
      { id: "ghostsec", label: "GhostSec", icon: "shield", href: "?tab=ghostsec" },
      { id: "more", label: "more", icon: "dots", href: "?tab=more" }
    ];
    const brandName = getDisplayNames()[0] || "PallxXx";
    const navLinksHtml = (isMobile) =>
      items
        .map(
          (item) =>
            `<a href="${esc(item.href)}" class="nav-link${item.id === "ghostsec" ? " nav-link-ghostsec" : ""}${isMobile ? " nav-link-mobile" : ""}" data-tab="${esc(item.id)}">` +
            icon(item.icon) +
            `<span>${esc(item.label)}</span></a>`
        )
        .join("");

    $("#site-header").innerHTML =
      `<div class="nav-bar">` +
      `<a href="./" class="nav-brand" data-tab="home" aria-label="${esc(brandName)} — home">` +
      `<img class="nav-logo" id="nav-logo" src="${esc(versionedLocalAsset("assets/logo.png"))}" alt="Logo ${esc(brandName)}" width="28" height="28">` +
      `<span class="nav-brand-text">${esc(brandName)}</span></a>` +
      `<nav class="top-nav desktop-nav" aria-label="Navigasi utama">${navLinksHtml(false)}</nav>` +
      `<div class="nav-utils">` +
      `<button type="button" class="nav-util-btn nav-util-cmd" id="btn-cmd" aria-label="Command palette">` +
      icon("search") + `<span>Menu</span><kbd>⌘K</kbd></button>` +
      `<button type="button" class="nav-util-btn" id="btn-lang" aria-label="Ganti bahasa">${esc(state.lang.toUpperCase())}</button>` +
      `<div class="mobile-nav-actions">` +
      `<button type="button" class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Buka menu navigasi">` +
      `<span class="nav-toggle-open">${icon("menu")}</span>` +
      `<span class="nav-toggle-close" hidden>${icon("close")}</span>` +
      `</button></div></div></div>` +
      `<div class="mobile-nav-drawer" id="mobile-nav-drawer" hidden>` +
      `<nav class="mobile-nav-list" aria-label="Menu navigasi seluler">${navLinksHtml(true)}</nav></div>`;

    const logoEl = $("#nav-logo");
    if (logoEl) {
      logoEl.addEventListener("error", function onLogoErr() {
        logoEl.removeEventListener("error", onLogoErr);
        logoEl.src = versionedLocalAsset("assets/icon.png");
      });
    }
  }

  function setMobileMenu(open, { restoreFocus = false } = {}) {
    state.mobileMenuOpen = Boolean(open);
    const drawer = $("#mobile-nav-drawer");
    const toggle = $("#nav-toggle");
    if (!drawer || !toggle) return;
    drawer.hidden = !state.mobileMenuOpen;
    toggle.setAttribute("aria-expanded", String(state.mobileMenuOpen));
    toggle.setAttribute("aria-label", state.mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi");
    const openIcon = $(".nav-toggle-open", toggle);
    const closeIcon = $(".nav-toggle-close", toggle);
    if (openIcon) openIcon.hidden = state.mobileMenuOpen;
    if (closeIcon) closeIcon.hidden = !state.mobileMenuOpen;
    if (!state.mobileMenuOpen && restoreFocus) toggle.focus();
  }

  /* ---------- home ---------- */
  function renderHome() {
    const p = DATA.profile || {};
    const names = getDisplayNames();
    const inviteUrl = p.discordInvite || DEFAULT_DISCORD_INVITE;
    const eqBars = [0, 180, 360, 540, 720].map((d) => `<span style="animation-delay:${d}ms"></span>`).join("");
    const status = (state.liveDiscord && state.liveDiscord.status) || p.status || "offline";
    const avatarSrc = (state.liveDiscord && state.liveDiscord.avatar) || safeImgUrl(p.avatar, "assets/avatar.png");
    const displayName = (state.liveDiscord && state.liveDiscord.displayName) || p.name || "sipall";
    const handle = (state.liveDiscord && state.liveDiscord.handle) || p.handle || "@vallxyc";
    const activity = (state.liveDiscord && state.liveDiscord.activity) || "";
    const techStack = Array.isArray(p.techStack) ? p.techStack : [];
    const timeline = Array.isArray(p.timeline) ? p.timeline : [];
    const testimonials = Array.isArray(p.testimonials) ? p.testimonials : [];

    const visitorText =
      state.visitors.visits > 0
        ? `${formatNumber(state.visitors.visits)} ${t("visitors_label")} · ${formatNumber(state.visitors.unique)} ${t("unique_label")}`
        : `PallxXx · ${state.dataSource === "api" ? "live" : "offline"}`;

    return (
      `<div id="home" class="tab-panel" role="tabpanel" aria-label="home">` +
      `<div class="tab-inner"><section class="tab-section">` +
      `<div class="home-top">` +
      `<span class="avatar-wrap">` +
      `<img class="avatar" id="profile-avatar" src="${esc(avatarSrc)}" alt="Avatar ${esc(displayName)}" width="80" height="80">` +
      statusBadge(status) +
      `</span>` +
      `<div class="profile-meta">` +
      `<h1 class="profile-name" id="profile-name" aria-label="${esc(names.join(" / "))}">` +
      `<span id="profile-name-text" class="rotating-name">${esc(names[0])}</span>` +
      `<span class="typing-caret" aria-hidden="true"></span></h1>` +
      `<p class="profile-handle-row">` +
      `<span class="profile-handle" id="profile-handle">${esc(handle)}</span>` +
      `<button type="button" class="copy-inline-btn" data-copy-discord="${esc(handle)}" aria-label="Copy Discord username">${icon("copy")}<span>${esc(t("copy_user"))}</span></button>` +
      `<span class="profile-dot" aria-hidden="true">·</span>` +
      (state.lanyardLoading
        ? `<span class="skeleton skeleton-line" style="width:92px"></span>`
        : `<span class="discord-status-line" id="discord-status-line" data-status="${esc(status)}">${esc(displayName + " · " + statusLabelText(status))}</span>`) +
      `</p></div></div>` +
      `<p class="bio">${esc(p.bio || "")}</p>` +
      `<div class="home-actions">` +
      `<button type="button" class="glass btn-glass" data-open-commissions>${icon("briefcase")}<span>${esc(p.commissionsLabel || "commissions")}</span>${icon("arrowRight", "arrow")}</button>` +
      `<a class="glass btn-glass" ${externalAttrs(inviteUrl)}>${brandIcon("discord")}<span>${esc(p.discordLabel || "discord server")}</span>${icon("arrowUpRight", "arrow")}</a>` +
      `<a class="glass btn-glass btn-ghostsec" href="?tab=ghostsec" data-tab="ghostsec">${icon("shield")}<span>GhostSec</span>${icon("arrowRight", "arrow")}</a>` +
      `</div>` +
      `<div class="home-music"><article class="music-card">` +
      `<div class="music-card-left"><div class="music-card-info">` +
      `<span class="card-title" id="card-title">${esc(activity || (state.lanyardLoading ? "loading discord…" : "no activity"))}</span>` +
      `<p class="card-artist" id="card-artist">${esc(activity ? `discord · ${statusLabelText(status)}` : `discord status: ${statusLabelText(status)}`)}</p>` +
      `</div></div>` +
      `<div class="music-card-meta"><span class="eq" aria-hidden="true">${eqBars}</span></div>` +
      `</article>` +
      `<div id="home-spotify-live">${renderSpotifyLiveHtml()}</div>` +
      `</div>` +
      `<div class="home-footer-row">` +
      `<p class="home-clock"><span id="live-clock">${localClock()}</span></p>` +
      `<span class="visitor-pill"><span class="visitor-dot" aria-hidden="true"></span><span id="visitor-pill-text">${esc(visitorText)}</span></span>` +
      `</div>` +
      (techStack.length
        ? `<div class="home-block"><h2 class="section-mini-head"><span>${esc(t("tech_stack"))}</span></h2><ul class="tech-grid">` +
          techStack
            .map(
              (item) =>
                `<li class="tech-chip">${brandIcon(item.icon)}<span>${esc(item.name || "")}</span></li>`
            )
            .join("") +
          `</ul></div>`
        : "") +
      (timeline.length
        ? `<div class="home-block"><h2 class="section-mini-head"><span>${esc(t("timeline"))}</span></h2><ol class="timeline-list">` +
          timeline
            .map(
              (item) =>
                `<li class="timeline-item"><span class="timeline-year">${esc(item.year || "")}</span><h3 class="timeline-title">${esc(item.title || "")}</h3><p class="timeline-text">${esc(item.text || "")}</p></li>`
            )
            .join("") +
          `</ol></div>`
        : "") +
      (testimonials.length
        ? `<div class="home-block"><h2 class="section-mini-head"><span>${esc(t("testimonials"))}</span></h2><ul class="testimonials-grid">` +
          testimonials
            .map(
              (item) =>
                `<li class="testimonial-card"><p class="testimonial-quote">"${esc(item.quote || "")}"</p><div class="testimonial-author"><strong>${esc(item.name || "")}</strong><span>${esc(item.role || "")}</span></div></li>`
            )
            .join("") +
          `</ul></div>`
        : "") +
      `</section></div></div>`
    );
  }

  /* ---------- music + persistent mini player ---------- */
  function getSpotifyUrls() {
    const m = DATA.music || {};
    const embedType = m.embedType === "playlist" ? "playlist" : "album";
    const embedId = /^[a-zA-Z0-9]+$/.test(String(m.embedId || "")) ? String(m.embedId) : "64uUQtKfndQguejYmA40lL";
    return {
      embedType,
      embedId,
      name: m.embedName || "Spotify",
      embedUrl: `https://open.spotify.com/embed/${embedType}/${embedId}?utm_source=generator&theme=0`,
      openUrl: `https://open.spotify.com/${embedType}/${embedId}`
    };
  }

  function renderMusic() {
    const m = DATA.music || {};
    const sp = getSpotifyUrls();
    const height = Math.max(152, Math.min(800, Number(m.embedHeight) || 480));
    const eqBars = [0, 160, 320, 480, 640].map((d) => `<span style="animation-delay:${d}ms"></span>`).join("");
    return (
      `<div id="music" class="tab-panel" role="tabpanel" aria-label="music" hidden>` +
      `<div class="tab-inner"><section class="tab-section">` +
      `<header class="page-head"><h2>${esc(m.title || "music")}</h2><p>${esc(m.subtitle || "")}</p></header>` +
      `<div class="music-shell">` +
      `<div class="spotify-top"><span class="spotify-name">${esc(sp.name)}</span><span class="spotify-eq" aria-hidden="true">${eqBars}</span></div>` +
      `<iframe class="spotify-frame" title="Spotify player — ${esc(sp.name)}" src="${esc(sp.embedUrl)}" width="100%" height="${height}" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>` +
      `<div class="spotify-foot"><p class="spotify-note">${esc(m.note || "")}</p>` +
      `<div style="display:flex;align-items:center;gap:10px">` +
      `<button type="button" class="glass btn-glass" data-open-mini-player>${brandIcon("spotify")}<span>Mini player</span></button>` +
      `<a class="spotify-open" ${externalAttrs(sp.openUrl)}><span>${esc(m.openLabel || "open in spotify")}</span>${icon("arrowUpRight")}</a>` +
      `</div></div></div>` +
      `<p class="music-caption">${esc(m.description || "")}</p>` +
      `</section></div></div>`
    );
  }

  function renderMiniPlayer() {
    const root = $("#player-root");
    if (!root) return;
    const sp = getSpotifyUrls();
    if (!state.playerOpen) {
      root.innerHTML =
        `<button type="button" class="mini-player-fab" data-open-mini-player aria-label="Buka mini player Spotify">` +
        brandIcon("spotify") + `<span>Spotify</span></button>`;
      return;
    }
    root.innerHTML =
      `<aside class="mini-player${state.playerMinimized ? " is-min" : ""}" aria-label="${esc(t("mini_player"))}">` +
      `<div class="mini-player-bar">` +
      `<span class="mini-player-bar-title">${brandIcon("spotify")}<strong>${esc(sp.name)}</strong></span>` +
      `<div class="mini-player-btns">` +
      `<button type="button" class="mini-player-btn" data-toggle-mini-player aria-label="Minimize player">${icon("minus")}</button>` +
      `<button type="button" class="mini-player-btn" data-close-mini-player aria-label="Tutup player">${icon("close")}</button>` +
      `</div></div>` +
      `<iframe title="${esc(sp.name)} mini" src="${esc(sp.embedUrl)}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>` +
      `</aside>`;
  }

  /* ---------- projects (with tag filters) ---------- */
  function getFilteredProjects() {
    const all = Array.isArray(DATA.projects) ? DATA.projects : [];
    if (state.projectTag === "all") return all;
    return all.filter((p) => (Array.isArray(p.tags) ? p.tags.map((x) => String(x).toLowerCase()).includes(state.projectTag) : false));
  }

  function renderProjects() {
    const all = Array.isArray(DATA.projects) ? DATA.projects : [];
    const tagSet = new Set();
    all.forEach((p) => (Array.isArray(p.tags) ? p.tags.forEach((tg) => tagSet.add(String(tg).toLowerCase())) : null));
    const tags = Array.from(tagSet).slice(0, 12);
    const list = getFilteredProjects();
    if (state.projectIndex >= list.length) state.projectIndex = 0;

    const filterHtml = tags.length
      ? `<div class="filter-bar" role="group" aria-label="Filter tag proyek">` +
        `<button type="button" class="filter-chip${state.projectTag === "all" ? " is-active" : ""}" data-proj-tag="all">${esc(t("all_tags"))}</button>` +
        tags.map((tg) => `<button type="button" class="filter-chip${state.projectTag === tg ? " is-active" : ""}" data-proj-tag="${esc(tg)}">${esc(tg)}</button>`).join("") +
        `</div>`
      : "";

    if (!list.length) {
      return (
        `<div id="projects" class="tab-panel" role="tabpanel" aria-label="projects" hidden>` +
        `<div class="tab-inner"><section class="tab-section">` +
        `<header class="page-head"><h2>projects</h2><p>belum ada proyek pada filter ini.</p></header>` +
        filterHtml +
        `</section></div></div>`
      );
    }

    const slides = list
      .map((project, index) => {
        const isActive = index === state.projectIndex;
        const metric = project.metric
          ? `<span class="project-metric"><strong>${esc(project.metric)}</strong><span>${esc(project.metricLabel || "")}</span></span>`
          : "";
        return (
          `<a class="project-slide${isActive ? " active" : ""}" data-index="${index}" ${externalAttrs(project.url || "#")}>` +
          `<img src="${esc(safeImgUrl(project.image, "assets/banners/project-pallsec.webp"))}" alt="${esc(project.title)} preview" width="960" height="540" loading="${index === 0 ? "eager" : "lazy"}">` +
          `<span class="project-slide-overlay">` +
          `<span class="project-slide-info">` +
          `<span class="project-title">${esc(project.title)}${icon("arrowUpRight")}</span>` +
          `<span class="project-date">${esc(project.date || "")}</span>` +
          `</span>${metric}</span></a>`
        );
      })
      .join("");

    const dots = list
      .map(
        (project, index) =>
          `<button type="button" class="carousel-dot${index === state.projectIndex ? " active" : ""}" data-project-dot="${index}" aria-label="${esc(project.title)}"></button>`
      )
      .join("");

    return (
      `<div id="projects" class="tab-panel" role="tabpanel" aria-label="projects" hidden>` +
      `<div class="tab-inner"><section class="tab-section">` +
      filterHtml +
      `<div class="carousel" data-swipe-ignore="true"><div class="carousel-stage">${slides}</div></div>` +
      `<div class="carousel-controls">` +
      `<button type="button" class="glass carousel-btn" data-project-prev aria-label="Proyek sebelumnya">${icon("arrowLeft")}</button>` +
      `<div class="carousel-dots">${dots}</div>` +
      `<button type="button" class="glass carousel-btn" data-project-next aria-label="Proyek berikutnya">${icon("arrowRight")}</button>` +
      `</div>` +
      `<div class="project-panel-wrap" id="project-panel" aria-live="polite">${renderProjectPanel(state.projectIndex)}</div>` +
      `</section></div></div>`
    );
  }

  function renderProjectPanel(index) {
    const list = getFilteredProjects();
    const project = list[index];
    if (!project) return "";
    const stats = Array.isArray(project.stats) && project.stats.length
      ? `<dl class="project-stats">${project.stats.map((s) => `<div><dd>${esc(s.value)}</dd><dt>${esc(s.label)}</dt></div>`).join("")}</dl>`
      : "";
    const moreStats = Array.isArray(project.moreStats) && project.moreStats.length
      ? `<button type="button" class="glass btn-glass project-more-btn" data-more-stats aria-expanded="false"><span>show more stats</span>${icon("chevronDown", "chevron")}</button>` +
        `<div class="project-more-grid"><div class="project-more-inner"><dl class="project-more-list">${project.moreStats.map((s) => `<div><dd>${esc(s.value)}</dd><dt>${esc(s.label)}</dt></div>`).join("")}</dl></div></div>`
      : "";
    const tags = (Array.isArray(project.tags) ? project.tags : [])
      .map((tag) => `<span class="glass tag">${tagIcon(tag)}<span>${esc(tag)}</span></span>`)
      .join("");
    const source = project.sourceUrl && safeHref(project.sourceUrl) !== "#"
      ? `<a class="glass btn-glass" ${externalAttrs(project.sourceUrl)}>${brandIcon("github")}<span>${esc(t("source"))}</span>${icon("arrowUpRight")}</a>`
      : "";
    return `<p class="project-description">${esc(project.description || "")}</p>${stats}${moreStats}<div class="project-tags">${tags}${source}</div>`;
  }

  function setProject(index) {
    const list = getFilteredProjects();
    if (!list.length) return;
    state.projectIndex = ((index % list.length) + list.length) % list.length;
    $$(".project-slide").forEach((slide, i) => {
      slide.classList.toggle("active", i === state.projectIndex);
      slide.classList.toggle("is-hidden-link", i !== state.projectIndex);
    });
    $$(".carousel-dot").forEach((dot, i) => {
      dot.classList.toggle("active", i === state.projectIndex);
    });
    const panel = $("#project-panel");
    if (panel) panel.innerHTML = renderProjectPanel(state.projectIndex);
  }

  /* ---------- journal (search, tags, Markdown, share, related, RSS) ---------- */
  function getAllJournalPosts() {
    return (DATA.journal && Array.isArray(DATA.journal.posts)) ? DATA.journal.posts : [];
  }

  function getFilteredJournal() {
    const q = state.journalQuery.trim().toLowerCase();
    const tg = state.journalTag;
    return getAllJournalPosts().filter((post) => {
      if (tg !== "all") {
        const pt = Array.isArray(post.tags) ? post.tags.map((x) => String(x).toLowerCase()) : [];
        if (!pt.includes(tg)) return false;
      }
      if (!q) return true;
      const hay = `${post.title || ""} ${post.excerpt || ""} ${(post.content || []).join(" ")} ${(post.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderJournal() {
    const j = DATA.journal || {};
    const posts = getAllJournalPosts();
    const activePost = state.postId ? posts.find((x) => x.id === state.postId) : null;

    if (activePost) {
      const related = posts
        .filter((p) => p.id !== activePost.id)
        .filter((p) => {
          const aTags = Array.isArray(activePost.tags) ? activePost.tags : [];
          const pTags = Array.isArray(p.tags) ? p.tags : [];
          return !aTags.length || pTags.some((tg) => aTags.includes(tg));
        })
        .slice(0, 2);

      const postShareUrl = `${window.location.origin}/?tab=journal&post=${encodeURIComponent(activePost.id)}`;
      return (
        `<div id="journal" class="tab-panel" role="tabpanel" aria-label="journal" hidden>` +
        `<div class="tab-inner"><section class="tab-section">` +
        `<button type="button" class="back-btn" data-journal-back>${icon("arrowLeft")}<span>${esc(j.title || "journal")}</span></button>` +
        `<header class="page-head"><h2>${esc(activePost.title)}</h2><p>${esc(activePost.dateLabel || activePost.date || "")}${activePost.readTime ? " · " + esc(activePost.readTime) : ""}</p></header>` +
        `<article class="journal-article">` +
        (activePost.excerpt ? `<blockquote class="article-quote">${esc(activePost.excerpt)}</blockquote>` : "") +
        (Array.isArray(activePost.tags) && activePost.tags.length
          ? `<div class="post-tags" style="margin-bottom:14px">${activePost.tags.map((tg) => `<span class="post-tag">#${esc(tg)}</span>`).join("")}</div>`
          : "") +
        `<div class="md-body">${renderMarkdownBlocks(activePost.content)}</div>` +
        `</article>` +
        `<div class="article-actions">` +
        `<button type="button" class="glass btn-glass" data-journal-back>${icon("arrowLeft")}<span>${esc(t("back"))}</span></button>` +
        `<button type="button" class="glass btn-glass" data-copy-link="${esc(postShareUrl)}">${icon("share")}<span>${esc(t("share_link"))}</span></button>` +
        (activePost.url ? `<a class="glass btn-glass" ${externalAttrs(activePost.url)}><span>${esc(t("visit"))}</span>${icon("arrowUpRight")}</a>` : "") +
        `</div>` +
        (related.length
          ? `<div class="related-posts"><h3 class="section-mini-head"><span>${esc(t("related_posts"))}</span></h3><div class="related-list">` +
            related.map((r) => `<button type="button" class="related-card" data-open-post="${esc(r.id)}"><strong>${esc(r.title)}</strong><span>${esc(r.dateLabel || r.date || "")} · ${esc(r.readTime || "")}</span></button>`).join("") +
            `</div></div>`
          : "") +
        `</section></div></div>`
      );
    }

    const tagSet = new Set();
    posts.forEach((p) => (Array.isArray(p.tags) ? p.tags.forEach((tg) => tagSet.add(String(tg).toLowerCase())) : null));
    const tags = Array.from(tagSet).slice(0, 12);
    const list = getFilteredJournal();

    return (
      `<div id="journal" class="tab-panel" role="tabpanel" aria-label="journal" hidden>` +
      `<div class="tab-inner"><section class="tab-section">` +
      `<header class="page-head"><h2>${esc(j.title || "journal")}</h2><p>${esc(j.subtitle || "")}</p></header>` +
      `<div class="search-row">` +
      `<input type="search" id="journal-search" class="search-input" value="${esc(state.journalQuery)}" placeholder="${esc(t("search_posts"))}" aria-label="${esc(t("search_posts"))}">` +
      `<a class="rss-link" href="/rss.xml" target="_blank" rel="noopener noreferrer">${icon("rss")}<span>RSS</span></a>` +
      `</div>` +
      (tags.length
        ? `<div class="filter-bar"><button type="button" class="filter-chip${state.journalTag === "all" ? " is-active" : ""}" data-journal-tag="all">${esc(t("all_tags"))}</button>` +
          tags.map((tg) => `<button type="button" class="filter-chip${state.journalTag === tg ? " is-active" : ""}" data-journal-tag="${esc(tg)}">#${esc(tg)}</button>`).join("") +
          `</div>`
        : "") +
      `<div id="journal-list-wrap">` +
      `<ul class="journal-list">` +
      (list.length
        ? list
            .map(
              (post) =>
                `<li><a class="journal-card" href="?tab=journal&amp;post=${encodeURIComponent(post.id || "")}" data-open-post="${esc(post.id)}">` +
                `<span class="journal-body">` +
                `<span class="journal-meta"><time datetime="${esc(post.date || "")}">${esc(post.dateLabel || post.date || "")}</time><span aria-hidden="true">·</span><span>${esc(post.readTime || "2 min read")}</span></span>` +
                `<span class="journal-title">${esc(post.title)}</span>` +
                `<span class="journal-excerpt">${esc(post.excerpt || "")}</span>` +
                (Array.isArray(post.tags) && post.tags.length
                  ? `<span class="post-tags">${post.tags.map((tg) => `<span class="post-tag">#${esc(tg)}</span>`).join("")}</span>`
                  : "") +
                `</span></a></li>`
            )
            .join("")
        : `<li class="empty-note">${esc(t("no_posts"))}</li>`) +
      `</ul></div></section></div></div>`
    );
  }

  function refreshJournal() {
    const oldEl = $("#journal");
    if (!oldEl) return;
    const isHidden = oldEl.hidden;
    oldEl.outerHTML = renderJournal();
    const nextEl = $("#journal");
    if (nextEl) nextEl.hidden = isHidden;
  }

  /* ---------- GhostSec v2 ---------- */
  function renderGhostSecLinkIcon(kind) {
    if (kind === "discord") return brandIcon("discord");
    if (kind === "whatsapp") return icon("whatsapp");
    if (kind === "email") return icon("mail");
    if (kind === "website") return icon("globe");
    return icon("arrowUpRight");
  }

  function renderGhostSec() {
    const g = DATA.ghostsec || {};
    const accent = safeHexColor(g.accentColor, "#dc2626");
    const banner = safeImgUrl(g.banner, "assets/banners/ghostsec.webp");
    const waUrl = safeHref(g.whatsappChannelUrl || DEFAULT_WA_URL, { allowMailto: false, allowRelative: false });
    const dcUrl = safeHref(g.discordUrl || DEFAULT_DISCORD_INVITE, { allowMailto: false, allowRelative: false });
    const webUrl = safeHref(g.websiteUrl || DEFAULT_GHOST_WEBSITE, { allowMailto: false, allowRelative: false });
    const features = Array.isArray(g.features) ? g.features : [];
    const rules = Array.isArray(g.rules) ? g.rules : [];
    const team = Array.isArray(g.team) ? g.team : [];
    const changelog = Array.isArray(g.changelog) ? g.changelog : [];
    const faqs = Array.isArray(g.faqs) ? g.faqs : [];
    const gallery = Array.isArray(g.gallery) ? g.gallery : [];

    const styleVars = `--ghost-accent:${accent};--ghost-soft:${hexToRgba(accent, 0.14)};--ghost-border:${hexToRgba(accent, 0.38)};--ghost-glow:${hexToRgba(accent, 0.24)};`;

    const primaryLinks = [
      `<a class="glass btn-glass ghost-cta ghost-cta-wa" ${externalAttrs(waUrl)}>${icon("whatsapp")}<span>${esc(t("wa_follow"))}</span>${icon("arrowUpRight", "arrow")}</a>`,
      `<a class="glass btn-glass ghost-cta ghost-cta-primary" ${externalAttrs(dcUrl)}>${brandIcon("discord")}<span>${esc(t("join_discord"))}</span>${icon("arrowUpRight", "arrow")}</a>`,
      `<a class="glass btn-glass ghost-cta" ${externalAttrs(webUrl)}>${icon("globe")}<span>${esc(t("ghost_website"))}</span>${icon("arrowUpRight", "arrow")}</a>`
    ];
    const extraLinks = (Array.isArray(g.links) ? g.links : [])
      .filter((l) => !["whatsapp", "discord", "website"].includes(String(l.kind)))
      .map(
        (l) =>
          `<a class="glass btn-glass ghost-cta" ${externalAttrs(l.url, { allowMailto: true, allowRelative: false })}>${renderGhostSecLinkIcon(l.kind)}<span>${esc(l.label || "Open")}</span>${icon("arrowUpRight", "arrow")}</a>`
      );

    return (
      `<div id="ghostsec" class="tab-panel" role="tabpanel" aria-label="GhostSec" hidden>` +
      `<div class="tab-inner ghost-tab-inner"><section class="tab-section ghost-section" style="${styleVars}">` +
      `<div class="ghost-hero">` +
      `<img class="ghost-hero-img" src="${esc(banner)}" alt="${esc(g.name || "GhostSec")} banner" width="960" height="420" loading="lazy">` +
      `<div class="ghost-hero-scrim" aria-hidden="true"></div>` +
      `<div class="ghost-hero-body">` +
      `<span class="ghost-badge">${icon("shield")}<span>security community</span></span>` +
      `<h2 class="ghost-title">${esc(g.name || "GhostSec")}</h2>` +
      `<p class="ghost-tagline">${esc(g.tagline || "Tindakan Adalah Kunci Dasar Semua Kesuksesan")}</p>` +
      (g.subtitleEs ? `<p class="ghost-subtitle-es">${esc(g.subtitleEs)}</p>` : "") +
      `</div></div>` +
      `<div id="ghost-stats-host"></div>` +
      `<div class="ghost-links">${primaryLinks.concat(extraLinks).join("")}</div>` +
      `<div class="ghost-desc-card"><p>${esc(g.description || "")}</p></div>` +
      (g.about
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_about"))}</h3><div class="ghost-desc-card"><p>${esc(g.about)}</p></div></div>`
        : "") +
      (features.length
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_features"))}</h3><ul class="ghost-features">` +
          features
            .map(
              (f) =>
                `<li class="ghost-feature">${icon(safeSlugId(f.icon) || "shield", "ghost-feature-watermark")}` +
                `<span class="ghost-feature-icon">${icon(safeSlugId(f.icon) || "shield")}</span>` +
                `<span class="ghost-feature-title">${esc(f.title || "")}</span>` +
                `<span class="ghost-feature-text">${esc(f.text || "")}</span></li>`
            )
            .join("") +
          `</ul></div>`
        : "") +
      (rules.length
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_rules"))}</h3><ol class="ghost-rules-list">` +
          rules.map((r, idx) => `<li><span class="ghost-rule-num">${idx + 1}</span><span>${esc(r)}</span></li>`).join("") +
          `</ol></div>`
        : "") +
      (team.length
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_team"))}</h3><ul class="ghost-team-grid">` +
          team
            .map(
              (m) =>
                `<li class="ghost-team-card"><h4 class="ghost-team-name">${esc(m.name || "")}</h4><span class="ghost-team-role">${esc(m.role || "")}</span><p class="ghost-team-bio">${esc(m.bio || "")}</p></li>`
            )
            .join("") +
          `</ul></div>`
        : "") +
      (changelog.length
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_changelog"))}</h3><ol class="timeline-list">` +
          changelog
            .map(
              (c) =>
                `<li class="timeline-item"><span class="timeline-year">${esc(c.date || "")}</span><h4 class="timeline-title">${esc(c.title || "")}</h4><p class="timeline-text">${esc(c.text || "")}</p></li>`
            )
            .join("") +
          `</ol></div>`
        : "") +
      (faqs.length
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_faq"))}</h3><div class="faq-accordion">` +
          faqs
            .map((f, idx) => {
              const open = state.ghostOpenFaq === idx;
              return (
                `<div class="faq-acc-item${open ? " is-open" : ""}">` +
                `<button type="button" class="faq-acc-btn" data-ghost-faq="${idx}" aria-expanded="${open}"><span>${esc(f.q || "")}</span>${icon("chevronDown")}</button>` +
                `<div class="faq-acc-panel"${open ? "" : " hidden"}>${esc(f.a || "")}</div></div>`
              );
            })
            .join("") +
          `</div></div>`
        : "") +
      (gallery.length
        ? `<div class="ghost-block"><h3 class="ghost-heading">${esc(t("ghost_gallery"))}</h3><ul class="ghost-gallery">` +
          gallery
            .map((item) => {
              const src = safeImgUrl(item.image, "assets/banners/ghostsec.webp");
              const caption = String(item.caption || "");
              return (
                `<li><button type="button" class="ghost-gallery-card" data-lightbox-src="${esc(src)}" data-lightbox-caption="${esc(caption)}" aria-label="Perbesar: ${esc(caption || "GhostSec")}">` +
                `<img src="${esc(src)}" alt="${esc(caption || "GhostSec")}" width="480" height="300" loading="lazy">` +
                `<span class="ghost-gallery-caption">${esc(caption)}</span></button></li>`
              );
            })
            .join("") +
          `</ul></div>`
        : "") +
      `</section></div></div>`
    );
  }

  /* ---------- more (setup, contact + form, guestbook, commissions) ---------- */
  function renderMoreMain() {
    const more = DATA.more || {};
    const tiles = (Array.isArray(more.tiles) ? more.tiles : [])
      .map((tile) => {
        if (tile.action === "external" && tile.url) {
          return (
            `<li${tile.wide ? ' class="wide"' : ""}>` +
            `<a class="more-tile${tile.wide ? " wide" : ""}" ${externalAttrs(tile.url)}>` +
            icon(safeSlugId(tile.icon) || "globe", "more-ghost") +
            `<span class="more-tile-row"><span class="more-tile-text"><span class="more-tile-title">${esc(tile.title)}</span><span class="more-tile-sub">${esc(tile.subtitle || "")}</span></span>${icon("arrowUpRight", "more-tile-arrow")}</span></a></li>`
          );
        }
        const attr = tile.action === "modal" ? `data-open-commissions` : `data-more-view="${esc(tile.id)}"`;
        return (
          `<li${tile.wide ? ' class="wide"' : ""}>` +
          `<button type="button" class="more-tile${tile.wide ? " wide" : ""}" ${attr}>` +
          icon(safeSlugId(tile.icon) || "code", "more-ghost") +
          `<span class="more-tile-row"><span class="more-tile-text"><span class="more-tile-title">${esc(tile.title)}</span><span class="more-tile-sub">${esc(tile.subtitle || "")}</span></span>${icon("arrowRight", "more-tile-arrow")}</span></button></li>`
        );
      })
      .join("");
    return `<div class="more-view"><header class="page-head"><h2>${esc(more.title || "more")}</h2><p>${esc(more.subtitle || "")}</p></header><ul class="more-grid">${tiles}</ul></div>`;
  }

  function renderMoreSetup() {
    const s = (DATA.more && DATA.more.setup) || {};
    const sections = (Array.isArray(s.sections) ? s.sections : [])
      .map((sec) => {
        let body = "";
        const items = Array.isArray(sec.items) ? sec.items : [];
        if (sec.layout === "pills") {
          body = `<ul class="setup-pills">${items.map((n) => `<li class="setup-pill">${pillIcon(n)}<span>${esc(n)}</span></li>`).join("")}</ul>`;
        } else if (sec.layout === "daily") {
          body = `<ul class="daily-grid">${items.map((it) => `<li class="daily-card"><span class="daily-icon">${it.brand ? brandIcon(it.brand) : icon(safeSlugId(it.icon) || "code")}</span><span><span class="daily-name">${esc(it.name)}</span><span class="daily-sub">${esc(it.label)}</span></span></li>`).join("")}</ul>`;
        } else if (sec.layout === "split") {
          body = `<div class="setup-split">${items.map((it) => `<div><span class="setup-label">${icon(safeSlugId(it.icon) || "code")}<span>${esc(it.label)}</span></span><span class="setup-split-name${it.mono ? " mono" : ""}">${esc(it.name)}</span><span class="setup-sub">${esc(it.sub || "")}</span></div>`).join("")}</div>`;
        } else {
          body = `<ul class="setup-grid">${items.map((it) => `<li class="setup-card size-${safeSlugId(it.size) || "third"}${it.large ? " large" : ""}"><span class="setup-label">${icon(safeSlugId(it.icon) || "code")}<span>${esc(it.label)}</span></span><span class="setup-card-main"><span class="setup-name">${esc(it.name)}</span>${it.sub ? `<span class="setup-sub">${esc(it.sub)}</span>` : ""}${Array.isArray(it.lines) ? `<span class="setup-lines">${it.lines.map((l) => `<span>${esc(l)}</span>`).join("")}</span>` : ""}</span>${it.large ? icon(safeSlugId(it.icon) || "code", "setup-ghost") : ""}</li>`).join("")}</ul>`;
        }
        return `<section class="setup-section"><h3>${esc(sec.title || "")}</h3>${body}</section>`;
      })
      .join("");
    return `<div class="more-subview"><button type="button" class="back-btn" data-more-view="main">${icon("arrowLeft")}<span>${esc(t("back"))}</span></button><header class="page-head subview-head"><h2>${esc(s.title || "setup")}</h2><p>${esc(s.subtitle || "")}</p></header><div class="setup-sections">${sections}</div></div>`;
  }

  function renderMoreContact() {
    const c = (DATA.more && DATA.more.contact) || {};
    const email = c.email || DATA.profile.email || DEFAULT_EMAIL;
    const socials = Array.isArray(c.socials) ? c.socials : [];
    const socialsHtml = socials
      .map((s) => {
        const top = `<span class="contact-social-top">${brandIcon(s.brand, "brand")}${s.copy ? icon("copy", "mini-arrow") : icon("arrowUpRight", "mini-arrow")}</span>`;
        const body = `<span class="contact-social-body"><span class="contact-social-label">${esc(s.label)}</span><span class="contact-social-handle">${esc(s.handle)}</span></span>`;
        return s.copy || !s.url
          ? `<button type="button" class="contact-card contact-social" data-copy-text="${esc(s.handle)}">${top}${body}</button>`
          : `<a class="contact-card contact-social" ${externalAttrs(s.url)}>${top}${body}</a>`;
      })
      .join("");
    return (
      `<div class="more-subview">` +
      `<button type="button" class="back-btn" data-more-view="main">${icon("arrowLeft")}<span>${esc(t("back"))}</span></button>` +
      `<header class="page-head subview-head"><h2>${esc(c.title || "contact")}</h2><p>${esc(c.subtitle || "")}</p></header>` +
      `<div class="contact-grid">` +
      `<button type="button" class="contact-card contact-email" data-copy-text="${esc(email)}" aria-label="Salin alamat email">` +
      icon("mail", "contact-ghost") +
      `<span class="contact-label">${icon("mail")}<span>email</span></span>` +
      `<span class="contact-email-row"><span class="contact-email-text">${esc(email)}</span><span class="copy-chip">${icon("copy")}<span class="copy-label">${esc(c.copyLabel || "copy")}</span></span></span>` +
      `</button>${socialsHtml}</div>` +
      `<form class="v2-form" id="contact-form" novalidate>` +
      `<h3 class="section-mini-head" style="margin-bottom:4px"><span>${esc(t("contact_form_title"))}</span></h3>` +
      `<div class="hp-field" aria-hidden="true"><label>Leave blank<input type="text" name="hp" tabindex="-1" autocomplete="off"></label></div>` +
      `<div class="v2-form-row">` +
      `<div class="v2-field"><label for="cf-name">Nama</label><input class="v2-input" id="cf-name" name="name" maxlength="80" required></div>` +
      `<div class="v2-field"><label for="cf-email">Email</label><input class="v2-input" id="cf-email" name="email" type="email" maxlength="120" required></div>` +
      `</div>` +
      `<div class="v2-field"><label for="cf-subject">Subjek</label><input class="v2-input" id="cf-subject" name="subject" maxlength="120" required></div>` +
      `<div class="v2-field"><label for="cf-msg">Pesan</label><textarea class="v2-textarea" id="cf-msg" name="message" maxlength="2000" required></textarea></div>` +
      `<div><button type="submit" class="glass btn-glass" id="cf-submit">${icon("mail")}<span>${esc(t("send_btn"))}</span></button>` +
      `<p class="v2-form-status" id="cf-status" role="status"></p></div></form></div>`
    );
  }

  function renderMoreGuestbook() {
    const listHtml = !state.guestbookLoaded
      ? `<div class="skeleton" style="height:64px;margin-top:16px"></div>`
      : state.guestbook.length
      ? `<ul class="gb-list">${state.guestbook
          .map(
            (e) =>
              `<li class="gb-card"><div class="gb-head"><strong>${esc(e.name)}</strong><span>${esc((e.createdAt || "").slice(0, 10))}</span></div><p>${esc(e.message)}</p></li>`
          )
          .join("")}</ul>`
      : `<p class="empty-note" style="margin-top:16px">${esc(t("gb_empty"))}</p>`;

    return (
      `<div class="more-subview">` +
      `<button type="button" class="back-btn" data-more-view="main">${icon("arrowLeft")}<span>${esc(t("back"))}</span></button>` +
      `<header class="page-head subview-head"><h2>${esc(t("gb_title"))}</h2><p>${esc(t("gb_sub"))}</p></header>` +
      `<form class="v2-form" id="guestbook-form" novalidate>` +
      `<div class="hp-field" aria-hidden="true"><label>Leave blank<input type="text" name="hp" tabindex="-1" autocomplete="off"></label></div>` +
      `<div class="v2-field"><label for="gb-name">Nama</label><input class="v2-input" id="gb-name" name="name" maxlength="60" required></div>` +
      `<div class="v2-field"><label for="gb-msg">Pesan</label><textarea class="v2-textarea" id="gb-msg" name="message" maxlength="400" required></textarea></div>` +
      `<div><button type="submit" class="glass btn-glass" id="gb-submit">${icon("chat")}<span>${esc(t("gb_submit"))}</span></button>` +
      `<p class="v2-form-status" id="gb-status" role="status"></p></div></form>` +
      listHtml + `</div>`
    );
  }

  function renderMorePanel() {
    if (state.moreView === "setup") return renderMoreSetup();
    if (state.moreView === "contact") return renderMoreContact();
    if (state.moreView === "guestbook") return renderMoreGuestbook();
    return renderMoreMain();
  }

  function refreshMore() {
    const inner = $("#more-inner");
    if (inner) inner.innerHTML = renderMorePanel();
  }

  function renderMore() {
    return `<div id="more" class="tab-panel" role="tabpanel" aria-label="more" hidden><div class="tab-inner"><section class="tab-section" id="more-inner">${renderMorePanel()}</section></div></div>`;
  }

  /* ---------- commissions modal ---------- */
  function renderCommissions() {
    const root = $("#modal-root");
    if (!root) return;
    if (state.modal !== "commissions") {
      root.innerHTML = "";
      return;
    }
    const c = (DATA.more && DATA.more.commissions) || {};
    const email = c.footerEmail || (DATA.profile && DATA.profile.email) || DEFAULT_EMAIL;
    const discordHandle = c.footerDiscord || (DATA.profile && DATA.profile.handle) || "@vallxyc";
    root.innerHTML =
      `<div class="modal-backdrop" data-close-modal>` +
      `<div role="dialog" aria-modal="true" aria-labelledby="commissions-title" tabindex="-1" class="modal-dialog" id="commissions-dialog">` +
      `<div class="thin-scroll modal-scroll">` +
      `<header class="modal-header"><div><h2 id="commissions-title">${esc(c.title || "commissions")}</h2><p>${esc(c.subtitle || "")}</p></div>` +
      `<button type="button" class="glass modal-close" data-close-modal aria-label="Tutup">${icon("close")}</button></header>` +
      `<dl class="modal-stats">${(c.stats || []).map((s) => `<div><dd>${esc(s.value)}</dd><dt>${esc(s.label)}</dt></div>`).join("")}</dl>` +
      `<div class="modal-links">${(c.links || []).map((l) => `<a class="glass modal-link" ${externalAttrs(l.url)}><span>${esc(l.label)}</span>${icon("arrowUpRight")}</a>`).join("")}</div>` +
      `<p class="modal-note"><span class="note-white">${esc(c.noteStrong || "")}</span>${esc(c.noteRest || "")}</p>` +
      `<h3>${esc(c.servicesTitle || "services")}</h3>` +
      `<ul class="modal-services">${(c.services || []).map((s) => `<li class="modal-service">${icon(safeSlugId(s.icon) || "code", "service-ghost")}<span class="service-title">${esc(s.title)}</span><span class="service-text">${esc(s.text)}</span></li>`).join("")}</ul>` +
      `<h3>${esc(c.stepsTitle || "steps")}</h3>` +
      `<ol class="modal-steps">${(c.steps || []).map((s, i) => `<li class="modal-step"><span class="step-num">${i + 1}</span><span class="step-title">${esc(s.title)}</span><span class="step-text">${esc(s.text)}</span></li>`).join("")}</ol>` +
      `<h3>${esc(c.paymentsTitle || "payments")}</h3>` +
      `<div class="modal-payments"><div class="modal-payment-chips">${(c.payments || []).map((p) => `<span class="glass tag">${icon(safeSlugId(p.icon) || "card")}<span>${esc(p.label)}</span></span>`).join("")}</div>` +
      `<p class="modal-payment-text"><span class="note-white">${esc(c.paymentStrong || "")}</span>${esc(c.paymentRest || "")}</p></div>` +
      `<h3>${esc(c.faqTitle || "faq")}</h3>` +
      `<ul class="faq-list">${(c.faqs || []).map((f) => `<li class="faq-item"><button type="button" class="faq-q" aria-expanded="false"><span>${esc(f.q)}</span>${icon("chevronDown")}</button><div class="faq-a"><div class="faq-a-inner"><p>${esc(f.a)}</p></div></div></li>`).join("")}</ul>` +
      `</div>` +
      `<footer class="modal-footer"><div class="modal-footer-row">` +
      `<a class="glass btn-glass" ${externalAttrs(`mailto:${email}?subject=commission%20enquiry`)}>${icon("mail")}<span>${esc(email)}</span>${icon("arrowUpRight")}</a>` +
      `<button type="button" class="glass btn-glass" data-copy-text="${esc(discordHandle)}">${brandIcon("discord")}<span>${esc(discordHandle)}</span>${icon("copy")}</button>` +
      `<span class="modal-footer-note">${esc(c.footerNote || "")}</span></div></footer></div></div>`;
  }

  /* ---------- lightbox ---------- */
  function openLightbox(src, caption) {
    state.lightbox = { src: safeImgUrl(src, "assets/banners/ghostsec.webp"), caption: String(caption || "") };
    const root = $("#lightbox-root");
    if (!root) return;
    root.innerHTML =
      `<div class="modal-backdrop lightbox-backdrop" data-close-lightbox role="dialog" aria-modal="true">` +
      `<div class="lightbox-dialog">` +
      `<button type="button" class="glass btn-glass lightbox-close" data-close-lightbox aria-label="Tutup">${icon("close")}</button>` +
      `<img src="${esc(state.lightbox.src)}" alt="${esc(state.lightbox.caption)}">` +
      (state.lightbox.caption ? `<p class="lightbox-caption">${esc(state.lightbox.caption)}</p>` : "") +
      `</div></div>`;
  }

  function closeLightbox() {
    state.lightbox = null;
    const root = $("#lightbox-root");
    if (root) root.innerHTML = "";
  }

  /* ---------- command palette (Ctrl/Cmd+K) ---------- */
  function buildCmdItems() {
    const items = [
      { label: "Home", hint: "tab", run: () => showTab("home") },
      { label: "Music", hint: "tab", run: () => showTab("music") },
      { label: "Projects", hint: "tab", run: () => showTab("projects") },
      { label: "Journal", hint: "tab", run: () => showTab("journal") },
      { label: "GhostSec", hint: "tab", run: () => showTab("ghostsec") },
      { label: "More / Setup / Contact", hint: "tab", run: () => showTab("more") },
      { label: "Guestbook", hint: "more", run: () => { state.moreView = "guestbook"; showTab("more"); loadGuestbook(); } },
      { label: "Toggle Spotify mini player", hint: "action", run: () => { state.playerOpen = !state.playerOpen; state.playerMinimized = false; renderMiniPlayer(); } },
      { label: `Copy Discord (${(DATA.profile && DATA.profile.handle) || "@vallxyc"})`, hint: "action", run: () => copyText((DATA.profile && DATA.profile.handle) || "@vallxyc").then(() => showToast(t("copied"))) },
      { label: `Switch language (${state.lang === "id" ? "EN" : "ID"})`, hint: "action", run: () => toggleLang() }
    ];
    (Array.isArray(DATA.projects) ? DATA.projects : []).forEach((p, idx) => {
      items.push({ label: `Project: ${p.title}`, hint: p.date || "", run: () => { state.projectTag = "all"; state.projectIndex = idx; showTab("projects"); setProject(idx); } });
    });
    getAllJournalPosts().forEach((post) => {
      items.push({ label: `Journal: ${post.title}`, hint: post.dateLabel || "", run: () => { state.postId = post.id; showTab("journal"); refreshJournal(); } });
    });
    const q = state.cmdQuery.trim().toLowerCase();
    return q ? items.filter((it) => `${it.label} ${it.hint}`.toLowerCase().includes(q)) : items;
  }

  function renderCmdPalette() {
    const root = $("#cmd-root");
    if (!root) return;
    if (!state.cmdOpen) {
      root.innerHTML = "";
      return;
    }
    const items = buildCmdItems();
    if (state.cmdIndex >= items.length) state.cmdIndex = 0;
    root.innerHTML =
      `<div class="cmd-backdrop" data-close-cmd>` +
      `<div class="cmd-dialog" role="dialog" aria-modal="true" aria-label="Command palette">` +
      `<input type="text" class="cmd-input" id="cmd-input" value="${esc(state.cmdQuery)}" placeholder="${esc(t("cmd_placeholder"))}" autocomplete="off">` +
      `<ul class="cmd-list">${items
        .map(
          (it, idx) =>
            `<li><button type="button" class="cmd-item${idx === state.cmdIndex ? " is-selected" : ""}" data-cmd-idx="${idx}"><span>${esc(it.label)}</span><small>${esc(it.hint)}</small></button></li>`
        )
        .join("")}</ul>` +
      `<div class="cmd-foot"><span>${esc(t("cmd_hint"))}</span><span>PallxXx v2</span></div></div></div>`;
    const input = $("#cmd-input");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  function openCmd() {
    state.cmdOpen = true;
    state.cmdQuery = "";
    state.cmdIndex = 0;
    renderCmdPalette();
  }

  function closeCmd() {
    state.cmdOpen = false;
    renderCmdPalette();
  }

  function toggleLang() {
    state.lang = state.lang === "id" ? "en" : "id";
    try {
      window.localStorage.setItem("pall_lang", state.lang);
    } catch {
      /* ignore */
    }
    rerenderAll();
    showToast(state.lang === "id" ? "Bahasa: Indonesia" : "Language: English");
  }

  /* ---------- meta & navigation ---------- */
  function setMeta(selector, attr, value) {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  }

  function applyDocumentMeta() {
    const names = getDisplayNames();
    const baseTitle = `${names[0]} · ${names[1] || "portfolio"}`;
    let title = baseTitle;
    let desc = (DATA.site && DATA.site.description) || baseTitle;
    let ogImg = `${SITE_ORIGIN}/assets/og-image.png`;

    if (state.tab === "ghostsec") {
      title = `GhostSec · ${names[0]}`;
      desc = (DATA.ghostsec && DATA.ghostsec.tagline) || "GhostSec community & security division.";
      ogImg = `${SITE_ORIGIN}/api/og?page=ghostsec`;
    } else if (state.tab === "journal" && state.postId) {
      const post = getAllJournalPosts().find((p) => p.id === state.postId);
      if (post) {
        title = `${post.title} · Journal`;
        desc = post.excerpt || desc;
        ogImg = `${SITE_ORIGIN}/api/og?page=journal&id=${encodeURIComponent(post.id)}`;
      }
    } else if (state.tab !== "home") {
      title = `${TAB_LABELS[state.tab] || state.tab} · ${names[0]}`;
    }

    document.title = title;
    setMeta("#meta-description", "content", desc);
    setMeta("#og-title", "content", title);
    setMeta("#og-description", "content", desc);
    setMeta("#og-image", "content", ogImg);
    setMeta("#tw-title", "content", title);
    setMeta("#tw-description", "content", desc);
    setMeta("#tw-image", "content", ogImg);
  }

  function buildUrl() {
    const params = new URLSearchParams();
    if (state.tab !== "home") params.set("tab", state.tab);
    if (state.tab === "journal" && state.postId) params.set("post", state.postId);
    if (state.tab === "more" && state.moreView !== "main") params.set("view", state.moreView);
    const qs = params.toString();
    return qs ? `?${qs}` : "./";
  }

  function showTab(tab, options = {}) {
    state.tab = normalizeTab(tab);
    setMobileMenu(false);
    $$(".tab-panel").forEach((panel) => {
      panel.hidden = panel.id !== state.tab;
    });
    $$(".nav-link").forEach((link) => {
      const isAct = link.dataset.tab === state.tab;
      link.classList.toggle("active", isAct);
      if (isAct) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    applyDocumentMeta();
    if (state.tab === "ghostsec") updateGhostStatsDom();
    if (state.tab === "more" && state.moreView === "guestbook" && !state.guestbookLoaded) loadGuestbook();
    if (!options.skipHistory) {
      try {
        window.history.pushState({ tab: state.tab }, "", buildUrl());
      } catch {
        /* ignore */
      }
    }
    const scroller = $("#tabs");
    if (scroller && !options.keepScroll) scroller.scrollTop = 0;
  }

  function syncFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.replace(/^#/, "");
    let tab = params.get("tab") || "";
    if (!tab && rawHash) {
      const [hTab, hPost] = rawHash.split("/");
      tab = hTab;
      if (hTab === "journal" && hPost) state.postId = safeSlugId(hPost);
    }
    state.tab = normalizeTab(tab);
    if (params.get("post")) state.postId = safeSlugId(params.get("post"));
    if (params.get("view")) state.moreView = safeSlugId(params.get("view")) || "main";
    if (state.tab === "more" && state.moreView === "guestbook") loadGuestbook();
    showTab(state.tab, { skipHistory: true });
  }

  function attachAvatarFallback() {
    const avatarEl = $("#profile-avatar");
    if (!avatarEl) return;
    avatarEl.addEventListener("error", function onErr() {
      avatarEl.removeEventListener("error", onErr);
      avatarEl.src = "assets/avatar.png";
    });
  }

  function renderAmbient() {
    const amb = $("#ambient");
    if (!amb) return;
    const banner = safeImgUrl((DATA.ghostsec && DATA.ghostsec.banner) || "assets/banners/ghostsec.webp", "assets/banners/ghostsec.webp");
    amb.innerHTML = `<img src="${esc(banner)}" alt="" aria-hidden="true"><div class="ambient-shade"></div>`;
  }

  function rerenderAll() {
    renderHeader();
    $("#tabs").innerHTML =
      renderHome() + renderMusic() + renderProjects() + renderJournal() + renderGhostSec() + renderMore();
    showTab(state.tab, { skipHistory: true, keepScroll: true });
    attachAvatarFallback();
    startNameRotator();
    renderMiniPlayer();
    renderCommissions();
    if (state.tab === "ghostsec") updateGhostStatsDom();
  }

  /* ---------- visual effects (cursor glow, scroll ambient, splash) ---------- */
  function initVisualEffects() {
    const splash = $("#splash-screen");
    if (splash) {
      if (prefersReducedMotion()) {
        splash.remove();
      } else {
        window.setTimeout(() => {
          splash.classList.add("is-done");
          window.setTimeout(() => splash.remove(), 480);
        }, 420);
      }
    }

    if (!prefersReducedMotion() && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      document.addEventListener("pointermove", (e) => {
        document.body.classList.add("has-pointer");
        document.documentElement.style.setProperty("--spot-x", `${e.clientX}px`);
        document.documentElement.style.setProperty("--spot-y", `${e.clientY}px`);
      }, { passive: true });
    }

    const tabsEl = $("#tabs");
    if (tabsEl && !prefersReducedMotion()) {
      tabsEl.addEventListener("scroll", () => {
        const max = Math.max(1, tabsEl.scrollHeight - tabsEl.clientHeight);
        const p = Math.min(1, Math.max(0, tabsEl.scrollTop / max));
        document.documentElement.style.setProperty("--scroll-p", p.toFixed(3));
      }, { passive: true });
    }
  }

  /* ---------- events ---------- */
  function bindEvents() {
    document.addEventListener("click", (e) => {
      const target = e.target;

      if (target.closest("#btn-cmd")) { openCmd(); return; }
      if (target.closest("#btn-lang")) { toggleLang(); return; }
      if (target.closest("#nav-toggle")) { setMobileMenu(!state.mobileMenuOpen); return; }

      const tabLink = target.closest("[data-tab]");
      if (tabLink) {
        e.preventDefault();
        state.postId = null;
        showTab(tabLink.dataset.tab);
        return;
      }

      if (target.closest("[data-open-commissions]")) {
        state.modal = "commissions";
        renderCommissions();
        return;
      }
      if (target.closest("[data-close-modal]") && (target.matches("[data-close-modal]") || target.closest("button[data-close-modal]"))) {
        state.modal = null;
        renderCommissions();
        return;
      }
      if (target.closest("[data-close-lightbox]") && (target.matches("[data-close-lightbox]") || target.closest("button[data-close-lightbox]"))) {
        closeLightbox();
        return;
      }
      const lbBtn = target.closest("[data-lightbox-src]");
      if (lbBtn) {
        openLightbox(lbBtn.dataset.lightboxSrc, lbBtn.dataset.lightboxCaption);
        return;
      }

      if (target.closest("[data-open-mini-player]")) {
        state.playerOpen = true;
        state.playerMinimized = false;
        renderMiniPlayer();
        return;
      }
      if (target.closest("[data-toggle-mini-player]")) {
        state.playerMinimized = !state.playerMinimized;
        renderMiniPlayer();
        return;
      }
      if (target.closest("[data-close-mini-player]")) {
        state.playerOpen = false;
        renderMiniPlayer();
        return;
      }

      if (target.closest("[data-project-prev]")) {
        setProject(state.projectIndex - 1);
        return;
      }
      if (target.closest("[data-project-next]")) {
        setProject(state.projectIndex + 1);
        return;
      }
      const projDot = target.closest("[data-project-dot]");
      if (projDot) {
        setProject(Number(projDot.dataset.projectDot));
        return;
      }
      const moreStatsBtn = target.closest("[data-more-stats]");
      if (moreStatsBtn) {
        const grid = moreStatsBtn.nextElementSibling;
        const open = moreStatsBtn.getAttribute("aria-expanded") !== "true";
        moreStatsBtn.setAttribute("aria-expanded", String(open));
        if (grid) grid.classList.toggle("open", open);
        return;
      }
      const modalFaqBtn = target.closest(".faq-q");
      if (modalFaqBtn) {
        const item = modalFaqBtn.closest(".faq-item");
        if (item) {
          const open = !item.classList.contains("open");
          item.classList.toggle("open", open);
          modalFaqBtn.setAttribute("aria-expanded", String(open));
        }
        return;
      }
      const projTagBtn = target.closest("[data-proj-tag]");
      if (projTagBtn) {
        state.projectTag = projTagBtn.dataset.projTag;
        state.projectIndex = 0;
        const old = $("#projects");
        if (old) {
          old.outerHTML = renderProjects();
          $("#projects").hidden = false;
        }
        return;
      }

      const jTagBtn = target.closest("[data-journal-tag]");
      if (jTagBtn) {
        state.journalTag = jTagBtn.dataset.journalTag;
        refreshJournal();
        return;
      }
      const openPostBtn = target.closest("[data-open-post]");
      if (openPostBtn) {
        state.postId = openPostBtn.dataset.openPost;
        refreshJournal();
        applyDocumentMeta();
        try { window.history.pushState({}, "", buildUrl()); } catch { /* ignore */ }
        return;
      }
      if (target.closest("[data-journal-back]")) {
        state.postId = null;
        refreshJournal();
        applyDocumentMeta();
        try { window.history.pushState({}, "", buildUrl()); } catch { /* ignore */ }
        return;
      }

      const faqBtn = target.closest("[data-ghost-faq]");
      if (faqBtn) {
        const idx = Number(faqBtn.dataset.ghostFaq);
        state.ghostOpenFaq = state.ghostOpenFaq === idx ? -1 : idx;
        $$(".faq-acc-item").forEach((el, i) => {
          const isOpen = i === state.ghostOpenFaq;
          el.classList.toggle("is-open", isOpen);
          const b = $(".faq-acc-btn", el);
          const p = $(".faq-acc-panel", el);
          if (b) b.setAttribute("aria-expanded", String(isOpen));
          if (p) p.hidden = !isOpen;
        });
        return;
      }

      const moreBtn = target.closest("[data-more-view]");
      if (moreBtn) {
        state.moreView = moreBtn.dataset.moreView || "main";
        refreshMore();
        if (state.moreView === "guestbook") loadGuestbook();
        try { window.history.pushState({}, "", buildUrl()); } catch { /* ignore */ }
        return;
      }

      const copyDiscord = target.closest("[data-copy-discord]");
      if (copyDiscord) {
        copyText(copyDiscord.dataset.copyDiscord).then(() => showToast(t("copied")));
        return;
      }
      const copyBtn = target.closest("[data-copy-text]");
      if (copyBtn) {
        copyText(copyBtn.dataset.copyText).then(() => showToast(t("copied")));
        return;
      }
      const shareBtn = target.closest("[data-copy-link]");
      if (shareBtn) {
        copyText(shareBtn.dataset.copyLink).then(() => showToast(t("copied")));
        return;
      }

      if (target.matches("[data-close-cmd]")) { closeCmd(); return; }
      const cmdItem = target.closest("[data-cmd-idx]");
      if (cmdItem) {
        const items = buildCmdItems();
        const hit = items[Number(cmdItem.dataset.cmdIdx)];
        closeCmd();
        if (hit) hit.run();
        return;
      }
    });

    document.addEventListener("input", (e) => {
      if (e.target.id === "journal-search") {
        state.journalQuery = e.target.value;
        const pos = e.target.selectionStart;
        refreshJournal();
        const nextInput = $("#journal-search");
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(pos, pos); } catch { /* ignore */ }
        }
      }
      if (e.target.id === "cmd-input") {
        state.cmdQuery = e.target.value;
        state.cmdIndex = 0;
        renderCmdPalette();
      }
    });

    document.addEventListener("submit", async (e) => {
      if (e.target.id === "contact-form") {
        e.preventDefault();
        const form = e.target;
        const btn = $("#cf-submit");
        const st = $("#cf-status");
        if (btn) btn.disabled = true;
        if (st) { st.className = "v2-form-status"; st.textContent = t("sending"); }
        try {
          const fd = new FormData(form);
          const res = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: fd.get("name"),
              email: fd.get("email"),
              subject: fd.get("subject"),
              message: fd.get("message"),
              hp: fd.get("hp")
            })
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || "Gagal mengirim pesan.");
          form.reset();
          if (st) { st.className = "v2-form-status is-ok"; st.textContent = json.message || "Pesan terkirim!"; }
        } catch (err) {
          if (st) { st.className = "v2-form-status is-err"; st.textContent = err.message; }
        } finally {
          if (btn) btn.disabled = false;
        }
      }

      if (e.target.id === "guestbook-form") {
        e.preventDefault();
        const form = e.target;
        const btn = $("#gb-submit");
        const st = $("#gb-status");
        if (btn) btn.disabled = true;
        if (st) { st.className = "v2-form-status"; st.textContent = t("sending"); }
        try {
          const fd = new FormData(form);
          const res = await fetch("/api/guestbook", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: fd.get("name"),
              message: fd.get("message"),
              hp: fd.get("hp")
            })
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || "Gagal mengirim catatan.");
          form.reset();
          if (st) { st.className = "v2-form-status is-ok"; st.textContent = json.message || "Terkirim!"; }
        } catch (err) {
          if (st) { st.className = "v2-form-status is-err"; st.textContent = err.message; }
        } finally {
          if (btn) btn.disabled = false;
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        state.cmdOpen ? closeCmd() : openCmd();
        return;
      }
      if (state.cmdOpen) {
        const items = buildCmdItems();
        if (e.key === "Escape") { closeCmd(); return; }
        if (e.key === "ArrowDown") { e.preventDefault(); state.cmdIndex = (state.cmdIndex + 1) % Math.max(1, items.length); renderCmdPalette(); return; }
        if (e.key === "ArrowUp") { e.preventDefault(); state.cmdIndex = (state.cmdIndex - 1 + Math.max(1, items.length)) % Math.max(1, items.length); renderCmdPalette(); return; }
        if (e.key === "Enter" && items[state.cmdIndex]) {
          e.preventDefault();
          const hit = items[state.cmdIndex];
          closeCmd();
          hit.run();
          return;
        }
      }
      if (e.key === "Escape") {
        if (state.lightbox) closeLightbox();
        else if (state.modal) { state.modal = null; renderCommissions(); }
        else if (state.mobileMenuOpen) setMobileMenu(false, { restoreFocus: true });
      }

      // Konami code Easter egg
      konamiBuf.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (konamiBuf.length > KONAMI.length) konamiBuf.shift();
      if (KONAMI.every((k, i) => konamiBuf[i] === k)) {
        state.konami = !state.konami;
        document.body.classList.toggle("konami-mode", state.konami);
        showToast(state.konami ? t("konami_on") : t("konami_off"));
        konamiBuf = [];
      }
    });

    window.addEventListener("popstate", syncFromUrl);
  }

  function startClock() {
    window.setInterval(() => {
      const el = $("#live-clock");
      if (el) el.textContent = localClock();
    }, 1000);
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator) || window.location.protocol !== "https:") return;
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "SW_UPDATED") {
        showUpdateToast(() => window.location.reload());
      }
    });
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          const promptReload = (worker) => {
            showUpdateToast(() => {
              if (worker) worker.postMessage({ type: "SKIP_WAITING" });
              else window.location.reload();
            });
          };
          if (reg.waiting && navigator.serviceWorker.controller) {
            promptReload(reg.waiting);
          }
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                promptReload(installing);
              }
            });
          });
          reg.update().catch(() => { /* ignore */ });
        })
        .catch(() => { /* ignore */ });
    });
  }

  function init() {
    renderAmbient();
    rerenderAll();
    syncFromUrl();
    bindEvents();
    startClock();
    initVisualEffects();
    hydrateFromApi();
    fetchVersionInfo();
    updateDiscordStatus();
    fetchGhostSecStats();
    trackVisitOnce();
    registerServiceWorker();
    window.setInterval(updateDiscordStatus, 45000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
