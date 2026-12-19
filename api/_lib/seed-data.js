export const SEED_PROFILE = {
  siteTitle: "PallxXx · sipall",
  siteDescription:
    "Portfolio of PallxXx / sipall (@vallxyc) — web developer, Discord builder, and creator of GhostSec.",
  name: "sipall",
  displayNames: ["PallxXx", "sipall"],
  handle: "@vallxyc",
  avatar: "assets/avatar.png",
  status: "offline",
  discordUserId: "1439528480692764845",
  discordInvite: "https://discord.gg/HsMWT9pbny",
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
      url: "https://discord.gg/HsMWT9pbny",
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
  ]
};

export const SEED_PROJECTS = [
  {
    id: "pallsec-suite",
    title: "PallSec Suite",
    url: "https://discord.gg/HsMWT9pbny",
    sourceUrl: "https://github.com/PallSec",
    date: "2026",
    metric: "v1.0",
    metricLabel: "placeholder",
    image: "assets/banners/project-pallsec.jpg",
    description:
      "Placeholder project — ganti judul, deskripsi, link, dan metrik proyek ini melalui halaman /admin. Contoh ruang untuk tools keamanan, dashboard monitoring, dan eksperimen web dari PallSec.",
    stats: [
      { value: "24/7", label: "monitoring" },
      { value: "open", label: "customizable" }
    ],
    moreStats: [],
    tags: ["typescript", "discord", "docker", "postgresql"],
    sortOrder: 0
  },
  {
    id: "discord-automation",
    title: "Discord Bot & Infra",
    url: "https://discord.gg/HsMWT9pbny",
    sourceUrl: "",
    date: "2026",
    metric: "99.9%",
    metricLabel: "uptime target",
    image: "assets/banners/project-bot.jpg",
    description:
      "Placeholder project — kelola detail bot Discord, sistem moderasi, automod, atau utilitas server kamu dari panel /admin. Tekan tombol edit di dashboard admin untuk memperbarui banner dan statistik.",
    stats: [
      { value: "custom", label: "commands" },
      { value: "fast", label: "response" }
    ],
    moreStats: [],
    tags: ["discord", "node.js", "redis", "python"],
    sortOrder: 1
  }
];

export const SEED_JOURNAL = [
  {
    id: "hello-ghostsec",
    title: "Memulai PallSec & GhostSec: Catatan Pertama",
    url: "https://discord.gg/HsMWT9pbny",
    date: "2026-12-19",
    dateLabel: "hari ini",
    readTime: "3 min read",
    excerpt:
      "Artikel placeholder pertama — perbarui atau hapus lewat /admin. Cerita singkat tentang arah pengembangan situs portfolio PallxXx / sipall dan halaman khusus GhostSec.",
    content: [
      "Selamat datang di journal PallxXx / sipall. Tulisan ini adalah contoh awal yang disimpan di database agar tab journal tidak kosong saat pertama kali dijalankan.",
      "Semua artikel journal sekarang bisa dibuat, diedit, dan dihapus langsung melalui halaman /admin tanpa perlu mengubah kode secara manual.",
      "Ke depannya, ruang ini bisa dipakai untuk dokumentasi riset keamanan, catatan rilis proyek GhostSec, update bot Discord, dan eksperimen teknis lainnya."
    ],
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
      "Frontend tetap berupa HTML, CSS, dan JavaScript murni dengan fallback otomatis ke config.js jika API belum siap. Ketika variabel lingkungan Turso aktif, seluruh data diambil secara dinamis dari /api/site.",
      "Untuk keamanan admin, password disimpan sebagai hash scrypt di environment variable, sesi menggunakan cookie httpOnly + token bertanda tangan, dilengkapi rate limiting di database dan proteksi CSRF."
    ],
    sortOrder: 1
  }
];

export const SEED_GHOSTSEC = {
  name: "GhostSec",
  tagline: "cyber security, digital defense & silent engineering.",
  description:
    "[PLACEHOLDER] Ganti deskripsi ini melalui /admin sesuai visi GhostSec kamu. Bagian ini cocok untuk menjelaskan misi tim/komunitas, fokus riset keamanan siber, pengujian defensif, dan pengembangan tools internal.",
  banner: "assets/banners/ghostsec.jpg",
  accentColor: "#dc2626",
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
  links: [
    {
      label: "Website (Placeholder)",
      url: "https://github.com/PallSec",
      kind: "website"
    },
    {
      label: "Join Discord",
      url: "https://discord.gg/HsMWT9pbny",
      kind: "discord"
    },
    {
      label: "Contact Email",
      url: "mailto:vallrzki@gmail.com",
      kind: "email"
    }
  ],
  gallery: [
    {
      image: "assets/banners/ghostsec.jpg",
      caption: "GhostSec Identity Artwork"
    },
    {
      image: "assets/banners/project-pallsec.jpg",
      caption: "Dashboard Concept (Placeholder)"
    },
    {
      image: "assets/banners/project-bot.jpg",
      caption: "Bot & Monitoring Concept (Placeholder)"
    }
  ]
};
