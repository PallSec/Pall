#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getDb, initSchemaAndSeed } from "../api/_lib/db.js";

// Load .env / .env.local if present (without extra dependency)
for (const file of [".env.local", ".env"]) {
  const full = resolve(process.cwd(), file);
  if (!existsSync(full)) continue;
  const content = readFileSync(full, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

const force = process.argv.includes("--force");
const db = await getDb();
await initSchemaAndSeed(db, { forceSeed: force });
console.log(force ? "Database schema & seed berhasil di-reset ke data default." : "Database schema & initial seed selesai.");
process.exit(0);
