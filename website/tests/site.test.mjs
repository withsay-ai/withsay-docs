// Structural checks of website/index.html. Run: node --test website/tests/site.test.mjs
// It reads the file as text: no browser, so nothing here says how the page looks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, '');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const REVISION = 'ddb6a9a';

const text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

// The whole element that starts at index i, counting nested elements of the same name.
function element(i) {
  const tag = /^<([a-z0-9]+)/.exec(markup.slice(i))[1];
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  re.lastIndex = i;
  for (let depth = 0, m; (m = re.exec(markup));) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (!depth) return markup.slice(i, re.lastIndex);
  }
  throw new Error(`unclosed <${tag}>`);
}
const at = (id) => {
  const i = markup.search(new RegExp(`<[a-z0-9]+\\b[^>]*\\sid="${id}"`));
  assert.ok(i >= 0, `no element with id="${id}"`);
  return i;
};
const byId = (id) => element(at(id));
const has = (haystack, ...needles) => {
  for (const n of needles) assert.ok(haystack.includes(n), `missing ${JSON.stringify(n)} in: ${haystack.slice(0, 300)}`);
};
const links = [...markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
  href: /href="([^"]*)"/.exec(m[1])?.[1],
  label: text(m[2]),
  index: m.index,
}));

test('title, lead and preview card', () => {
  const title = 'Withsay | Verify AI agent actions with tool evidence';
  has(html, `<title>${title}</title>`, `<meta property="og:title" content="${title}">`, '<meta name="twitter:card"');
  has(text(markup), 'Compare what an agent says with what its tools, files and repositories show. Inspect the evidence, correct a false claim and decide which confirmations your users can see.');
  const card = /<meta property="og:description" content="([^"]*)">/.exec(html)?.[1] ?? '';
  has(card, 'Simulation', REVISION, 'A-17', 'pending', 'We could not confirm the requested change.');
});

test('the two buttons, the GitHub link, and the star request after the demonstration', () => {
  const button = (label) => links.find((l) => l.label === label);
  assert.equal(button('Try a failed action')?.href, '#demo');
  assert.equal(button('Choose your framework')?.href, './docs/frameworks/');
  const header = element(markup.search(/<header\b/));
  has(header, 'href="https://github.com/withsay-ai/withsay">GitHub</a>');
  const demoEnd = at('frame-build') + byId('frame-build').length;
  assert.ok(markup.search(/\bStar\b/) > demoEnd, 'a star request comes before the end of the demonstration');
});

test('the order of the page', () => {
  const order = ['demo', 'frameworks', 'memory', 'evidence', 'limits', 'contribute'].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('four frames with labels, stable ids and a button for each', () => {
  const frames = { predict: '1 · Predict', inspect: '2 · Inspect', change: '3 · Change', build: '4 · Build' };
  const demo = byId('demo');
  for (const [name, label] of Object.entries(frames)) {
    has(text(byId(`frame-${name}`)), label);
    assert.match(demo, new RegExp(`<button\\b[^>]*aria-controls="frame-${name}"`));
  }
});

test('the demonstration says what the runs showed', () => {
  const predict = text(byId('frame-predict'));
  has(predict, 'I cancelled order A-17.', '{"status":"pending"}', 'Confirm', 'Wait', 'Investigate');
  has(text(byId('frame-inspect')), 'A-17', '{"status":"pending"}', 'stopped the success message', 'Unverifiable', 'E1',
    'pending_in_body', 'We could not confirm the requested change.');
  has(text(byId('case-cancelled')), 'Verified', 'E3', 'deliver', 'Cancelled A-17');
  has(text(byId('case-wrong-id')), 'A-170', 'did not run', 'Unverifiable', 'E0', 'target_mismatch', 'hold',
    'We could not confirm the requested change.');
  has(text(byId('case-no-report')), 'No verdict', 'claim_target_mismatch, no_report', 'hold', 'We could not confirm the requested change.');
  has(text(byId('frame-build')), 'run_protected', 'runProtected', 'openai-agents 0.27.0', '@openai/agents 0.23.2',
    'tests/openai_agents/test_protected.py', 'Hosted tools');
  assert.ok(!byId('demo').includes('Contradicted'), 'no run in the demonstration ended CONTRADICTED');
});

// design/frameworks.md §12 and design/review-response.md WP18 require these of the site.
test('the limits earlier designs require are still stated', () => {
  const frameworks = text(byId('frameworks'));
  has(frameworks, 'structured claims with its own tool calls', 'no credentials', 'no model', 'only read', 'after a tool error',
    'fewer were fetched', 'Check a Git claim', 'Evaluate a restricted workflow', 'Inspect a bundle', 'scripted, offline');
  has(text(byId('limits')), 'not an observation of the world', 'never struck', 'partial', 'not who approved',
    'does not confirm who signed');
  has(byId('limits'), './docs/limitations/#what-the-december-2026-review-covered-and-did-not');
  has(text(byId('evidence')), 'at most E2', 'No probe produces E4');
});

test('every sample is labelled a simulation with the tested revision', () => {
  const samples = [...markup.matchAll(/<[a-z0-9]+\b[^>]*\sdata-sample\b/g)].map((m) => element(m.index));
  assert.ok(samples.length >= 6, `${samples.length} samples`);
  for (const s of samples) has(text(s).toLowerCase(), 'simulation', REVISION);
  // Nothing that looks like a result sits outside a sample.
  let rest = markup;
  for (const s of samples) rest = rest.replace(s, '');
  assert.doesNotMatch(rest, /class="stamp|class="rc\b|<pre\b/);
});

test('every verdict is a word, not only a colour', () => {
  const stamps = [...markup.matchAll(/<span class="stamp [a-z]">([^<]*)<\/span>/g)].map((m) => m[1]);
  assert.equal(stamps.length, (markup.match(/class="stamp\b/g) ?? []).length);
  assert.ok(stamps.length >= 4);
  for (const word of stamps) assert.match(word, /^(Verified|Unverifiable|No verdict)$/);
});

test('text for no-script and screen readers', () => {
  const noscript = [...markup.matchAll(/<noscript>([\s\S]*?)<\/noscript>/g)].map((m) => text(m[1])).join(' ');
  has(noscript, 'all four steps', 'pending', 'wrong ID', 'missing report');
  has(text(byId('demo-summary')), 'pending', 'cancelled', 'wrong ID', 'missing report');
  assert.match(byId('demo-summary'), /class="sr"/);
  // The panels are in the markup and visible until the script hides them.
  assert.doesNotMatch(byId('demo'), /<[^>]*\shidden\b/);
});

test('reduced motion', () => {
  has(html, '@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}');
});

test('every control is a button or a link that Tab reaches', () => {
  assert.doesNotMatch(markup, /tabindex="-1"|\son[a-z]+="|role="(button|tab)"/);
  assert.doesNotMatch(script.join(''), /tabIndex/);
  for (const [tag, name] of markup.matchAll(/<([a-z0-9]+)\b[^>]*\s(aria-pressed|aria-controls|data-copy|data-th)\b[^>]*>/g)) {
    assert.ok(tag.startsWith('<button'), `${name} on ${tag}`);
  }
  for (const [tag] of markup.matchAll(/<pre\b[^>]*>/g)) has(tag, 'tabindex="0"', 'aria-label="');
});

test('ids are unique, in-page links land, and the old view links still work', () => {
  const ids = [...markup.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  for (const l of links) if (l.href.startsWith('#')) assert.ok(ids.includes(l.href.slice(1)), l.href);
  for (const [, ref] of markup.matchAll(/\s(?:aria-controls|data-copy)="([^"]*)"/g)) assert.ok(ids.includes(ref), ref);
  for (const old of ['home', 'demo', 'examples', 'product', 'study', 'receipt']) assert.ok(ids.includes(old), `#${old}`);
});

test('every docs link names a docs page and, with a fragment, one of its headings', () => {
  const docs = new URL('../site/content/docs/', root);
  for (const { href } of links.filter((l) => l.href.startsWith('./docs/'))) {
    const [path, fragment] = href.slice('./docs/'.length).split('#');
    const name = path.replace(/\/$/, '');
    const file = [`${name || 'index'}.mdx`, `${name}/index.mdx`].map((f) => fileURLToPath(new URL(f, docs))).find(existsSync);
    assert.ok(file, `no docs page for ${href}`);
    if (!fragment) continue;
    const slugs = [...readFileSync(file, 'utf8').matchAll(/^#{2,4} (.+)$/gm)]
      .map((m) => m[1].toLowerCase().replace(/[^a-z0-9 _-]/g, '').replaceAll(' ', '-'));
    assert.ok(slugs.includes(fragment), `no heading for ${href}`);
  }
});

test('no new request host, font or script file, and the script runs', () => {
  const loaded = [...html.matchAll(/<(?:link|script|img|iframe|source)\b[^>]*?\s(?:href|src)="([^"]*)"/g)].map((m) => new URL(m[1]).host);
  assert.deepEqual([...new Set(loaded)].sort(), ['fonts.googleapis.com', 'fonts.gstatic.com']);
  assert.doesNotMatch(html, /<script\b[^>]*\ssrc=|@import|url\(|\bfetch\(|XMLHttpRequest|sendBeacon/);
  assert.equal((html.match(/<link [^>]*rel="stylesheet"/g) ?? []).length, 1);
  for (const body of script) new Function(body);
  for (const [, id] of script.join('').matchAll(/getElementById\('([^']+)'\)/g)) at(id);
});
