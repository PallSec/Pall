#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = process.cwd();
let failures = 0;

function ok(msg) {
  console.log(`  ✓ ${msg}`);
}
function fail(msg) {
  failures++;
  console.error(`  ✗ ${msg}`);
}

function walkJs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".git", ".data"].includes(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walkJs(full));
    else if (/\.(m?js)$/.test(name)) out.push(full);
  }
  return out;
}

console.log("1) Cek sintaks JS/MJS...");
const jsFiles = walkJs(ROOT);
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (err) {
    fail(`Syntax error di ${file}: ${err.stderr.toString().trim()}`);
  }
}
ok(`${jsFiles.length} file JS/MJS valid.`);

console.log("2) Cek JSON & manifest...");
for (const rel of ["package.json", "vercel.json", "manifest.webmanifest"]) {
  try {
    JSON.parse(readFileSync(resolve(ROOT, rel), "utf8"));
    ok(`${rel} valid JSON`);
  } catch (err) {
    fail(`${rel} invalid JSON: ${err.message}`);
  }
}

console.log("3) Cek aset logo, icon, PWA & SEO...");
const requiredFiles = [
  "favicon.ico",
  "assets/logo-source.png",
  "assets/logo.png",
  "assets/icon.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/apple-touch-icon.png",
  "assets/favicon-32.png",
  "assets/favicon-16.png",
  "assets/og-image.png",
  "assets/banners/ghostsec.webp",
  "assets/banners/project-pallsec.webp",
  "assets/banners/project-bot.webp",
  "robots.txt",
  "sitemap.xml",
  "404.html",
  "sw.js",
  "manifest.webmanifest"
];
for (const rel of requiredFiles) {
  if (existsSync(resolve(ROOT, rel))) ok(`${rel}`);
  else fail(`File hilang: ${rel}`);
}

console.log("4) Cek link aset lokal di HTML & config.js...");
const assetRefs = new Set();
for (const rel of ["index.html", "admin.html", "404.html", "config.js"]) {
  const txt = readFileSync(resolve(ROOT, rel), "utf8");
  const matches = txt.matchAll(/(?:src|href)=["']\/?(assets\/[^"'?#]+|favicon\.ico|manifest\.webmanifest|styles\.css|config\.js|app\.js|admin\/[^"'?#]+)["']/g);
  for (const m of matches) assetRefs.add(m[1]);
  const cfgMatches = txt.matchAll(/["'](assets\/[^"'?#]+)["']/g);
  for (const m of cfgMatches) assetRefs.add(m[1]);
}
for (const ref of assetRefs) {
  if (!existsSync(resolve(ROOT, ref))) fail(`Referensi aset rusak: ${ref}`);
}
ok(`${assetRefs.size} referensi aset lokal terverifikasi.`);

console.log("5) Cek keamanan statis...");
const appJs = readFileSync(resolve(ROOT, "app.js"), "utf8");
if (/favicon\.setAttribute\(\s*["']href["']\s*,\s*avatarSrc/.test(appJs)) {
  fail("Favicon masih tertimpa avatar Discord di app.js!");
} else {
  ok("Favicon terkunci ke logo (tidak tertimpa Discord avatar).");
}
const envEx = readFileSync(resolve(ROOT, ".env.example"), "utf8");
if (/scrypt:[0-9a-f]{16,}:[0-9a-f]{32,}/i.test(envEx)) {
  fail(".env.example tampak berisi hash scrypt asli!");
} else {
  ok(".env.example bebas secret asli.");
}

const apiFuncs = readdirSync(resolve(ROOT, "api")).filter((n) => n.endsWith(".js"));
if (apiFuncs.length > 12) fail(`Terlalu banyak fungsi API Vercel Hobby: ${apiFuncs.length}/12`);
else ok(`Jumlah Vercel serverless functions aman: ${apiFuncs.length}/12 (${apiFuncs.join(", ")}).`);

// Cek konfigurasi deploy eksplisit
const vercelCfg = JSON.parse(readFileSync(resolve(ROOT, "vercel.json"), "utf8"));
if (vercelCfg.framework !== null) fail('vercel.json sebaiknya set "framework": null untuk static root.');
else ok('vercel.json "framework": null.');
if (vercelCfg.outputDirectory !== ".") fail('vercel.json sebaiknya set "outputDirectory": ".".');
else ok('vercel.json "outputDirectory": ".".');
if (!Array.isArray(vercelCfg.rewrites) || !vercelCfg.rewrites.some((r) => r.source === "/api/version" && r.destination === "/api/site?action=version")) {
  fail("Rewrite /api/version -> /api/site?action=version hilang di vercel.json!");
} else {
  ok("Rewrite /api/version -> /api/site?action=version terdaftar.");
}
if (existsSync(resolve(ROOT, ".nvmrc"))) ok(".nvmrc ada (" + readFileSync(resolve(ROOT, ".nvmrc"), "utf8").trim() + ").");
else fail(".nvmrc belum ada.");
if (existsSync(resolve(ROOT, ".vercelignore"))) ok(".vercelignore ada.");
else fail(".vercelignore belum ada.");
if (existsSync(resolve(ROOT, "scripts/verify-deploy.mjs"))) ok("scripts/verify-deploy.mjs ada.");
else fail("scripts/verify-deploy.mjs belum ada.");

console.log("6) Menjalankan test API menyeluruh (verify-api.mjs)...");
try {
  execFileSync(process.execPath, [resolve(ROOT, "scripts/verify-api.mjs")], { stdio: "inherit" });
} catch {
  fail("verify-api.mjs gagal.");
}

if (failures > 0) {
  console.error(`\nCheck selesai dengan ${failures} kegagalan.`);
  process.exit(1);
}
console.log("\nSemua pemeriksaan lulus (0 error)!");
