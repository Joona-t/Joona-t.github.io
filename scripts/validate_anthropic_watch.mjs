// Validates the Anthropic Watch accountability archive (anthropic-watch/).
// Run from repo root:
//   node scripts/validate_anthropic_watch.mjs [path-to-anthropic-watch] [--stamp]
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const stamp = process.argv.includes("--stamp");
const rootArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
const root = path.resolve(rootArg || path.join(scriptDir, "..", "anthropic-watch"));
const recordsPath = path.join(root, "src", "records.js");
const htmlPath = path.join(root, "index.html");
const errors = [];

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(recordsPath, "utf8"), sandbox, { filename: recordsPath });
const data = sandbox.window.ANTHROPIC_WATCH;

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const allowedEventTypes = new Set(["privacy", "safety", "legal", "product", "staff"]);
const allowedStmtKinds = new Set(["staff", "leadership"]);

function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

function checkNoEmDash(val, label) {
  assert(typeof val === "string" && val.length > 0, `${label} must be non-empty string`);
  assert(!(val || "").includes("\u2014"), `${label} contains an em dash`);
}

function checkLinks(links, label) {
  assert(Array.isArray(links) && links.length > 0, `${label} needs at least one source link`);
  for (const link of links || []) {
    checkNoEmDash(link.label, `${label} link.label`);
    try {
      const u = new URL(link.url);
      assert(u.protocol === "https:", `${label} link must use HTTPS: ${link.url}`);
    } catch {
      errors.push(`${label} invalid URL: ${link.url}`);
    }
  }
}

assert(data && typeof data === "object", "ANTHROPIC_WATCH must be an object");
assert(datePattern.test(data?.verifiedAt || ""), "verifiedAt must be YYYY-MM-DD");

// Validate events (strict reverse chronological order)
assert(Array.isArray(data?.events) && data.events.length >= 12, "events must have >= 12 documented entries");
const eventIds = new Set();
let prevEventDate = "9999-12-31";
for (const [i, item] of (data?.events || []).entries()) {
  const lbl = `events[${i}]`;
  assert(item.id && !eventIds.has(item.id), `${lbl} missing or duplicate id`);
  eventIds.add(item.id);
  assert(datePattern.test(item.date || ""), `${lbl} invalid date`);
  assert(item.date <= prevEventDate, `${lbl} (${item.date}) breaks reverse chronological order after ${prevEventDate}`);
  assert(item.date <= data.verifiedAt, `${lbl} dated after verifiedAt`);
  prevEventDate = item.date;
  assert(allowedEventTypes.has(item.type), `${lbl} invalid type ${item.type}`);
  checkNoEmDash(item.status, `${lbl}.status`);
  checkNoEmDash(item.title, `${lbl}.title`);
  checkNoEmDash(item.summary, `${lbl}.summary`);
  assert(Array.isArray(item.tags) && item.tags.length > 0, `${lbl} needs tags`);
  checkLinks(item.links, lbl);
}

// Validate statements & screenshots (strict reverse chronological order)
assert(Array.isArray(data?.statements) && data.statements.length >= 6, "statements must have >= 6 entries");
const stmtIds = new Set();
let prevStmtDate = "9999-12-31";
let screenshotCount = 0;
for (const [i, s] of (data?.statements || []).entries()) {
  const lbl = `statements[${i}]`;
  assert(s.id && !stmtIds.has(s.id), `${lbl} missing or duplicate id`);
  stmtIds.add(s.id);
  assert(datePattern.test(s.date || ""), `${lbl} invalid date`);
  assert(s.date <= prevStmtDate, `${lbl} (${s.date}) breaks reverse chronological order after ${prevStmtDate}`);
  assert(s.date <= data.verifiedAt, `${lbl} dated after verifiedAt`);
  prevStmtDate = s.date;
  assert(allowedStmtKinds.has(s.kind), `${lbl} invalid kind ${s.kind}`);
  checkNoEmDash(s.speaker, `${lbl}.speaker`);
  checkNoEmDash(s.role, `${lbl}.role`);
  checkNoEmDash(s.scope, `${lbl}.scope`);
  checkNoEmDash(s.quote, `${lbl}.quote`);
  checkNoEmDash(s.context, `${lbl}.context`);
  if (s.image) {
    screenshotCount += 1;
    assert(fs.existsSync(path.join(root, s.image)), `${lbl} missing screenshot file: ${s.image}`);
    checkNoEmDash(s.imageAlt, `${lbl}.imageAlt`);
  }
  checkLinks(s.links, lbl);
}
assert(screenshotCount >= 4, `Expected >= 4 statement screenshots, found ${screenshotCount}`);

// Validate scorecard
assert(Array.isArray(data?.scorecard) && data.scorecard.length >= 5, "scorecard needs >= 5 rows");
for (const [i, row] of (data?.scorecard || []).entries()) {
  const lbl = `scorecard[${i}]`;
  checkNoEmDash(row.area, `${lbl}.area`);
  checkNoEmDash(row.claim, `${lbl}.claim`);
  checkNoEmDash(row.reality, `${lbl}.reality`);
  checkNoEmDash(row.verdict, `${lbl}.verdict`);
  checkLinks(row.links, lbl);
}

// Validate HTML local refs, cache keys, required IDs, and no cadence claims
let html = fs.readFileSync(htmlPath, "utf8");
const localRefs = [...html.matchAll(/(?:href|src|srcset)="([^"#][^"]*)"/g)]
  .map((m) => m[1])
  .filter((r) => !r.startsWith("https://") && !r.startsWith("/"));

for (const ref of localRefs) {
  const clean = ref.split("?")[0];
  assert(fs.existsSync(path.join(root, clean)), `Missing local asset in HTML: ${clean}`);
}

const cacheKey = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
let stamped = 0;
for (const ref of localRefs) {
  const [clean, query = ""] = ref.split("?");
  const file = path.join(root, clean);
  if (!/\.(js|css|svg)$/.test(clean) || !fs.existsSync(file)) continue;
  const wanted = `v=${cacheKey(file)}`;
  if (query === wanted) continue;
  if (stamp) {
    html = html.replaceAll(`"${ref}"`, `"${clean}?${wanted}"`);
    stamped += 1;
  } else {
    assert(false, `${clean} has cache key "?${query}" but needs "?${wanted}" (run with --stamp)`);
  }
}
if (stamped > 0) fs.writeFileSync(htmlPath, html);

for (const id of [
  "heroTitle",
  "syncChip",
  "syncLabel",
  "syncValue",
  "tickerTrack",
  "statementsGrid",
  "stmtFilters",
  "stmtSortButton",
  "forensicFindings",
  "forensicCmd",
  "forensicReceipts",
  "scoreRows",
  "filters",
  "searchInput",
  "sortButton",
  "updateFeed",
  "lightbox"
]) {
  assert(html.includes(`id="${id}"`), `index.html missing #${id}`);
}

const visibleText = html
  .replace(/<script[\s\S]*?<\/script>/g, " ")
  .replace(/<aside class="mitnc-access-notice"[\s\S]*?<\/aside>/g, " ")
  .replace(/<[^>]+>/g, " ");
for (const claim of [/\bdaily\b/i, /\bhourly\b/i, /once a day/i, /every day/i, /\b\d{1,2}:\d{2}\b/]) {
  assert(!claim.test(visibleText), `index.html makes a cadence claim matching ${claim}`);
}

if (errors.length > 0) {
  console.error(errors.map((e) => `- ${e}`).join("\n"));
  process.exit(1);
}

console.log(
  `Anthropic Watch validation passed: ${data.events.length} timeline records, ${data.statements.length} public statements (${screenshotCount} with screenshots), ${data.scorecard.length} scorecard rows, ${localRefs.length} local assets, verified ${data.verifiedAt}.`
);
