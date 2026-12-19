#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve(process.cwd(), "assets/logo-source.png");
if (!existsSync(source)) {
  console.error("File sumber tidak ditemukan: assets/logo-source.png");
  console.error("Letakkan logo master Anda di assets/logo-source.png lalu jalankan ulang.");
  process.exit(1);
}

const outDir = resolve(process.cwd(), "assets");
mkdirSync(outDir, { recursive: true });

function convert(args) {
  execFileSync("convert", args, { stdio: "inherit" });
}

// 1. Brand logo & app icons
convert([source, "-strip", "-resize", "512x512^", "-gravity", "center", "-extent", "512x512", "-quality", "92", resolve(outDir, "logo.png")]);
convert([source, "-strip", "-resize", "256x256^", "-gravity", "center", "-extent", "256x256", "-quality", "92", resolve(outDir, "icon.png")]);
convert([source, "-strip", "-resize", "192x192^", "-gravity", "center", "-extent", "192x192", "-quality", "92", resolve(outDir, "icon-192.png")]);
convert([source, "-strip", "-resize", "512x512^", "-gravity", "center", "-extent", "512x512", "-quality", "92", resolve(outDir, "icon-512.png")]);
convert([source, "-strip", "-resize", "180x180^", "-gravity", "center", "-extent", "180x180", "-quality", "92", resolve(outDir, "apple-touch-icon.png")]);
convert([source, "-strip", "-resize", "32x32^", "-gravity", "center", "-extent", "32x32", resolve(outDir, "favicon-32.png")]);
convert([source, "-strip", "-resize", "16x16^", "-gravity", "center", "-extent", "16x16", resolve(outDir, "favicon-16.png")]);

// 2. Multi-resolution favicon.ico (root + assets)
convert([
  source,
  "-strip",
  "-define",
  "icon:auto-resize=48,32,16",
  resolve(process.cwd(), "favicon.ico")
]);

// 3. OG image (1200x630, centered logo on #09090b background)
convert([
  "-size",
  "1200x630",
  "xc:#09090b",
  "(",
  source,
  "-strip",
  "-resize",
  "360x360",
  ")",
  "-gravity",
  "center",
  "-composite",
  "-quality",
  "90",
  resolve(outDir, "og-image.png")
]);

// 4. Convert banners to WebP when originals exist
for (const name of ["ghostsec", "project-pallsec", "project-bot"]) {
  const jpg = resolve(outDir, "banners", `${name}.jpg`);
  const webp = resolve(outDir, "banners", `${name}.webp`);
  if (existsSync(jpg)) {
    convert([jpg, "-strip", "-quality", "82", webp]);
  }
}

console.log("Semua aset logo, favicon, OG image, dan banner WebP berhasil digenerate!");
