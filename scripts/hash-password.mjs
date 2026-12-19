#!/usr/bin/env node
import { randomBytes, scryptSync } from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: npm run hash-password -- "password-minimal-8-karakter"');
  process.exit(1);
}

const salt = randomBytes(16);
const derived = scryptSync(String(password), salt, 64);
console.log(`scrypt:${salt.toString("hex")}:${derived.toString("hex")}`);
