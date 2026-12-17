(function () {
  "use strict";

  const CFG = window.SITE_CONFIG;
  if (!CFG) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const TABS = ["home", "music", "projects", "journal", "more"];

  const state = {
    tab: "home",
    projectIndex: 0,
    moreView: "main",
    modal: null,
    playerOpen: false
  };

  /* ---------- tiny helpers ---------- */
  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (char) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function localClock() {
    const now = new Date();
    return pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
  }

  function externalAttrs(url) {
    return 'target="_blank" rel="noopener noreferrer" href="' + esc(url) + '"';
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
      /* clipboard is not available in this browser */
    }
    area.remove();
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
    dots:
      '<path d="M156,128a28,28,0,1,1-28-28A28,28,0,0,1,156,128ZM48,100a28,28,0,1,0,28,28A28,28,0,0,0,48,100Zm160,0a28,28,0,1,0,28,28A28,28,0,0,0,208,100Z"/>',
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
    monitor:
      '<path d="M232,64V176a24,24,0,0,1-24,24H48a24,24,0,0,1-24-24V64A24,24,0,0,1,48,40H208A24,24,0,0,1,232,64ZM160,216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Z"/>',
    keyboard:
      '<path d="M224,48H32A16,16,0,0,0,16,64V192a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48ZM64,168H48a8,8,0,0,1,0-16H64a8,8,0,0,1,0,16Zm96,0H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm48,0H192a8,8,0,0,1,0-16h16a8,8,0,0,1,0,16Zm0-32H48a8,8,0,0,1,0-16H208a8,8,0,0,1,0,16Zm0-32H48a8,8,0,0,1,0-16H208a8,8,0,0,1,0,16Z"/>',
    mouse:
      '<path d="M144,16H112A64.07,64.07,0,0,0,48,80v96a64.07,64.07,0,0,0,64,64h32a64.07,64.07,0,0,0,64-64V80A64.07,64.07,0,0,0,144,16Zm48,64v24H136V32h8A48.05,48.05,0,0,1,192,80ZM112,32h8v72H64V80A48.05,48.05,0,0,1,112,32Z"/>',
    tablet:
      '<path d="M243.31,81.36,174.63,12.68a16,16,0,0,0-22.63,0L123.56,41.12l-58,21.76A16,16,0,0,0,55.36,75.23L34.59,199.83a4,4,0,0,0,6.77,3.49l57-57a23.85,23.85,0,0,1-2.29-12.08,24,24,0,1,1,13.6,23.4l-57,57a4,4,0,0,0,3.49,6.77l124.61-20.77a16,16,0,0,0,12.35-10.16l21.77-58.07L243.31,104a16,16,0,0,0,0-22.63ZM208,116.68,139.32,48l24-24L232,92.68Z"/>',
    chair:
      '<path d="M64,48A16,16,0,0,1,80,32h96a16,16,0,0,1,16,16V96h16a16,16,0,0,1,16,16v48H32V112a16,16,0,0,1,16-16H64Zm16,0V88h96V48Zm136,80H40v32H72v24h16V160h80v24h16V160h32Z"/>',
    headset:
      '<path d="M232,128v48a24,24,0,0,1-24,24H192v16a8,8,0,0,1-16,0V144a8,8,0,0,1,8-8h20v-8a76,76,0,0,0-152,0v8H72a8,8,0,0,1,8,8V216a8,8,0,0,1-16,0v-8H48a24,24,0,0,1-24-24V128a104,104,0,0,1,208,0Z"/>',
    mic:
      '<path d="M128,176a48,48,0,0,0,48-48V64a48,48,0,0,0-96,0v64A48,48,0,0,0,128,176Zm128-48a8,8,0,0,0-16,0,112,112,0,0,1-224,0,8,8,0,0,0-16,0,128,128,0,0,0,120,127.75V240H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V255.75A128,128,0,0,0,256,128Z"/>',
    earbuds:
      '<path d="M160,40a64,64,0,0,0-64,64v8H80a24,24,0,0,0-24,24v48a32,32,0,0,0,32,32h16a16,16,0,0,0,16-16V104a40,40,0,0,1,40-40h8a40,40,0,0,1,40,40v48a16,16,0,0,0,32,0v-48A80,80,0,0,0,160,40Z"/>',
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
    medal:
      '<path d="M216,96a88,88,0,1,0-88,88A88,88,0,0,0,216,96Zm-88,72a72,72,0,1,1,72-72A72,72,0,0,1,128,168Zm0-112a40,40,0,1,0,40,40A40,40,0,0,0,128,56Z"/>'
  };

  const icon = (name, cls) =>
    '<svg class="' +
    (cls || "") +
    '" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">' +
    (ICONS[name] || ICONS.code) +
    "</svg>";

  const brandIcon = (slug, cls) =>
    '<img class="icon-img ' +
    (cls || "") +
    '" src="assets/icons/' +
    esc(slug) +
    '.svg" alt="" aria-hidden="true">';

  /* ---------- tags & pills ---------- */
  const TAG_ICONS = {
    bun: "bun",
    typescript: "typescript",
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
    "vs code extension": "code",
    cli: "terminal"
  };

  const TAG_BRAND_FILES = new Set([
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
    "tauri"
  ]);

  function tagIcon(name) {
    const slug = TAG_ICONS[String(name).toLowerCase()];
    if (slug && TAG_BRAND_FILES.has(slug)) return brandIcon(slug);
    return icon("code");
  }

  const PILL_BRANDS = {
    Warp: "warp",
    Docker: "docker",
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

  const PILL_ICONS = {
    Medal: "medal",
    PowerToys: "appGrid",
    "Wallpaper Engine": "image",
    "Windows 11 Pro": "appGrid"
  };

  function pillIcon(name) {
    if (PILL_BRANDS[name]) return brandIcon(PILL_BRANDS[name]);
    return icon(PILL_ICONS[name] || "appGrid");
  }

  /* ---------- status badge ---------- */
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
    const value = map[status] || map.offline;
    return (
      '<span class="status-badge" role="img" aria-label="' +
      value.label +
      '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="' +
      value.color +
      '"/>' +
      value.inner +
      "</svg></span>"
    );
  }

  /* ---------- lanyard (discord status) ---------- */
  function discordAvatarUrl(user) {
    const id = user && user.id ? String(user.id) : "";
    const avatar = user && user.avatar;
    if (avatar) {
      const ext = String(avatar).startsWith("a_") ? "gif" : "png";
      return "https://cdn.discordapp.com/avatars/" + id + "/" + avatar + "." + ext + "?size=256";
    }
    let index = 0;
    if (user && user.discriminator && user.discriminator !== "0") {
      index = parseInt(user.discriminator, 10) % 5;
    } else if (id) {
      try {
        index = Number((BigInt(id) >> 22n) % 6n);
      } catch (e) {
        index = 0;
      }
    }
    return "https://cdn.discordapp.com/embed/avatars/" + index + ".png";
  }

  function lanyardActivity(data) {
    const activities = Array.isArray(data && data.activities) ? data.activities : [];
    const main = activities.find((activity) => activity.type !== 4);
    if (main) {
      if (main.type === 1) return "streaming " + (main.name || "");
      if (main.type === 2) return "listening to " + (main.name || "") + (main.details ? " — " + main.details : "");
      if (main.type === 3) return "watching " + (main.name || "");
      if (main.type === 5) return "competing in " + (main.name || "");
      return (main.name || "") + (main.state ? " · " + main.state : "");
    }
    if (data && data.listening_to_spotify && data.spotify) {
      return "listening to " + data.spotify.song + " — " + data.spotify.artist;
    }
    return "";
  }

  async function updateDiscordStatus() {
    const id = CFG.profile.discordUserId;
    if (!id) return;
    try {
      const response = await fetch("https://api.lanyard.rest/v1/users/" + encodeURIComponent(id));
      if (!response.ok) throw new Error("bad response");
      const json = await response.json();
      if (!json || !json.success || !json.data) throw new Error("bad data");
      const data = json.data;
      const status = data.discord_status || "offline";
      const statusText =
        status === "dnd"
          ? "do not disturb"
          : status === "idle"
            ? "idle"
            : status === "online"
              ? "online"
              : "offline";
      const activity = lanyardActivity(data);
      const text = activity ? statusText + " · " + activity : statusText;
      const badge = document.querySelector(".status-badge");
      if (badge) badge.outerHTML = statusBadge(status);

      // make the profile header live with the discord user's info
      const user = (data && data.discord_user) || {};
      const avatarEl = document.getElementById("profile-avatar");
      if (avatarEl) avatarEl.src = discordAvatarUrl(user);
      const favicon = document.getElementById("site-favicon");
      if (favicon) favicon.setAttribute("href", discordAvatarUrl(user));
      const nameEl = document.getElementById("profile-name");
      if (nameEl)
        nameEl.textContent =
          user.global_name || user.display_name || user.username || "unknown";
      const handleEl = document.getElementById("profile-handle");
      if (handleEl)
        handleEl.textContent = user.username ? "@" + user.username : "";

      // bottom card shows only the current activity (or "no activity")
      const titleEl = document.getElementById("card-title");
      if (titleEl) titleEl.textContent = activity || "no activity";
      const artistEl = document.getElementById("card-artist");
      if (artistEl) artistEl.textContent = "";
    } catch (error) {
      // keep the static profile details if lanyard fails
    }
  }

  /* ---------- header ---------- */
  function renderHeader() {
    const items = [
      { id: "home", label: "home", icon: "home", href: "./" },
      { id: "music", label: "music", icon: "music", href: "?tab=music" },
      { id: "projects", label: "projects", icon: "folder", href: "?tab=projects" },
      { id: "journal", label: "journal", icon: "journal", href: "?tab=journal" },
      { id: "more", label: "more", icon: "dots", href: "?tab=more" }
    ];
    $("#site-header").innerHTML =
      '<span class="notch-corner left" aria-hidden="true"></span>' +
      '<span class="notch-corner right" aria-hidden="true"></span>' +
      '<nav class="top-nav" aria-label="Sections">' +
      items
        .map(
          (item) =>
            '<a href="' +
            item.href +
            '" class="nav-link" data-tab="' +
            item.id +
            '">' +
            icon(item.icon) +
            '<span class="nav-label"><span>' +
            item.label +
            "</span></span></a>"
        )
        .join("") +
      "</nav>";
  }

  /* ---------- home ---------- */
  function renderHome() {
    const p = CFG.profile;
    const t = CFG.featuredTrack;
    const eqBars = [0, 180, 360, 540, 720]
      .map((delay) => '<span style="animation-delay:' + delay + 'ms"></span>')
      .join("");
    return (
      '<div id="home" class="tab-panel" role="tabpanel" aria-label="home">' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<div class="home-top">' +
      '<span class="avatar-wrap">' +
      '<img class="avatar" id="profile-avatar" src="' +
      esc(p.avatar) +
      '" alt="">' +
      statusBadge(p.status) +
      "</span>" +
      '<div class="profile-meta"><h1 class="profile-name" id="profile-name">loading…</h1><p class="profile-handle" id="profile-handle"></p></div>' +
      "</div>" +
      '<p class="bio">' +
      esc(p.bio) +
      "</p>" +
      '<button type="button" class="glass btn-glass home-commission" data-open-commissions>' +
      icon("briefcase") +
      "<span>" +
      esc(p.commissionsLabel) +
      "</span>" +
      icon("arrowRight", "arrow") +
      "</button>" +
      '<div class="home-music"><article class="music-card">' +
      '<div class="music-card-left">' +
      '<div class="music-card-info">' +
      '<span class="card-title" id="card-title">no activity</span>' +
      '<p class="card-artist" id="card-artist"></p>' +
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
    const m = CFG.music;
    const embedType = m.embedType === "playlist" ? "playlist" : "album";
    const embedId = encodeURIComponent(m.embedId);
    const embedSrc =
      "https://open.spotify.com/embed/" +
      embedType +
      "/" +
      embedId +
      "?utm_source=generator&amp;theme=0";
    const openUrl = "https://open.spotify.com/" + embedType + "/" + embedId;
    const eqBars = [0, 160, 320, 480, 640]
      .map((delay) => '<span style="animation-delay:' + delay + 'ms"></span>')
      .join("");
    return (
      '<div id="music" class="tab-panel" role="tabpanel" aria-label="music" hidden>' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<header class="page-head"><h2>' +
      esc(m.title) +
      "</h2><p>" +
      esc(m.subtitle) +
      "</p></header>" +
      '<div class="music-shell">' +
      '<div class="spotify-top">' +
      '<span class="spotify-name">' +
      esc(m.embedName) +
      "</span>" +
      '<span class="spotify-eq" aria-hidden="true">' +
      eqBars +
      "</span>" +
      "</div>" +
      '<iframe class="spotify-frame" title="Spotify player — ' +
      esc(m.embedName) +
      '" src="' +
      embedSrc +
      '" width="100%" height="' +
      Number(m.embedHeight) +
      '" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>' +
      '<div class="spotify-foot">' +
      '<p class="spotify-note">' +
      esc(m.note) +
      "</p>" +
      '<a class="spotify-open" href="' +
      openUrl +
      '" target="_blank" rel="noopener noreferrer"><span>' +
      esc(m.openLabel) +
      "</span>" +
      icon("arrowUpRight") +
      "</a>" +
      "</div>" +
      "</div>" +
      '<p class="music-caption">' +
      esc(m.description) +
      "</p>" +
      "</section></div></div>"
    );
  }

  /* ---------- projects ---------- */
  function renderProjects() {
    const slides = CFG.projects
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
          '" href="' +
          esc(project.url || "#") +
          '" target="_blank" rel="noopener noreferrer">' +
          '<img src="' +
          esc(project.image) +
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

    const dots = CFG.projects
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
      '<button type="button" class="glass carousel-btn" data-project-prev aria-label="Previous project">' +
      icon("arrowLeft") +
      "</button>" +
      '<div class="carousel-dots">' +
      dots +
      "</div>" +
      '<button type="button" class="glass carousel-btn" data-project-next aria-label="Next project">' +
      icon("arrowRight") +
      "</button>" +
      "</div>" +
      '<div class="project-panel-wrap" id="project-panel" aria-live="polite"></div>' +
      "</section></div></div>"
    );
  }

  function renderProjectPanel(index) {
    const project = CFG.projects[index];
    if (!project) return "";
    const stats =
      project.stats && project.stats.length
        ? '<dl class="project-stats">' +
          project.stats
            .map((stat) => "<div><dd>" + esc(stat.value) + "</dd><dt>" + esc(stat.label) + "</dt></div>")
            .join("") +
          "</dl>"
        : "";

    const moreStats =
      project.moreStats && project.moreStats.length
        ? '<button type="button" class="glass btn-glass project-more-btn" data-more-stats aria-expanded="false">' +
          '<span>show more stats</span>' +
          icon("chevronDown", "chevron") +
          "</button>" +
          '<div class="project-more-grid"><div class="project-more-inner"><dl class="project-more-list">' +
          project.moreStats
            .map((stat) => "<div><dd>" + esc(stat.value) + "</dd><dt>" + esc(stat.label) + "</dt></div>")
            .join("") +
          "</dl></div></div>"
        : "";

    const tags = (project.tags || [])
      .map((tag) => '<span class="glass tag">' + tagIcon(tag) + "<span>" + esc(tag) + "</span></span>")
      .join("");

    const source = project.sourceUrl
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
      esc(project.description) +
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
    const total = CFG.projects.length;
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
    const j = CFG.journal;
    const params = new URLSearchParams(location.search);
    const postId = params.get("post");
    const post = postId ? j.posts.find((item) => item.id === postId) : null;
    if (post) {
      return (
        '<div id="journal" class="tab-panel" role="tabpanel" aria-label="journal">' +
        '<div class="tab-inner"><section class="tab-section">' +
        '<header class="page-head"><h2>' +
        esc(post.title) +
        '</h2><p>' +
        esc(post.dateLabel || post.date || "") +
        (post.readTime ? " · " + esc(post.readTime) : "") +
        "</p></header>" +
        '<article class="journal-article">' +
        (post.excerpt ? '<blockquote class="article-quote">' + esc(post.excerpt) + '</blockquote>' : '') +
        (Array.isArray(post.content)
          ? post.content
              .map((paragraph, index) =>
                '<p class="' +
                (index === 0 ? "article-lead" : "article-p") +
                '">' +
                esc(paragraph) +
                "</p>"
              )
              .join("")
          : '<p class="article-p">' + esc(post.excerpt) + "</p>") +
        '</article>' +
        '<p><a class="glass btn-glass" href="?tab=journal">back to journal</a></p>' +
        "</section></div></div>"
      );
    }
    const posts = j.posts
      .map(
        (post) => {
          const href = post.id ? "?post=" + encodeURIComponent(post.id) : post.url;
          const attrs = post.id
            ? 'href="' + esc(href) + '"'
            : externalAttrs(post.url);
          return (
            '<li><a class="journal-card" ' +
            attrs +
            ">" +
          '<span class="journal-body">' +
          '<span class="journal-meta"><time datetime="' +
          esc(post.date || "") +
          '">' +
          esc(post.dateLabel) +
          '</time><span aria-hidden="true">·</span><span>' +
          esc(post.readTime) +
          "</span></span>" +
          '<span class="journal-title">' +
          esc(post.title) +
          "</span>" +
          '<span class="journal-excerpt">' +
          esc(post.excerpt) +
          "</span>" +
          "</span></a></li>"
          );
        }
      )
      .join("");
    return (
      '<div id="journal" class="tab-panel" role="tabpanel" aria-label="journal" hidden>' +
      '<div class="tab-inner"><section class="tab-section">' +
      '<header class="page-head"><h2>' +
      esc(j.title) +
      "</h2><p>" +
      esc(j.subtitle) +
      "</p></header>" +
      '<ul class="journal-list">' +
      posts +
      "</ul>" +
      "</section></div></div>"
    );
  }

  /* ---------- more ---------- */
  function renderMoreMain() {
    const more = CFG.more;
    const tiles = more.tiles
      .map(
        (tile) =>
          '<li' +
          (tile.wide ? ' class="wide"' : "") +
          ">" +
          '<button type="button" class="more-tile' +
          (tile.wide ? " wide" : "") +
          '" data-more-tile="' +
          esc(tile.id) +
          '"' +
          (tile.action === "modal" ? ' data-more-action="modal"' : "") +
          ">" +
          icon(tile.icon, "more-ghost") +
          '<span class="more-tile-row">' +
          '<span class="more-tile-text">' +
          '<span class="more-tile-title">' +
          esc(tile.title) +
          "</span>" +
          '<span class="more-tile-sub">' +
          esc(tile.subtitle) +
          "</span>" +
          "</span>" +
          icon("arrowRight", "more-tile-arrow") +
          "</span>" +
          "</button></li>"
      )
      .join("");
    return (
      '<div class="more-view">' +
      '<header class="page-head"><h2>' +
      esc(more.title) +
      "</h2><p>" +
      esc(more.subtitle) +
      "</p></header>" +
      '<ul class="more-grid">' +
      tiles +
      "</ul></div>"
    );
  }

  function renderSetupItem(item) {
    const sizeClass = "size-" + (item.size || "third");
    const lines = item.lines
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
      icon(item.icon || "code") +
      "<span>" +
      esc(item.label) +
      "</span></span>" +
      '<span class="setup-card-main">' +
      '<span class="setup-name">' +
      esc(item.name) +
      "</span>" +
      sub +
      lines +
      "</span>" +
      (item.large ? icon(item.icon || "code", "setup-ghost") : "") +
      "</li>"
    );
  }

  function renderSetupSection(section) {
    let body = "";
    if (section.layout === "cards") {
      body = '<ul class="setup-grid">' + section.items.map(renderSetupItem).join("") + "</ul>";
    } else if (section.layout === "daily") {
      body =
        '<ul class="daily-grid">' +
        section.items
          .map(
            (item) =>
              '<li class="daily-card">' +
              '<span class="daily-icon">' +
              (item.brand ? brandIcon(item.brand) : icon(item.icon || "code")) +
              "</span>" +
              "<span>" +
              '<span class="daily-name">' +
              esc(item.name) +
              "</span>" +
              '<span class="daily-sub">' +
              esc(item.label) +
              "</span>" +
              "</span>" +
              "</li>"
          )
          .join("") +
        "</ul>";
    } else if (section.layout === "split") {
      body =
        '<div class="setup-split">' +
        section.items
          .map(
            (item) =>
              "<div>" +
              '<span class="setup-label">' +
              icon(item.icon || "code") +
              "<span>" +
              esc(item.label) +
              "</span></span>" +
              '<span class="setup-split-name' +
              (item.mono ? " mono" : "") +
              '">' +
              esc(item.name) +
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
        section.items
          .map(
            (name) =>
              '<li class="setup-pill">' + pillIcon(name) + "<span>" + esc(name) + "</span></li>"
          )
          .join("") +
        "</ul>";
    }
    return (
      '<section class="setup-section"><h3>' +
      esc(section.title) +
      "</h3>" +
      body +
      "</section>"
    );
  }

  function renderMoreSetup() {
    const setup = CFG.more.setup;
    return (
      '<div class="more-subview">' +
      '<button type="button" class="back-btn" data-more-back>' +
      icon("arrowLeft") +
      "<span>" +
      esc(CFG.more.title) +
      "</span></button>" +
      '<header class="page-head subview-head"><h2>' +
      esc(setup.title) +
      "</h2><p>" +
      esc(setup.subtitle) +
      "</p></header>" +
      '<div class="setup-sections">' +
      setup.sections.map(renderSetupSection).join("") +
      "</div></div>"
    );
  }

  function renderMoreContact() {
    const contact = CFG.more.contact;
    const socials = contact.socials
      .map((social) => {
        const top =
          '<span class="contact-social-top">' +
          brandIcon(social.brand, "brand") +
          (social.copy ? icon("copy", "mini-arrow") : icon("arrowUpRight", "mini-arrow")) +
          "</span>";
        const body =
          '<span class="contact-social-body">' +
          '<span class="contact-social-label">' +
          esc(social.label) +
          "</span>" +
          '<span class="contact-social-handle' +
          (social.copy ? " copy-label" : "") +
          '">' +
          esc(social.handle) +
          "</span>" +
          "</span>";
        if (social.url) {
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
          '<button type="button" class="contact-card contact-social" data-copy-discord aria-label="Copy Discord handle">' +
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
      esc(CFG.more.title) +
      "</span></button>" +
      '<header class="page-head subview-head"><h2>' +
      esc(contact.title) +
      "</h2><p>" +
      esc(contact.subtitle) +
      "</p></header>" +
      '<div class="contact-grid">' +
      '<button type="button" class="contact-card contact-email" data-copy-email aria-label="Copy email address">' +
      icon("mail", "contact-ghost") +
      '<span class="contact-label">' +
      icon("mail") +
      "<span>email</span></span>" +
      '<span class="contact-email-row">' +
      '<span class="contact-email-text">' +
      esc(contact.email) +
      "</span>" +
      '<span class="copy-chip">' +
      icon("copy") +
      '<span class="copy-label">' +
      esc(contact.copyLabel) +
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
    const c = CFG.more.commissions;
    const stats = c.stats
      .map((stat) => "<div><dd>" + esc(stat.value) + "</dd><dt>" + esc(stat.label) + "</dt></div>")
      .join("");
    const links = c.links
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
    const services = c.services
      .map(
        (service) =>
          '<li class="modal-service">' +
          icon(service.icon, "service-ghost") +
          '<span class="service-title">' +
          esc(service.title) +
          "</span>" +
          '<span class="service-text">' +
          esc(service.text) +
          "</span></li>"
      )
      .join("");
    const steps = c.steps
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
    const payments = c.payments
      .map((payment) => '<span class="glass tag">' + icon(payment.icon) + "<span>" + esc(payment.label) + "</span></span>")
      .join("");
    const faqs = c.faqs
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

    return (
      '<div class="modal-backdrop">' +
      '<div role="dialog" aria-modal="true" aria-labelledby="commissions-title" tabindex="-1" class="modal-dialog" id="commissions-dialog">' +
      '<div class="thin-scroll modal-scroll">' +
      '<header class="modal-header"><div><h2 id="commissions-title">' +
      esc(c.title) +
      '</h2><p>' +
      esc(c.subtitle) +
      "</p></div>" +
      '<button type="button" class="glass modal-close" data-close-modal aria-label="Close">' +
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
      '<a class="glass btn-glass" href="mailto:' +
      esc(c.footerEmail) +
      '?subject=commission%20enquiry">' +
      icon("mail") +
      "<span>" +
      esc(c.footerEmail) +
      "</span>" +
      icon("arrowUpRight") +
      "</a>" +
      '<button type="button" class="glass btn-glass" data-copy-discord>' +
      brandIcon("discord") +
      '<span class="copy-label">' +
      esc(c.footerDiscord) +
      "</span>" +
      icon("copy") +
      "</button>" +
      '<span class="modal-footer-note">' +
      esc(c.footerNote) +
      "</span>" +
      "</div></footer>" +
      "</div></div>"
    );
  }

  /* ---------- full player ---------- */
  function playerIcon(name) {
    const style =
      'class="player-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    if (name === "shuffle") {
      return (
        '<svg ' +
        style +
        '><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/></svg>'
      );
    }
    if (name === "repeat") {
      return (
        '<svg ' +
        style +
        '><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>'
      );
    }
    if (name === "prev") {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6z"/><path d="M20 5v14L9 12z"/></svg>';
    }
    if (name === "next") {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 5h-2v14h2z"/><path d="M4 5v14l11-7z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 4v16l15-8z"/></svg>';
  }

  function openPlayer() {
    const t = CFG.featuredTrack;
    state.playerOpen = true;
    $("#player-root").innerHTML =
      '<div class="player-overlay" role="dialog" aria-modal="true" aria-label="Now playing: ' +
      esc(t.title) +
      '">' +
      '<div class="player-bg" aria-hidden="true"></div>' +
      '<img class="player-bg-img" src="' +
      esc(t.cover) +
      '" alt="" aria-hidden="true">' +
      '<img class="player-art" src="' +
      esc(t.cover) +
      '" alt="" aria-hidden="true">' +
      '<div class="player-shade" aria-hidden="true"></div>' +
      '<button type="button" class="player-close" data-close-player aria-label="Close">' +
      icon("chevronDown") +
      "</button>" +
      '<div class="player-layout">' +
      '<section class="player-lyrics"><div class="player-message">' +
      esc(t.lyricMessage) +
      "</div></section>" +
      '<aside class="player-info">' +
      '<div class="player-track"><h1 class="player-title">' +
      esc(t.title) +
      '</h1><p class="player-artist">' +
      esc(t.artist) +
      "</p></div>" +
      '<div class="player-controls">' +
      '<button type="button" class="player-ctrl shuffle" aria-label="Shuffle">' +
      playerIcon("shuffle") +
      "</button>" +
      '<button type="button" class="player-ctrl prev" aria-label="Previous">' +
      playerIcon("prev") +
      "</button>" +
      '<button type="button" class="player-ctrl play" aria-label="Paused">' +
      playerIcon("play") +
      "</button>" +
      '<button type="button" class="player-ctrl next" aria-label="Next">' +
      playerIcon("next") +
      "</button>" +
      '<button type="button" class="player-ctrl repeat" aria-label="Repeat">' +
      playerIcon("repeat") +
      "</button>" +
      "</div></aside></div></div>";
  }

  function closePlayer() {
    state.playerOpen = false;
    $("#player-root").innerHTML = "";
  }

  /* ---------- url state ---------- */
  function buildUrl() {
    const params = new URLSearchParams();
    if (state.tab !== "home") params.set("tab", state.tab);
    if (state.modal) params.set("modal", state.modal);
    const query = params.toString();
    return query ? "?" + query : location.pathname;
  }

  function showTab(tab, options) {
    const opts = options || {};
    state.tab = TABS.indexOf(tab) >= 0 ? tab : "home";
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
    if (opts.push) {
      history.pushState({ tab: state.tab }, "", buildUrl());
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
      history.replaceState({ tab: state.tab }, "", buildUrl());
    }
  }

  function syncFromUrl() {
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab");
    const modal = params.get("modal");
    if (modal === "commissions") openModal("commissions", { push: false });
    else closeModal({ push: false });
    showTab(TABS.indexOf(tab) >= 0 ? tab : "home");
  }

  /* ---------- events ---------- */
  function bindEvents() {
    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : document.body;

      /* nav links */
      const nav = target.closest("a[data-tab]");
      if (nav && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
        event.preventDefault();
        showTab(nav.getAttribute("data-tab"), { push: true });
        return;
      }

      /* modal backdrop */
      if (target.classList.contains("modal-backdrop")) {
        closeModal();
        return;
      }

      const closeModalBtn = target.closest("[data-close-modal]");
      if (closeModalBtn) {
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
        const contact = CFG.more.contact;
        copyText(contact.email);
        const label = copyEmail.querySelector(".copy-label");
        if (label) {
          label.textContent = contact.copiedLabel;
          window.setTimeout(() => {
            if (label.isConnected) label.textContent = contact.copyLabel;
          }, 1600);
        }
        return;
      }

      /* copy discord */
      const copyDiscord = target.closest("[data-copy-discord]");
      if (copyDiscord) {
        const contact = CFG.more.contact;
        const discord = contact.socials.find((social) => social.brand === "discord");
        const handle = discord ? discord.handle : CFG.more.commissions.footerDiscord;
        copyText(handle);
        const label = copyDiscord.querySelector(".copy-label");
        if (label) {
          const oldText = label.textContent;
          label.textContent = contact.copiedLabel;
          window.setTimeout(() => {
            if (label.isConnected) label.textContent = oldText;
          }, 1600);
        }
        return;
      }

      /* player */
      if (target.closest("[data-open-player]")) {
        openPlayer();
        return;
      }
      if (target.closest("[data-close-player]")) {
        closePlayer();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (state.playerOpen) {
          closePlayer();
        } else if (state.modal) {
          closeModal();
        }
        return;
      }
      if (state.modal || state.playerOpen) return;
      if (state.tab !== "projects") return;
      const active = document.activeElement;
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
    if (CFG.site && CFG.site.frameColor) {
      document.documentElement.style.setProperty("--frame", CFG.site.frameColor);
    }
    if (CFG.site && CFG.site.background) {
      document.documentElement.style.setProperty("--site-bg", CFG.site.background);
    }
    document.title = (CFG.site && CFG.site.title) || "itsfizys";
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription && CFG.site && CFG.site.description) {
      metaDescription.setAttribute("content", CFG.site.description);
    }

    const ambient = $("#ambient");
    if (ambient) {
      ambient.innerHTML =
        '<img src="' +
        esc(CFG.featuredTrack.cover) +
        '" alt="" aria-hidden="true">' +
        '<div class="ambient-shade"></div>';
    }

    renderHeader();
    $("#tabs").innerHTML =
      renderHome() + renderMusic() + renderProjects() + renderJournal() + renderMorePanel();

    bindEvents();
    bindSwipe();
    setProject(0);

    const params = new URLSearchParams(location.search);
    const initialTab = params.get("tab");
    const initialModal = params.get("modal");
    const initialPost = params.get("post");
    if (initialPost) showTab("journal");
    else showTab(TABS.indexOf(initialTab) >= 0 ? initialTab : "home");
    if (initialModal === "commissions") openModal("commissions", { push: false });
    startClock();
    updateDiscordStatus();
    setInterval(updateDiscordStatus, 20000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
