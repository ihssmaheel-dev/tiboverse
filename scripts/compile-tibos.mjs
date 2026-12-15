#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TIBOS_PATH = path.join(ROOT, "src", "data", "tibos.json");
const SUBMISSIONS_DIR = path.join(ROOT, "src", "data", "submissions");
const PUBLIC_TIBOS_DIR = path.join(ROOT, "public", "tibos");

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GITHUB_HANDLE_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "about",
  "auth",
  "contributors",
  "favicon",
  "icon",
  "index",
  "login",
  "logout",
  "new",
  "null",
  "opengraph-image",
  "pending",
  "public",
  "robots",
  "sitemap",
  "tibo",
  "tibos",
  "undefined",
]);

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function isValidWebpFile(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size < 16 || stat.size > 1024 * 1024) {
    return false;
  }
  const fd = fs.openSync(filePath, "r");
  try {
    const header = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    if (bytesRead < 12) return false;
    return (
      header.subarray(0, 4).toString("ascii") === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "WEBP"
    );
  } finally {
    fs.closeSync(fd);
  }
}

function normalizeNameKey(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function validateTiboEntry(entry, label) {
  if (!entry || typeof entry !== "object") {
    fail(`${label}: entry must be an object.`);
  }
  if (typeof entry.slug !== "string" || !SLUG_RE.test(entry.slug) || entry.slug.length < 2 || entry.slug.length > 56) {
    fail(`${label}: invalid slug "${String(entry.slug)}".`);
  }
  if (RESERVED_SLUGS.has(entry.slug)) {
    fail(`${label}: slug "${entry.slug}" is reserved.`);
  }
  if (typeof entry.name !== "string" || entry.name.trim().length < 2 || entry.name.trim().length > 28) {
    fail(`${label}: name must be 2-28 chars.`);
  }
  if (typeof entry.description !== "string" || entry.description.trim().length < 4 || entry.description.trim().length > 80) {
    fail(`${label}: description must be 4-80 chars.`);
  }
  const expectedImage = `/tibos/${entry.slug}.webp`;
  if (entry.image !== expectedImage) {
    fail(`${label}: image must be "${expectedImage}", got "${String(entry.image)}".`);
  }
  if (entry.contributor !== undefined && (typeof entry.contributor !== "string" || !GITHUB_HANDLE_RE.test(entry.contributor))) {
    fail(`${label}: invalid contributor "${String(entry.contributor)}".`);
  }
  const dateField = entry.createdAt ?? entry.submittedAt;
  if (dateField !== undefined && (typeof dateField !== "string" || Number.isNaN(Date.parse(dateField)))) {
    fail(`${label}: invalid date "${String(dateField)}".`);
  }
  const webpPath = path.join(PUBLIC_TIBOS_DIR, `${entry.slug}.webp`);
  if (!isValidWebpFile(webpPath)) {
    fail(`${label}: missing or invalid WebP file at public/tibos/${entry.slug}.webp.`);
  }
  if (entry.featured !== undefined && typeof entry.featured !== "boolean") {
    fail(`${label}: featured must be a boolean.`);
  }
  if (entry.sponsorLabel !== undefined && (typeof entry.sponsorLabel !== "string" || entry.sponsorLabel.trim().length > 24)) {
    fail(`${label}: sponsorLabel must be a string up to 24 chars.`);
  }
  if (entry.sponsorUrl !== undefined) {
    if (typeof entry.sponsorUrl !== "string") {
      fail(`${label}: sponsorUrl must be a string.`);
    }
    try {
      const parsed = new URL(entry.sponsorUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        fail(`${label}: sponsorUrl must use http or https.`);
      }
    } catch {
      fail(`${label}: invalid sponsorUrl "${entry.sponsorUrl}".`);
    }
  }
}

function readJson(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    fail(`${label}: failed to parse JSON (${err instanceof Error ? err.message : String(err)}).`);
  }
}

function main() {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has("--check");
  const validateSubmissionsOnly = args.has("--validate-submissions");

  const existing = readJson(TIBOS_PATH, "src/data/tibos.json");
  if (!Array.isArray(existing)) {
    fail("src/data/tibos.json must be a JSON array.");
  }

  const seenIds = new Set();
  const seenSlugs = new Set();
  const seenNameKeys = new Set();
  let maxId = 0;

  for (let i = 0; i < existing.length; i += 1) {
    const item = existing[i];
    const label = `tibos.json[${i}]`;
    if (!Number.isInteger(item?.id) || item.id < 1) {
      fail(`${label}: id must be a positive integer.`);
    }
    if (seenIds.has(item.id)) {
      fail(`${label}: duplicate id ${item.id}.`);
    }
    seenIds.add(item.id);
    if (item.id > maxId) maxId = item.id;

    validateTiboEntry(item, label);

    if (seenSlugs.has(item.slug)) {
      fail(`${label}: duplicate slug "${item.slug}".`);
    }
    seenSlugs.add(item.slug);

    const nameKey = normalizeNameKey(item.name);
    if (seenNameKeys.has(nameKey)) {
      fail(`${label}: duplicate name "${item.name}".`);
    }
    seenNameKeys.add(nameKey);
  }

  const submissions = [];
  if (fs.existsSync(SUBMISSIONS_DIR)) {
    const files = fs
      .readdirSync(SUBMISSIONS_DIR)
      .filter((f) => f.endsWith(".json"))
      .sort();

    for (const file of files) {
      const fullPath = path.join(SUBMISSIONS_DIR, file);
      const relLabel = `src/data/submissions/${file}`;
      const sub = readJson(fullPath, relLabel);
      const expectedSlug = file.slice(0, -5);
      if (sub?.slug !== expectedSlug) {
        fail(`${relLabel}: slug "${String(sub?.slug)}" must match filename "${expectedSlug}".`);
      }
      validateTiboEntry(sub, relLabel);
      submissions.push(sub);
    }
  }

  submissions.sort((a, b) => {
    const ta = typeof a.submittedAt === "string" ? a.submittedAt : "";
    const tb = typeof b.submittedAt === "string" ? b.submittedAt : "";
    if (ta !== tb) return ta.localeCompare(tb);
    return a.slug.localeCompare(b.slug);
  });

  const compiled = [...existing];
  let addedCount = 0;

  for (const sub of submissions) {
    if (seenSlugs.has(sub.slug)) {
      continue;
    }
    const nameKey = normalizeNameKey(sub.name);
    if (seenNameKeys.has(nameKey)) {
      fail(`Submission "${sub.slug}": duplicate name "${sub.name}" conflicts with an existing Tibo.`);
    }
    seenSlugs.add(sub.slug);
    seenNameKeys.add(nameKey);

    maxId += 1;
    const rawDate =
      typeof sub.createdAt === "string"
        ? sub.createdAt
        : typeof sub.submittedAt === "string"
          ? sub.submittedAt.slice(0, 10)
          : undefined;
    const entry = {
      id: maxId,
      slug: sub.slug,
      name: sub.name.trim(),
      description: sub.description.trim(),
      image: `/tibos/${sub.slug}.webp`,
      ...(sub.contributor ? { contributor: sub.contributor } : {}),
      ...(rawDate ? { createdAt: rawDate } : {}),
      ...(sub.featured === true ? { featured: true } : {}),
      ...(typeof sub.sponsorLabel === "string" && sub.sponsorLabel.trim()
        ? { sponsorLabel: sub.sponsorLabel.trim() }
        : {}),
      ...(typeof sub.sponsorUrl === "string" && sub.sponsorUrl.trim()
        ? { sponsorUrl: sub.sponsorUrl.trim() }
        : {}),
    };
    compiled.push(entry);
    addedCount += 1;
  }

  if (validateSubmissionsOnly) {
    console.log(
      `Validated ${existing.length} live Tibos and ${submissions.length} submission file(s) (${addedCount} new).`
    );
    return;
  }

  if (checkOnly) {
    if (addedCount > 0) {
      fail(
        `${addedCount} uncompiled submission(s) found in src/data/submissions/. Run "node scripts/compile-tibos.mjs" first.`
      );
    }
    console.log(`Catalog check passed: ${compiled.length} Tibos valid and up to date.`);
    return;
  }

  if (addedCount > 0) {
    fs.writeFileSync(TIBOS_PATH, `${JSON.stringify(compiled, null, 2)}\n`, "utf8");
    console.log(`Compiled ${addedCount} new Tibo(s) into src/data/tibos.json (total: ${compiled.length}).`);
  } else {
    console.log(`Catalog already up to date (${compiled.length} Tibos).`);
  }
}

main();
