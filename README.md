# PallxXx · sipall (with GhostSec & Admin Panel)

Website portfolio bergaya dark glassmorphic milik **PallxXx / sipall** (`@vallxyc`), lengkap dengan sinkronisasi live Discord (Lanyard API), halaman khusus **GhostSec**, database serverless **Turso (LibSQL)**, Vercel Serverless Functions (`/api`), dan **Admin Panel (`/admin`)**.

---

## Fitur Utama

- **Identitas & Live Discord**
  - Nama tampilan di halaman utama berganti otomatis setiap 3,5 detik antara **`PallxXx`** dan **`sipall`** dengan animasi fade + typing halus.
  - Sinkronisasi live avatar, username (`@vallxyc`), display name (`sipall`), status (`online` / `idle` / `dnd` / `offline`), dan aktivitas dari Lanyard API (`1439528480692764845`), dengan fallback otomatis bila API gagal.
  - Tombol server Discord (`https://discord.gg/HsMWT9pbny`) tersedia di halaman **Home** dan tab **More** (beserta kontak email `vallrzki@gmail.com`).
- **Navbar Responsif dengan Logo**
  - Logo di sisi kiri (`assets/logo.png`, fallback otomatis ke `assets/icon.png`), klik untuk kembali ke beranda.
  - Menu: `home`, `music`, `projects`, `journal`, `GhostSec`, `more`.
  - Desktop: navbar horizontal sticky dengan efek blur glass.
  - Mobile: tombol hamburger + drawer glass tanpa overflow.
  - Mendukung navigasi keyboard (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Home`/`End`/`Escape`) dan atribut aksesibilitas (`aria-current`, `aria-expanded`, `aria-label`, skip link).
- **Halaman GhostSec (`/ ?tab=ghostsec`)**
  - Halaman/tab khusus dengan aksen merah gelap yang selaras dengan tema dark.
  - Header (nama & tagline), deskripsi, fitur/layanan, tombol link (website, Discord, email), dan banner/galeri dengan lightbox.
  - Semua konten bersumber dari database dan bisa diedit melalui `/admin` (dengan fallback ke `config.js`).
- **Database Turso + Serverless API (`/api`)**
  - `GET /api/site` — payload publik gabungan (profile, projects, journal, ghostsec).
  - `GET/POST/PUT/DELETE /api/projects` (mendukung `/api/projects/:id`).
  - `GET/POST/PUT/DELETE /api/journal` (mendukung `/api/journal/:id`).
  - `GET/PUT /api/ghostsec` — data halaman GhostSec.
  - `GET/PUT /api/profile` — bio, display name, Discord, email, dan link sosial.
  - `GET/POST /api/auth/:action` — `csrf`, `session`, `login`, `logout`.
  - Total 6 serverless functions (aman di bawah batas 12 function paket Vercel Hobby).
- **Admin Panel (`/admin`) & Keamanan**
  - Password disimpan sebagai hash `scrypt` di environment variable `ADMIN_PASSWORD_HASH` (tidak ada password hardcoded).
  - Sesi memakai cookie `HttpOnly` + `SameSite=Lax` + `Secure` (di produksi/HTTPS) berisi token bertanda tangan HMAC-SHA256 yang diverifikasi ke tabel sesi database (logout langsung mencabut sesi di server).
  - Rate limit login persisten di database (default: 5 percobaan gagal per 15 menit -> HTTP `429`).
  - Proteksi CSRF (`X-CSRF-Token` + cookie double-submit / sesi + validasi `Origin`/`Referer`).
  - Sanitasi XSS di frontend maupun backend (validasi skema URL menolak `javascript:`, `vbscript:`, `data:`, `blob:`, serta escaping HTML di semua rendering dan CSP ketat `script-src 'self'`).

---

## Struktur File

```text
index.html              # Halaman utama
styles.css              # Styling tema dark, navbar sticky/mobile, halaman GhostSec
config.js               # Konfigurasi & data fallback (saat API/DB tidak tersedia)
app.js                  # Routing tab, rotator nama, Lanyard sync, API fetch, XSS-safe rendering
admin.html              # Halaman login & dashboard admin (/admin)
admin/
  admin.css             # Styling dark responsive untuk admin panel
  admin.js              # Logika login, CSRF, CRUD projects/journal/GhostSec/profil
api/
  site.js               # GET /api/site
  auth.js               # Auth (csrf, session, login, logout)
  projects.js           # CRUD projects
  journal.js            # CRUD journal posts
  ghostsec.js           # GET/PUT halaman GhostSec
  profile.js            # GET/PUT profil & link sosial
  _lib/
    db.js               # Koneksi Turso/LibSQL, skema tabel, dan seed otomatis
    seed-data.js        # Data seed awal
    auth.js             # Scrypt hashing, signed token, session DB, CSRF, rate limit
    validate.js         # Validasi & sanitasi input server-side
    http.js             # Helper JSON, body limit, cookie, origin check
scripts/
  hash-password.mjs     # Generator hash password scrypt
  seed.mjs              # Script seed manual/force database
  verify-api.mjs        # Test end-to-end API, auth, rate limit, CSRF, CRUD, XSS
assets/
  logo.png              # Logo navbar (fallback ke assets/icon.png)
  icon.png              # Favicon & fallback logo
  avatar.png            # Avatar fallback saat Lanyard gagal
  banners/
    ghostsec.jpg        # Banner utama GhostSec
    project-pallsec.jpg # Banner placeholder proyek 1
    project-bot.jpg     # Banner placeholder proyek 2
vercel.json             # Clean URLs, rewrites API, dan security headers (CSP)
.env.example            # Template environment variable (tanpa secret asli)
package.json            # Dependensi (@libsql/client) dan npm scripts
```

---

## Setup Lokal

1. **Install dependensi**
   ```bash
   npm install
   ```

2. **Siapkan environment variable**
   Salin `.env.example` menjadi `.env.local` (file ini otomatis diabaikan Git):
   ```bash
   cp .env.example .env.local
   ```

3. **Generate password hash & session secret**
   ```bash
   npm run hash-password -- "ganti-dengan-password-kuat-anda"
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Salin kedua hasilnya ke `ADMIN_PASSWORD_HASH` dan `SESSION_SECRET` di `.env.local`.

4. **Database (lokal atau Turso)**
   - Untuk testing lokal cepat tanpa internet:
     ```env
     TURSO_DATABASE_URL=file:./.data/pall.db
     TURSO_AUTH_TOKEN=
     COOKIE_SECURE=false
     ```
   - Untuk Turso cloud: isi `TURSO_DATABASE_URL` (`libsql://...`) dan `TURSO_AUTH_TOKEN` dari dashboard Turso.

5. **Seed database**
   Database otomatis membuat tabel dan melakukan seed awal saat API pertama kali diakses. Jika ingin menjalankan seed manual:
   ```bash
   npm run seed
   ```
   Untuk menimpa ulang data ke default (hati-hati: menimpa editan):
   ```bash
   npm run seed -- --force
   ```

6. **Jalankan verifikasi API otomatis**
   ```bash
   npm run test:api
   ```

---

## Variabel Environment

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Ya (untuk DB) | URL database Turso (`libsql://...`) atau lokal (`file:./.data/pall.db`). |
| `TURSO_AUTH_TOKEN` | Ya (untuk Turso cloud) | Auth token dari dashboard Turso / Vercel Marketplace. |
| `ADMIN_PASSWORD_HASH` | Ya (untuk `/admin`) | Hash password format `scrypt:<salt>:<hash>` dari `npm run hash-password`. |
| `SESSION_SECRET` | Ya (untuk `/admin`) | String acak minimal 24 karakter (disarankan 64 karakter hex). |
| `SESSION_TTL_HOURS` | Opsional | Lama sesi admin dalam jam (default: `24`). |
| `LOGIN_MAX_ATTEMPTS` | Opsional | Batas percobaan login gagal (default: `5`). |
| `LOGIN_WINDOW_MINUTES` | Opsional | Durasi jendela/lockout rate limit dalam menit (default: `15`). |
| `COOKIE_SECURE` | Opsional | Set `false` **hanya** untuk dev lokal `http://localhost`. Biarkan kosong di Vercel. |

---

## Cara Deploy ke Vercel

1. **Buat database Turso**
   - Melalui [turso.tech](https://turso.tech) atau langsung dari dashboard Vercel: **Storage → Marketplace → Turso**.
   - Ambil nilai `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`.

2. **Import repository ke Vercel**
   - Pilih repo ini di Vercel Dashboard.
   - Framework Preset: **Other** (tidak perlu build command).
   - Output Directory: biarkan default (root).

3. **Tambahkan Environment Variables di Vercel**
   Masuk ke **Project Settings → Environment Variables**, lalu tambahkan:
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
   - `ADMIN_PASSWORD_HASH` (hasil `npm run hash-password -- "..."`)
   - `SESSION_SECRET` (hasil random hex 32 byte)

4. **Deploy**
   - Klik **Deploy** (atau push ke branch utama).
   - Buka situs utama untuk memverifikasi tabel & seed otomatis berjalan, lalu kunjungi `https://<domain-anda>/admin`.

> **Catatan:** Jika variabel Turso belum diatur saat pertama kali deploy, halaman publik tetap berjalan lancar dengan fallback otomatis dari `config.js`.

---

## Cara Menggunakan Admin Panel (`/admin`)

1. Buka `https://<domain-anda>/admin`.
2. Masukkan password admin (bukan hash-nya) yang sesuai dengan `ADMIN_PASSWORD_HASH`.
3. Gunakan tab di bagian atas:
   - **Projects**: Tambah, edit, atau hapus proyek (judul, slug, URL, source code, banner + preview, tanggal, metrik, statistik, tags, urutan).
   - **Journal**: Tambah, edit, atau hapus artikel (judul, slug, tanggal, waktu baca, ringkasan, isi paragraf).
   - **GhostSec**: Edit nama, tagline, deskripsi, warna aksen, banner utama, daftar fitur/layanan, tombol link, dan galeri gambar.
   - **Profil & Sosial**: Edit judul situs, nama rotasi home, Discord ID, invite server, bio, email, avatar fallback, dan daftar link sosial di tab Contact.
4. Klik **Keluar** setelah selesai agar sesi langsung dicabut dari database.

---

## Daftar Placeholder yang Perlu Kamu Isi

Setelah database dan `/admin` aktif, ganti bagian placeholder berikut:

1. **Halaman GhostSec (`/admin` → tab `GhostSec`)**:
   - Deskripsi lengkap GhostSec
   - Daftar fitur / layanan (`Security Audit`, `Discord Protection`, `Custom Tooling`, `Research & Notes`)
   - URL tombol **Website (Placeholder)** (saat ini mengarah ke `https://github.com/PallSec`)
   - Caption/gambar tambahan di galeri GhostSec
2. **Proyek (`/admin` → tab `Projects`)**:
   - `PallSec Suite` dan `Discord Bot & Infra` saat ini adalah data placeholder yang dapat kamu ubah/hapus.
3. **Journal (`/admin` → tab `Journal`)**:
   - Dua artikel awal adalah catatan contoh yang siap diedit atau dihapus.
4. **Link Sosial (`/admin` → tab `Profil & Sosial`)**:
   - Periksa kembali URL GitHub (`https://github.com/PallSec`) dan tambahkan sosial lain bila diperlukan (YouTube, X, dll.).
5. **Logo Navbar & Avatar**:
   - `assets/logo.png`, `assets/icon.png`, dan `assets/avatar.png` saat ini memakai artwork GhostSec yang kamu lampirkan; ganti `assets/logo.png` jika kamu punya file logo terpisah.

---

## Kredit

Portfolio untuk **PallxXx / sipall** (`@vallxyc`) · **GhostSec**.

- Discord Server: https://discord.gg/HsMWT9pbny
- Email: vallrzki@gmail.com
- Discord: `@vallxyc`
