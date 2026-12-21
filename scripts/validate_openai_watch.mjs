// Validates the OpenAI Watch tracker (openai-watch/). Run from the repo root:
//   node scripts/validate_openai_watch.mjs [path-to-openai-watch] [--stamp]
// --stamp writes each script, stylesheet and SVG's cache key (?v=) into index.html, then validates.
// Fails on: schema or ordering errors, unapproved source hosts, missing local assets, a cache key
// that does not match its file,
// a missing page element, and any cadence claim ("daily", "08:00", ...) in the page,
// because the page must show the date of the last check and nothing it cannot back.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const stamp = process.argv.includes("--stamp");
const rootArgument = process.argv.slice(2).find((argument) => !argument.startsWith("--"));
const root = path.resolve(rootArgument || path.join(scriptDir, "..", "openai-watch"));
const updatesPath = path.join(root, "src", "updates.js");
const htmlPath = path.join(root, "index.html");
const errors = [];

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(updatesPath, "utf8"), sandbox, { filename: updatesPath });

const data = sandbox.window.OPENAI_WATCH;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const allowedTypes = new Set(["release", "patch", "deprecation", "security"]);
const allowedLeads = new Set(["anthropic", "openai", "mixed", "unknown"]);
const officialHosts = new Set([
  "openai.com",
  "help.openai.com",
  "developers.openai.com",
  "status.openai.com",
  "chatgpt.com",
  "learn.chatgpt.com"
]);
// Community reports may cite public discussion and press. Add a host here only
// after reading the page it points to.
const communityHosts = new Set([
  ...officialHosts,
  "www.reddit.com",
  "reddit.com",
  "x.com",
  "news.ycombinator.com",
  "community.openai.com",
  "decrypt.co",
  "micjm.com",
  "arynews.tv",
  "futurism.com",
  "echo.ls",
  "www.techradar.com",
  "www.npr.org"
]);
// The comparison cites independent measurements and both vendors' own pages.
const comparisonHosts = new Set([
  ...officialHosts,
  "learn.chatgpt.com",
  "artificialanalysis.ai",
  "arcprize.org",
  "epoch.ai",
  "snorkel.ai",
  "ramp.com",
  "claude.com",
  "support.claude.com",
  "www.anthropic.com",
  "platform.claude.com"
]);

function assert(condition, message) {
  if (!condition) {
    errors.push(message);
  }
}

function checkLinks(links, hosts, label) {
  assert(Array.isArray(links) && links.length > 0, `${label} needs a source link`);
  for (const link of links || []) {
    assert(typeof link.label === "string" && link.label.length > 0, `${label} has a link without a label`);
    try {
      const url = new URL(link.url);
      assert(url.protocol === "https:", `${label} source must use HTTPS`);
      assert(hosts.has(url.hostname), `${label} source host ${url.hostname} is not approved`);
    } catch {
      errors.push(`${label} has an invalid source URL`);
    }
  }
}

function checkText(item, label) {
  for (const field of ["title", "summary"]) {
    assert(typeof item[field] === "string" && item[field].length > 0, `${label} needs a ${field}`);
    assert(!(item[field] || "").includes("\u2014"), `${label} ${field} contains an em dash`);
  }
  assert(Array.isArray(item.tags), `${label} tags must be an array`);
}

function checkList(list, label, hosts, extra) {
  assert(Array.isArray(list), `${label} must be an array`);
  const ids = new Set();
  let previousDate = "9999-12-31";
  for (const [index, item] of (list || []).entries()) {
    const itemLabel = `${label}[${index}]`;
    assert(typeof item.id === "string" && item.id.length > 0, `${itemLabel} needs an id`);
    assert(!ids.has(item.id), `${itemLabel} duplicates id ${item.id}`);
    ids.add(item.id);
    assert(datePattern.test(item.date || ""), `${itemLabel} has an invalid date`);
    assert(item.date <= previousDate, `${itemLabel} breaks reverse chronological order`);
    assert(item.date <= data.verifiedAt, `${itemLabel} is dated after verifiedAt`);
    previousDate = item.date;
    checkText(item, itemLabel);
    checkLinks(item.links, hosts, itemLabel);
    extra(item, itemLabel);
  }
}

assert(data && typeof data === "object", "OPENAI_WATCH must be an object");
assert(datePattern.test(data?.verifiedAt || ""), "verifiedAt must use YYYY-MM-DD");
assert((data?.verifiedAt || "") <= new Date(Date.now() + 86400000).toISOString().slice(0, 10), "verifiedAt is in the future");

checkList(data?.updates, "updates", officialHosts, (item, label) => {
  assert(allowedTypes.has(item.type), `${label} has unsupported type ${item.type}`);
  assert(typeof item.channel === "string" && item.channel.length > 0, `${label} needs a channel`);
});

checkList(data?.communityReports, "communityReports", communityHosts, (item, label) => {
  assert(typeof item.status === "string" && item.status.length > 0, `${label} needs a status`);
});

const status = data?.statusSnapshot;
assert(status && typeof status.label === "string" && status.label.length > 0, "statusSnapshot needs a label");
assert(Array.isArray(status?.uptime) && status.uptime.length > 0, "statusSnapshot needs component states");
for (const item of status?.uptime || []) {
  assert(!/%/.test(item.value), `statusSnapshot ${item.name} must be a state, not a percentage`);
}

const comparison = data?.comparison;
assert(comparison && typeof comparison === "object", "comparison must be an object");
assert(datePattern.test(comparison?.checkedAt || ""), "comparison.checkedAt must use YYYY-MM-DD");
assert(typeof comparison?.summary === "string" && comparison.summary.length > 0, "comparison needs a summary");
assert(typeof comparison?.disclosure === "string" && /Anthropic/.test(comparison.disclosure), "comparison must disclose who compiled it");
assert(comparison?.models?.anthropic && comparison?.models?.openai, "comparison needs both model names");
const leads = new Set();
for (const [index, row] of (comparison?.rows || []).entries()) {
  const label = `comparison.rows[${index}]`;
  for (const field of ["area", "metric", "anthropic", "openai"]) {
    assert(typeof row[field] === "string" && row[field].length > 0, `${label} needs ${field}`);
  }
  assert(allowedLeads.has(row.lead), `${label} has unsupported lead ${row.lead}`);
  leads.add(row.lead);
  checkLinks(row.links, comparisonHosts, label);
}
// A comparison compiled by one of the two sides must show the rows it loses.
assert(leads.has("anthropic") && leads.has("openai"), "comparison must include rows led by each company");

let html = fs.readFileSync(htmlPath, "utf8");
const localReferences = [...html.matchAll(/(?:href|src|srcset)="([^"#][^"]*)"/g)]
  .map((match) => match[1])
  .filter((reference) => !reference.startsWith("https://") && !reference.startsWith("/"));

for (const reference of localReferences) {
  const cleanReference = reference.split("?")[0];
  assert(fs.existsSync(path.join(root, cleanReference)), `Missing local asset: ${cleanReference}`);
}

// The CDN keeps scripts and stylesheets for 4 hours per URL (cache-control: max-age=14400, read
// 2026-12-06), so a changed file behind an unchanged ?v= key stays invisible to visitors. On
// 2026-12-06 a second publish in one day kept the date key and its new entry did not show.
// The key is therefore the file's content hash.
const cacheKey = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
let stamped = 0;
for (const reference of localReferences) {
  const [cleanReference, query = ""] = reference.split("?");
  const file = path.join(root, cleanReference);
  if (!/\.(js|css|svg)$/.test(cleanReference) || !fs.existsSync(file)) continue;
  const wanted = `v=${cacheKey(file)}`;
  if (query === wanted) continue;
  if (stamp) {
    html = html.replaceAll(`"${reference}"`, `"${cleanReference}?${wanted}"`);
    stamped += 1;
  } else {
    assert(false, `${cleanReference} has cache key "?${query}" but its content needs "?${wanted}": run with --stamp`);
  }
}
if (stamped > 0) fs.writeFileSync(htmlPath, html);

for (const requiredId of [
  "heroTitle",
  "syncChip",
  "syncLabel",
  "syncValue",
  "tickerTrack",
  "filters",
  "searchInput",
  "sortButton",
  "communityReports",
  "communityMore",
  "compareRows",
  "compareSummary",
  "compareDisclosure",
  "updateFeed"
]) {
  assert(html.includes(`id="${requiredId}"`), `index.html is missing #${requiredId}`);
}

// Cadence claims are banned from the page: on 2026-12-06 it still said
// "Daily agent 08:00 Helsinki" five weeks after the last check.
const visibleText = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
const metaText = [...html.matchAll(/content="([^"]*)"/g)].map((match) => match[1]).join(" ");
for (const claim of [/\bdaily\b/i, /\bhourly\b/i, /once a day/i, /every day/i, /\b\d{1,2}:\d{2}\b/, /\blive\b(?! api)/i]) {
  assert(!claim.test(visibleText + " " + metaText), `index.html makes a cadence claim matching ${claim}`);
}

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exit(1);
}

console.log(
  `OpenAI Watch validation passed: ${data.updates.length} signals, ${data.communityReports.length} community reports, ` +
  `${comparison.rows.length} comparison rows, ${localReferences.length} local assets, verified ${data.verifiedAt}.`
);
