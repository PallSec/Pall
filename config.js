/*
 * CENTRAL CONFIG
 * --------------
 * Change any text, link, image, song, project or detail in this file.
 * Save the file and reload the page. Every tab reads from this object.
 *
 * Images can be local paths such as "assets/avatar.png" or full https:// URLs.
 * To change the Spotify player, edit `music.embedId` (the part after /album/ or /playlist/).
 * To change a project or journal link, edit its `url`.
 */
window.SITE_CONFIG = {
  site: {
    title: "itsfizys",
    description:
      "Full-stack dev building products for the web. Design, engineering, and everything in between.",
    frameColor: "#111113",
    background: "#09090b"
  },

  profile: {
    name: "adam",
    handle: "@itsfizys",
    avatar: "assets/avatar.png",
    status: "dnd", // fallback until Lanyard loads; dnd | online | idle | offline
    discordUserId: "1124248109472550993",
    bio: "i make discord bots, websites and desktop software like hedwig.site and aeroxdevs.in. some of them got kinda big. currently studying for my bsc in computer science, specialising in cyber security and networks.",
    commissionsLabel: "commissions"
  },

  featuredTrack: {
    title: "Daddy Issues",
    artist: "The Neighbourhood",
    cover: "assets/music/cover-daddy-issues.png",
    url: "https://www.last.fm/music/The+Neighbourhood/_/Daddy+Issues",
    expandLabel: "Open full player",
    lyricMessage: "asking the band for the lyric sheet…"
  },

  // The second tab is a single Spotify embed player with five songs.
  // "I'm Sorry..." by The Neighbourhood is a five-track EP.
  music: {
    title: "music",
    subtitle: "a few songs i keep on repeat",
    embedType: "album", // "album" or "playlist"
    embedId: "64uUQtKfndQguejYmA40lL",
    embedName: "I'm Sorry...",
    description: "soft indie, late-night drive songs and a little bit of noise. press play and stay a while.",
    embedHeight: 480,
    openLabel: "open in spotify",
    note: "player powered by spotify"
  },

  projects: [
    {
      id: "hedwig",
      title: "hedwig.site",
      url: "https://hedwig.site",
      date: "2026",
      metric: "2,000+",
      metricLabel: "servers",
      image: "assets/banners/hedwig.jpg",
      description:
        "Hedwig is a multipurpose Discord bot with antinuke, automod, moderation, music, leveling, custom embeds, and voice tools. It runs on 2,000+ servers and serves 500,000+ users, all without any promotion.",
      stats: [
        { value: "2,000+", label: "servers" },
        { value: "500k+", label: "users" }
      ],
      moreStats: [],
      tags: ["discord", "moderation", "music", "leveling"]
    },
    {
      id: "aeroxdevs",
      title: "aeroxdevs.in",
      url: "https://aeroxdevs.in",
      date: "2025",
      metric: "4.5k+",
      metricLabel: "subscribers",
      image: "assets/banners/aeroxdevs.jpg",
      description:
        "AeroX Dev is a developer community for elite developers. We provide high-quality source code, tutorials, and resources for web ecosystems, Discord automation, and distributed applications. The Discord server has 6,000+ members and the YouTube channel has 4,500+ subscribers.",
      stats: [
        { value: "4.5k+", label: "subscribers" },
        { value: "6,000+", label: "members" }
      ],
      moreStats: [],
      tags: ["discord", "music", "moderation", "tickets"]
    }
  ],

  journal: {
    title: "journal",
    subtitle: "notes on things i've built, broken and rebuilt",
    posts: [
      {
        id: "aerox",
        title: "How I built AeroX into a 6,000-member community",
        url: "https://aeroxdevs.in",
        date: "2025-12-17",
        dateLabel: "a year ago",
        readTime: "8 min read",
        excerpt:
          "I started AeroX Dev as a community for developers. It grew to 6,000+ members on Discord and 4,500+ subscribers on YouTube, with free source code, tutorials, and resources for web and Discord projects. It was bigger before, but haters nuked the server. I rebuilt it and kept shipping.",
        content: [
          "AeroX Dev is not a bot. It is a developer community. I started it to give developers a place to share source code, tutorials, and resources for web ecosystems, Discord automation, and distributed applications.",
          "The community runs on Discord with 6,000+ members who share resources, ask questions, and collaborate. On YouTube, AeroX has 4,500+ subscribers across 24 videos with practical tutorials and free source code for Discord bots, websites, and other projects. We help people code, understand the basics, and build things.",
          "We also build custom bots and websites for people who need them. The whole point is to make development accessible: high-grade source code, clear documentation, and a supportive peer-to-peer network.",
          "It was not a straight line up. The server was bigger before, but haters nuked it. I rebuilt everything from scratch and kept shipping. Losing the server hurt, but rebuilding made the community stronger and more transparent.",
          "The biggest lesson was consistency. Shipping tutorials, answering questions in Discord, and keeping the code open helped people trust the project. Most growth came from word of mouth and from developers sharing the source code with friends.",
          "If you want to build a community, start small, ship often, and let people see the work. AeroX Dev is still growing, and the door is open for anyone who wants to learn."
        ]
      },
      {
        id: "hedwig",
        title: "How Hedwig went from a random idea to 2,000 servers",
        url: "https://hedwig.site",
        date: "2026-06-17",
        dateLabel: "5-6 months ago",
        readTime: "7 min read",
        excerpt:
          "I started Hedwig randomly 5-6 months ago. It grew to 2,000+ servers and 500,000+ users with no promotion at all. It is a premium all-in-one bot with antinuke, automod, moderation, music, leveling, custom embeds, and voice tools. People found it useful and invited it themselves.",
        content: [
          "Hedwig started as a random idea about 5-6 months ago. I did not plan a big launch or a marketing push. I just built a bot that solved problems I saw in Discord servers and shared it.",
          "Hedwig is a premium all-in-one Discord bot. It covers antinuke, intelligent automod, advanced moderation, music playback from Spotify and URLs, leveling with XP and role rewards, custom embeds, and voice tools like VoiceMaster. It also has utility commands for server, channel, user, role, avatar, and banner info.",
          "The growth surprised me. Within months it reached 2,000+ servers and 500,000+ users, with zero paid promotion. Server owners invited it because it replaced several bots at once and kept their communities safe.",
          "The security side is the core. Hedwig acts as a 24/7 firewall: it detects mass channel deletions, mass bans, and role tampering, and stops them before damage spreads. Automod filters spam, phishing links, blacklisted terms, and mass mentions. Trusted staff and bots can be whitelisted.",
          "I think the reason it spread is simple. It does a lot of things well in one place, and it is easy to set up. People do not want to manage ten bots. They want one that works.",
          "The lesson I took from Hedwig: build something genuinely useful, make it easy to invite, and let users do the marketing. No promotion needed when the product speaks for itself."
        ]
      }
    ]
  },

  more: {
    title: "more",
    subtitle: "everything else that didn't fit anywhere",
    tiles: [
      { id: "setup", title: "setup", subtitle: "gear & apps", icon: "devices" },
      { id: "contact", title: "contact", subtitle: "say hi", icon: "chat" },
      {
        id: "commissions",
        title: "commissions",
        subtitle: "work with us",
        icon: "briefcase",
        wide: true,
        action: "modal"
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
            {
              label: "gpu",
              name: "RTX 3080",
              sub: "NVIDIA GeForce",
              icon: "gpu",
              size: "half",
              large: true
            },
            {
              label: "cpu",
              name: "Ryzen 5 7600X",
              sub: "AMD · 6 cores",
              icon: "cpu",
              size: "half",
              large: true
            },
            {
              label: "memory",
              name: "32GB DDR5",
              sub: "AORUS · 6000mt/s",
              icon: "memory",
              size: "third"
            },
            {
              label: "motherboard",
              name: "B650 AORUS ELITE AX",
              sub: "Gigabyte",
              icon: "circuit",
              size: "third"
            },
            {
              label: "storage",
              name: "2.7TB",
              icon: "storage",
              size: "third",
              lines: ["Lexar NM620 256GB", "Samsung 850 EVO 500GB", "Seagate BarraCuda 2TB"]
            }
          ]
        },
        {
          title: "desk",
          layout: "cards",
          items: [
            {
              label: "main monitor",
              name: "TUF VG249QM5A",
              sub: "ASUS · 24\"",
              icon: "monitor",
              size: "half",
              large: true
            },
            {
              label: "second monitor",
              name: "MP223 E2",
              sub: "MSI",
              icon: "monitor",
              size: "half",
              large: true
            },
            { label: "keyboard", name: "AULA F75", icon: "keyboard", size: "third" },
            { label: "mouse", name: "Attack Shark R2", icon: "mouse", size: "third" },
            { label: "tablet", name: "XP-Pen", icon: "tablet", size: "third" },
            {
              label: "chair",
              name: "TITAN Evo",
              sub: "Secretlab",
              icon: "chair",
              size: "third"
            }
          ]
        },
        {
          title: "audio",
          layout: "cards",
          items: [
            {
              label: "headset",
              name: "Arctis Nova 5X",
              sub: "SteelSeries",
              icon: "headset",
              size: "half",
              large: true
            },
            {
              label: "mic",
              name: "AM8",
              sub: "FIFINE",
              icon: "mic",
              size: "half",
              large: true
            },
            {
              label: "earbuds",
              name: "CMF Buds",
              sub: "Nothing",
              icon: "earbuds",
              size: "full"
            }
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
            {
              label: "theme",
              name: "Dark Horizon",
              sub: "by mcagampan",
              icon: "palette"
            },
            {
              label: "font",
              name: "Consolas",
              sub: "vs code default",
              icon: "font",
              mono: true
            }
          ]
        },
        {
          title: "also using",
          layout: "pills",
          items: [
            "Warp",
            "Docker",
            "Beekeeper Studio",
            "Postman",
            "Insomnia",
            "Figma",
            "Discord",
            "OBS",
            "Medal",
            "ShareX",
            "PowerToys",
            "Tailscale",
            "Wallpaper Engine",
            "SteelSeries GG",
            "Windows 11 Pro"
          ]
        }
      ]
    },

    contact: {
      title: "contact",
      subtitle: "have something to build? my inbox is open",
      email: "aeroxdevs@gmail.com",
      copyLabel: "copy",
      copiedLabel: "copied",
      socials: [
        {
          label: "github",
          handle: "@itsfizys",
          url: "https://github.com/itsfizys",
          brand: "github",
          copy: false
        },
        {
          label: "youtube",
          handle: "@aeroxdevs",
          url: "https://youtube.com/@aeroxdevs",
          brand: "youtube",
          copy: false
        },
        {
          label: "discord",
          handle: "@itsfizys",
          url: "",
          brand: "discord",
          copy: true
        }
      ]
    },

    commissions: {
      title: "commissions",
      subtitle: "software for brands, creators and communities that can't afford to go down",
      stats: [
        { value: "90m+", label: "users reached" },
        { value: "1.4m+", label: "discord servers" },
        { value: "99.99%", label: "uptime" }
      ],
      links: [
        { label: "hedwig.site", url: "https://hedwig.site" },
        { label: "aeroxdevs.in", url: "https://aeroxdevs.in" }
      ],
      noteStrong: "we mostly work with big brands and well-known names.",
      noteRest:
        " a lot of that work is private, so references, case studies and past projects are shared directly once we're talking.",
      servicesTitle: "what we build",
      services: [
        {
          title: "discord bots",
          text: "bots, dashboards and sharded infra for communities in the millions.",
          icon: "discordBot"
        },
        {
          title: "web platforms",
          text: "sites, dashboards, saas and apis, end to end.",
          icon: "browserWindow"
        },
        {
          title: "desktop apps",
          text: "fast native-feeling software for windows and mac.",
          icon: "desktop"
        },
        {
          title: "backend & scaling",
          text: "databases, queues and the infra that keeps it up.",
          icon: "layers"
        }
      ],
      stepsTitle: "how it works",
      steps: [
        { title: "brief", text: "tell us what you need" },
        { title: "call", text: "we scope it together" },
        { title: "proposal", text: "fixed scope, price and timeline" },
        { title: "build", text: "regular updates and previews" },
        { title: "launch", text: "handoff, docs and support" }
      ],
      paymentsTitle: "payments",
      payments: [
        { label: "crypto", icon: "crypto" },
        { label: "card", icon: "card" },
        { label: "invoice", icon: "invoice" }
      ],
      paymentStrong: "proper invoicing included.",
      paymentRest:
        " formal invoices, receipts and whatever paperwork your finance team needs.",
      faqTitle: "faq",
      faqs: [
        {
          q: "who have you worked with?",
          a: "mostly big brands, well-known names and large communities. a lot of that work is private, so we share names, references and case studies directly once we're talking."
        },
        {
          q: "will my project stay private?",
          a: "yes. unreleased work, credentials and client details never go public, and nothing we build for you shows up here without your say."
        },
        {
          q: "how is pricing decided?",
          a: "every project is quoted on its scope after the first call. price, deliverables and timeline are agreed in writing before any work starts."
        },
        {
          q: "how do payments work?",
          a: "we take crypto, card or a standard invoice. every project comes with proper invoicing and the paperwork your finance team needs."
        },
        {
          q: "how long does a project take?",
          a: "smaller builds take days, full platforms take weeks. you get a concrete timeline with the proposal and updates the whole way through."
        },
        {
          q: "do you support it after launch?",
          a: "yes. maintenance, hosting and new features can be arranged once the project is delivered."
        },
        {
          q: "what should i send first?",
          a: "what you're building, who it's for, links to anything that already exists, must-haves vs nice-to-haves and any hard deadlines. a rough budget helps shape the proposal."
        }
      ],
      footerEmail: "aeroxdevs@gmail.com",
      footerDiscord: "@itsfizys",
      footerNote: "usually replies within a day"
    }
  }
};
