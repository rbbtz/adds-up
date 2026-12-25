import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { check, readCsv } from '../src/checks.js';

const read = (p) => readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8');
const good = { kind: 'standard', total: 1000, approved: 900, approved_pct: '90.00', denied: 100, denied_pct: '10.00', appeals: 20, overturned: 5, upheld: 15, overturned_pct: '25.00', mean: '1.4', mean_unit: 'days', median: '20', median_unit: 'hours' };
const ids = (o) => check({ ...good, ...o }).found.map((x) => x.id);
const rows = readCsv(read('filings.csv'));

test('a clean report passes', () => assert.deepEqual(ids({}), []));
test('an average below half the middle is impossible', () => {
  assert.deepEqual(ids({ mean: '1', median: '4.2', median_unit: 'days' }), ['time']);
  assert.ok(!ids({ mean: '1', median: '4', median_unit: 'days' }).includes('time')); // 1.99 cut to 1 and 3.5 rounded to 4 can both be true.
  assert.ok(ids({ mean: '3', mean_unit: 'hours', median: '1', median_unit: 'days' }).includes('time'));
});
test('the bound holds for any list of waits', () => {
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 4000; k++) {
    const w = Array.from({ length: 1 + Math.floor(rnd() * 9) }, () => rnd() ** 4 * 30).sort((a, b) => a - b), n = w.length, median = n % 2 ? w[(n - 1) / 2] : (w[n / 2 - 1] + w[n / 2]) / 2, mean = w.reduce((a, b) => a + b) / n;
    for (const m of [mean.toFixed(1), String(Math.floor(mean)), String(Math.round(mean))]) assert.ok(!ids({ mean: m, median: median.toFixed(1), median_unit: 'days' }).includes('time'), `${w}`);
  }
});
test('finds a share that does not match, and allows rounding', () => {
  assert.ok(ids({ approved_pct: '91.00' }).includes('share'));
  assert.deepEqual(ids({ total: 3, approved: 2, denied: 1, approved_pct: '66.6', denied_pct: '33.3', appeals: 1, overturned: 1, upheld: 0, overturned_pct: '100' }), []);
});
test('finds sums that fail', () => {
  assert.ok(ids({ denied: 90, denied_pct: '9.00' }).includes('sum'));
  assert.ok(ids({ total: null, approved: null, denied: null, denied_pct: '12.00', appeals: null, overturned: null, upheld: null }).includes('sum'));
  assert.ok(ids({ appeals: 200, overturned: 50, upheld: 150 }).includes('appeals'));
  assert.ok(ids({ upheld: 10 }).includes('ended'));
});
test('finds zero, no unit and gaps', () => {
  assert.ok(ids({ median: '0', median_unit: 'days' }).includes('zero'));
  assert.ok(ids({ mean_unit: '' }).includes('unit'));
  assert.ok(ids({ overturned_pct: null }).includes('missing'));
  assert.ok(!ids({ kind: 'expedited', overturned_pct: null }).includes('missing'));
  assert.ok(!ids({ appeals: 0, overturned: 0, upheld: 0, overturned_pct: null }).includes('missing'));
});
test('the data matches the figures on the page', () => {
  const zero = rows.filter((r) => check(r).found.some((x) => x.id === 'zero')).length, broken = rows.filter((r) => check(r).grade === 'broken');
  assert.deepEqual([rows.length, zero, new Set(rows.map((r) => r.payer + r.plan)).size], [329, 162, 167]);
  assert.deepEqual(broken.map((r) => r.plan), ['H0543', 'State program']);
  assert.equal(new Set(rows.map((r) => `${r.payer} ${r.plan} ${r.kind}`)).size, rows.length);
});
test('SQL and JavaScript count the same zeros', () => {
  for (const s of JSON.parse(read('summary.json'))) assert.equal(rows.filter((r) => r.payer === s.payer && Number(r.median) === 0).length, s.zero_median);
});
