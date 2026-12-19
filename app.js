(function () {
  "use strict";

  const BASE_CFG = window.SITE_CONFIG;
  if (!BASE_CFG) return;

  const DEFAULT_DISCORD_USER_ID = "1439528480692764845";
  const DEFAULT_DISCORD_INVITE = "https://discord.gg/HsMWT9pbny";
  const DEFAULT_EMAIL = "vallrzki@gmail.com";
  const DEFAULT_DISPLAY_NAMES = ["PallxXx", "sipall"];
  const ROTATE_INTERVAL_MS = 3500;

  const TABS = ["home", "music", "projects", "journal", "ghostsec", "more"];
  const TAB_LABELS = {
    home: "home",
    music: "music",
    projects: "projects",
    journal: "journal",
    ghostsec: "GhostSec",
    more: "more"
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  // Deep clone fallback config so DB hydration never mutates window.SITE_CONFIG
  const DATA = JSON.parse(JSON.stringify(BASE_CFG));

  const state = {
    tab: "home",
    projectIndex: 0,
    moreView: "main",
    modal: null,
    playerOpen: false,
    mobileMenuOpen: false,
    postId: null,
    lightbox: null,
    liveDiscord: null,
    dataSource: "config"
  };

  let rotatorTimer = null;
  let typingTimer = null;
  let rotatorIndex = 0;

  /* ---------- security & escaping helpers ---------- */
  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (char) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });

  const safeSlugId = (value) => {
    const s = String(value == null ? "" : value).trim();
    return /^[a-zA-Z0-9-]+$/.test(s) ? s : "";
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
    if (allowRelative && (raw.startsWith("?") || raw.startsWith("#") || raw === "./")) {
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
      if (/^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/.test(addr)) {
        return raw;
      }
      return "#";
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
    } catch {
      /* invalid url */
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
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
    } catch {
      /* invalid url */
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
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  function externalAttrs(url, opts) {
    const cleaned = safeHref(url, opts);
    if (cleaned === "#") return 'href="#"';
    if (cleaned.toLowerCase().startsWith("mailto:")) {
      return 'href="' + esc(cleaned) + '"';
    }
    return 'target="_blank" rel="noopener noreferrer" href="' + esc(cleaned) + '"';
  }

  function normalizeTab(raw) {
    const key = String(raw || "").trim().toLowerCase();
    return TABS.indexOf(key) >= 0 ? key : "home";
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function localClock() {
    const now = new Date();
    return pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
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
    } catch (error) {
      /* clipboard unavailable */
    }
    area.remove();
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* ---------- inline icons ---------- */
  const ICONS = {
    home:
      '<path d="M224,120v96a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a15.87,15.87,0,0,1,4.69-11.32l80-80a16,16,0,0,1,22.62,0l80,80A15.87,15.87,0,0,1,224,120Z"/>',
    music:
      '<path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24ZM72,128a8,8,0,0,1-16,0,72.08,72.08,0,0,1,72-72,8,8,0,0,1,0,16A56.06,56.06,0,0,0,72,128Zm32,0a24,24,0,1,1,24,24A24,24,0,0,1,104,128Zm24,72a8,8,0,0,1,0-16,56.06,56.06,0,0,0,56-56,8,8,0,0,1,16,0A72.08,72.08,0,0,1,128,200Z"/>',
    folder:
      '<path d="M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z"/>',
    journal:
      '<path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM80,208H48V48H80Zm96-56H112a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H112a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Z"/>',
    shield:
      '<path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm-34.34,69.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z"/>',
    lock:
      '<path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96Zm40,104.22V184a8,8,0,0,1-16,0V160.22a20,20,0,1,1,16,0Z"/>',
    dots:
      '<path d="M156,128a28,28,0,1,1-28-28A28,28,0,0,1,156,128ZM48,100a28,28,0,1,0,28,28A28,28,0,0,0,48,100Zm160,0a28,28,0,1,0,28,28A28,28,0,0,0,208,100Z"/>',
    menu:
      '<path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"/>',
    globe:
      '<path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm87.63,96H175.8c-1.41-28.46-10.27-55.47-25.12-77A88.2,88.2,0,0,1,215.63,120ZM128,215.89c-18.73-20.27-30.09-49-31.77-79.89h63.54C158.09,166.87,146.73,195.62,128,215.89ZM96.23,120c1.68-30.87,13-59.62,31.77-79.89,18.73,20.27,30.09,49,31.77,79.89Zm9.09-77C90.47,64.53,81.61,91.54,80.2,120H40.37A88.2,88.2,0,0,1,105.32,43ZM40.37,136H80.2c1.41,28.46,10.27,55.47,25.12,77A88.2,88.2,0,0,1,40.37,136Zm110.31,77c14.85-21.56,23.71-48.57,25.12-77h39.83A88.2,88.2,0,0,1,150.68,213Z"/>',
    arrowRight:
      '<path d="M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z"/>',
    arrowLeft:
      '<path d="M228,128a12,12,0,0,1-12,12H69l51.52,51.51a12,12,0,0,1-17,17l-72-72a12,12,0,0,1,0-17l72-72a12,12,0,0,1,17,17L69,116H216A12,12,0,0,1,228,128Z"/>',
    arrowUpRight:
      '<path d="M204,64V168a12,12,0,0,1-24,0V93L72.49,200.49a12,12,0,0,1-17-17L163,76H88a12,12,0,0,1,0-24H192A12,12,0,0,1,204,64Z"/>',
    chevronDown:
      '<path d="M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z"/>',
    close:
      '<path d="M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z"/>',
    mail:
      '<path d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-8,144H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z"/>',
    copy:
      '<path d="M184,64H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H184a8,8,0,0,0,8-8V72A8,8,0,0,0,184,64Zm-8,144H48V80H176ZM224,40V184a8,8,0,0,1-16,0V48H72a8,8,0,0,1,0-16H216A8,8,0,0,1,224,40Z"/>',
    expand:
      '<path d="M220,48V96a12,12,0,0,1-24,0V77l-39.51,39.52a12,12,0,0,1-17-17L179,60H160a12,12,0,0,1,0-24h48A12,12,0,0,1,220,48ZM99.51,139.51,60,179V160a12,12,0,0,0-24,0v48a12,12,0,0,0,12,12H96a12,12,0,0,0,0-24H77l39.52-39.51a12,12,0,0,0-17-17Z"/>',
    briefcase:
      '<path d="M152,112a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h32A8,8,0,0,1,152,112Zm80-40V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V72A16,16,0,0,1,40,56H80V48a24,24,0,0,1,24-24h48a24,24,0,0,1,24,24v8h40A16,16,0,0,1,232,72ZM96,56h64V48a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8Zm120,57.61V72H40v41.61A184,184,0,0,0,128,136,184,184,0,0,0,216,113.61Z"/>',
    devices:
      '<path d="M120,76V188a4,4,0,0,1-4,4H96v16h15.73a8.18,8.18,0,0,1,8.25,7.47,8,8,0,0,1-8,8.53H64.27A8.18,8.18,0,0,1,56,216.53,8,8,0,0,1,64,208H80V192H32A24,24,0,0,1,8,168V96A24,24,0,0,1,32,72h84A4,4,0,0,1,120,76ZM248,48V208a16,16,0,0,1-16,16H152a16,16,0,0,1-16-16V48a16,16,0,0,1,16-16h80A16,16,0,0,1,248,48ZM203.9,181.57a12,12,0,1,0-10.34,10.33A12,12,0,0,0,203.9,181.57ZM224,103.47A8.18,8.18,0,0,0,215.73,96H168.27a8.18,8.18,0,0,0-8.25,7.47,8,8,0,0,0,8,8.53h48A8,8,0,0,0,224,103.47Zm0-32A8.18,8.18,0,0,0,215.73,64H168.27A8.18,8.18,0,0,0,160,71.47,8,8,0,0,0,168,80h48A8,8,0,0,0,224,71.47Z"/>',
    chat:
      '<path d="M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24ZM84,140a12,12,0,1,1,12-12A12,12,0,0,1,84,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,172,140Z"/>',
    discordBot:
      '<path d="M200,48H136V16a8,8,0,0,0-16,0V48H56A32,32,0,0,0,24,80V192a32,32,0,0,0,32,32H200a32,32,0,0,0,32-32V80A32,32,0,0,0,200,48ZM172,96a12,12,0,1,1-12,12A12,12,0,0,1,172,96ZM96,184H80a16,16,0,0,1,0-32H96ZM84,120a12,12,0,1,1,12-12A12,12,0,0,1,84,120Zm60,64H112V152h32Zm32,0H160V152h16a16,16,0,0,1,0,32Z"/>',
    browserWindow:
      '<path d="M216,40H72A16,16,0,0,0,56,56V72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V184h16a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM184,88v16H40V88Zm32,80H200V88a16,16,0,0,0-16-16H72V56H216Z"/>',
    desktop:
      '<path d="M208,40H48A24,24,0,0,0,24,64V176a24,24,0,0,0,24,24h72v16H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V200h72a24,24,0,0,0,24-24V64A24,24,0,0,0,208,40Zm0,144H48a8,8,0,0,1-8-8V160H216v16A8,8,0,0,1,208,184Z"/>',
    layers:
      '<path d="M220,169.09l-92,53.65L36,169.09A8,8,0,0,0,28,182.91l96,56a8,8,0,0,0,8.06,0l96-56A8,8,0,1,0,220,169.09Z"/><path d="M220,121.09l-92,53.65L36,121.09A8,8,0,0,0,28,134.91l96,56a8,8,0,0,0,8.06,0l96-56A8,8,0,1,0,220,121.09Z"/><path d="M28,86.91l96,56a8,8,0,0,0,8.06,0l96-56a8,8,0,0,0,0-13.82l-96-56a8,8,0,0,0-8.06,0l-96,56a8,8,0,0,0,0,13.82Z"/>',
    crypto:
      '<path d="M176,152a16,16,0,0,1-16,16H112V136h48A16,16,0,0,1,176,152Zm64-24A104,104,0,1,1,136,24,104.11,104.11,0,0,1,240,128Zm-48,24a32,32,0,0,0-15.51-27.42A32,32,0,0,0,160,73V64a8,8,0,0,0-16,0v8H128V64a8,8,0,0,0-16,0v8H96a8,8,0,0,0,0,16v80a8,8,0,0,0,0,16h16v8a8,8,0,0,0,16,0v-8h16v8a8,8,0,0,0,16,0v-8A32,32,0,0,0,192,152Zm-24-48a16,16,0,0,0-16-16H112v32h40A16,16,0,0,0,168,104Z"/>',
    card:
      '<path d="M224,48H32A16,16,0,0,0,16,64V192a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48ZM136,176H120a8,8,0,0,1,0-16h16a8,8,0,0,1,0,16Zm64,0H168a8,8,0,0,1,0-16h32a8,8,0,0,1,0,16ZM32,88V64H224V88Z"/>',
    invoice:
      '<path d="M216,40H40A16,16,0,0,0,24,56V208a8,8,0,0,0,11.58,7.15L64,200.94l28.42,14.21a8,8,0,0,0,7.16,0L128,200.94l28.42,14.21a8,8,0,0,0,7.16,0L192,200.94l28.42,14.21A8,8,0,0,0,232,208V56A16,16,0,0,0,216,40ZM176,144H80a8,8,0,0,1,0-16h96a8,8,0,0,1,0,16Zm0-32H80a8,8,0,0,1,0-16h96a8,8,0,0,1,0,16Z"/>',
    gpu:
      '<path d="M232,48H16a8,8,0,0,0-8,8V208a8,8,0,0,0,16,0V192H40v16a8,8,0,0,0,16,0V192H72v16a8,8,0,0,0,16,0V192h16v16a8,8,0,0,0,16,0V192H232a16,16,0,0,0,16-16V64A16,16,0,0,0,232,48Zm-20,72a35.81,35.81,0,0,1-5.53,19.16L156.84,89.53A36,36,0,0,1,212,120Zm-96,0a35.81,35.81,0,0,1-5.53,19.16L60.84,89.53A36,36,0,0,1,116,120ZM80,156a36,36,0,0,1-30.47-55.16l49.63,49.63A35.81,35.81,0,0,1,80,156Zm60-36a35.81,35.81,0,0,1,5.53-19.16l49.63,49.63A36,36,0,0,1,140,120Z"/>',
    cpu:
      '<path d="M104,104h48v48H104Zm136,48a8,8,0,0,1-8,8H216v40a16,16,0,0,1-16,16H160v16a8,8,0,0,1-16,0V216H112v16a8,8,0,0,1-16,0V216H56a16,16,0,0,1-16-16V160H24a8,8,0,0,1,0-16H40V112H24a8,8,0,0,1,0-16H40V56A16,16,0,0,1,56,40H96V24a8,8,0,0,1,16,0V40h32V24a8,8,0,0,1,16,0V40h40a16,16,0,0,1,16,16V96h16a8,8,0,0,1,0,16H216v32h16A8,8,0,0,1,240,152ZM168,96a8,8,0,0,0-8-8H96a8,8,0,0,0-8,8v64a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8Z"/>',
    memory:
      '<path d="M232,56H24A16,16,0,0,0,8,72V200a8,8,0,0,0,16,0V184H40v16a8,8,0,0,0,16,0V184H72v16a8,8,0,0,0,16,0V184h16v16a8,8,0,0,0,16,0V184h16v16a8,8,0,0,0,16,0V184h16v16a8,8,0,0,0,16,0V184h16v16a8,8,0,0,0,16,0V184h16v16a8,8,0,0,0,16,0V72A16,16,0,0,0,232,56ZM208,96v48H144V96Zm-96,0v48H48V96Z"/>',
    circuit:
      '<path d="M88,111.31l48,48V220a4,4,0,0,1-4,4H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H68a4,4,0,0,1,4,4V153.38a24,24,0,1,0,16,0ZM80,184a8,8,0,1,0-8-8A8,8,0,0,0,80,184Zm104-80a8,8,0,1,0-8,8A8,8,0,0,0,184,104Zm24-72H156a4,4,0,0,0-4,4V68.69l13.66,13.66a24,24,0,1,1-11.31,11.31l-16-16A8,8,0,0,1,136,72V36a4,4,0,0,0-4-4H92a4,4,0,0,0-4,4V88.69l61.66,61.65A8,8,0,0,1,152,156v64a4,4,0,0,0,4,4h52a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Z"/>',
    storage:
      '<path d="M208,40H48A16,16,0,0,0,32,56v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V56A16,16,0,0,0,208,40ZM180,92a12,12,0,1,1,12-12A12,12,0,0,1,180,92Z"/><path d="M208,136H48a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V152A16,16,0,0,0,208,136Zm-28,52a12,12,0,1,1,12-12A12,12,0,0,1,180,188Z"/>',
    palette:
      '<path d="M200.77,53.89A103.27,103.27,0,0,0,128,24h-1.07A104,104,0,0,0,24,128c0,43,26.58,79.06,69.36,94.17A32,32,0,0,0,136,192a16,16,0,0,1,16-16h46.21a31.81,31.81,0,0,0,31.2-24.88,104.43,104.43,0,0,0,2.59-24A103.28,103.28,0,0,0,200.77,53.89ZM84,168a12,12,0,1,1,12-12A12,12,0,0,1,84,168Zm0-56a12,12,0,1,1,12-12A12,12,0,0,1,84,112Zm44-24a12,12,0,1,1,12-12A12,12,0,0,1,128,88Zm44,24a12,12,0,1,1,12-12A12,12,0,0,1,172,112Z"/>',
    font:
      '<path d="M200,156c0,6.5-7.33,12-16,12s-16-5.5-16-12,7.33-12,16-12S200,149.5,200,156ZM232,56V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56ZM143.37,172.88l-44-104a8,8,0,0,0-14.74,0l-44,104a8,8,0,0,0,14.74,6.24L66.84,152h50.32l11.47,27.12a8,8,0,0,0,14.74-6.24ZM216,124c0-15.44-14.36-28-32-28a34.86,34.86,0,0,0-20.78,6.68,8,8,0,0,0,9.56,12.83A18.84,18.84,0,0,1,184,112c8.56,0,15.8,5.36,16,11.76v8A35.24,35.24,0,0,0,184,128c-17.64,0-32,12.56-32,28s14.36,28,32,28a35.13,35.13,0,0,0,16.93-4.26A8,8,0,0,0,216,176ZM73.61,136h36.78L92,92.53Z"/>',
    terminal:
      '<path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm-91,94.25-40,32a8,8,0,1,1-10-12.5L107.19,128,75,102.25a8,8,0,1,1,10-12.5l40,32a8,8,0,0,1,0,12.5ZM176,168H136a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Z"/>',
    code:
      '<path d="M72,92,24,128l48,36V140l-24-20,24-20Zm40-44h16L160,168h-16Zm72,44V92l-48,36,48,36,24-20-24-20,24-20Z"/>',
    appGrid:
      '<path d="M80,56H56A16,16,0,0,0,40,72V96a16,16,0,0,0,16,16H80a16,16,0,0,0,16-16V72A16,16,0,0,0,80,56Zm60,0H116a16,16,0,0,0-16,16V96a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V72A16,16,0,0,0,140,56Zm60,0H176a16,16,0,0,0-16,16V96a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V72A16,16,0,0,0,200,56ZM80,144H56a16,16,0,0,0-16,16v24a16,16,0,0,0,16,16H80a16,16,0,0,0,16-16V160A16,16,0,0,0,80,144Zm60,0H116a16,16,0,0,0-16,16v24a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V160A16,16,0,0,0,140,144Zm60,0H176a16,16,0,0,0-16,16v24a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V160A16,16,0,0,0,200,144Z"/>',
    image:
      '<path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM184,88a16,16,0,1,1-16,16A16,16,0,0,1,184,88Zm32,104H40V72l48,56,32-32Z"/>',
    monitor:
      '<path d="M232,64V176a24,24,0,0,1-24,24H48a24,24,0,0,1-24-24V64A24,24,0,0,1,48,40H208A24,24,0,0,1,232,64ZM160,216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Z"/>'
  };

  const icon = (name, cls) =>
    '<svg class="' +
    esc(cls || "") +
    '" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">' +
    (ICONS[name] || ICONS.code) +
    "</svg>";

  const ALLOWED_BRAND_FILES = new Set([
    "bun",
    "typescript",
    "discord",
    "postgresql",
    "docker",
    "python",
    "redis",
    "nextdotjs",
    "tailwindcss",
    "prisma",
    "clickhouse",
    "react",
    "drizzle",
    "betterauth",
    "go",
    "rust",
    "tauri",
    "warp",
    "dbeaver",
    "postman",
    "insomnia",
    "figma",
    "obs",
    "sharex",
    "tailscale",
    "steelseries",
    "brave",
    "spotify",
    "github",
    "youtube",
    "x",
    "wireshark"
  ]);

  const brandIcon = (slug, cls) => {
    const clean = safeSlugId(String(slug || "").toLowerCase());
    if (!clean || !ALLOWED_BRAND_FILES.has(clean)) {
      return icon("globe", cls);
    }
    return (
      '<img class="icon-img ' +
      esc(cls || "") +
      '" src="assets/icons/' +
      esc(clean) +
      '.svg" alt="" aria-hidden="true">'
    );
  };

  /* ---------- tags & pills ---------- */
  const TAG_ICONS = {
    bun: "bun",
    typescript: "typescript",
    "node.js": "terminal",
    discord: "discord",
    postgresql: "postgresql",
    docker: "docker",
    python: "python",
    redis: "redis",
    "next.js": "nextdotjs",
    nextjs: "nextdotjs",
    "tailwind css": "tailwindcss",
    prisma: "prisma",
    clickhouse: "clickhouse",
    react: "react",
    drizzle: "drizzle",
    "better auth": "betterauth",
    go: "go",
    rust: "rust",
    tauri: "tauri",
    wireshark: "wireshark",
    cli: "terminal"
  };

  function tagIcon(name) {
    const slug = TAG_ICONS[String(name).toLowerCase()];
    if (slug && ALLOWED_BRAND_FILES.has(slug)) return brandIcon(slug);
    return icon(slug || "code");
  }

  const PILL_BRANDS = {
    Warp: "warp",
    Docker: "docker",
    Wireshark: "wireshark",
    "Beekeeper Studio": "dbeaver",
    Postman: "postman",
    Insomnia: "insomnia",
    Figma: "figma",
    Discord: "discord",
    OBS: "obs",
    ShareX: "sharex",
    Tailscale: "tailscale",
    "SteelSeries GG": "steelseries"
  };

  function pillIcon(name) {
    if (PILL_BRANDS[name]) return brandIcon(PILL_BRANDS[name]);
    return icon("appGrid");
  }

  /* ---------- status badge ---------- */
  function statusLabelText(status) {
    if (status === "dnd") return "do not disturb";
    if (status === "online") return "online";
    if (status === "idle") return "idle";
    return "offline";
  }

  function statusBadge(status) {
    const map = {
      dnd: {
        label: "Do not disturb",
        color: "#f23f43",
        inner: '<rect x="5.5" y="9" width="13" height="6" rx="3" fill="#0c0b0d"/>'
      },
      online: {
        label: "Online",
        color: "#23a55a",
        inner: '<circle cx="12" cy="12" r="4.6" fill="#0c0b0d"/>'
      },
      idle: {
        label: "Idle",
        color: "#f0b232",
        inner: '<path d="M15.5 6.5a6.5 6.5 0 1 0 2 8 5.5 5.5 0 0 1-2-8z" fill="#0c0b0d"/>'
      },
      offline: {
        label: "Offline",
        color: "#80848e",
        inner: '<circle cx="12" cy="12" r="4.2" fill="#0c0b0d"/>'
      }
    };
    const key = map[status] ? status : "offline";
    const value = map[key];
    return (
      '<span class="status-badge" role="img" aria-label="' +
      esc(value.label) +
      '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="' +
      value.color +
      '"/>' +
      value.inner +
      "</svg></span>"
    );
  }

  /* ---------- display name rotator (fade + typing) ---------- */
  function getDisplayNames() {
    const names = Array.isArray(DATA.profile && DATA.profile.displayNames)
      ? DATA.profile.displayNames.map((n) => String(n || "").trim()).filter(Boolean)
      : [];
    return names.length ? names : DEFAULT_DISPLAY_NAMES.slice();
  }

  function stopNameRotator() {
    if (rotatorTimer) {
      window.clearTimeout(rotatorTimer);
      rotatorTimer = null;
    }
    if (typingTimer) {
      window.clearTimeout(typingTimer);
      typingTimer = null;
    }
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
        const currentNames = getDisplayNames();
        rotatorIndex = (rotatorIndex + 1) % currentNames.length;
        const nextWord = currentNames[rotatorIndex];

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

          let charIdx = 0;
          const typeStep = () => {
            const liveEl = document.getElementById("profile-name-text");
            if (!liveEl) return;
            charIdx += 1;
            liveEl.textContent = nextWord.slice(0, charIdx);
            if (charIdx < nextWord.length) {
              typingTimer = window.setTimeout(typeStep, 65);
            } else {
              scheduleNext();
            }
          };
          typeStep();
        }, 280);
      }, ROTATE_INTERVAL_MS);
    };

    scheduleNext();
  }

  /* ---------- Lanyard (Discord live status) ---------- */
  function discordAvatarUrl(user, fallback) {
    const id = user && user.id ? String(user.id).trim() : "";
    const avatar = user && user.avatar ? String(user.avatar).trim() : "";
    if (/^\d{15,22}$/.test(id) && /^[a-zA-Z0-9_]+$/.test(avatar)) {
      const ext = avatar.startsWith("a_") ? "gif" : "png";
      return (
        "https://cdn.discordapp.com/avatars/" + id + "/" + avatar + "." + ext + "?size=256"
      );
    }
    if (/^\d{15,22}$/.test(id)) {
      let index = 0;
      if (user && user.discriminator && /^\d+$/.test(String(user.discriminator)) && user.discriminator !== "0") {
        index = parseInt(user.discriminator, 10) % 5;
      } else {
        try {
          index = Number((BigInt(id) >> 22n) % 6n);
        } catch (e) {
          index = 0;
        }
      }
      return "https://cdn.discordapp.com/embed/avatars/" + index + ".png";
    }
    return safeImgUrl(fallback, "assets/avatar.png");
  }

  function lanyardActivity(data) {
    const activities = Array.isArray(data && data.activities) ? data.activities : [];
    const main = activities.find((activity) => activity && activity.type !== 4);
    if (main) {
      const name = String(main.name || "").trim();
      const details = String(main.details || "").trim();
      const stateText = String(main.state || "").trim();
      if (main.type === 1) return "streaming " + name;
      if (main.type === 2) return "listening to " + name + (details ? " — " + details : "");
      if (main.type === 3) return "watching " + name;
      if (main.type === 5) return "competing in " + name;
      return name + (stateText ? " · " + stateText : "");
    }
    if (data && data.listening_to_spotify && data.spotify) {
      return (
        "listening to " +
        String(data.spotify.song || "") +
        " — " +
        String(data.spotify.artist || "")
      );
    }
    return "";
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
    if (avatarEl && avatarEl.getAttribute("src") !== avatarSrc) {
      avatarEl.src = avatarSrc;
    }

    const favicon = document.getElementById("site-favicon");
    if (favicon && live && live.avatar) {
      favicon.setAttribute("href", avatarSrc);
    }

    const handleEl = document.getElementById("profile-handle");
    if (handleEl) handleEl.textContent = handle;

    const statusLineEl = document.getElementById("discord-status-line");
    if (statusLineEl) {
      statusLineEl.textContent = displayName + " · " + statusLabelText(status);
      statusLineEl.setAttribute("data-status", status);
    }

    const titleEl = document.getElementById("card-title");
    if (titleEl) titleEl.textContent = activity || "no activity";

    const artistEl = document.getElementById("card-artist");
    if (artistEl) {
      artistEl.textContent = activity
        ? "discord · " + statusLabelText(status)
        : "discord status: " + statusLabelText(status);
    }
  }

  async function updateDiscordStatus() {
    const rawId = (DATA.profile && DATA.profile.discordUserId) || DEFAULT_DISCORD_USER_ID;
    const id = /^\d{15,22}$/.test(String(rawId).trim())
      ? String(rawId).trim()
      : DEFAULT_DISCORD_USER_ID;
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 6000);
      const response = await fetch(
        "https://api.lanyard.rest/v1/users/" + encodeURIComponent(id),
        { signal: controller.signal }
      );
      window.clearTimeout(timeout);
      if (!response.ok) throw new Error("bad response");
      const json = await response.json();
      if (!json || !json.success || !json.data) throw new Error("bad data");

      const data = json.data;
      const user = data.discord_user || {};
      const status = ["online", "idle", "dnd", "offline"].includes(data.discord_status)
        ? data.discord_status
        : "offline";

      state.liveDiscord = {
        status,
        avatar: discordAvatarUrl(user, DATA.profile && DATA.profile.avatar),
        displayName: user.global_name || user.display_name || user.username || DATA.profile.name || "sipall",
        handle: user.username ? "@" + user.username : DATA.profile.handle || "@vallxyc",
        activity: lanyardActivity(data)
      };
      applyDiscordToDom();
    } catch (error) {
      // Fallback gracefully to static/DB profile data when Lanyard is unavailable
      if (!state.liveDiscord) {
        applyDiscordToDom();
      }
    }
  }

  /* ---------- API hydration (with fallback to config.js) ---------- */
  async function loadFromApi() {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      const response = await fetch("/api/site", {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      window.clearTimeout(timeout);
      if (!response.ok) return;
      const payload = await response.json();
      if (!payload || typeof payload !== "object") return;

      let changed = false;

      if (payload.profile && typeof payload.profile === "object") {
        const pr = payload.profile;
        DATA.site = DATA.site || {};
        if (pr.siteTitle) DATA.site.title = pr.siteTitle;
        if (pr.siteDescription) DATA.site.description = pr.siteDescription;

        DATA.profile = {
          ...DATA.profile,
          name: pr.name || DATA.profile.name,
          displayNames:
            Array.isArray(pr.displayNames) && pr.displayNames.length
              ? pr.displayNames
              : DATA.profile.displayNames,
          handle: pr.handle || DATA.profile.handle,
          avatar: pr.avatar || DATA.profile.avatar,
          status: pr.status || DATA.profile.status,
          discordUserId: pr.discordUserId || DEFAULT_DISCORD_USER_ID,
          discordInvite: pr.discordInvite || DEFAULT_DISCORD_INVITE,
          email: pr.email || DEFAULT_EMAIL,
          bio: pr.bio != null ? pr.bio : DATA.profile.bio,
          commissionsLabel: pr.commissionsLabel || DATA.profile.commissionsLabel,
          discordLabel: pr.discordLabel || DATA.profile.discordLabel
        };

        if (DATA.more && DATA.more.contact) {
          if (pr.email) DATA.more.contact.email = pr.email;
          if (Array.isArray(pr.socials)) DATA.more.contact.socials = pr.socials;
        }
        if (DATA.more && DATA.more.commissions) {
          if (pr.email) DATA.more.commissions.footerEmail = pr.email;
          if (pr.handle) DATA.more.commissions.footerDiscord = pr.handle;
        }
        if (DATA.more && Array.isArray(DATA.more.tiles) && pr.discordInvite) {
          const discordTile = DATA.more.tiles.find((t) => t.id === "discord");
          if (discordTile) discordTile.url = pr.discordInvite;
        }
        changed = true;
      }

      if (Array.isArray(payload.projects)) {
        DATA.projects = payload.projects;
        changed = true;
      }

      if (Array.isArray(payload.journal)) {
        DATA.journal = DATA.journal || { title: "journal", subtitle: "" };
        DATA.journal.posts = payload.journal;
        changed = true;
      }

      if (payload.ghostsec && typeof payload.ghostsec === "object") {
        DATA.ghostsec = payload.ghostsec;
        changed = true;
      }

      if (changed) {
        state.dataSource = "api";
        rerenderAll();
        updateDiscordStatus();
      }
    } catch {
      // Keep fallback window.SITE_CONFIG silently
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

    const brandName = (getDisplayNames()[0]) || "PallxXx";
    const navLinksHtml = (isMobile) =>
      items
        .map(
          (item) =>
            '<a href="' +
            esc(item.href) +
            '" class="nav-link' +
            (item.id === "ghostsec" ? " nav-link-ghostsec" : "") +
            (isMobile ? " nav-link-mobile" : "") +
            '" data-tab="' +
            esc(item.id) +
            '">' +
            icon(item.icon) +
            "<span>" +
            esc(item.label) +
            "</span></a>"
        )
        .join("");

    $("#site-header").innerHTML =
      '<div class="nav-bar">' +
      '<a href="./" class="nav-brand" data-tab="home" aria-label="' +
      esc(brandName) +
      ' — kembali ke beranda">' +
      '<img class="nav-logo" id="nav-logo" src="assets/logo.png" alt="" width="28" height="28">' +
      '<span class="nav-brand-text">' +
      esc(brandName) +
      "</span>" +
      "</a>" +
      '<nav class="top-nav desktop-nav" aria-label="Navigasi utama">' +
      navLinksHtml(false) +
      "</nav>" +
      '<div class="mobile-nav-actions">' +
      '<span class="mobile-current-tab" id="mobile-current-tab">' +
      esc(TAB_LABELS[state.tab] || "home") +
      "</span>" +
      '<button type="button" class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Buka menu navigasi">' +
      '<span class="nav-toggle-open">' +
      icon("menu") +
      "</span>" +
      '<span class="nav-toggle-close" hidden>' +
      icon("close") +
      "</span>" +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div class="mobile-nav-drawer" id="mobile-nav-drawer" hidden>' +
      '<nav class="mobile-nav-list" aria-label="Menu navigasi seluler">' +
      navLinksHtml(true) +
      "</nav>" +
      "</div>";

    const logoEl = $("#nav-logo");
    if (logoEl) {
      logoEl.addEventListener("error", function onLogoErr() {
        logoEl.removeEventListener("error", onLogoErr);
        logoEl.src = "assets/icon.png";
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
    toggle.setAttribute(
      "aria-label",
      state.mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
    );
    const openIcon = $(".nav-toggle-open", toggle);
    const closeIcon = $(".nav-toggle-close", toggle);
    if (openIcon) openIcon.hidden = state.mobileMenuOpen;
    if (closeIcon) closeIcon.hidden = !state.mobileMenuOpen;
    if (!state.mobileMenuOpen && restoreFocus) {
      toggle.focus();
    }
  }

  /* ---------- home ---------- */
  function renderHome() {
    const p = DATA.profile || {};
    const names = getDisplayNames();
    const inviteUrl = p.discordInvite || DEFAULT_DISCORD_INVITE;
    const eqBars = [0, 180, 360, 540, 720]
      .map((delay) => '<span style="animation-delay:' + delay + 'ms"></span>')
      .join("");
    const status = (state.liveDiscord && state.liveDiscord.status) || p.status || "offline";
    const avatarSrc =
      (state.liveDiscord && state.liveDiscord.avatar) || safeImgUrl(p.avatar, "assets/avatar.png");
    const displayName = (state.liveDiscord && state.liveDiscord.displayName) || p.name || "sipall";
    const handle = (state.liveDiscord && state.liveDiscord.handle) || p.handle || "@vallxyc";
    const activity = (state.liveDiscord && state.liveDiscord.activity) || "";

    return (
      '<div id="home" class="tab-panel" role="tabpanel" aria-label="home">' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<div class="home-top">' +
      '<span class="avatar-wrap">' +
      '<img class="avatar" id="profile-avatar" src="' +
      esc(avatarSrc) +
      '" alt="Avatar ' +
      esc(displayName) +
      '">' +
      statusBadge(status) +
      "</span>" +
      '<div class="profile-meta">' +
      '<h1 class="profile-name" id="profile-name" aria-label="' +
      esc(names.join(" / ")) +
      '"><span id="profile-name-text" class="rotating-name">' +
      esc(names[0]) +
      '</span><span class="typing-caret" aria-hidden="true"></span></h1>' +
      '<p class="profile-handle-row">' +
      '<span class="profile-handle" id="profile-handle">' +
      esc(handle) +
      "</span>" +
      '<span class="profile-dot" aria-hidden="true">·</span>' +
      '<span class="discord-status-line" id="discord-status-line" data-status="' +
      esc(status) +
      '">' +
      esc(displayName + " · " + statusLabelText(status)) +
      "</span>" +
      "</p>" +
      "</div>" +
      "</div>" +
      '<p class="bio">' +
      esc(p.bio || "") +
      "</p>" +
      '<div class="home-actions">' +
      '<button type="button" class="glass btn-glass" data-open-commissions>' +
      icon("briefcase") +
      "<span>" +
      esc(p.commissionsLabel || "commissions") +
      "</span>" +
      icon("arrowRight", "arrow") +
      "</button>" +
      '<a class="glass btn-glass" ' +
      externalAttrs(inviteUrl) +
      ">" +
      brandIcon("discord") +
      "<span>" +
      esc(p.discordLabel || "discord server") +
      "</span>" +
      icon("arrowUpRight", "arrow") +
      "</a>" +
      '<a class="glass btn-glass btn-ghostsec" href="?tab=ghostsec" data-tab="ghostsec">' +
      icon("shield") +
      "<span>GhostSec</span>" +
      icon("arrowRight", "arrow") +
      "</a>" +
      "</div>" +
      '<div class="home-music"><article class="music-card">' +
      '<div class="music-card-left">' +
      '<div class="music-card-info">' +
      '<span class="card-title" id="card-title">' +
      esc(activity || "no activity") +
      "</span>" +
      '<p class="card-artist" id="card-artist">' +
      esc(
        activity
          ? "discord · " + statusLabelText(status)
          : "discord status: " + statusLabelText(status)
      ) +
      "</p>" +
      "</div>" +
      "</div>" +
      '<div class="music-card-meta">' +
      '<span class="eq" aria-hidden="true">' +
      eqBars +
      "</span>" +
      "</div>" +
      "</article></div>" +
      '<p class="home-clock"><span id="live-clock">' +
      localClock() +
      "</span></p>" +
      "</section></div></div>"
    );
  }

  /* ---------- music (spotify embed) ---------- */
  function renderMusic() {
    const m = DATA.music || {};
    const embedType = m.embedType === "playlist" ? "playlist" : "album";
    const rawEmbedId = String(m.embedId || "").trim();
    const embedId = /^[a-zA-Z0-9]+$/.test(rawEmbedId) ? rawEmbedId : "64uUQtKfndQguejYmA40lL";
    const embedSrc =
      "https://open.spotify.com/embed/" +
      embedType +
      "/" +
      encodeURIComponent(embedId) +
      "?utm_source=generator&amp;theme=0";
    const openUrl = "https://open.spotify.com/" + embedType + "/" + encodeURIComponent(embedId);
    const height = Math.max(152, Math.min(800, Number(m.embedHeight) || 480));
    const eqBars = [0, 160, 320, 480, 640]
      .map((delay) => '<span style="animation-delay:' + delay + 'ms"></span>')
      .join("");
    return (
      '<div id="music" class="tab-panel" role="tabpanel" aria-label="music" hidden>' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<header class="page-head"><h2>' +
      esc(m.title || "music") +
      "</h2><p>" +
      esc(m.subtitle || "") +
      "</p></header>" +
      '<div class="music-shell">' +
      '<div class="spotify-top">' +
      '<span class="spotify-name">' +
      esc(m.embedName || "Spotify") +
      "</span>" +
      '<span class="spotify-eq" aria-hidden="true">' +
      eqBars +
      "</span>" +
      "</div>" +
      '<iframe class="spotify-frame" title="Spotify player — ' +
      esc(m.embedName || "Spotify") +
      '" src="' +
      embedSrc +
      '" width="100%" height="' +
      height +
      '" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>' +
      '<div class="spotify-foot">' +
      '<p class="spotify-note">' +
      esc(m.note || "") +
      "</p>" +
      '<a class="spotify-open" ' +
      externalAttrs(openUrl) +
      "><span>" +
      esc(m.openLabel || "open in spotify") +
      "</span>" +
      icon("arrowUpRight") +
      "</a>" +
      "</div>" +
      "</div>" +
      '<p class="music-caption">' +
      esc(m.description || "") +
      "</p>" +
      "</section></div></div>"
    );
  }

  /* ---------- projects ---------- */
  function renderProjects() {
    const list = Array.isArray(DATA.projects) ? DATA.projects : [];
    if (!list.length) {
      return (
        '<div id="projects" class="tab-panel" role="tabpanel" aria-label="projects" hidden>' +
        '<div class="tab-inner"><section class="tab-section">' +
        '<header class="page-head"><h2>projects</h2><p>belum ada proyek yang ditampilkan. tambahkan melalui /admin.</p></header>' +
        "</section></div></div>"
      );
    }

    const slides = list
      .map((project, index) => {
        const metric = project.metric
          ? '<span class="project-metric"><strong>' +
            esc(project.metric) +
            "</strong><span>" +
            esc(project.metricLabel || "") +
            "</span></span>"
          : "";
        return (
          '<a class="project-slide" data-index="' +
          index +
          '" ' +
          externalAttrs(project.url || "#") +
          ">" +
          '<img src="' +
          esc(safeImgUrl(project.image, "assets/banners/project-pallsec.jpg")) +
          '" alt="' +
          esc(project.title) +
          ' preview" loading="' +
          (index === 0 ? "eager" : "lazy") +
          '">' +
          '<span class="project-slide-overlay">' +
          '<span class="project-slide-info">' +
          '<span class="project-title">' +
          esc(project.title) +
          icon("arrowUpRight") +
          "</span>" +
          '<span class="project-date">' +
          esc(project.date || "") +
          "</span>" +
          "</span>" +
          metric +
          "</span></a>"
        );
      })
      .join("");

    const dots = list
      .map(
        (project, index) =>
          '<button type="button" class="carousel-dot" data-project-dot="' +
          index +
          '" aria-label="' +
          esc(project.title) +
          '"></button>'
      )
      .join("");

    return (
      '<div id="projects" class="tab-panel" role="tabpanel" aria-label="projects" hidden>' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<div class="carousel" data-swipe-ignore="true"><div class="carousel-stage">' +
      slides +
      "</div></div>" +
      '<div class="carousel-controls">' +
      '<button type="button" class="glass carousel-btn" data-project-prev aria-label="Proyek sebelumnya">' +
      icon("arrowLeft") +
      "</button>" +
      '<div class="carousel-dots">' +
      dots +
      "</div>" +
      '<button type="button" class="glass carousel-btn" data-project-next aria-label="Proyek berikutnya">' +
      icon("arrowRight") +
      "</button>" +
      "</div>" +
      '<div class="project-panel-wrap" id="project-panel" aria-live="polite"></div>' +
      "</section></div></div>"
    );
  }

  function renderProjectPanel(index) {
    const list = Array.isArray(DATA.projects) ? DATA.projects : [];
    const project = list[index];
    if (!project) return "";
    const stats =
      Array.isArray(project.stats) && project.stats.length
        ? '<dl class="project-stats">' +
          project.stats
            .map((stat) => "<div><dd>" + esc(stat.value) + "</dd><dt>" + esc(stat.label) + "</dt></div>")
            .join("") +
          "</dl>"
        : "";

    const moreStats =
      Array.isArray(project.moreStats) && project.moreStats.length
        ? '<button type="button" class="glass btn-glass project-more-btn" data-more-stats aria-expanded="false">' +
          "<span>show more stats</span>" +
          icon("chevronDown", "chevron") +
          "</button>" +
          '<div class="project-more-grid"><div class="project-more-inner"><dl class="project-more-list">' +
          project.moreStats
            .map((stat) => "<div><dd>" + esc(stat.value) + "</dd><dt>" + esc(stat.label) + "</dt></div>")
            .join("") +
          "</dl></div></div>"
        : "";

    const tags = (Array.isArray(project.tags) ? project.tags : [])
      .map((tag) => '<span class="glass tag">' + tagIcon(tag) + "<span>" + esc(tag) + "</span></span>")
      .join("");

    const source = project.sourceUrl && safeHref(project.sourceUrl) !== "#"
      ? '<a class="glass btn-glass" ' +
        externalAttrs(project.sourceUrl) +
        ">" +
        brandIcon("github") +
        "<span>source</span>" +
        icon("arrowUpRight") +
        "</a>"
      : "";

    return (
      '<p class="project-description">' +
      esc(project.description || "") +
      "</p>" +
      stats +
      moreStats +
      '<div class="project-tags">' +
      tags +
      source +
      "</div>"
    );
  }

  function setProject(index) {
    const list = Array.isArray(DATA.projects) ? DATA.projects : [];
    const total = list.length;
    if (!total) return;
    const next = ((index % total) + total) % total;
    state.projectIndex = next;
    const slides = $$(".project-slide");
    slides.forEach((slide, slideIndex) => {
      const rel = (slideIndex - next + total) % total;
      let transform = "translateX(90px) scale(0.82)";
      let opacity = 0;
      let z = 7;
      let filter = "blur(1.5px) brightness(0.7)";
      const active = rel === 0;
      if (rel === 0) {
        transform = "translateX(0px) scale(1)";
        opacity = 1;
        z = 10;
        filter = "none";
      } else if (rel === 1) {
        transform = "translateX(30px) scale(0.94)";
        opacity = 0.5;
        z = 9;
      } else if (rel === 2) {
        transform = "translateX(60px) scale(0.88)";
        opacity = 0.3;
        z = 8;
      } else if (rel > Math.floor(total / 2)) {
        transform = "translateX(-48px) scale(0.94)";
        opacity = 0;
        z = 0;
      }
      slide.style.transform = transform;
      slide.style.opacity = String(opacity);
      slide.style.zIndex = String(z);
      slide.style.filter = filter;
      slide.classList.toggle("active", active);
      slide.classList.toggle("is-hidden-link", !active);
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      slide.tabIndex = active ? 0 : -1;
    });

    $$(".carousel-dot").forEach((dot, dotIndex) => {
      const active = dotIndex === next;
      dot.classList.toggle("active", active);
      if (active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });

    const panel = $("#project-panel");
    if (panel) panel.innerHTML = renderProjectPanel(next);
  }

  /* ---------- journal ---------- */
  function renderJournal() {
    const j = DATA.journal || { title: "journal", subtitle: "", posts: [] };
    const list = Array.isArray(j.posts) ? j.posts : [];
    const post = state.postId ? list.find((item) => item.id === state.postId) : null;

    if (post) {
      const paragraphs = Array.isArray(post.content) ? post.content : [];
      const extLink =
        post.url && safeHref(post.url) !== "#"
          ? '<a class="glass btn-glass" ' +
            externalAttrs(post.url) +
            "><span>tautan terkait</span>" +
            icon("arrowUpRight") +
            "</a>"
          : "";
      return (
        '<div id="journal" class="tab-panel" role="tabpanel" aria-label="journal">' +
        '<div class="tab-inner"><section class="tab-section">' +
        '<button type="button" class="back-btn" data-journal-back>' +
        icon("arrowLeft") +
        "<span>" +
        esc(j.title || "journal") +
        "</span></button>" +
        '<header class="page-head"><h2>' +
        esc(post.title) +
        "</h2><p>" +
        esc(post.dateLabel || post.date || "") +
        (post.readTime ? " · " + esc(post.readTime) : "") +
        "</p></header>" +
        '<article class="journal-article">' +
        (post.excerpt ? '<blockquote class="article-quote">' + esc(post.excerpt) + "</blockquote>" : "") +
        (paragraphs.length
          ? paragraphs
              .map((paragraph, index) =>
                '<p class="' +
                (index === 0 ? "article-lead" : "article-p") +
                '">' +
                esc(paragraph) +
                "</p>"
              )
              .join("")
          : '<p class="article-p">' + esc(post.excerpt || "") + "</p>") +
        "</article>" +
        '<div class="article-actions">' +
        '<button type="button" class="glass btn-glass" data-journal-back>' +
        icon("arrowLeft") +
        "<span>kembali ke journal</span></button>" +
        extLink +
        "</div>" +
        "</section></div></div>"
      );
    }

    const postsHtml = list.length
      ? list
          .map((item) => {
            const href = "?post=" + encodeURIComponent(item.id || "");
            return (
              '<li><a class="journal-card" href="' +
              esc(href) +
              '" data-open-post="' +
              esc(item.id || "") +
              '">' +
              '<span class="journal-body">' +
              '<span class="journal-meta"><time datetime="' +
              esc(item.date || "") +
              '">' +
              esc(item.dateLabel || item.date || "") +
              '</time><span aria-hidden="true">·</span><span>' +
              esc(item.readTime || "") +
              "</span></span>" +
              '<span class="journal-title">' +
              esc(item.title) +
              "</span>" +
              '<span class="journal-excerpt">' +
              esc(item.excerpt || "") +
              "</span>" +
              "</span></a></li>"
            );
          })
          .join("")
      : '<li class="empty-note">Belum ada catatan journal. Tambahkan melalui halaman /admin.</li>';

    return (
      '<div id="journal" class="tab-panel" role="tabpanel" aria-label="journal" hidden>' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<header class="page-head"><h2>' +
      esc(j.title || "journal") +
      "</h2><p>" +
      esc(j.subtitle || "") +
      "</p></header>" +
      '<ul class="journal-list">' +
      postsHtml +
      "</ul>" +
      "</section></div></div>"
    );
  }

  function refreshJournal() {
    const old = document.getElementById("journal");
    if (!old) return;
    old.outerHTML = renderJournal();
    const fresh = document.getElementById("journal");
    if (fresh) {
      fresh.hidden = state.tab !== "journal";
      if (!fresh.hidden) fresh.scrollTop = 0;
    }
  }

  /* ---------- GhostSec (dedicated page) ---------- */
  function renderGhostSecLinkIcon(kind) {
    if (kind === "discord") return brandIcon("discord");
    if (kind === "github") return brandIcon("github");
    if (kind === "email") return icon("mail");
    if (kind === "website") return icon("globe");
    return icon("arrowUpRight");
  }

  function renderGhostSec() {
    const g = DATA.ghostsec || {};
    const accent = safeHexColor(g.accentColor, "#dc2626");
    const accentSoft = hexToRgba(accent, 0.14);
    const accentBorder = hexToRgba(accent, 0.38);
    const accentGlow = hexToRgba(accent, 0.24);
    const banner = safeImgUrl(g.banner, "assets/banners/ghostsec.jpg");
    const features = Array.isArray(g.features) ? g.features : [];
    const links = Array.isArray(g.links) ? g.links : [];
    const gallery = Array.isArray(g.gallery) ? g.gallery : [];

    const featuresHtml = features
      .map(
        (f) =>
          '<li class="ghost-feature">' +
          icon(safeSlugId(f.icon) || "shield", "ghost-feature-watermark") +
          '<span class="ghost-feature-icon">' +
          icon(safeSlugId(f.icon) || "shield") +
          "</span>" +
          '<span class="ghost-feature-title">' +
          esc(f.title || "") +
          "</span>" +
          '<span class="ghost-feature-text">' +
          esc(f.text || "") +
          "</span>" +
          "</li>"
      )
      .join("");

    const linksHtml = links
      .map((l) => {
        const isPrimary = l.kind === "discord";
        return (
          '<a class="glass btn-glass ghost-cta' +
          (isPrimary ? " ghost-cta-primary" : "") +
          '" ' +
          externalAttrs(l.url, { allowMailto: true, allowRelative: false }) +
          ">" +
          renderGhostSecLinkIcon(l.kind) +
          "<span>" +
          esc(l.label || "Open") +
          "</span>" +
          icon("arrowUpRight", "arrow") +
          "</a>"
        );
      })
      .join("");

    const galleryHtml = gallery
      .map((item) => {
        const src = safeImgUrl(item.image, "assets/banners/ghostsec.jpg");
        const caption = String(item.caption || "");
        return (
          '<li><button type="button" class="ghost-gallery-card" data-lightbox-src="' +
          esc(src) +
          '" data-lightbox-caption="' +
          esc(caption) +
          '" aria-label="Perbesar gambar: ' +
          esc(caption || "GhostSec") +
          '">' +
          '<img src="' +
          esc(src) +
          '" alt="' +
          esc(caption || "GhostSec gallery") +
          '" loading="lazy">' +
          '<span class="ghost-gallery-caption">' +
          esc(caption) +
          "</span>" +
          "</button></li>"
        );
      })
      .join("");

    const styleVars =
      "--ghost-accent:" +
      accent +
      ";--ghost-soft:" +
      accentSoft +
      ";--ghost-border:" +
      accentBorder +
      ";--ghost-glow:" +
      accentGlow +
      ";";

    return (
      '<div id="ghostsec" class="tab-panel" role="tabpanel" aria-label="GhostSec" hidden>' +
      '<div class="tab-inner ghost-tab-inner"><section class="tab-section ghost-section" style="' +
      styleVars +
      '">' +
      '<div class="ghost-hero">' +
      '<img class="ghost-hero-img" src="' +
      esc(banner) +
      '" alt="' +
      esc(g.name || "GhostSec") +
      ' banner">' +
      '<div class="ghost-hero-scrim" aria-hidden="true"></div>' +
      '<div class="ghost-hero-body">' +
      '<span class="ghost-badge">' +
      icon("shield") +
      "<span>security division</span></span>" +
      '<h2 class="ghost-title">' +
      esc(g.name || "GhostSec") +
      "</h2>" +
      '<p class="ghost-tagline">' +
      esc(g.tagline || "") +
      "</p>" +
      "</div>" +
      "</div>" +
      '<div class="ghost-desc-card">' +
      "<p>" +
      esc(g.description || "") +
      "</p>" +
      "</div>" +
      (linksHtml ? '<div class="ghost-links">' + linksHtml + "</div>" : "") +
      (featuresHtml
        ? '<div class="ghost-block"><h3 class="ghost-heading">fitur &amp; layanan</h3>' +
          '<ul class="ghost-features">' +
          featuresHtml +
          "</ul></div>"
        : "") +
      (galleryHtml
        ? '<div class="ghost-block"><h3 class="ghost-heading">banner &amp; galeri</h3>' +
          '<ul class="ghost-gallery">' +
          galleryHtml +
          "</ul></div>"
        : "") +
      "</section></div></div>"
    );
  }

  /* ---------- more ---------- */
  function renderMoreMain() {
    const more = DATA.more || {};
    const tiles = (Array.isArray(more.tiles) ? more.tiles : [])
      .map((tile) => {
        if (tile.action === "external" && tile.url) {
          return (
            '<li' +
            (tile.wide ? ' class="wide"' : "") +
            ">" +
            '<a class="more-tile' +
            (tile.wide ? " wide" : "") +
            '" ' +
            externalAttrs(tile.url) +
            ">" +
            icon(safeSlugId(tile.icon) || "globe", "more-ghost") +
            '<span class="more-tile-row">' +
            '<span class="more-tile-text">' +
            '<span class="more-tile-title">' +
            esc(tile.title) +
            "</span>" +
            '<span class="more-tile-sub">' +
            esc(tile.subtitle || "") +
            "</span>" +
            "</span>" +
            icon("arrowUpRight", "more-tile-arrow") +
            "</span></a></li>"
          );
        }
        return (
          "<li" +
          (tile.wide ? ' class="wide"' : "") +
          ">" +
          '<button type="button" class="more-tile' +
          (tile.wide ? " wide" : "") +
          '" data-more-tile="' +
          esc(tile.id) +
          '"' +
          (tile.action === "modal" ? ' data-more-action="modal"' : "") +
          ">" +
          icon(safeSlugId(tile.icon) || "code", "more-ghost") +
          '<span class="more-tile-row">' +
          '<span class="more-tile-text">' +
          '<span class="more-tile-title">' +
          esc(tile.title) +
          "</span>" +
          '<span class="more-tile-sub">' +
          esc(tile.subtitle || "") +
          "</span>" +
          "</span>" +
          icon("arrowRight", "more-tile-arrow") +
          "</span>" +
          "</button></li>"
        );
      })
      .join("");
    return (
      '<div class="more-view">' +
      '<header class="page-head"><h2>' +
      esc(more.title || "more") +
      "</h2><p>" +
      esc(more.subtitle || "") +
      "</p></header>" +
      '<ul class="more-grid">' +
      tiles +
      "</ul></div>"
    );
  }

  function renderSetupItem(item) {
    const sizeClass = "size-" + (safeSlugId(item.size) || "third");
    const lines = Array.isArray(item.lines)
      ? '<span class="setup-lines">' +
        item.lines.map((line) => "<span>" + esc(line) + "</span>").join("") +
        "</span>"
      : "";
    const sub = item.sub ? '<span class="setup-sub">' + esc(item.sub) + "</span>" : "";
    return (
      '<li class="setup-card ' +
      sizeClass +
      (item.large ? " large" : "") +
      '">' +
      '<span class="setup-label">' +
      icon(safeSlugId(item.icon) || "code") +
      "<span>" +
      esc(item.label || "") +
      "</span></span>" +
      '<span class="setup-card-main">' +
      '<span class="setup-name">' +
      esc(item.name || "") +
      "</span>" +
      sub +
      lines +
      "</span>" +
      (item.large ? icon(safeSlugId(item.icon) || "code", "setup-ghost") : "") +
      "</li>"
    );
  }

  function renderSetupSection(section) {
    let body = "";
    const items = Array.isArray(section.items) ? section.items : [];
    if (section.layout === "cards") {
      body = '<ul class="setup-grid">' + items.map(renderSetupItem).join("") + "</ul>";
    } else if (section.layout === "daily") {
      body =
        '<ul class="daily-grid">' +
        items
          .map(
            (item) =>
              '<li class="daily-card">' +
              '<span class="daily-icon">' +
              (item.brand ? brandIcon(item.brand) : icon(safeSlugId(item.icon) || "code")) +
              "</span>" +
              "<span>" +
              '<span class="daily-name">' +
              esc(item.name || "") +
              "</span>" +
              '<span class="daily-sub">' +
              esc(item.label || "") +
              "</span>" +
              "</span>" +
              "</li>"
          )
          .join("") +
        "</ul>";
    } else if (section.layout === "split") {
      body =
        '<div class="setup-split">' +
        items
          .map(
            (item) =>
              "<div>" +
              '<span class="setup-label">' +
              icon(safeSlugId(item.icon) || "code") +
              "<span>" +
              esc(item.label || "") +
              "</span></span>" +
              '<span class="setup-split-name' +
              (item.mono ? " mono" : "") +
              '">' +
              esc(item.name || "") +
              "</span>" +
              '<span class="setup-sub">' +
              esc(item.sub || "") +
              "</span>" +
              "</div>"
          )
          .join("") +
        "</div>";
    } else if (section.layout === "pills") {
      body =
        '<ul class="setup-pills">' +
        items
          .map(
            (name) =>
              '<li class="setup-pill">' + pillIcon(name) + "<span>" + esc(name) + "</span></li>"
          )
          .join("") +
        "</ul>";
    }
    return (
      '<section class="setup-section"><h3>' +
      esc(section.title || "") +
      "</h3>" +
      body +
      "</section>"
    );
  }

  function renderMoreSetup() {
    const setup = DATA.more.setup || { title: "setup", subtitle: "", sections: [] };
    return (
      '<div class="more-subview">' +
      '<button type="button" class="back-btn" data-more-back>' +
      icon("arrowLeft") +
      "<span>" +
      esc(DATA.more.title || "more") +
      "</span></button>" +
      '<header class="page-head subview-head"><h2>' +
      esc(setup.title) +
      "</h2><p>" +
      esc(setup.subtitle) +
      "</p></header>" +
      '<div class="setup-sections">' +
      (Array.isArray(setup.sections) ? setup.sections.map(renderSetupSection).join("") : "") +
      "</div></div>"
    );
  }

  function renderMoreContact() {
    const contact = DATA.more.contact || {
      title: "contact",
      subtitle: "",
      email: DEFAULT_EMAIL,
      copyLabel: "copy",
      copiedLabel: "copied",
      socials: []
    };
    const socials = (Array.isArray(contact.socials) ? contact.socials : [])
      .map((social) => {
        const top =
          '<span class="contact-social-top">' +
          brandIcon(social.brand, "brand") +
          (social.copy ? icon("copy", "mini-arrow") : icon("arrowUpRight", "mini-arrow")) +
          "</span>";
        const body =
          '<span class="contact-social-body">' +
          '<span class="contact-social-label">' +
          esc(social.label || "") +
          "</span>" +
          '<span class="contact-social-handle' +
          (social.copy ? " copy-label" : "") +
          '">' +
          esc(social.handle || "") +
          "</span>" +
          "</span>";
        if (social.url && !social.copy) {
          return (
            '<a class="contact-card contact-social" ' +
            externalAttrs(social.url) +
            ">" +
            top +
            body +
            "</a>"
          );
        }
        return (
          '<button type="button" class="contact-card contact-social" data-copy-social="' +
          esc(social.handle || "") +
          '" aria-label="Salin ' +
          esc(social.label || "kontak") +
          '">' +
          top +
          body +
          "</button>"
        );
      })
      .join("");

    return (
      '<div class="more-subview">' +
      '<button type="button" class="back-btn" data-more-back>' +
      icon("arrowLeft") +
      "<span>" +
      esc(DATA.more.title || "more") +
      "</span></button>" +
      '<header class="page-head subview-head"><h2>' +
      esc(contact.title) +
      "</h2><p>" +
      esc(contact.subtitle) +
      "</p></header>" +
      '<div class="contact-grid">' +
      '<button type="button" class="contact-card contact-email" data-copy-email aria-label="Salin alamat email">' +
      icon("mail", "contact-ghost") +
      '<span class="contact-label">' +
      icon("mail") +
      "<span>email</span></span>" +
      '<span class="contact-email-row">' +
      '<span class="contact-email-text">' +
      esc(contact.email || DEFAULT_EMAIL) +
      "</span>" +
      '<span class="copy-chip">' +
      icon("copy") +
      '<span class="copy-label">' +
      esc(contact.copyLabel || "copy") +
      "</span></span>" +
      "</span>" +
      "</button>" +
      socials +
      "</div></div>"
    );
  }

  function renderMorePanel() {
    const view = state.moreView;
    let content = renderMoreMain();
    if (view === "setup") content = renderMoreSetup();
    if (view === "contact") content = renderMoreContact();
    const hidden = state.tab === "more" ? "" : " hidden";
    return (
      '<div id="more" class="tab-panel" role="tabpanel" aria-label="more"' +
      hidden +
      '><div class="tab-inner"><section class="tab-section">' +
      content +
      "</section></div></div>"
    );
  }

  function refreshMore() {
    const old = document.getElementById("more");
    if (!old) return;
    old.outerHTML = renderMorePanel();
    const fresh = document.getElementById("more");
    if (fresh && state.tab === "more") {
      fresh.hidden = false;
      fresh.scrollTop = 0;
    }
  }

  /* ---------- commissions dialog ---------- */
  function renderCommissions() {
    const c = DATA.more.commissions;
    const stats = (c.stats || [])
      .map((stat) => "<div><dd>" + esc(stat.value) + "</dd><dt>" + esc(stat.label) + "</dt></div>")
      .join("");
    const links = (c.links || [])
      .map(
        (link) =>
          '<a class="glass modal-link" ' +
          externalAttrs(link.url) +
          "><span>" +
          esc(link.label) +
          "</span>" +
          icon("arrowUpRight") +
          "</a>"
      )
      .join("");
    const services = (c.services || [])
      .map(
        (service) =>
          '<li class="modal-service">' +
          icon(safeSlugId(service.icon) || "code", "service-ghost") +
          '<span class="service-title">' +
          esc(service.title) +
          "</span>" +
          '<span class="service-text">' +
          esc(service.text) +
          "</span></li>"
      )
      .join("");
    const steps = (c.steps || [])
      .map(
        (step, index) =>
          '<li class="modal-step">' +
          '<span class="step-num">' +
          (index + 1) +
          "</span>" +
          '<span class="step-title">' +
          esc(step.title) +
          "</span>" +
          '<span class="step-text">' +
          esc(step.text) +
          "</span></li>"
      )
      .join("");
    const payments = (c.payments || [])
      .map(
        (payment) =>
          '<span class="glass tag">' +
          icon(safeSlugId(payment.icon) || "card") +
          "<span>" +
          esc(payment.label) +
          "</span></span>"
      )
      .join("");
    const faqs = (c.faqs || [])
      .map(
        (faq) =>
          '<li class="faq-item">' +
          '<button type="button" class="faq-q" aria-expanded="false"><span>' +
          esc(faq.q) +
          "</span>" +
          icon("chevronDown") +
          "</button>" +
          '<div class="faq-a"><div class="faq-a-inner"><p>' +
          esc(faq.a) +
          "</p></div></div></li>"
      )
      .join("");

    const email = c.footerEmail || (DATA.profile && DATA.profile.email) || DEFAULT_EMAIL;
    const discordHandle = c.footerDiscord || (DATA.profile && DATA.profile.handle) || "@vallxyc";

    return (
      '<div class="modal-backdrop">' +
      '<div role="dialog" aria-modal="true" aria-labelledby="commissions-title" tabindex="-1" class="modal-dialog" id="commissions-dialog">' +
      '<div class="thin-scroll modal-scroll">' +
      '<header class="modal-header"><div><h2 id="commissions-title">' +
      esc(c.title) +
      "</h2><p>" +
      esc(c.subtitle) +
      "</p></div>" +
      '<button type="button" class="glass modal-close" data-close-modal aria-label="Tutup">' +
      icon("close") +
      "</button></header>" +
      '<dl class="modal-stats">' +
      stats +
      "</dl>" +
      '<div class="modal-links">' +
      links +
      "</div>" +
      '<p class="modal-note"><span class="note-white">' +
      esc(c.noteStrong) +
      "</span>" +
      esc(c.noteRest) +
      "</p>" +
      "<h3>" +
      esc(c.servicesTitle) +
      "</h3>" +
      '<ul class="modal-services">' +
      services +
      "</ul>" +
      "<h3>" +
      esc(c.stepsTitle) +
      "</h3>" +
      '<ol class="modal-steps">' +
      steps +
      "</ol>" +
      "<h3>" +
      esc(c.paymentsTitle) +
      "</h3>" +
      '<div class="modal-payments"><div class="modal-payment-chips">' +
      payments +
      '</div><p class="modal-payment-text"><span class="note-white">' +
      esc(c.paymentStrong) +
      "</span>" +
      esc(c.paymentRest) +
      "</p></div>" +
      "<h3>" +
      esc(c.faqTitle) +
      "</h3>" +
      '<ul class="faq-list">' +
      faqs +
      "</ul>" +
      "</div>" +
      '<footer class="modal-footer"><div class="modal-footer-row">' +
      '<a class="glass btn-glass" ' +
      externalAttrs("mailto:" + email + "?subject=commission%20enquiry") +
      ">" +
      icon("mail") +
      "<span>" +
      esc(email) +
      "</span>" +
      icon("arrowUpRight") +
      "</a>" +
      '<button type="button" class="glass btn-glass" data-copy-social="' +
      esc(discordHandle) +
      '">' +
      brandIcon("discord") +
      '<span class="copy-label">' +
      esc(discordHandle) +
      "</span>" +
      icon("copy") +
      "</button>" +
      '<span class="modal-footer-note">' +
      esc(c.footerNote || "") +
      "</span>" +
      "</div></footer>" +
      "</div></div>"
    );
  }

  /* ---------- gallery lightbox ---------- */
  function openLightbox(src, caption) {
    const clean = safeImgUrl(src, "assets/banners/ghostsec.jpg");
    state.lightbox = { src: clean, caption };
    const root = $("#lightbox-root");
    if (!root) return;
    root.innerHTML =
      '<div class="modal-backdrop lightbox-backdrop" data-close-lightbox>' +
      '<div class="lightbox-dialog" role="dialog" aria-modal="true" aria-label="' +
      esc(caption || "Pratinjau gambar") +
      '">' +
      '<button type="button" class="glass modal-close lightbox-close" data-close-lightbox aria-label="Tutup pratinjau">' +
      icon("close") +
      "</button>" +
      '<img src="' +
      esc(clean) +
      '" alt="' +
      esc(caption || "GhostSec") +
      '">' +
      (caption ? '<p class="lightbox-caption">' + esc(caption) + "</p>" : "") +
      "</div></div>";
    requestAnimationFrame(() => {
      const btn = $(".lightbox-close", root);
      if (btn) btn.focus();
    });
  }

  function closeLightbox() {
    state.lightbox = null;
    const root = $("#lightbox-root");
    if (root) root.innerHTML = "";
  }

  /* ---------- url state ---------- */
  function buildUrl() {
    const params = new URLSearchParams();
    if (state.tab === "journal" && state.postId) {
      params.set("post", state.postId);
    } else if (state.tab !== "home") {
      params.set("tab", state.tab);
    }
    if (state.modal) params.set("modal", state.modal);
    const query = params.toString();
    return query ? "?" + query : location.pathname;
  }

  function showTab(tab, options) {
    const opts = options || {};
    state.tab = normalizeTab(tab);
    if (state.tab !== "journal" && opts.clearPost !== false) {
      state.postId = null;
    }

    $$(".tab-panel").forEach((panel) => {
      const active = panel.id === state.tab;
      panel.hidden = !active;
      if (active) panel.scrollTop = 0;
    });

    $$(".nav-link").forEach((link) => {
      const active = link.getAttribute("data-tab") === state.tab;
      link.classList.toggle("active", active);
      link.classList.toggle("glass", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    const mobileLabel = $("#mobile-current-tab");
    if (mobileLabel) mobileLabel.textContent = TAB_LABELS[state.tab] || "home";

    setMobileMenu(false);

    if (opts.push) {
      history.pushState({ tab: state.tab, postId: state.postId }, "", buildUrl());
    }
  }

  function openModal(name, options) {
    const opts = options || {};
    if (name !== "commissions") return;
    state.modal = "commissions";
    $("#modal-root").innerHTML = renderCommissions();
    if (opts.push !== false) {
      history.pushState({ modal: state.modal }, "", buildUrl());
    }
    requestAnimationFrame(() => {
      const dialog = $("#commissions-dialog");
      if (dialog) dialog.focus({ preventScroll: true });
    });
  }

  function closeModal(options) {
    const opts = options || {};
    if (!state.modal) return;
    state.modal = null;
    $("#modal-root").innerHTML = "";
    if (opts.push !== false) {
      history.replaceState({ tab: state.tab, postId: state.postId }, "", buildUrl());
    }
  }

  function syncFromUrl() {
    const params = new URLSearchParams(location.search);
    const postParam = params.get("post");
    const tabParam = params.get("tab");
    const modal = params.get("modal");

    if (modal === "commissions") openModal("commissions", { push: false });
    else closeModal({ push: false });

    if (postParam) {
      state.postId = postParam;
      refreshJournal();
      showTab("journal", { clearPost: false });
    } else {
      state.postId = null;
      refreshJournal();
      showTab(normalizeTab(tabParam));
    }
  }

  function applyDocumentMeta() {
    document.title = (DATA.site && DATA.site.title) || "PallxXx · sipall";
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription && DATA.site && DATA.site.description) {
      metaDescription.setAttribute("content", DATA.site.description);
    }
    if (DATA.site && DATA.site.frameColor && /^#[0-9a-fA-F]{6}$/.test(DATA.site.frameColor)) {
      document.documentElement.style.setProperty("--frame", DATA.site.frameColor);
    }
    if (DATA.site && DATA.site.background && /^#[0-9a-fA-F]{6}$/.test(DATA.site.background)) {
      document.documentElement.style.setProperty("--site-bg", DATA.site.background);
    }
  }

  function attachAvatarFallback() {
    const avatarEl = document.getElementById("profile-avatar");
    if (!avatarEl) return;
    avatarEl.addEventListener("error", function onAvatarErr() {
      avatarEl.removeEventListener("error", onAvatarErr);
      avatarEl.src = "assets/avatar.png";
    });
  }

  function rerenderAll() {
    applyDocumentMeta();
    const prevIdx = state.projectIndex;
    const prevTab = state.tab;

    renderHeader();
    $("#tabs").innerHTML =
      renderHome() +
      renderMusic() +
      renderProjects() +
      renderJournal() +
      renderGhostSec() +
      renderMorePanel();

    attachAvatarFallback();
    setProject(Math.min(prevIdx, Math.max(0, (DATA.projects || []).length - 1)));
    showTab(prevTab, { clearPost: false });
    bindSwipe();
    startNameRotator();
    if (state.modal === "commissions") {
      $("#modal-root").innerHTML = renderCommissions();
    }
  }

  /* ---------- events ---------- */
  function bindEvents() {
    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : document.body;

      /* mobile menu toggle */
      if (target.closest("#nav-toggle")) {
        setMobileMenu(!state.mobileMenuOpen);
        return;
      }

      /* close mobile menu on outside click */
      if (state.mobileMenuOpen && !target.closest("#site-header")) {
        setMobileMenu(false);
      }

      /* nav links & brand logo */
      const nav = target.closest("a[data-tab]");
      if (nav && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
        event.preventDefault();
        const nextTab = nav.getAttribute("data-tab");
        if (nextTab === "journal" && state.postId) {
          state.postId = null;
          refreshJournal();
        }
        showTab(nextTab, { push: true });
        return;
      }

      /* journal post open / back */
      const openPost = target.closest("a[data-open-post]");
      if (openPost && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
        event.preventDefault();
        state.postId = openPost.getAttribute("data-open-post") || null;
        refreshJournal();
        showTab("journal", { push: true, clearPost: false });
        return;
      }
      if (target.closest("[data-journal-back]")) {
        state.postId = null;
        refreshJournal();
        showTab("journal", { push: true });
        return;
      }

      /* lightbox */
      const lightboxBtn = target.closest("[data-lightbox-src]");
      if (lightboxBtn) {
        openLightbox(
          lightboxBtn.getAttribute("data-lightbox-src"),
          lightboxBtn.getAttribute("data-lightbox-caption")
        );
        return;
      }
      if (target.closest("[data-close-lightbox]") && !target.closest(".lightbox-dialog img")) {
        closeLightbox();
        return;
      }

      /* modal backdrop */
      if (target.classList.contains("modal-backdrop")) {
        closeModal();
        return;
      }

      if (target.closest("[data-close-modal]")) {
        closeModal();
        return;
      }

      /* commissions buttons */
      if (target.closest("[data-open-commissions]")) {
        openModal("commissions");
        return;
      }

      /* more tiles */
      const tile = target.closest("[data-more-tile]");
      if (tile) {
        const id = tile.getAttribute("data-more-tile");
        const action = tile.getAttribute("data-more-action");
        if (action === "modal" || id === "commissions") {
          openModal("commissions");
        } else if (id === "setup" || id === "contact") {
          state.moreView = id;
          refreshMore();
        }
        return;
      }
      if (target.closest("[data-more-back]")) {
        state.moreView = "main";
        refreshMore();
        return;
      }

      /* project carousel */
      if (target.closest("[data-project-prev]")) {
        setProject(state.projectIndex - 1);
        return;
      }
      if (target.closest("[data-project-next]")) {
        setProject(state.projectIndex + 1);
        return;
      }
      const dot = target.closest("[data-project-dot]");
      if (dot) {
        setProject(Number(dot.getAttribute("data-project-dot")));
        return;
      }
      const moreStats = target.closest("[data-more-stats]");
      if (moreStats) {
        const expanded = moreStats.getAttribute("aria-expanded") === "true";
        moreStats.setAttribute("aria-expanded", String(!expanded));
        const label = moreStats.querySelector("span");
        if (label) label.textContent = expanded ? "show more stats" : "show less stats";
        const grid = moreStats.nextElementSibling;
        if (grid) grid.classList.toggle("open", !expanded);
        return;
      }

      /* faq */
      const faq = target.closest(".faq-q");
      if (faq) {
        const item = faq.closest(".faq-item");
        const open = item.classList.toggle("open");
        faq.setAttribute("aria-expanded", String(open));
        return;
      }

      /* copy email */
      const copyEmail = target.closest("[data-copy-email]");
      if (copyEmail) {
        const contact = DATA.more.contact || {};
        copyText(contact.email || DEFAULT_EMAIL);
        const label = copyEmail.querySelector(".copy-label");
        if (label) {
          label.textContent = contact.copiedLabel || "copied";
          window.setTimeout(() => {
            if (label.isConnected) label.textContent = contact.copyLabel || "copy";
          }, 1600);
        }
        return;
      }

      /* copy social / discord handle */
      const copySocial = target.closest("[data-copy-social]");
      if (copySocial) {
        const value = copySocial.getAttribute("data-copy-social") || "@vallxyc";
        const contact = DATA.more.contact || {};
        copyText(value);
        const label = copySocial.querySelector(".copy-label");
        if (label) {
          const oldText = label.textContent;
          label.textContent = contact.copiedLabel || "copied";
          window.setTimeout(() => {
            if (label.isConnected) label.textContent = oldText;
          }, 1600);
        }
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (state.lightbox) {
          closeLightbox();
        } else if (state.mobileMenuOpen) {
          setMobileMenu(false, { restoreFocus: true });
        } else if (state.modal) {
          closeModal();
        }
        return;
      }

      const active = document.activeElement;

      /* keyboard navigation inside desktop navbar */
      if (active && active.closest && active.closest(".desktop-nav")) {
        const links = $$(".desktop-nav .nav-link");
        const idx = links.indexOf(active);
        if (idx >= 0) {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            links[(idx + 1) % links.length].focus();
            return;
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            links[(idx - 1 + links.length) % links.length].focus();
            return;
          }
          if (event.key === "Home") {
            event.preventDefault();
            links[0].focus();
            return;
          }
          if (event.key === "End") {
            event.preventDefault();
            links[links.length - 1].focus();
            return;
          }
        }
      }

      /* keyboard navigation inside mobile drawer */
      if (active && active.closest && active.closest(".mobile-nav-list")) {
        const links = $$(".mobile-nav-list .nav-link");
        const idx = links.indexOf(active);
        if (idx >= 0) {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            links[(idx + 1) % links.length].focus();
            return;
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            links[(idx - 1 + links.length) % links.length].focus();
            return;
          }
        }
      }

      if (state.modal || state.lightbox) return;
      if (state.tab !== "projects") return;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setProject(state.projectIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setProject(state.projectIndex + 1);
      }
    });

    window.addEventListener("popstate", syncFromUrl);
  }

  function bindSwipe() {
    const stage = $(".carousel-stage");
    if (!stage) return;
    let startX = null;
    let startY = null;
    let pointerId = null;
    stage.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse") return;
      startX = event.clientX;
      startY = event.clientY;
      pointerId = event.pointerId;
    });
    stage.addEventListener("pointerup", (event) => {
      if (startX === null || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      startX = null;
      pointerId = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        setProject(state.projectIndex + (dx < 0 ? 1 : -1));
      }
    });
    stage.addEventListener("pointercancel", () => {
      startX = null;
      pointerId = null;
    });
  }

  function startClock() {
    const tick = () => {
      const clock = $("#live-clock");
      if (clock) clock.textContent = localClock();
    };
    tick();
    window.setInterval(tick, 1000);
  }

  /* ---------- boot ---------- */
  function init() {
    applyDocumentMeta();

    const ambient = $("#ambient");
    if (ambient) {
      const cover = safeImgUrl(
        DATA.featuredTrack && DATA.featuredTrack.cover,
        "assets/music/cover-daddy-issues.png"
      );
      ambient.innerHTML =
        '<img src="' + esc(cover) + '" alt="" aria-hidden="true"><div class="ambient-shade"></div>';
    }

    const params = new URLSearchParams(location.search);
    const initialPost = params.get("post");
    const initialTab = params.get("tab");
    const initialModal = params.get("modal");
    if (initialPost) state.postId = initialPost;

    renderHeader();
    $("#tabs").innerHTML =
      renderHome() +
      renderMusic() +
      renderProjects() +
      renderJournal() +
      renderGhostSec() +
      renderMorePanel();

    attachAvatarFallback();
    bindEvents();
    bindSwipe();
    setProject(0);

    if (initialPost) showTab("journal", { clearPost: false });
    else showTab(normalizeTab(initialTab));
    if (initialModal === "commissions") openModal("commissions", { push: false });

    startNameRotator();
    startClock();
    updateDiscordStatus();
    window.setInterval(updateDiscordStatus, 25000);

    // Hydrate dynamically from Vercel API / Turso DB (falls back cleanly to config.js)
    loadFromApi();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
