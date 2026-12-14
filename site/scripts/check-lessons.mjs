// Checks the lesson fixture:  node scripts/check-lessons.mjs
//  - every entry fits data/lessons.schema.json, a copy of the lesson catalog's schema
//  - every example an entry names has a recording
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const data = path.resolve(import.meta.dirname, '..', 'data');
const read = (file) => JSON.parse(fs.readFileSync(path.join(data, file), 'utf8'));
const schema = read('lessons.schema.json');
const recorded = new Set(read('recordings/index.json').map((r) => r.example));

// The keywords the schema uses. Any other one is refused, so a newer copy is never half checked.
const KEYWORDS = new Set(
  '$schema title description type enum pattern minLength minimum items required properties additionalProperties'.split(' '),
);
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

function check(rule, v, at) {
  for (const k of Object.keys(rule)) if (!KEYWORDS.has(k)) throw new Error(`check-lessons: schema keyword ${k} is not checked`);
  const types = [rule.type ?? []].flat();
  if (types.length && !types.includes(kind(v))) return [`${at}: is ${kind(v)}, not ${types.join(' or ')}`];
  const bad = [];
  if (rule.enum && !rule.enum.includes(v)) bad.push(`${at}: ${JSON.stringify(v)} is not one of ${rule.enum.join(', ')}`);
  if (typeof v === 'string') {
    if (rule.pattern && !new RegExp(rule.pattern, 'u').test(v)) bad.push(`${at}: ${JSON.stringify(v)} does not match ${rule.pattern}`);
    if (v.length < (rule.minLength ?? 0)) bad.push(`${at}: is too short`);
  }
  if (v < rule.minimum) bad.push(`${at}: is under ${rule.minimum}`);
  if (kind(v) === 'array' && rule.items) v.forEach((item, i) => bad.push(...check(rule.items, item, `${at}[${i}]`)));
  if (kind(v) === 'object') {
    for (const k of rule.required ?? []) if (!Object.hasOwn(v, k)) bad.push(`${at}: lacks ${k}`);
    for (const [k, value] of Object.entries(v)) {
      const next = Object.hasOwn(rule.properties ?? {}, k) ? rule.properties[k] : rule.additionalProperties;
      if (next === false) bad.push(`${at}: has unknown field ${k}`);
      else if (typeof next === 'object') bad.push(...check(next, value, `${at}.${k}`));
    }
  }
  return bad;
}

function problems(entries) {
  const bad = check(schema, entries, 'fixture');
  if (Array.isArray(entries))
    for (const e of entries)
      if (typeof e?.example === 'string' && !recorded.has(e.example)) bad.push(`${e.id}: example ${e.example} has no recording`);
  return bad;
}

const entries = read('lessons.fixture.json');
const one = entries[0];
assert.deepEqual(problems([{ ...one, example: 'no-such-example' }]), [`${one.id}: example no-such-example has no recording`]);
for (const broken of [{ code: 'Z01' }, { duration_min: 0 }, { surprise: 1 }, { source: [{ repo: 'docs', path: '../x' }] }, { title: undefined }])
  assert.equal(problems([JSON.parse(JSON.stringify({ ...one, ...broken }))]).length, 1, JSON.stringify(broken));

const fail = problems(entries);
if (fail.length) {
  for (const f of fail) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(`check-lessons: ok (${entries.length} entries)`);
