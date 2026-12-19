#!/usr/bin/env node
/**
 * Verifikasi live deployment Vercel (atau server lokal).
 * Pemakaian:
 *   npm run verify:deploy -- https://domain-kamu.vercel.app
 *   node scripts/verify-deploy.mjs http://127.0.0.1:3000 --skip-sha
 */
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const skipSha = args.includes("--skip-sha");
const rawUrl = args.find((a) => !a.startsWith("--"));

if (!rawUrl) {
  console.error("Pemakaian: node scripts/verify-deploy.mjs <url> [--skip-sha]");
  process.exit(1);
}

let baseUrl;
try {
  const parsed = new URL(rawUrl);
  baseUrl = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
} catch {
  console.error(`URL tidak valid: ${rawUrl}`);
  process.exit(1);
}

function getLocalHeadShort() {
  try {
    return execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

let passed = 0;
let failed = 0;

function record(ok, label, detail = "") {
  const tag = ok ? "PASS" : "FAIL";
  const line = `[${tag}] ${label}${detail ? ` — ${detail}` : ""}`;
  if (ok) {
    passed++;
    console.log(line);
  } else {
    failed++;
    console.error(line);
  }
}

async function fetchCheck(path, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      redirect: opts.redirect || "follow",
      headers: { "cache-control": "no-cache", "user-agent": "pall-verify-deploy/2.1" },
      signal: controller.signal
    });
    const text = await res.text();
    return { ok: true, res, text };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

console.log(`Memverifikasi deployment: ${baseUrl}\n`);

// (a) /
{
  const r = await fetchCheck("/");
  record(r.ok && r.res.status === 200, "GET / (200 OK)", r.ok ? `status=${r.res.status}` : r.error);
}

// (b) /sw.js
{
  const r = await fetchCheck("/sw.js");
  if (!r.ok) {
    record(false, "GET /sw.js", r.error);
  } else {
    const cc = (r.res.headers.get("cache-control") || "").toLowerCase();
    const hasLogic = r.text.includes("pallxxx-") && r.text.includes("/api/version");
    const noCache = cc.includes("no-cache") || cc.includes("no-store");
    record(
      r.res.status === 200 && hasLogic && noCache,
      "GET /sw.js (200 + dynamic cache + no-cache)",
      `status=${r.res.status}, hasDynamicVersion=${hasLogic}, cache-control="${cc || "-"}"`
    );
  }
}

// (c) /404.html (Vercel cleanUrls:true redirects 308 -> /404, which is followed)
{
  const r = await fetchCheck("/404.html", { redirect: "follow" });
  record(
    r.ok && r.res.status === 200 && /404/i.test(r.text),
    "GET /404.html (200 OK)",
    r.ok ? `status=${r.res.status}, finalUrl=${r.res.url}` : r.error
  );
}

// (d) /manifest.webmanifest
{
  const r = await fetchCheck("/manifest.webmanifest");
  if (!r.ok) {
    record(false, "GET /manifest.webmanifest", r.error);
  } else {
    let valid = false;
    let info = "";
    try {
      const m = JSON.parse(r.text);
      valid = Boolean(m.name && Array.isArray(m.icons) && m.icons.length > 0);
      info = `name="${m.name}", icons=${Array.isArray(m.icons) ? m.icons.length : 0}`;
    } catch (err) {
      info = `invalid JSON: ${err.message}`;
    }
    record(r.res.status === 200 && valid, "GET /manifest.webmanifest (valid JSON)", `status=${r.res.status}, ${info}`);
  }
}

// (e) /robots.txt & /sitemap.xml
{
  const [robots, sitemap] = await Promise.all([fetchCheck("/robots.txt"), fetchCheck("/sitemap.xml")]);
  record(
    robots.ok && robots.res.status === 200 && /user-agent/i.test(robots.text),
    "GET /robots.txt",
    robots.ok ? `status=${robots.res.status}, bytes=${robots.text.length}` : robots.error
  );
  record(
    sitemap.ok && sitemap.res.status === 200 && /<urlset/i.test(sitemap.text),
    "GET /sitemap.xml",
    sitemap.ok ? `status=${sitemap.res.status}, bytes=${sitemap.text.length}` : sitemap.error
  );
}

// (f) /api/version matching local git HEAD
{
  const localSha = getLocalHeadShort();
  const r = await fetchCheck("/api/version");
  if (!r.ok) {
    record(false, "GET /api/version", r.error);
  } else {
    const cc = (r.res.headers.get("cache-control") || "").toLowerCase();
    let json = null;
    try {
      json = JSON.parse(r.text);
    } catch {
      /* handled below */
    }
    const remoteSha = json ? String(json.commit || "").slice(0, 7) : "";
    const noStore = cc.includes("no-store");
    const shaMatches = skipSha || (localSha && remoteSha === localSha);
    record(
      r.res.status === 200 && Boolean(json) && noStore && shaMatches,
      "GET /api/version (no-store + commit SHA)",
      `status=${r.res.status}, remote=${remoteSha || "-"}, local=${localSha || "-"}, env=${json?.env || "-"}, cache-control="${cc || "-"}"${skipSha ? " (skip-sha)" : ""}`
    );
  }
}

// (g) /admin has noindex
{
  const r = await fetchCheck("/admin");
  if (!r.ok) {
    record(false, "GET /admin (noindex)", r.error);
  } else {
    const xRobots = (r.res.headers.get("x-robots-tag") || "").toLowerCase();
    const metaNoIndex = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(r.text);
    const hasNoIndex = xRobots.includes("noindex") || metaNoIndex;
    record(
      r.res.status === 200 && hasNoIndex,
      "GET /admin (200 + noindex)",
      `status=${r.res.status}, x-robots-tag="${xRobots || "-"}", metaNoIndex=${metaNoIndex}`
    );
  }
}

console.log(`\nHasil verifikasi: ${passed} PASS, ${failed} FAIL.`);
if (failed > 0) process.exit(1);
