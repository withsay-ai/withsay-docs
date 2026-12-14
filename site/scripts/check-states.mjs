// Runtime states of the interactive components, in a real browser, on the built site (review page 21).
// No dependency: Node 22+ speaks the Chrome DevTools Protocol over its own WebSocket. CHROME names the browser.
//   DOCS_BASE_PATH=/docs pnpm build && pnpm run check:states
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../out/', import.meta.url));
const base = process.env.DOCS_BASE_PATH ?? '/docs';
const chromePath =
  process.env.CHROME ??
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

let server, chrome, profile, socket, origin;
let nextId = 0;
const waiting = new Map();
const errors = [];

function send(method, params = {}) {
  // a browser that died would otherwise leave this call, and the run, waiting for ever
  if (socket?.readyState !== WebSocket.OPEN) return Promise.reject(new Error('the browser connection is closed'));
  const id = ++nextId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
}

async function run(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
  assert.ok(!exceptionDetails, `${expression}: ${exceptionDetails?.exception?.description}`);
  return result.value;
}

async function until(expression, what) {
  for (let i = 0; i < 100; i++) {
    if (await run(expression)) return;
    await sleep(100);
  }
  assert.fail(`timed out: ${what}`);
}

async function open(path, ready) {
  await send('Page.navigate', { url: `${origin}${base}${path}` });
  await until(`location.href.includes(${JSON.stringify(path)}) && document.readyState === 'complete'`, path);
  if (ready) await until(ready, `${path} is interactive`);
}

before(async () => {
  assert.ok(existsSync(join(out, 'index.html')), 'build the site first');
  server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (base && path.startsWith(base)) path = path.slice(base.length);
    let file = join(out, normalize(path));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(out) || !existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${server.address().port}`;

  profile = mkdtempSync(join(tmpdir(), 'check-states-'));
  const flags = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run'];
  if (process.env.CI) flags.push('--no-sandbox'); // only this build's own pages are loaded
  chrome = spawn(chromePath, [...flags, 'about:blank'], { stdio: 'ignore' });
  chrome.on('error', () => {}); // a browser that is not there is reported by the assert below
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  assert.ok(existsSync(portFile), `the browser did not start: ${chromePath}`);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = fail;
  });
  socket.onclose = () => {
    for (const { reject } of waiting.values()) reject(new Error('the browser connection closed'));
    waiting.clear();
  };
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
    const w = waiting.get(m.id);
    if (!w) return;
    waiting.delete(m.id);
    if (m.error) w.reject(new Error(m.error.message));
    else w.resolve(m.result);
  };
  await send('Page.enable');
  await send('Runtime.enable');
});

after(async () => {
  socket?.close();
  // only a browser that started and still runs will ever emit `exit`
  if (chrome?.pid && chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((done) => chrome.once('exit', done));
    chrome.kill();
    await exited;
  }
  server?.close();
  if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
});

const FILTERS_READY = `!!document.querySelector('.wx-filters:not([hidden])')`;
const cards = `[...document.querySelectorAll('.wx-cards > li')]`;
const shown = `${cards}.filter((li) => !li.hidden).length`;
const count = `document.querySelector('.wx-filters .wx-count').textContent.trim()`;
const chip = `document.querySelector('[role=group][aria-label=language] button')`;

test('example filters: chips, count, search and the address', async () => {
  await open('/examples/', FILTERS_READY);
  const total = await run(`${cards}.length`);
  assert.ok(total > 1);
  assert.equal(await run(count), `${total} of ${total} examples`);

  await run(`${chip}.click()`);
  await until(`${chip}.getAttribute('aria-pressed') === 'true'`, 'chip pressed');
  const some = await run(shown);
  assert.ok(some > 0 && some < total, `${some} of ${total}`);
  assert.equal(await run(count), `${some} of ${total} examples`);
  assert.match(await run('location.search'), /^\?language=/);

  await run(`${chip}.click()`);
  await until(`${shown} === ${total}`, 'chip released');
  assert.equal(await run('location.search'), '');

  await run(`{ const i = document.querySelector('.wx-search input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'no-such-example');
    i.dispatchEvent(new Event('input', { bubbles: true })); }`);
  await until(`${shown} === 0`, 'empty search result');
  assert.equal(await run(count), `0 of ${total} examples`);
});

test('example filters: a shared address restores the filter', async () => {
  await open('/examples/?language=python', FILTERS_READY);
  await until(`!!document.querySelector('[aria-label=language] button[aria-pressed=true]')`, 'restored chip');
  assert.ok((await run(shown)) < (await run(`${cards}.length`)));
});

const bar = (name) => `[...document.querySelectorAll('.wx-replay .wx-bar button')].find((b) => b.textContent === '${name}')`;
const step = `document.querySelector('.wx-replay .wx-bar .wx-count').textContent.trim()`;
const key = (selector, k) =>
  `document.querySelector('${selector}').dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true }))`;

test('replay: previous, next, arrow keys, a chosen step and play', async () => {
  await open('/examples/langchain-typescript/', `!!document.querySelector('.wx-replay .wx-bar:not([hidden])')`);
  const last = await run(`document.querySelectorAll('.wx-steps button').length`);
  assert.ok(last > 2);
  assert.equal(await run(step), `step 1 of ${last}`);
  assert.ok(await run(`${bar('Prev')}.disabled`));

  await run(`${bar('Next')}.click()`);
  await until(`${step} === 'step 2 of ${last}'`, 'next');
  assert.ok(!(await run(`${bar('Prev')}.disabled`)));
  await run(key('.wx-replay', 'ArrowRight'));
  await until(`${step} === 'step 3 of ${last}'`, 'arrow right');
  await run(key('.wx-replay', 'ArrowLeft'));
  await until(`${step} === 'step 2 of ${last}'`, 'arrow left');

  await run(`[...document.querySelectorAll('.wx-steps button')].at(-1).click()`);
  await until(`${step} === 'step ${last} of ${last}'`, 'last step');
  assert.ok(await run(`${bar('Next')}.disabled`));
  assert.equal(await run(`document.querySelectorAll('.wx-steps button[aria-current=step]').length`), 1);

  await run(`${bar('Play')}.click()`); // from the last step, play starts over
  await until(`${step} === 'step 1 of ${last}' && !!${bar('Pause')}`, 'playing from the start');
  await run(`${bar('Pause')}.click()`);
  await until(`!!${bar('Play')}`, 'paused');
});

const stepper = `document.querySelector('.wx-stepper')`;
const open_ = `[...${stepper}.querySelectorAll(':scope > .wx-panel')].map((p) => !p.hidden).join()`;

test('step-through: one panel at a time, by button, tab and arrow key', async () => {
  await open('/tour/', `!!document.querySelector('.wx-stepper .wx-tabs:not([hidden])')`);
  const n = await run(`${stepper}.querySelectorAll(':scope > .wx-panel').length`);
  const only = (i) => Array.from({ length: n }, (_, j) => j === i).join();
  assert.ok(n > 1);
  assert.equal(await run(open_), only(0));
  await run(`[...${stepper}.querySelectorAll(':scope > .wx-bar button')].find((b) => b.textContent === 'Next').click()`);
  await until(`${open_} === '${only(1)}'`, 'next panel');
  await run(key('.wx-stepper', 'ArrowLeft'));
  await until(`${open_} === '${only(0)}'`, 'arrow left');
  await run(`[...${stepper}.querySelectorAll(':scope > .wx-tabs button')].at(-1).click()`);
  await until(`${open_} === '${only(n - 1)}'`, 'last tab');
});

test('without script every card and panel is there and the controls are hidden', async () => {
  await send('Emulation.setScriptExecutionDisabled', { value: true });
  try {
    await open('/examples/');
    assert.equal(await run(shown), await run(`${cards}.length`));
    assert.ok(await run(`document.querySelector('.wx-filters').hidden`));
    await open('/tour/');
    assert.ok(await run(`[...document.querySelectorAll('.wx-stepper > .wx-panel')].every((p) => !p.hidden)`));
    assert.ok(await run(`[...document.querySelectorAll('.wx-stepper .wx-tabs')].every((t) => t.hidden)`));
  } finally {
    await send('Emulation.setScriptExecutionDisabled', { value: false });
  }
});

test('no page threw', () => assert.deepEqual(errors, []));
