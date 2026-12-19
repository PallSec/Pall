#!/usr/bin/env node
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { hashPassword } from "../api/_lib/auth.js";

const TEST_DB = resolve(process.cwd(), ".data/test-verify.db");
try {
  rmSync(TEST_DB, { force: true });
} catch {}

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

async function invoke(handler, { method = "GET", url = "/", query = {}, body, headers = {} } = {}) {
  const payload = body !== undefined ? JSON.stringify(body) : "";
  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  req.method = method;
  req.url = url;
  req.query = query;
  req.headers = {
    host: "localhost:3000",
    "x-forwarded-for": "203.0.113.10",
    ...headers
  };
  if (payload) {
    req.headers["content-type"] = "application/json";
  }

  let statusCode = 200;
  const resHeaders = {};
  let rawBody = "";

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(val) {
      statusCode = val;
    },
    setHeader(name, val) {
      resHeaders[name.toLowerCase()] = val;
    },
    getHeader(name) {
      return resHeaders[name.toLowerCase()];
    },
    end(chunk) {
      if (chunk) rawBody += Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk);
    }
  };

  await handler(req, res);
  let json = {};
  try {
    json = rawBody ? JSON.parse(rawBody) : {};
  } catch {}
  return { status: statusCode, headers: resHeaders, data: json };
}

function mergeCookies(jar, setCookieHeader) {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  for (const line of list) {
    const first = line.split(";")[0];
    const eq = first.indexOf("=");
    if (eq <= 0) continue;
    const k = first.slice(0, eq).trim();
    const v = first.slice(eq + 1).trim();
    if (!v || /Max-Age=0/i.test(line)) delete jar[k];
    else jar[k] = v;
  }
}

function cookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

const jar = {};

// 1. Public GET /api/site (auto-schema + auto-seed)
const siteRes = await invoke(siteHandler, { method: "GET", url: "/api/site" });
assert.equal(siteRes.status, 200);
assert.equal(siteRes.data.profile.discordUserId, "1439528480692764845");
assert.equal(siteRes.data.profile.email, "vallrzki@gmail.com");
assert.deepEqual(siteRes.data.profile.displayNames, ["PallxXx", "sipall"]);
assert.equal(siteRes.data.ghostsec.name, "GhostSec");
assert.ok(siteRes.data.projects.length >= 2);
assert.ok(siteRes.data.journal.length >= 2);
console.log("✓ GET /api/site schema + seed OK");

// 2. Unauthenticated mutations rejected with 401
const unauthProj = await invoke(projectsHandler, {
  method: "POST",
  url: "/api/projects",
  body: { title: "Hack" }
});
assert.equal(unauthProj.status, 401);
const unauthGs = await invoke(ghostsecHandler, {
  method: "PUT",
  url: "/api/ghostsec",
  body: { name: "X" }
});
assert.equal(unauthGs.status, 401);
console.log("✓ Unauthenticated mutations blocked (401)");

// 3. Pre-login CSRF & Origin enforcement
const csrfRes = await invoke(authHandler, {
  method: "GET",
  url: "/api/auth?action=csrf",
  query: { action: "csrf" }
});
assert.equal(csrfRes.status, 200);
assert.ok(csrfRes.data.csrfToken);
mergeCookies(jar, csrfRes.headers["set-cookie"]);
const preCsrf = csrfRes.data.csrfToken;

const noCsrfLogin = await invoke(authHandler, {
  method: "POST",
  url: "/api/auth?action=login",
  query: { action: "login" },
  headers: { cookie: cookieHeader(jar) },
  body: { password: "TestStrongPass!123" }
});
assert.equal(noCsrfLogin.status, 403);

const badOriginLogin = await invoke(authHandler, {
  method: "POST",
  url: "/api/auth?action=login",
  query: { action: "login" },
  headers: {
    cookie: cookieHeader(jar),
    "x-csrf-token": preCsrf,
    origin: "https://evil.example"
  },
  body: { password: "TestStrongPass!123" }
});
assert.equal(badOriginLogin.status, 403);
console.log("✓ Login CSRF & Origin check enforced (403)");

// 4. Rate limit on brute-force attempts (different IP for lockout test)
for (let i = 1; i <= 4; i++) {
  const fail = await invoke(authHandler, {
    method: "POST",
    url: "/api/auth?action=login",
    query: { action: "login" },
    headers: {
      cookie: cookieHeader(jar),
      "x-csrf-token": preCsrf,
      "x-forwarded-for": "198.51.100.99"
    },
    body: { password: "wrong-password" }
  });
  assert.equal(fail.status, 401);
}
const fifthFail = await invoke(authHandler, {
  method: "POST",
  url: "/api/auth?action=login",
  query: { action: "login" },
  headers: {
    cookie: cookieHeader(jar),
    "x-csrf-token": preCsrf,
    "x-forwarded-for": "198.51.100.99"
  },
  body: { password: "wrong-password" }
});
assert.equal(fifthFail.status, 429);
assert.ok(fifthFail.headers["retry-after"]);
console.log("✓ Login rate limit locks out after 5 failures (429 + Retry-After)");

// 5. Valid login succeeds & sets HttpOnly cookie
const loginRes = await invoke(authHandler, {
  method: "POST",
  url: "/api/auth?action=login",
  query: { action: "login" },
  headers: {
    cookie: cookieHeader(jar),
    "x-csrf-token": preCsrf,
    origin: "http://localhost:3000"
  },
  body: { password: "TestStrongPass!123" }
});
assert.equal(loginRes.status, 200);
assert.equal(loginRes.data.authenticated, true);
const setCookies = loginRes.headers["set-cookie"] || [];
const sessionCookieLine = setCookies.find((c) => c.startsWith("pall_session="));
assert.ok(sessionCookieLine && /HttpOnly/i.test(sessionCookieLine) && /SameSite=Lax/i.test(sessionCookieLine));
mergeCookies(jar, setCookies);
const adminCsrf = loginRes.data.csrfToken;
console.log("✓ Valid login sets HttpOnly signed session cookie");

// 6. Projects CRUD + XSS URL validation
const badUrlProj = await invoke(projectsHandler, {
  method: "POST",
  url: "/api/projects",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { title: "XSS Test", url: "javascript:alert(1)" }
});
assert.equal(badUrlProj.status, 400);

const badImgProj = await invoke(projectsHandler, {
  method: "POST",
  url: "/api/projects",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { title: "XSS Img", image: "data:image/svg+xml,<svg onload=alert(1)>" }
});
assert.equal(badImgProj.status, 400);

const createProj = await invoke(projectsHandler, {
  method: "POST",
  url: "/api/projects",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: {
    id: "ghost-scanner",
    title: "Ghost Scanner",
    url: "https://example.com/scanner",
    image: "assets/banners/project-pallsec.jpg",
    date: "2026",
    metric: "100%",
    metricLabel: "coverage",
    description: "Scanner tool",
    stats: [{ value: "10", label: "checks" }],
    tags: ["go", "docker"]
  }
});
assert.equal(createProj.status, 201);
assert.equal(createProj.data.project.id, "ghost-scanner");

const updateProj = await invoke(projectsHandler, {
  method: "PUT",
  url: "/api/projects?id=ghost-scanner",
  query: { id: "ghost-scanner" },
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { title: "Ghost Scanner v2", url: "https://example.com/v2", metric: "200+" }
});
assert.equal(updateProj.status, 200);
assert.equal(updateProj.data.project.title, "Ghost Scanner v2");

const delProj = await invoke(projectsHandler, {
  method: "DELETE",
  url: "/api/projects?id=ghost-scanner",
  query: { id: "ghost-scanner" },
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf }
});
assert.equal(delProj.status, 200);
assert.equal(delProj.data.deleted, true);
console.log("✓ Projects CRUD + XSS URL validation OK");

// 7. Journal CRUD
const createJ = await invoke(journalHandler, {
  method: "POST",
  url: "/api/journal",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: {
    id: "test-post",
    title: "Catatan Uji",
    date: "2026-12-19",
    dateLabel: "hari ini",
    readTime: "2 min read",
    excerpt: "Ringkasan uji",
    content: ["Paragraf 1", "Paragraf 2"]
  }
});
assert.equal(createJ.status, 201);

const updJ = await invoke(journalHandler, {
  method: "PUT",
  url: "/api/journal?id=test-post",
  query: { id: "test-post" },
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { title: "Catatan Uji v2", content: ["Updated"] }
});
assert.equal(updJ.status, 200);
assert.equal(updJ.data.post.title, "Catatan Uji v2");

const delJ = await invoke(journalHandler, {
  method: "DELETE",
  url: "/api/journal?id=test-post",
  query: { id: "test-post" },
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf }
});
assert.equal(delJ.status, 200);
console.log("✓ Journal CRUD OK");

// 8. GhostSec PUT + CSRF rejection + XSS link rejection
const noCsrfGs = await invoke(ghostsecHandler, {
  method: "PUT",
  url: "/api/ghostsec",
  headers: { cookie: cookieHeader(jar) },
  body: { name: "GhostSec" }
});
assert.equal(noCsrfGs.status, 403);

const badGsLink = await invoke(ghostsecHandler, {
  method: "PUT",
  url: "/api/ghostsec",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: {
    name: "GhostSec",
    links: [{ label: "Bad", url: "javascript:void(0)", kind: "website" }]
  }
});
assert.equal(badGsLink.status, 400);

const updGs = await invoke(ghostsecHandler, {
  method: "PUT",
  url: "/api/ghostsec",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: {
    ...siteRes.data.ghostsec,
    tagline: "updated tagline",
    accentColor: "not-a-color; background: url(x)"
  }
});
assert.equal(updGs.status, 200);
assert.equal(updGs.data.ghostsec.accentColor, "#dc2626");
assert.equal(updGs.data.ghostsec.tagline, "updated tagline");
console.log("✓ GhostSec update + CSRF + CSS injection guard OK");

// 9. Profile PUT + validation
const badEmailProf = await invoke(profileHandler, {
  method: "PUT",
  url: "/api/profile",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { ...siteRes.data.profile, email: "not-an-email" }
});
assert.equal(badEmailProf.status, 400);

const badDiscordId = await invoke(profileHandler, {
  method: "PUT",
  url: "/api/profile",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { ...siteRes.data.profile, discordUserId: "abc" }
});
assert.equal(badDiscordId.status, 400);

const updProf = await invoke(profileHandler, {
  method: "PUT",
  url: "/api/profile",
  headers: { cookie: cookieHeader(jar), "x-csrf-token": adminCsrf },
  body: { ...siteRes.data.profile, bio: "bio updated" }
});
assert.equal(updProf.status, 200);
assert.equal(updProf.data.profile.bio, "bio updated");
console.log("✓ Profile update + validation OK");

// 10. Logout invalidates session server-side
const oldCookie = cookieHeader(jar);
const logoutRes = await invoke(authHandler, {
  method: "POST",
  url: "/api/auth?action=logout",
  query: { action: "logout" },
  headers: { cookie: oldCookie, "x-csrf-token": adminCsrf }
});
assert.equal(logoutRes.status, 200);
assert.equal(logoutRes.data.authenticated, false);

const afterLogout = await invoke(profileHandler, {
  method: "PUT",
  url: "/api/profile",
  headers: { cookie: oldCookie, "x-csrf-token": adminCsrf },
  body: { ...siteRes.data.profile }
});
assert.equal(afterLogout.status, 401);
console.log("✓ Logout revokes session server-side (401 with old cookie)");

try {
  rmSync(TEST_DB, { force: true });
} catch {}

console.log("\nAll API security, auth, rate-limit, CSRF, XSS, and CRUD checks passed!");
