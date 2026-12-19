# PallxXx · sipall Portfolio v2 + GhostSec

Portfolio dark-mode ringan tanpa framework berat untuk **PallxXx / sipall** (`@vallxyc`), lengkap dengan halaman khusus **GhostSec** (statistik pengikut saluran WhatsApp otomatis), database serverless **Turso**, API **Vercel** (10 fungsi), PWA ringan, dan panel **/admin** yang ditingkatkan.

---

## Fitur Utama v2

### Situs Publik
- **Identitas & Live Status**: Nama rotasi `PallxXx` / `sipall`, status Discord real-time via Lanyard (`1439528480692764845`), tombol **salin username Discord**, dan widget **Spotify yang sedang diputar** (otomatis fallback ke config lokal).
- **Persistent Spotify Mini Player**: Tombol melayang di kanan bawah yang tetap aktif saat berpindah tab.
- **Command Palette (`Ctrl/Cmd + K`)**: Cari cepat tab, proyek, artikel journal, buku tamu, bahasa ID/EN, dan aksi lainnya.
- **Filter & Pencarian**:
  - **Projects**: Filter chip berdasarkan tag (`web`, `bot`, `tools`, dll.) + banner WebP lazy-loaded.
  - **Journal**: Pencarian real-time, filter tag, renderer **Markdown aman (XSS-escaped)**, estimasi waktu baca, tombol salin link, artikel terkait, dan feed **`/rss.xml`**.
- **GhostSec (tab terpisah, bukan proyek)**:
  - Tagline `"Tindakan Adalah Kunci Dasar Semua Kesuksesan"` + subtitle Spanyol `"La acción es la clave fundamental de todo éxito"`.
  - Kartu statistik **pengikut saluran WhatsApp** (count-up animasi) dari `/api/ghostsec-stats` — mengambil **hanya angka total** dari `og:description` saluran resmi (timeout 5 detik, cache Turso + edge 15 menit, fallback ke cache lalu nilai manual admin, **tidak pernah menyimpan data pribadi pengikut**).
  - Tombol **Ikuti saluran** (WhatsApp Channel), **Join Discord**, dan **Website** (`ghostsec.web.id`).
  - Bagian yang dapat diedit di `/admin`: Tentang, Fitur & Layanan, Aturan Komunitas, Tim, Changelog/Pengumuman, FAQ Accordion, dan Galeri Lightbox.
- **Profil Tambahan & Komunitas**: Tech stack (ikon dari `assets/icons/`), Timeline, Testimoni, **Form Kontak** (rate limit + honeypot), **Buku Tamu** (moderasi admin di Turso), dan **Visitor Counter privat** (tanpa menyimpan IP mentah).
- **Bahasa ID/EN**: Toggle tersimpan di `localStorage`.
- **Detail Visual**: Loading screen logo awal, spotlight kursor halus, efek ambient reaktif saat scroll, transisi tab, dan Easter egg **Konami Code** (`↑↑↓↓←→←→BA`). Semua efek otomatis nonaktif bila `prefers-reduced-motion` aktif.
- **SEO & PWA**: Meta Open Graph, Twitter Card, dynamic OG card (`/api/og?page=ghostsec` / `journal&id=...`), JSON-LD (`Person` + `WebSite`), `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `404.html`, dan Service Worker offline (`sw.js`).

### Panel `/admin`
- **Dashboard ringkas**: Total/unik kunjungan, grafik 7 hari, pesan belum dibaca, moderasi buku tamu, jumlah proyek & artikel (published/draft), statistik WA GhostSec, status 2FA/Blob/Resend.
- **Upload Gambar Langsung**: Resize & kompres otomatis di browser (WebP/JPEG via `<canvas>`) + validasi magic bytes di server (PNG/JPEG/WebP, maks 2 MB) ke Vercel Blob.
- **Drag & Drop Reorder**: Urutkan ulang kartu Projects & Journal langsung dengan menyeret.
- **Journal Draft & Penjadwalan**: Status `draft` / `published` + jadwal tayang (`publishAt`).
- **Inbox & Moderasi**: Kelola pesan form kontak dan setujui/tolak komentar buku tamu.
- **Keamanan & Backup**: **2FA TOTP** (RFC 6238 Authenticator App), **Logout semua sesi**, rate limit & lockout login, **Audit Log**, dan **Ekspor/Impor JSON Backup** (tanpa menyertakan secret/token).

---

## Daftar Aset Logo & Panduan Mengganti Logo

Semua ukuran logo & gambar preview dihasilkan otomatis oleh `scripts/generate-logos.mjs` (menggunakan ImageMagick `convert` / `identify`) dari **satu file sumber**:

| File | Ukuran / Kegunaan |
| --- | --- |
| `assets/logo-source.png` | **File sumber utama** (saat ini di-seed dari aset upload GhostSec; silakan ganti kapan saja dengan logo baru Anda) |
| `assets/logo.png` | 512×512 — logo utama navbar, admin, dan JSON-LD |
| `assets/icon.png` | 256×256 — fallback logo & halaman `404.html` |
| `assets/icon-192.png` | 192×192 — ikon PWA `manifest.webmanifest` |
| `assets/icon-512.png` | 512×512 — ikon PWA resolusi tinggi |
| `assets/apple-touch-icon.png` | 180×180 — ikon homescreen iOS |
| `assets/favicon-32.png` | 32×32 — favicon PNG |
| `assets/favicon-16.png` | 16×16 — favicon PNG kecil |
| `favicon.ico` | Multi-size 48/32/16 — favicon root klasik |
| `assets/og-image.png` | 1200×630 — gambar Open Graph / Twitter Card di atas `#09090b` |
| `assets/banners/*.webp` | Banner terkompresi WebP (GhostSec & proyek) |

> **Catatan:** Favicon situs sudah **dikunci** ke aset logo dan tidak lagi ditimpa oleh avatar Discord.

### Cara Mengganti Logo di Masa Depan
1. Timpa file `assets/logo-source.png` dengan logo baru (disarankan PNG kotak transparan minimal 512×512 px).
2. Jalankan:
   ```bash
   npm run generate-logos
   ```
3. Commit file aset yang ter-regenerate dan deploy ulang.

---

## Variabel Lingkungan (Environment Variables)

Salin `.env.example` ke `.env.local` (untuk dev) atau isi di **Vercel → Project Settings → Environment Variables**. **Jangan pernah** commit file `.env` atau menempelkan password/secret asli ke chat atau repository.

Wajib:
- `TURSO_DATABASE_URL` — URL database Turso (`libsql://...`), atau `file:./.data/pall.db` untuk lokal.
- `TURSO_AUTH_TOKEN` — Token auth database Turso.
- `ADMIN_PASSWORD_HASH` — Hash `scrypt` dari `npm run hash-password -- "password-kuat"`.
- `SESSION_SECRET` — String acak min. 32 karakter (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

Opsional (untuk fitur tambahan):
- `RESEND_API_KEY` — Mengirim pesan form kontak langsung ke email (`CONTACT_TO_EMAIL`, default `vallrzki@gmail.com`). Jika kosong, pesan tetap tersimpan di `/admin → Inbox & Tamu`.
- `BLOB_READ_WRITE_TOKEN` — Mengaktifkan upload gambar langsung ke **Vercel Blob** dari `/admin`.
- `ADMIN_TOTP_SECRET` — Fallback secret Base32 2FA (lebih disarankan mengaktifkan 2FA lewat `/admin → Keamanan`).
- `COOKIE_SECURE`, `SESSION_TTL_HOURS`, `LOGIN_MAX_ATTEMPTS`, `LOGIN_WINDOW_MINUTES`.

---

## Placeholder GhostSec yang Perlu Diisi

Silakan buka `/admin → GhostSec` (atau edit `config.js`) dan perbarui bagian berikut:
1. **Deskripsi utama** & **Tentang GhostSec** (saat ini bertanda `[PLACEHOLDER]`).
2. **Fitur & Layanan** (judul dan deskripsi layanan).
3. **Aturan Komunitas** (poin ke-4 masih placeholder).
4. **Tim** (tambahkan nama, peran, dan bio anggota selain founder).
5. **Galeri** (ganti artwork concept placeholder dengan screenshot asli jika sudah ada).
6. **Followers Manual (Fallback)**: isi angka cadangan bila suatu saat halaman WhatsApp membatasi fetch server-side.
7. **Proyek & Testimoni** di `/admin → Projects` dan `/admin → Profil`.

---

## Perintah Penting

```bash
npm install               # Install @libsql/client
npm run generate-logos    # Regenerate semua ukuran logo, favicon, OG & WebP banner
npm run hash-password -- "password-baru"   # Buat ADMIN_PASSWORD_HASH scrypt
npm run seed              # Seed database Turso (aman dijalankan berulang)
npm run test:api          # Uji seluruh 10 endpoint API secara lokal
npm run check             # Lint sintaks, cek JSON, aset rusak, keamanan statis + API test
```

## Struktur Serverless (10 / 12 Batas Vercel Hobby)
`api/site.js`, `api/auth.js`, `api/projects.js`, `api/journal.js`, `api/ghostsec.js`, `api/profile.js`, `api/ghostsec-stats.js`, `api/community.js` (rewrite: `/api/contact`, `/api/guestbook`, `/api/analytics`), `api/admin.js` (rewrite: `/api/admin/:action`), `api/feeds.js` (rewrite: `/rss.xml`, `/api/og`).
