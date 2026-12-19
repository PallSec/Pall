export function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(body);
}

export function getQuery(req) {
  if (req.query && typeof req.query === "object") {
    return req.query;
  }
  try {
    const parsed = new URL(req.url || "/", "http://localhost");
    const obj = {};
    for (const [k, v] of parsed.searchParams.entries()) {
      obj[k] = v;
    }
    return obj;
  } catch {
    return {};
  }
}

export async function readJsonBody(req, maxBytes = 64 * 1024) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    const serialized = Buffer.byteLength(JSON.stringify(req.body), "utf8");
    if (serialized > maxBytes) {
      const err = new Error("Payload terlalu besar.");
      err.status = 413;
      throw err;
    }
    return req.body;
  }

  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > maxBytes) {
      const err = new Error("Payload terlalu besar.");
      err.status = 413;
      throw err;
    }
    if (!req.body.trim()) return {};
    try {
      return JSON.parse(req.body);
    } catch {
      const err = new Error("JSON tidak valid.");
      err.status = 400;
      throw err;
    }
  }

  return await new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error("Payload terlalu besar.");
        err.status = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error("JSON tidak valid.");
        err.status = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export function parseCookies(req) {
  const header = req.headers && req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function isSecureRequest(req) {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") return true;
  const proto = String((req.headers && req.headers["x-forwarded-proto"]) || "").split(",")[0].trim();
  if (proto === "https") return true;
  return Boolean(req.socket && req.socket.encrypted);
}

export function appendSetCookie(res, cookieString) {
  const existing = res.getHeader("Set-Cookie");
  if (!existing) {
    res.setHeader("Set-Cookie", [cookieString]);
  } else if (Array.isArray(existing)) {
    res.setHeader("Set-Cookie", [...existing, cookieString]);
  } else {
    res.setHeader("Set-Cookie", [String(existing), cookieString]);
  }
}

export function setCookie(
  res,
  req,
  name,
  value,
  { maxAge = 86400, httpOnly = true, sameSite = "Lax", path = "/" } = {}
) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    `Max-Age=${Math.max(0, Math.trunc(maxAge))}`,
    `SameSite=${sameSite}`
  ];
  if (httpOnly) parts.push("HttpOnly");
  if (isSecureRequest(req)) parts.push("Secure");
  appendSetCookie(res, parts.join("; "));
}

export function clearCookie(res, req, name) {
  setCookie(res, req, name, "", { maxAge: 0, httpOnly: true, sameSite: "Lax", path: "/" });
}

export function getClientIp(req) {
  const fwd = req.headers && req.headers["x-forwarded-for"];
  if (fwd) {
    const first = String(fwd).split(",")[0].trim();
    if (first) return first;
  }
  const realIp = req.headers && req.headers["x-real-ip"];
  if (realIp) return String(realIp).trim();
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

export function checkSameOrigin(req) {
  const host = String(
    (req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || ""
  )
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (!host) return true;

  const origin = req.headers && req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(String(origin)).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers && req.headers.referer;
  if (referer) {
    try {
      const refHost = new URL(String(referer)).host.toLowerCase();
      return refHost === host;
    } catch {
      return false;
    }
  }

  // Non-browser curl/API clients without Origin or Referer are still protected by CSRF token header
  return true;
}

export function handleApiError(res, err) {
  if (err && err.code === "DB_NOT_CONFIGURED") {
    return sendJson(res, 503, {
      error: "Database belum dikonfigurasi. Tambahkan TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN.",
      fallback: true
    });
  }
  if (err && err.status) {
    return sendJson(res, err.status, { error: err.message || "Request error" });
  }
  console.error("[api error]", err);
  return sendJson(res, 500, { error: "Terjadi kesalahan pada server." });
}
