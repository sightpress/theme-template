// Lighthouse on the theme's preview page (core H-2.7): the static preview that `vendor/bin/sightpress-theme
// theme:preview` builds is served compressed, as a site's web server sends it, and Lighthouse runs three times on its
// mobile and three times on its desktop settings. The median run of each must score at least 95 for performance, 100
// for accessibility and SEO and 95 for best practices, show the main content within 2.5 s, move the layout less
// than 0.1 and block the page for under 200 ms (Total Blocking Time, the lab stand-in for INP).
//
//   vendor/bin/sightpress-theme theme:preview . --out=build/theme-preview
//   npm install --no-save playwright@1 lighthouse@13 && npx playwright install chromium
//   node tools/lighthouse.mjs build/theme-preview
//
// The median reports (JSON and HTML) and summary.md go to build/lighthouse/. It never runs in a site: it is tooling
// for the theme's own checks, like the tests.
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { computeMedianRun } from 'lighthouse/core/lib/median-run.js';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const folder = resolve(process.argv[2] ?? 'build/theme-preview');
const out = resolve(process.argv[3] ?? 'build/lighthouse');
const RUNS = 3;
const SCORES = { performance: 95, accessibility: 100, 'best-practices': 95, seo: 100 };
const METRICS = { 'largest-contentful-paint': 2500, 'cumulative-layout-shift': 0.1, 'total-blocking-time': 200 };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.vtt': 'text/vtt',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf',
};

// A static server for the preview folder that compresses text, as a site's web server does.
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(folder, path);
  try {
    // Read straight away rather than checking first, so the file can't change in between; a folder gives its index.
    let body;
    try {
      body = readFileSync(file);
    } catch (error) {
      if (error.code !== 'EISDIR') {
        throw error;
      }
      file = join(file, 'index.html');
      body = readFileSync(file);
    }
    const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (/^(text\/|application\/json|image\/svg)/.test(type) && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')) {
      body = gzipSync(body);
      headers['Content-Encoding'] = 'gzip';
      headers.Vary = 'Accept-Encoding';
    }
    response.writeHead(200, headers).end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const url = `http://127.0.0.1:${server.address().port}/`;

const port = 9460;
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
const failures = [];
const rows = [];
mkdirSync(out, { recursive: true });
try {
  for (const screen of ['mobile', 'desktop']) {
    const runs = [];
    for (let run = 0; run < RUNS; ++run) {
      const flags = { port, logLevel: 'error', output: ['json', 'html'] };
      runs.push(screen === 'desktop' ? await lighthouse(url, flags, desktopConfig) : await lighthouse(url, flags));
    }
    const median = computeMedianRun(runs.map((run) => run.lhr));
    const chosen = runs.find((run) => run.lhr === median) ?? runs[0];
    writeFileSync(join(out, `${screen}.json`), chosen.report[0]);
    writeFileSync(join(out, `${screen}.html`), chosen.report[1]);

    const row = { screen };
    for (const [category, least] of Object.entries(SCORES)) {
      row[category] = Math.round((median.categories[category]?.score ?? 0) * 100);
      if (row[category] < least) {
        failures.push(`${screen}: ${category} ${row[category]}, at least ${least}`);
      }
    }
    for (const [audit, most] of Object.entries(METRICS)) {
      const value = median.audits[audit]?.numericValue ?? Infinity;
      row[audit] = Math.round(value * 1000) / 1000;
      if (value >= most) {
        failures.push(`${screen}: ${audit} ${row[audit]}, under ${most}`);
      }
    }
    rows.push(row);
  }
} finally {
  await browser.close();
  server.close();
}

const columns = Object.keys(rows[0] ?? {});
const table = [`| ${columns.join(' | ')} |`, `|${columns.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${columns.map((column) => row[column]).join(' | ')} |`)];
writeFileSync(join(out, 'summary.md'), table.join('\n') + '\n');
console.log(table.join('\n'));
if (failures.length > 0) {
  console.error(`\nThe preview page is over its Lighthouse budgets:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\nThe preview page is within its Lighthouse budgets.');
