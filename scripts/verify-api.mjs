#!/usr/bin/env node
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { hashPassword } from "../api/_lib/auth.js";
import { createClient } from "@libsql/client";
import { computeTotpCode } from "../api/_lib/totp.js";
const generateTotp = (secret) => computeTotpCode(secret, Math.floor(Date.now() / 1000 / 30));

const TEST_DB = resolve(process.cwd(), ".data/test-verify.db");
try { rmSync(TEST_DB, { force: true }); } catch {}

process.env.TURSO_DATABASE_URL = `file:${TEST_DB}`;
process.env.TURSO_AUTH_TOKEN = "";
process.env.ADMIN_PASSWORD_HASH = hashPassword("TestStrongPass!123");
process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.COOKIE_SECURE = "false";
process.env.LOGIN_MAX_ATTEMPTS = "5";
process.env.LOGIN_WINDOW_MINUTES = "15";

const siteHandler = (await import("../api/site.js")).default;
const authHandler = (await import("../api/auth.js")).default;
const projectsHandler = (await import("../api/projects.js")).default;
const journalHandler = (await import("../api/journal.js")).default;
const ghostsecHandler = (await import("../api/ghostsec.js")).default;
const profileHandler = (await import("../api/profile.js")).default;
const statsMod = await import("../api/ghostsec-stats.js");
const statsHandler = statsMod.default;
const communityHandler = (await import("../api/community.js")).default;
const adminHandler = (await import("../api/admin.js")).default;
const feedsHandler = (await import("../api/feeds.js")).default;

async function invoke(handler, { method = "GET", url = "/", query = {}, body, headers = {} } = {}) {
  const payload = body !== undefined ? JSON.stringify(body) : "";
  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  req.method = method;
  req.url = url;
  req.query = query;
  req.headers = {
    host: "localhost:3000",
    origin: "http://localhost:3000",
    "x-forwarded-for": "203.0.113.42",
    "user-agent": "PallTestAgent/2.0",
    ...headers
  };
  if (payload) req.headers["content-type"] = "application/json";

  let statusCode = 200;
  const resHeaders = {};
  let rawBody = "";
  const res = {
    get statusCode() { return statusCode; },
    set statusCode(v) { statusCode = v; },
    setHeader(k, v) { resHeaders[k.toLowerCase()] = v; },
    getHeader(k) { return resHeaders[k.toLowerCase()]; },
    end(chunk) { if (chunk) rawBody += Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk); }
  };
  await handler(req, res);
  let json = {};
  try { json = rawBody ? JSON.parse(rawBody) : {}; } catch {}
  return { status: statusCode, headers: resHeaders, text: rawBody, data: json };
}

function mergeCookies(jar, sc) {
  const arr = Array.isArray(sc) ? sc : sc ? [sc] : [];
  for (const line of arr) {
    const first = line.split(";")[0];
    const eq = first.indexOf("=");
    if (eq <= 0) continue;
    const k = first.slice(0, eq).trim();
    const v = first.slice(eq + 1).trim();
    if (!v || /Max-Age=0/i.test(line)) delete jar[k];
    else jar[k] = v;
  }
}
const cookieHdr = (jar) => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const jar = {};
let csrf = "";

test("WhatsApp og:description parser (1.2K, 1,234, pengikut)", () => {
  assert.equal(statsMod.parseCompactFollowerCount("1.2K"), 1200);
  assert.equal(statsMod.parseCompactFollowerCount("1,234"), 1234);
  assert.equal(statsMod.parseCompactFollowerCount("2.5M"), 2500000);
  assert.equal(
    statsMod.extractFollowersFromHtml('<meta property="og:description" content="GhostSec Channel • 1.4K followers">'),
    1400
  );
  assert.equal(
    statsMod.extractFollowersFromHtml('<meta property="og:description" content="Saluran &bull; 320 pengikut">'),
    320
  );
});

test("GET /api/site seeds v2 profile, ghostsec, projects, journal", async () => {
  const r = await invoke(siteHandler);
  assert.equal(r.status, 200);
  assert.equal(r.data.ghostsec.tagline, "Tindakan Adalah Kunci Dasar Semua Kesuksesan");
  assert.equal(r.data.ghostsec.subtitleEs, "La acción es la clave fundamental de todo éxito");
  assert.ok(r.data.projects.length >= 2);
  assert.ok(r.data.journal.length >= 2);
  assert.ok(r.data.profile.techStack.length >= 1);
});

test("Unauthenticated admin endpoints reject with 401", async () => {
  const r1 = await invoke(adminHandler, { query: { action: "summary" } });
  const r2 = await invoke(projectsHandler, { method: "POST", body: { title: "X" } });
  assert.equal(r1.status, 401);
  assert.equal(r2.status, 401);
});

test("Pre-login CSRF + login works", async () => {
  const s = await invoke(authHandler, { query: { action: "session" } });
  assert.equal(s.status, 200);
  assert.equal(s.data.authenticated, false);
  mergeCookies(jar, s.headers["set-cookie"]);
  csrf = s.data.csrfToken;

  const login = await invoke(authHandler, {
    method: "POST",
    query: { action: "login" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { password: "TestStrongPass!123" }
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.authenticated, true);
  mergeCookies(jar, login.headers["set-cookie"]);
  csrf = login.data.csrfToken;
});

test("Journal draft & scheduled future post hidden publicly", async () => {
  const draft = await invoke(journalHandler, {
    method: "POST",
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { title: "Draft Rahasia", status: "draft", content: ["isi draft"] }
  });
  assert.equal(draft.status, 201);
  const future = await invoke(journalHandler, {
    method: "POST",
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: {
      title: "Artikel Masa Depan",
      status: "published",
      publishAt: new Date(Date.now() + 86400_000 * 10).toISOString(),
      content: ["belum tayang"]
    }
  });
  assert.equal(future.status, 201);

  const pub = await invoke(journalHandler);
  assert.ok(!pub.data.posts.some((p) => p.id === "draft-rahasia"));
  assert.ok(!pub.data.posts.some((p) => p.id === "artikel-masa-depan"));

  const adm = await invoke(journalHandler, { query: { all: "1" }, headers: { cookie: cookieHdr(jar) } });
  assert.ok(adm.data.posts.some((p) => p.id === "draft-rahasia"));
});

test("Contact form + honeypot + admin inbox moderation", async () => {
  const spam = await invoke(communityHandler, {
    method: "POST",
    query: { action: "contact" },
    body: { name: "Bot", email: "bot@evil.com", subject: "Buy", message: "Spam msg here", hp: "http://spam" }
  });
  assert.equal(spam.status, 200);

  const okMsg = await invoke(communityHandler, {
    method: "POST",
    query: { action: "contact" },
    body: { name: "Budi", email: "budi@example.com", subject: "Tanya proyek", message: "Halo sipall, mau diskusi bot Discord." }
  });
  assert.equal(okMsg.status, 201);

  const list = await invoke(adminHandler, { query: { action: "messages" }, headers: { cookie: cookieHdr(jar) } });
  assert.equal(list.status, 200);
  assert.equal(list.data.messages.length, 1);
  assert.equal(list.data.messages[0].name, "Budi");
});

test("Guestbook submission stays pending until admin approves", async () => {
  const post = await invoke(communityHandler, {
    method: "POST",
    query: { action: "guestbook" },
    body: { name: "Rina", message: "Keren banget tampilannya!" }
  });
  assert.equal(post.status, 201);

  const pubBefore = await invoke(communityHandler, { query: { action: "guestbook" } });
  assert.equal(pubBefore.data.entries.length, 0);

  const approve = await invoke(communityHandler, {
    method: "PUT",
    query: { action: "guestbook" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { id: post.data.id, status: "approved" }
  });
  assert.equal(approve.status, 200);

  const pubAfter = await invoke(communityHandler, { query: { action: "guestbook" } });
  assert.equal(pubAfter.data.entries.length, 1);
  assert.equal(pubAfter.data.entries[0].name, "Rina");
});

test("Private visitor counter stores zero raw IPs", async () => {
  const r = await invoke(communityHandler, { method: "POST", query: { action: "analytics" } });
  assert.equal(r.status, 200);
  assert.equal(r.data.visits, 1);
  assert.equal(r.data.unique, 1);

  const client = createClient({ url: `file:${TEST_DB}` });
  const rows = await client.execute("SELECT token_hash FROM visitor_tokens");
  assert.ok(!rows.rows.some((row) => String(row.token_hash).includes("203.0.113.42")));
});

test("GhostSec stats falls back gracefully without crashing", async () => {
  const putGs = await invoke(ghostsecHandler, {
    method: "PUT",
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: {
      name: "GhostSec",
      tagline: "Tindakan Adalah Kunci Dasar Semua Kesuksesan",
      subtitleEs: "La acción es la clave fundamental de todo éxito",
      manualFollowers: 120,
      minFollowersThreshold: 50,
      showStats: true
    }
  });
  assert.equal(putGs.status, 200);

  const r = await invoke(statsHandler);
  assert.equal(r.status, 200);
  assert.equal(r.data.visible, true);
  assert.ok(r.data.followers >= 50);
});

test("Admin reorder, summary, backup export, audit log", async () => {
  const reorder = await invoke(adminHandler, {
    method: "POST",
    query: { action: "reorder" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { type: "projects", ids: ["discord-automation", "pallsec-suite"] }
  });
  assert.equal(reorder.status, 200);

  const summary = await invoke(adminHandler, { query: { action: "summary" }, headers: { cookie: cookieHdr(jar) } });
  assert.equal(summary.status, 200);
  assert.equal(summary.data.unreadMessages, 1);

  const exp = await invoke(adminHandler, { query: { action: "export" }, headers: { cookie: cookieHdr(jar) } });
  assert.equal(exp.status, 200);
  assert.equal(exp.data.version, 2);
  assert.equal(exp.data.totp, undefined);

  const audit = await invoke(adminHandler, { query: { action: "audit" }, headers: { cookie: cookieHdr(jar) } });
  assert.ok(audit.data.logs.length >= 4);
});

test("Feeds: RSS XML and dynamic OG SVG", async () => {
  const rss = await invoke(feedsHandler, { query: { kind: "rss" } });
  assert.equal(rss.status, 200);
  assert.ok(rss.text.includes("<rss version=\"2.0\""));
  assert.ok(!rss.text.includes("Draft Rahasia"));

  const og = await invoke(feedsHandler, { query: { kind: "og", page: "ghostsec" } });
  assert.equal(og.status, 200);
  assert.ok(og.text.includes("<svg"));
  assert.ok(og.text.includes("GhostSec"));
});

test("Site version endpoint (?action=version) returns no-store commit metadata", async () => {
  const prevSha = process.env.VERCEL_GIT_COMMIT_SHA;
  const prevRef = process.env.VERCEL_GIT_COMMIT_REF;
  const prevEnv = process.env.VERCEL_ENV;
  process.env.VERCEL_GIT_COMMIT_SHA = "66f053cb6c71dd1365fe1ed264408cdf83556dda";
  process.env.VERCEL_GIT_COMMIT_REF = "main";
  process.env.VERCEL_ENV = "production";
  try {
    const ver = await invoke(siteHandler, { query: { action: "version" } });
    assert.equal(ver.status, 200);
    assert.equal(ver.data.commit, "66f053c");
    assert.equal(ver.data.branch, "main");
    assert.equal(ver.data.env, "production");
    assert.equal(ver.data.cacheName, "pallxxx-66f053c");
    assert.ok(String(ver.headers["cache-control"] || "").includes("no-store"));
  } finally {
    if (prevSha === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA; else process.env.VERCEL_GIT_COMMIT_SHA = prevSha;
    if (prevRef === undefined) delete process.env.VERCEL_GIT_COMMIT_REF; else process.env.VERCEL_GIT_COMMIT_REF = prevRef;
    if (prevEnv === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = prevEnv;
  }
});

test("2FA TOTP setup, enable, verify on login, disable", async () => {
  const setup = await invoke(authHandler, {
    method: "POST",
    query: { action: "totp-setup" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf }
  });
  assert.equal(setup.status, 200);
  const code = generateTotp(setup.data.secret);
  const enable = await invoke(authHandler, {
    method: "POST",
    query: { action: "totp-enable" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { code }
  });
  assert.equal(enable.status, 200);
  assert.equal(enable.data.totpEnabled, true);

  // logout-all revokes current session
  const out = await invoke(authHandler, {
    method: "POST",
    query: { action: "logout-all" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf }
  });
  assert.equal(out.status, 200);
  mergeCookies(jar, out.headers["set-cookie"]);
  csrf = out.data.csrfToken;

  // login without TOTP must fail with totpRequired
  const noTotp = await invoke(authHandler, {
    method: "POST",
    query: { action: "login" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { password: "TestStrongPass!123" }
  });
  assert.equal(noTotp.status, 401);
  assert.equal(noTotp.data.totpRequired, true);

  // login with valid TOTP succeeds
  const withTotp = await invoke(authHandler, {
    method: "POST",
    query: { action: "login" },
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { password: "TestStrongPass!123", totpCode: generateTotp(setup.data.secret) }
  });
  assert.equal(withTotp.status, 200);
  mergeCookies(jar, withTotp.headers["set-cookie"]);
  csrf = withTotp.data.csrfToken;
});

test("Profile update succeeds", async () => {
  const r = await invoke(profileHandler, {
    method: "PUT",
    headers: { cookie: cookieHdr(jar), "x-csrf-token": csrf },
    body: { displayNames: ["PallxXx", "sipall"], email: "vallrzki@gmail.com", bio: "Updated v2 bio" }
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.profile.bio, "Updated v2 bio");
});

let passed = 0;
for (const t of tests) {
  try {
    await t.fn();
    passed++;
    console.log(`  PASS  ${t.name}`);
  } catch (err) {
    console.error(`  FAIL  ${t.name}:`, err.message);
    process.exitCode = 1;
  }
}
console.log(`\nHasil: ${passed}/${tests.length} test lulus.`);
try { rmSync(TEST_DB, { force: true }); } catch {}
