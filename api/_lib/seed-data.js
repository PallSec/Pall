export const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029VbEWeCPC1Fu92Afpvo2L";
export const GHOSTSEC_WEBSITE_URL = "https://www.ghostsec.web.id";
export const DISCORD_INVITE_URL = "https://discord.gg/HsMWT9pbny";

export const SEED_PROFILE = {
  siteTitle: "PallxXx · sipall",
  siteDescription:
    "Portfolio of PallxXx / sipall (@vallxyc) — web developer, Discord builder, and creator of GhostSec.",
  name: "sipall",
  displayNames: ["PallxXx", "sipall"],
  handle: "@vallxyc",
  avatar: "assets/logo.png",
  status: "offline",
  discordUserId: "1439528480692764845",
  discordInvite: DISCORD_INVITE_URL,
  email: "vallrzki@gmail.com",
  bio: "developer & security enthusiast building web apps, discord automation, and GhostSec. always shipping experiments in dark mode.",
  commissionsLabel: "commissions",
  discordLabel: "discord server",
  socials: [
    {
      label: "github",
      handle: "@PallSec",
      url: "https://github.com/PallSec",
      brand: "github",
      copy: false
    },
    {
      label: "discord server",
      handle: "discord.gg/HsMWT9pbny",
      url: DISCORD_INVITE_URL,
      brand: "discord",
      copy: false
    },
    {
      label: "discord",
      handle: "@vallxyc",
      url: "",
      brand: "discord",
      copy: true
    }
  ],
  timeline: [
    {
      year: "2026",
      title: "Peluncuran GhostSec & Portfolio v2",
      org: "GhostSec",
      description:
        "[PLACEHOLDER] Membangun portal web GhostSec dengan statistik saluran WhatsApp otomatis, database Turso, dan panel admin."
    },
    {
      year: "2025",
      title: "Eksperimen Bot Discord & Web Security",
      org: "PallSec",
      description:
        "[PLACEHOLDER] Mengembangkan bot moderasi, automod, dan tools web defensif untuk komunitas."
    }
  ],
  testimonials: [
    {
      name: "Anggota Komunitas",
      role: "Placeholder Testimonial",
      quote:
        "Ganti testimoni ini melalui halaman /admin sesuai ulasan nyata dari kolaborator atau pengguna proyek kamu."
    }
  ],
  techStack: [
    { name: "TypeScript", icon: "typescript" },
    { name: "JavaScript", icon: "code" },
    { name: "React", icon: "react" },
    { name: "Next.js", icon: "nextdotjs" },
    { name: "Tailwind", icon: "tailwindcss" },
    { name: "Python", icon: "python" },
    { name: "Go", icon: "go" },
    { name: "Rust", icon: "rust" },
    { name: "Docker", icon: "docker" },
    { name: "PostgreSQL", icon: "postgresql" },
    { name: "Redis", icon: "redis" },
    { name: "Discord", icon: "discord" },
    { name: "Wireshark", icon: "wireshark" },
    { name: "Tailscale", icon: "tailscale" }
  ]
};

export const SEED_PROJECTS = [
  {
    id: "pallsec-suite",
    title: "PallSec Suite",
    url: GHOSTSEC_WEBSITE_URL,
    sourceUrl: "https://github.com/PallSec",
    date: "2026",
    metric: "v1.0",
    metricLabel: "placeholder",
    image: "assets/banners/project-pallsec.webp",
    description:
      "Placeholder project — ganti judul, deskripsi, link, dan metrik proyek ini melalui halaman /admin. Contoh ruang untuk tools keamanan, dashboard monitoring, dan eksperimen web dari PallSec.",
    stats: [
      { value: "24/7", label: "monitoring" },
      { value: "open", label: "customizable" }
    ],
    moreStats: [],
    tags: ["web", "tools", "typescript", "docker"],
    sortOrder: 0
  },
  {
    id: "discord-automation",
    title: "Discord Bot & Infra",
    url: DISCORD_INVITE_URL,
    sourceUrl: "",
    date: "2026",
    metric: "99.9%",
    metricLabel: "uptime target",
    image: "assets/banners/project-bot.webp",
    description:
      "Placeholder project — kelola detail bot Discord, sistem moderasi, automod, atau utilitas server kamu dari panel /admin. Tekan tombol edit di dashboard admin untuk memperbarui banner dan statistik.",
    stats: [
      { value: "custom", label: "commands" },
      { value: "fast", label: "response" }
    ],
    moreStats: [],
    tags: ["bot", "discord", "redis", "python"],
    sortOrder: 1
  }
];

export const SEED_JOURNAL = [
  {
    id: "hello-ghostsec",
    title: "Memulai PallSec & GhostSec: Catatan Pertama",
    url: GHOSTSEC_WEBSITE_URL,
    date: "2026-12-19",
    dateLabel: "hari ini",
    readTime: "3 min read",
    excerpt:
      "Artikel placeholder pertama — mendukung **Markdown**, status draft/published, jadwal terbit, serta RSS feed otomatis.",
    content: [
      "Selamat datang di journal **PallxXx / sipall**. Tulisan ini adalah contoh awal yang disimpan di database Turso agar tab journal langsung terisi.",
      "## Mendukung Markdown",
      "Sekarang artikel mendukung format **tebal**, *miring*, `inline code`, daftar poin, tautan aman, dan kutipan blok:\n\n> Tindakan Adalah Kunci Dasar Semua Kesuksesan — GhostSec",
      "- Edit atau hapus artikel langsung dari `/admin`\n- Ubah status menjadi `draft` atau jadwalkan waktu terbit (`publishAt`)\n- Semua artikel `published` otomatis masuk ke `/rss.xml`"
    ],
    tags: ["ghostsec", "update"],
    status: "published",
    publishAt: "",
    sortOrder: 0
  },
  {
    id: "setup-portfolio-stack",
    title: "Mengapa Portfolio Ini Pakai Vanilla JS + Turso + Vercel",
    url: "https://github.com/PallSec",
    date: "2026-12-10",
    dateLabel: "minggu lalu",
    readTime: "4 min read",
    excerpt:
      "Ringkasan arsitektur ringan tanpa build step rumit: tampilan statis cepat, database serverless Turso, dan panel admin aman di Vercel.",
    content: [
      "Tujuan utama arsitektur ini adalah tetap ringan dan cepat dibuka di desktop maupun HP tanpa overhead framework besar.",
      "Frontend tetap berupa HTML, CSS, dan JavaScript murni dengan **fallback otomatis** ke `config.js` serta Service Worker ringan untuk akses offline.",
      "Untuk keamanan admin, password disimpan sebagai hash `scrypt` di environment variable, sesi memakai cookie `httpOnly` + token bertanda tangan, dilengkapi **2FA TOTP opsional**, rate limiting di database, audit log, dan proteksi CSRF."
    ],
    tags: ["web", "security", "tools"],
    status: "published",
    publishAt: "",
    sortOrder: 1
  }
];

export const SEED_GHOSTSEC = {
  name: "GhostSec",
  tagline: "Tindakan Adalah Kunci Dasar Semua Kesuksesan",
  subtitleEs: "La acción es la clave fundamental de todo éxito",
  description:
    "[PLACEHOLDER] Ganti deskripsi singkat ini melalui /admin sesuai visi GhostSec kamu. Bagian ini menampilkan misi komunitas, fokus keamanan siber defensif, dan pengembangan tools.",
  about:
    "[PLACEHOLDER] GhostSec adalah ruang komunitas dan divisi teknis yang berfokus pada pembelajaran keamanan siber defensif, penguatan aplikasi web/API, dan otomasi Discord. Edit paragraf 'Tentang' ini di /admin → GhostSec.",
  banner: "assets/banners/ghostsec.webp",
  accentColor: "#dc2626",
  whatsappChannelUrl: WHATSAPP_CHANNEL_URL,
  websiteUrl: GHOSTSEC_WEBSITE_URL,
  discordUrl: DISCORD_INVITE_URL,
  manualFollowers: 0,
  showStats: true,
  minFollowersThreshold: 50,
  features: [
    {
      title: "Security Audit (Placeholder)",
      text: "Evaluasi konfigurasi web, API, dan bot untuk menutup celah umum seperti XSS, CSRF, dan salah konfigurasi.",
      icon: "shield"
    },
    {
      title: "Discord Protection (Placeholder)",
      text: "Sistem otomasi keamanan server, anti-nuke, logging aktivitas, dan moderasi responsif untuk komunitas.",
      icon: "discordBot"
    },
    {
      title: "Custom Tooling (Placeholder)",
      text: "Pengembangan script, CLI utility, dan dashboard monitoring sesuai kebutuhan teknis.",
      icon: "terminal"
    },
    {
      title: "Research & Notes (Placeholder)",
      text: "Berbagi write-up defensif, dokumentasi pembelajaran, dan diskusi keamanan bersama anggota komunitas.",
      icon: "layers"
    }
  ],
  rules: [
    {
      title: "Etika & Defensif (Placeholder)",
      text: "Fokus pada pembelajaran, riset etis, dan keamanan defensif. Dilarang berbagi malware atau menargetkan sistem tanpa izin."
    },
    {
      title: "Saling Menghormati (Placeholder)",
      text: "Jaga diskusi tetap konstruktif, ramah pemula, dan bebas spam/promosi berlebihan."
    },
    {
      title: "Jaga Privasi (Placeholder)",
      text: "Jangan pernah membagikan data pribadi (doxxing), kredensial, atau token API di saluran maupun server."
    }
  ],
  team: [
    {
      name: "PallxXx / sipall",
      role: "Founder & Developer",
      handle: "@vallxyc",
      avatar: "assets/logo.png"
    },
    {
      name: "Slot Tim (Placeholder)",
      role: "Moderator / Researcher",
      handle: "@handle",
      avatar: "assets/logo.png"
    }
  ],
  changelog: [
    {
      version: "v2.0",
      date: "2026-12-19",
      title: "Portal GhostSec & Live Stats",
      notes: "Penambahan statistik pengikut saluran WhatsApp dengan cache Turso, bagian aturan, tim, changelog, dan FAQ."
    },
    {
      version: "v1.0",
      date: "2026-12-01",
      title: "Peluncuran Awal (Placeholder)",
      notes: "Rilis perdana identitas visual GhostSec dan saluran komunikasi komunitas."
    }
  ],
  faqs: [
    {
      q: "Apa itu GhostSec?",
      a: "[PLACEHOLDER] GhostSec adalah komunitas/divisi keamanan siber defensif, eksperimen web, dan otomasi Discord yang dikelola oleh PallxXx / sipall."
    },
    {
      q: "Bagaimana cara bergabung?",
      a: "Klik tombol Ikuti Saluran WhatsApp atau Join Discord di atas untuk mendapatkan pembaruan terbaru dan berdiskusi bersama anggota lain."
    },
    {
      q: "Apakah angka pengikut saluran selalu real-time?",
      a: "Jumlah pengikut diambil secara berkala dari saluran WhatsApp melalui server (cache 15 menit) tanpa menyimpan data pribadi pengikut."
    }
  ],
  links: [
    {
      label: "Ikuti Saluran",
      url: WHATSAPP_CHANNEL_URL,
      kind: "whatsapp"
    },
    {
      label: "Join Discord",
      url: DISCORD_INVITE_URL,
      kind: "discord"
    },
    {
      label: "Website",
      url: GHOSTSEC_WEBSITE_URL,
      kind: "website"
    },
    {
      label: "Email",
      url: "mailto:vallrzki@gmail.com",
      kind: "email"
    }
  ],
  gallery: [
    {
      image: "assets/banners/ghostsec.webp",
      caption: "GhostSec Identity Artwork"
    },
    {
      image: "assets/banners/project-pallsec.webp",
      caption: "Dashboard Concept (Placeholder)"
    },
    {
      image: "assets/banners/project-bot.webp",
      caption: "Bot & Monitoring Concept (Placeholder)"
    }
  ]
};
