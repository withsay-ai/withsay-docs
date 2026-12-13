// Checks the exported site, after `next build`:  node scripts/check-links.mjs [out-dir]
//  - every local href and #fragment resolves, at whatever base path the build used
//  - every heading id listed in anchors.json (the build of bce6703) still exists
//  - no page makes a universal promise
//  - guides carry `capability`, `tested` and `evidence` frontmatter (warns for now)
//  - the text of the three start pages is in the HTML without scripts
// `--write-anchors` records the heading ids of out-dir into anchors.json instead of checking.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const writeAnchors = args.includes('--write-anchors');
const out = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'out');
const site = path.resolve(import.meta.dirname, '..');
const anchorsFile = path.join(site, 'scripts', 'anchors.json');

const BANNED = ['proves every action', 'eliminates hallucinations', 'deletes all memory', 'enterprise-ready'];
const CAPABILITIES = ['observe', 'retry', 'guard', 'protected delivery', 'withdraw', 'restore'];
const EVIDENCE = ['fixture', 'live', 'mixed'];
// shortcut: missing guide frontmatter only warns; set true when every guide carries it.
const GUIDES_MUST_PASS = false;
const START_PAGES = ['index', 'quick-start', 'first-receipt'];

if (!fs.existsSync(path.join(out, 'index.html'))) {
  console.error(`check-links: ${out} has no index.html; run \`pnpm build\` first`);
  process.exit(1);
}

const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot);/gi, (_, e) =>
    e[0] === '#'
      ? String.fromCodePoint(Number(e[1] === 'x' ? `0${e.slice(1)}` : e.slice(1)))
      : { amp: '&', lt: '<', gt: '>', quot: '"' }[e.toLowerCase()],
  );
// Markup a reader gets without scripts.
const still = (html) => html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, '');
const text = (html) => decode(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ');
const attrs = (html, re) => [...html.matchAll(re)].map((m) => decode(m[1]));

/** `href` on the page at `route` -> { file, hash } inside out/, null when external, { outside } when it leaves the base. */
function target(href, route, base) {
  const url = new URL(href, `http://site.invalid${base}/${route}`);
  if (url.host !== 'site.invalid') return null;
  const p = decodeURIComponent(url.pathname);
  if (p !== base && !p.startsWith(`${base}/`)) return { outside: p };
  return { file: p.slice(base.length + 1), hash: decodeURIComponent(url.hash.slice(1)) };
}
assert.deepEqual(target('#a', 'x/', '/docs'), { file: 'x/', hash: 'a' });
assert.deepEqual(target('/docs/y/#b', 'x/', '/docs'), { file: 'y/', hash: 'b' });
assert.deepEqual(target('/y', 'x/', '/docs'), { outside: '/y' });
assert.equal(target('https://github.com/x', '', ''), null);

const files = fs.readdirSync(out, { recursive: true }).map((f) => f.split(path.sep).join('/'));
const exists = new Set(files.filter((f) => fs.statSync(path.join(out, f)).isFile()));
const pages = new Map(
  [...exists].filter((f) => f.endsWith('.html')).map((f) => [f, still(fs.readFileSync(path.join(out, f), 'utf8'))]),
);
const routeOf = (file) => file.replace(/index\.html$/, '');
// `toc-title` is the layout's own heading, not the page's.
const headingIds = (html) => attrs(html, /<h[1-6]\b[^>]*?\sid="([^"]*)"/g).filter((id) => id !== 'toc-title');

if (writeAnchors) {
  const rows = [...pages]
    .map(([f, html]) => [routeOf(f), headingIds(html)])
    .filter(([route, ids]) => ids.length && !/^(404|_not-found)/.test(route))
    .sort(([a], [b]) => a.localeCompare(b));
  const body = rows.map(([r, ids]) => `${JSON.stringify(r)}: ${JSON.stringify(ids)}`).join(',\n');
  fs.writeFileSync(anchorsFile, `{\n${body}\n}\n`);
  console.log(`check-links: recorded heading ids of ${rows.length} pages`);
  process.exit(0);
}

const fail = [];
const warn = [];

// The base path the build used, read from its own asset URLs.
const base = /(?:src|href)="([^"]*)\/_next\//.exec(fs.readFileSync(path.join(out, 'index.html'), 'utf8'))?.[1] ?? '';
// The website is published one level above the docs, so its root is the one local link allowed to leave the base.
const website = `${base.replace(/\/docs$/, '')}/`;

const ids = new Map();
const idsOf = (file) => {
  if (!ids.has(file)) ids.set(file, new Set(attrs(pages.get(file), /<[a-z][^>]*?\sid="([^"]*)"/g)));
  return ids.get(file);
};
let links = 0;
for (const [page, html] of pages) {
  for (const href of attrs(html, /<(?:a|area|link)\b[^>]*?\shref="([^"]*)"/g)) {
    if (/^(?!https?:)[a-z][a-z0-9+.-]*:/i.test(href)) continue;
    const t = target(href, routeOf(page), base);
    if (!t) continue;
    links += 1;
    if (t.outside) {
      if (t.outside !== website) fail.push(`${page}: ${href} is outside the base path ${base}`);
      continue;
    }
    const dir = t.file.replace(/\/$/, '');
    const hit = [t.file, path.posix.join(dir, 'index.html'), `${dir}.html`].find((f) => exists.has(f));
    if (!hit) fail.push(`${page}: ${href} does not resolve`);
    else if (t.hash && pages.has(hit) && !idsOf(hit).has(t.hash)) fail.push(`${page}: ${href} has no such fragment`);
  }
  const words = text(html).toLowerCase();
  for (const p of BANNED) if (words.includes(p)) fail.push(`${page}: says "${p}"`);
}
if (!links) fail.push('no local link was found to check');

for (const [route, wanted] of Object.entries(JSON.parse(fs.readFileSync(anchorsFile, 'utf8')))) {
  const html = pages.get(route.endsWith('.html') ? route : `${route}index.html`);
  if (html === undefined) {
    fail.push(`/${route} existed in the recorded build and is gone`);
    continue;
  }
  const have = new Set(headingIds(html));
  for (const id of wanted) if (!have.has(id)) fail.push(`/${route}#${id} existed in the recorded build and is gone`);
}

const content = path.join(site, 'content', 'docs');
for (const dir of ['frameworks', 'memory', 'guides']) {
  for (const name of fs.readdirSync(path.join(content, dir))) {
    if (!name.endsWith('.mdx') || name === 'index.mdx') continue; // index pages choose a guide; they are not one
    const front = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(path.join(content, dir, name), 'utf8'))?.[1] ?? '';
    const value = (key) => new RegExp(`^${key}:[ \\t]*["']?(.*?)["']?[ \\t]*$`, 'm').exec(front)?.[1] ?? '';
    const bad = [];
    if (!CAPABILITIES.includes(value('capability'))) bad.push('capability');
    if (!value('tested') && !/^tested:\s*\n[ \t]+\S/m.test(front)) bad.push('tested');
    if (!EVIDENCE.includes(value('evidence'))) bad.push('evidence');
    if (bad.length) (GUIDES_MUST_PASS ? fail : warn).push(`${dir}/${name}: frontmatter lacks ${bad.join(', ')}`);
  }
}

for (const name of START_PAGES) {
  const file = name === 'index' ? 'index.html' : `${name}/index.html`;
  const article = /<article\b[\s\S]*<\/article>/.exec(pages.get(file) ?? '')?.[0];
  if (!article) {
    fail.push(`${file}: no article in the HTML without scripts`);
    continue;
  }
  const shown = text(article);
  const source = fs.readFileSync(path.join(content, `${name}.mdx`), 'utf8').replace(/^```[\s\S]*?^```/gm, '');
  for (const [, heading] of source.matchAll(/^##+ (.+)$/gm)) {
    const plain = heading.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').trim();
    if (!shown.includes(plain)) fail.push(`${file}: "${plain}" is not in the HTML without scripts`);
  }
}

for (const w of warn) console.warn(`WARN ${w}`);
console.log(`check-links: ${pages.size} pages, ${links} local links, base "${base || '/'}"`);
if (fail.length) {
  for (const f of new Set(fail)) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log('check-links: ok');
