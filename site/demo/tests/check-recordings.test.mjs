// scripts/check-recordings.mjs: the result does not depend on who runs it, and it still refuses private text in a pack.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const recordings = path.join(site, 'data', 'recordings');
// os.userInfo() reads the password database, not USER, so the account name is replaced inside the child process
const AS_USER = 'data:text/javascript,import os from "node:os"; import { syncBuiltinESMExports } from "node:module"; os.userInfo = () => ({ username: process.env.USER }); syncBuiltinESMExports();';

const check = (user, env = {}, dir = recordings) =>
  spawnSync(process.execPath, ['--import', AS_USER, path.join(site, 'scripts', 'check-recordings.mjs'), dir], {
    encoding: 'utf8',
    env: { ...process.env, USER: user, LOGNAME: user, ...env },
  });

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

// name -> bytes, for the stored and deflated entries of the recorded pack
function unzip(buf) {
  let end = buf.length - 22;
  while (buf.readUInt32LE(end) !== 0x06054b50) end--;
  const files = new Map();
  let at = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), local = buf.readUInt32LE(at + 42);
    const nameLen = buf.readUInt16LE(at + 28), skip = buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    files.set(buf.toString('utf8', at + 46, at + 46 + nameLen), method === 8 ? zlib.inflateRawSync(raw) : raw);
    at += 46 + nameLen + skip;
  }
  return files;
}

// a zip with stored entries, which is all the checker needs
function zip(files) {
  const locals = [], central = [];
  let offset = 0;
  for (const [name, body] of files) {
    const n = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(body.length, 22);
    local.writeUInt16LE(n.length, 26);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt32LE(body.length, 20);
    dir.writeUInt32LE(body.length, 24);
    dir.writeUInt16LE(n.length, 28);
    dir.writeUInt32LE(offset, 42);
    locals.push(local, n, body);
    central.push(dir, n);
    offset += 30 + n.length + body.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(Buffer.concat(central).length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...central, end]);
}

// copies of the recordings and public/, with `line` appended to one pack file and every hash brought up to date
function seeded(t, file, line) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'withsay-rec-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.cpSync(recordings, path.join(tmp, 'recordings'), { recursive: true });
  fs.cpSync(path.join(site, 'public'), path.join(tmp, 'public'), { recursive: true });
  const recFile = path.join(tmp, 'recordings', 'source-withdrawal-python.json');
  const rec = JSON.parse(fs.readFileSync(recFile, 'utf8'));
  const art = rec.artifacts.find((a) => a.kind === 'pack');
  const packFile = path.join(tmp, 'public', art.path);
  const files = unzip(fs.readFileSync(packFile));
  assert.ok(files.has(file), `the pack holds ${file}`);
  files.set(file, Buffer.concat([files.get(file), Buffer.from(`\n${line}\n`)]));
  files.set('SHA256SUMS', Buffer.from([...files].filter(([n]) => n !== 'SHA256SUMS' && !n.endsWith('/')).map(([n, b]) => `${sha256(b)}  ${n}\n`).join('')));
  const data = zip(files);
  fs.writeFileSync(packFile, data);
  Object.assign(art, { bytes: data.length, sha256: sha256(data) });
  fs.writeFileSync(recFile, JSON.stringify(rec));
  return { dir: path.join(tmp, 'recordings'), env: { PUBLIC_DIR: path.join(tmp, 'public') } };
}

test('the real recordings are clean for generic user names', () => {
  for (const user of ['agent', 'user', 'test']) {
    const r = check(user);
    assert.equal(r.status, 0, `${user}: ${r.stderr}`);
  }
});

const SEEDS = [
  ['a home path', 'README.txt', 'see /home/agent/notes.txt', 'an absolute path'],
  ['a Windows profile path', 'README.txt', 'see C:\\Users\\agent\\notes.txt', 'an absolute path'],
  ['an email', 'README.txt', 'ask agent@example.org', 'an email'],
  ['an author field holding an email', 'bundle-source/receipts.jsonl', '{"author":"A Person <person@example.org>"}', 'an email'],
];
for (const [what, file, line, why] of SEEDS) {
  test(`a pack holding ${what} fails`, (t) => {
    const s = seeded(t, file, line);
    const r = check('agent', s.env, s.dir);
    assert.equal(r.status, 1, r.stdout);
    const fails = r.stderr.split('\n').filter((l) => l.startsWith('FAIL'));
    assert.ok(fails.length === 1 && fails[0].includes(`pack file ${file} holds ${why}`), r.stderr);
  });
}
