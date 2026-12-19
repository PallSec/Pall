/*
 * CENTRAL CONFIG (FALLBACK)
 * -------------------------
 * Data fallback bila API / database Turso belum dikonfigurasi atau sedang offline.
 * Saat database aktif, data diambil dari /api/site dan bisa diedit lewat /admin.
 */
window.SITE_CONFIG = {
  site: {
    title: "PallxXx · sipall",
    description:
      "Portfolio of PallxXx / sipall (@vallxyc) — web developer, Discord builder, and creator of GhostSec.",
    canonical: "https://www.ghostsec.web.id/",
    ogImage: "assets/og-image.png",
    frameColor: "#111113",
    background: "#09090b"
  },

  profile: {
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
    timeline: [
      {
        year: "2026",
        title: "Meluncurkan GhostSec & Portfolio v2",
        text: "Membangun halaman khusus GhostSec, panel admin Turso, statistik saluran WhatsApp, serta arsitektur serverless aman di Vercel."
      },
      {
        year: "2025",
        title: "Otomasi Discord & Tooling Web",
        text: "Mengembangkan bot moderasi, utilitas komunitas, serta dashboard dark-mode untuk berbagai kebutuhan server."
      },
      {
        year: "2024",
        title: "Mulai Eksplorasi Cyber Security & Coding",
        text: "Belajar dasar keamanan aplikasi web, scripting Python/JavaScript, dan infrastruktur deployment modern."
      }
    ],
    testimonials: [
      {
        name: "Anggota Komunitas",
        role: "Placeholder · Edit di /admin",
        quote: "Bot Discord dan dashboard dari sipall cepat, rapi, dan gampang dipakai. Dokumentasinya juga jelas."
      },
      {
        name: "Rekan Proyek",
        role: "Placeholder · Edit di /admin",
        quote: "Desain dark-nya konsisten banget dan detail keamanannya diperhatikan dari awal."
      }
    ],
    techStack: [
      { name: "TypeScript", icon: "typescript", category: "language" },
      { name: "Python", icon: "python", category: "language" },
      { name: "Go", icon: "go", category: "language" },
      { name: "Rust", icon: "rust", category: "language" },
      { name: "React", icon: "react", category: "frontend" },
      { name: "Next.js", icon: "nextdotjs", category: "frontend" },
      { name: "Tailwind CSS", icon: "tailwindcss", category: "frontend" },
      { name: "Bun", icon: "bun", category: "runtime" },
      { name: "PostgreSQL", icon: "postgresql", category: "data" },
      { name: "Redis", icon: "redis", category: "data" },
      { name: "Docker", icon: "docker", category: "infra" },
      { name: "Wireshark", icon: "wireshark", category: "security" }
    ]
  },

  featuredTrack: {
    title: "Daddy Issues",
    artist: "The Neighbourhood",
    cover: "assets/music/cover-daddy-issues.png",
    url: "https://www.last.fm/music/The+Neighbourhood/_/Daddy+Issues",
    expandLabel: "Open full player",
    lyricMessage: "asking the band for the lyric sheet…"
  },

  music: {
    title: "music",
    subtitle: "a few songs i keep on repeat",
    embedType: "album",
    embedId: "64uUQtKfndQguejYmA40lL",
    embedName: "I'm Sorry...",
    description:
      "soft indie, late-night drive songs and a little bit of noise. press play and stay a while.",
    embedHeight: 480,
    openLabel: "open in spotify",
    note: "player powered by spotify"
  },

  projects: [
    {
      id: "pallsec-suite",
      title: "PallSec Suite",
      url: "https://discord.gg/HsMWT9pbny",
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
      tags: ["web", "tools", "typescript", "discord", "docker", "postgresql"]
    },
    {
      id: "discord-automation",
      title: "Discord Bot & Infra",
      url: "https://discord.gg/HsMWT9pbny",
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
      tags: ["bot", "discord", "node.js", "redis", "python"]
    }
  ],

  journal: {
    title: "journal",
    subtitle: "notes on things i've built, broken and rebuilt",
    posts: [
      {
        id: "hello-ghostsec",
        title: "Memulai PallSec & GhostSec: Catatan Pertama",
        url: "https://www.ghostsec.web.id",
        date: "2026-12-19",
        dateLabel: "hari ini",
        readTime: "3 min read",
        excerpt:
          "Artikel placeholder pertama — perbarui atau hapus lewat /admin. Cerita singkat tentang arah pengembangan situs portfolio PallxXx / sipall dan halaman khusus GhostSec.",
        tags: ["ghostsec", "release"],
        status: "published",
        content: [
          "Selamat datang di journal **PallxXx / sipall**. Tulisan ini adalah contoh awal yang disimpan di database agar tab journal tidak kosong saat pertama kali dijalankan.",
          "## Kenapa GhostSec punya halaman sendiri?\nSemua artikel journal, proyek, profil, dan halaman GhostSec sekarang bisa dikelola langsung melalui `/admin` tanpa mengubah kode secara manual.",
          "- Dokumentasi riset keamanan defensif\n- Catatan rilis proyek GhostSec & bot Discord\n- Eksperimen teknis dan arsitektur web ringan"
        ]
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
        tags: ["web", "architecture"],
        status: "published",
        content: [
          "Tujuan utama arsitektur ini adalah tetap **ringan dan cepat** dibuka di desktop maupun HP tanpa overhead framework besar.",
          "Frontend tetap berupa HTML, CSS, dan JavaScript murni dengan fallback otomatis ke `config.js` jika API belum siap. Ketika variabel lingkungan Turso aktif, seluruh data diambil secara dinamis dari `/api/site`.",
          "> \"Tindakan Adalah Kunci Dasar Semua Kesuksesan\" — *GhostSec*"
        ]
      }
    ]
  },

  ghostsec: {
    name: "GhostSec",
    tagline: "Tindakan Adalah Kunci Dasar Semua Kesuksesan",
    subtitleEs: "La acción es la clave fundamental de todo éxito",
    description:
      "[PLACEHOLDER] Ganti deskripsi ini melalui /admin sesuai visi GhostSec kamu. Bagian ini cocok untuk menjelaskan misi komunitas, fokus riset keamanan siber defensif, dan pengembangan tools internal.",
    about:
      "[PLACEHOLDER] GhostSec adalah komunitas & inisiatif keamanan siber, otomasi, dan rekayasa digital. Gunakan editor /admin untuk mengisi sejarah, fokus pembelajaran, serta tujuan komunitas.",
    banner: "assets/banners/ghostsec.webp",
    accentColor: "#dc2626",
    whatsappChannelUrl: "https://whatsapp.com/channel/0029VbEWeCPC1Fu92Afpvo2L",
    websiteUrl: "https://www.ghostsec.web.id",
    discordUrl: "https://discord.gg/HsMWT9pbny",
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
      "Saling menghormati antar anggota komunitas, tanpa SARA atau pelecehan.",
      "Dilarang membagikan malware, credential curian, atau aktivitas ilegal.",
      "Diskusi keamanan difokuskan untuk edukasi, pertahanan, dan pengujian legal.",
      "[PLACEHOLDER] Tambahkan atau ubah aturan komunitas lewat /admin."
    ],
    team: [
      {
        name: "PallxXx / sipall",
        role: "Founder & Developer",
        bio: "[PLACEHOLDER] Pengembang web, bot Discord, dan pengelola GhostSec."
      },
      {
        name: "Core Team (Placeholder)",
        role: "Moderator & Researcher",
        bio: "[PLACEHOLDER] Tambahkan nama dan peran anggota tim GhostSec lewat /admin."
      }
    ],
    changelog: [
      {
        date: "2026-12-19",
        title: "Upgrade halaman GhostSec v2",
        text: "Menambahkan statistik pengikut saluran WhatsApp otomatis, FAQ interaktif, aturan komunitas, tim, dan changelog."
      },
      {
        date: "2026-12-10",
        title: "Peluncuran awal halaman GhostSec",
        text: "GhostSec resmi memiliki tab sendiri yang terhubung dengan database Turso & panel /admin."
      }
    ],
    faqs: [
      {
        q: "Bagaimana cara bergabung dengan GhostSec?",
        a: "Klik tombol 'Ikuti saluran' untuk update di WhatsApp Channel atau 'Join Discord' untuk berdiskusi langsung dengan komunitas."
      },
      {
        q: "Apakah GhostSec gratis untuk diikuti?",
        a: "Ya, saluran informasi WhatsApp dan komunitas dasar Discord terbuka untuk umum."
      },
      {
        q: "Apa saja yang dibahas di saluran WhatsApp GhostSec?",
        a: "Ringkasan update proyek, catatan keamanan siber defensif, rilis tools, serta pengumuman penting komunitas."
      },
      {
        q: "Apakah data pengikut ditampilkan secara publik?",
        a: "Tidak. Situs ini hanya menampilkan jumlah total pengikut saluran WhatsApp tanpa menyimpan atau menampilkan data pribadi siapa pun."
      }
    ],
    links: [
      {
        label: "Ikuti saluran",
        url: "https://whatsapp.com/channel/0029VbEWeCPC1Fu92Afpvo2L",
        kind: "whatsapp"
      },
      {
        label: "Join Discord",
        url: "https://discord.gg/HsMWT9pbny",
        kind: "discord"
      },
      {
        label: "Website",
        url: "https://www.ghostsec.web.id",
        kind: "website"
      },
      {
        label: "Contact Email",
        url: "mailto:vallrzki@gmail.com",
        kind: "email"
      }
    ],
    gallery: [
      { image: "assets/banners/ghostsec.webp", caption: "GhostSec Identity Artwork" },
      { image: "assets/banners/project-pallsec.webp", caption: "Dashboard Concept (Placeholder)" },
      { image: "assets/banners/project-bot.webp", caption: "Bot & Monitoring Concept (Placeholder)" }
    ]
  },

  more: {
    title: "more",
    subtitle: "everything else that didn't fit anywhere",
    tiles: [
      { id: "setup", title: "setup", subtitle: "gear & apps", icon: "devices" },
      { id: "contact", title: "contact", subtitle: "say hi", icon: "chat" },
      { id: "guestbook", title: "guestbook", subtitle: "leave a note", icon: "journal" },
      {
        id: "discord",
        title: "discord",
        subtitle: "join server",
        icon: "discordBot",
        action: "external",
        url: "https://discord.gg/HsMWT9pbny"
      },
      {
        id: "commissions",
        title: "commissions",
        subtitle: "work with me",
        icon: "briefcase",
        action: "modal",
        wide: true
      }
    ],
    setup: {
      title: "setup",
      subtitle: "the gear and software i use every day",
      sections: [
        {
          title: "pc",
          layout: "cards",
          items: [
            { label: "gpu", name: "RTX 3080", sub: "NVIDIA GeForce", icon: "gpu", size: "half", large: true },
            { label: "cpu", name: "Ryzen 5 7600X", sub: "AMD · 6 cores", icon: "cpu", size: "half", large: true },
            { label: "memory", name: "32GB DDR5", sub: "6000mt/s", icon: "memory", size: "third" },
            { label: "motherboard", name: "B650 ELITE AX", sub: "AMD AM5", icon: "circuit", size: "third" },
            { label: "storage", name: "2.7TB", icon: "storage", size: "third", lines: ["NVMe SSD", "SATA SSD", "HDD Archive"] }
          ]
        },
        {
          title: "daily drivers",
          layout: "daily",
          items: [
            { name: "VS Code", label: "editor", icon: "code" },
            { name: "Terminal", label: "terminal", icon: "terminal" },
            { name: "Brave", label: "browser", brand: "brave" },
            { name: "Spotify", label: "music", brand: "spotify" }
          ]
        },
        {
          title: "editor",
          layout: "split",
          items: [
            { label: "theme", name: "Dark Horizon", sub: "dark monochrome", icon: "palette" },
            { label: "font", name: "Consolas", sub: "monospace", icon: "font", mono: true }
          ]
        },
        {
          title: "also using",
          layout: "pills",
          items: ["Warp", "Docker", "Wireshark", "Postman", "Insomnia", "Figma", "Discord", "OBS", "Tailscale", "ShareX"]
        }
      ]
    },
    contact: {
      title: "contact",
      subtitle: "have something to build? my inbox is open",
      email: "vallrzki@gmail.com",
      copyLabel: "copy",
      copiedLabel: "copied",
      socials: [
        { label: "github", handle: "@PallSec", url: "https://github.com/PallSec", brand: "github", copy: false },
        { label: "discord server", handle: "discord.gg/HsMWT9pbny", url: "https://discord.gg/HsMWT9pbny", brand: "discord", copy: false },
        { label: "discord", handle: "@vallxyc", url: "", brand: "discord", copy: true }
      ]
    },
    commissions: {
      title: "commissions",
      subtitle: "custom discord bots, web apps, and security-minded tooling",
      stats: [
        { value: "dark", label: "design focus" },
        { value: "fast", label: "delivery" },
        { value: "24/7", label: "discord support" }
      ],
      links: [
        { label: "discord server", url: "https://discord.gg/HsMWT9pbny" },
        { label: "github", url: "https://github.com/PallSec" }
      ],
      noteStrong: "open for custom builds & collaborations.",
      noteRest: " reach out via email or Discord server to discuss scope, features, and timeline.",
      servicesTitle: "what i build",
      services: [
        { title: "discord bots", text: "moderation, automod, tickets, and custom automation tailored for your server.", icon: "discordBot" },
        { title: "web platforms", text: "clean dark portfolios, dashboards, APIs, and admin panels.", icon: "browserWindow" },
        { title: "security hardening", text: "basic audits, input validation, auth review, and safer deployments.", icon: "shield" },
        { title: "backend & deploy", text: "serverless functions, databases, and Vercel hosting setup.", icon: "layers" }
      ],
      stepsTitle: "how it works",
      steps: [
        { title: "brief", text: "tell me what you need" },
        { title: "scope", text: "agree on features and timeline" },
        { title: "build", text: "regular updates and previews" },
        { title: "launch", text: "handoff, docs and support" }
      ],
      paymentsTitle: "payments",
      payments: [
        { label: "crypto", icon: "crypto" },
        { label: "card", icon: "card" },
        { label: "invoice", icon: "invoice" }
      ],
      paymentStrong: "clear scope upfront.",
      paymentRest: " discuss payment options directly on Discord or email before work begins.",
      faqTitle: "faq",
      faqs: [
        { q: "how do i start a project?", a: "send a quick brief via email (vallrzki@gmail.com) or join the Discord server (discord.gg/HsMWT9pbny)." },
        { q: "will my project stay private?", a: "yes. credentials, private repos, and unreleased work are never shared publicly." },
        { q: "how is pricing decided?", a: "based on scope, complexity, and deadline. everything is agreed upfront." },
        { q: "do you support it after launch?", a: "yes. bug fixes, updates, and hosting adjustments can be arranged after delivery." }
      ],
      footerEmail: "vallrzki@gmail.com",
      footerDiscord: "@vallxyc",
      footerNote: "usually replies within a day"
    }
  }
};
