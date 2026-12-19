#!/usr/bin/env node
import { hashPassword } from "../api/_lib/auth.js";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error("Usage: npm run hash-password -- \"password-minimal-8-karakter\"");
  process.exit(1);
}

console.log(hashPassword(password));
