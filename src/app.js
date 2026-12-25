import { check, readCsv } from './checks.js';
import { $, el, num, plural } from './kit.js';

const ROWS = readCsv(await (await fetch('data/filings.csv')).text()).map((r) => ({ ...r, ...check(r) }));
const SUM = await (await fetch('data/summary.json')).json();
const face = (r) => (r.grade === 'broken' ? 'broken' : r.found.some((x) => x.id === 'zero') ? 'zero' : r.grade === 'fine' ? 'fine' : 'odd');
const KIND = { standard: 'standard', expedited: 'urgent' };
const zeros = ROWS.filter((r) => face(r) === 'zero' || r.found.some((x) => x.id === 'zero')).length, plans = new Set(ROWS.map((r) => `${r.payer} ${r.plan}`)).size;
$('headline').textContent = `${zeros} of ${ROWS.length} waits are printed as zero`;
$('lede').textContent = `Before some care, a doctor has to ask the insurer. Insurers must now publish how often they say no and how long a typical answer takes. I read the 2025 reports for ${plans} plans and checked the arithmetic.`;

const val = (v, tail = '') => (v === null || v === '' ? 'Not given' : `${Number(v).toLocaleString('en-US', { maximumFractionDigits: 3 })}${tail}`);
const wait = (v, u) => (v === null ? 'Not given' : `${Number(v)} ${u ? (Number(v) === 1 ? u.slice(0, -1) : u) : ''}`.trim());
const HITS = { time: ['mean', 'median'], zero: ['median'], none: ['mean'], cut: ['mean', 'median'], unit: ['mean', 'median'], share: ['approved', 'denied'], sum: ['total', 'approved', 'denied'], appeals: ['appeals', 'denied'], ended: ['appeals', 'overturned'], missing: [] };
const faults = (found) => found.map((x, i) => el('li', {}, i ? el('h3', { text: x.name }) : null, el('p', { text: x.say })));
function detail(r) {
  const hit = new Set(r.found.flatMap((x) => HITS[x.id]));
  const cells = [['total', 'Requests', val(r.total)], ['approved', 'Approved', r.approved_pct === null ? val(r.approved) : val(r.approved_pct, '%')], ['denied', 'Denied', r.denied_pct === null ? val(r.denied) : val(r.denied_pct, '%')], ['mean', 'Average wait', wait(r.mean, r.mean_unit)], ['median', 'Middle wait', wait(r.median, r.median_unit)], ['overturned', 'Won on appeal', r.overturned_pct === null ? (Number(r.appeals ?? 1) === 0 ? 'None made' : 'Not given') : val(r.overturned_pct, '%')]];
  if (r.appeals !== null && Number(r.appeals) > 0) cells.push(['appeals', 'Appeals', val(r.appeals)]);
  $('detail').replaceChildren(
    el('div', {}, el('h2', { text: r.grade === 'fine' ? 'This one adds up' : r.found[0].name }), el('p', {}, `${r.payer}${/^[A-Z]?\d+$/.test(r.plan) ? ` plan ${r.plan}` : ''}, ${r.line}, ${KIND[r.kind]} requests, 2025. `, el('a', { href: r.url, text: 'Read the original' })), el('ul', { class: 'faults' }, ...(r.found.length ? faults(r.found) : [el('li', {}, el('p', { text: 'Every check passed. The parts match the total, and the average and the middle can both be right.' }))]))),
    el('dl', { class: 'sheet' }, ...cells.map(([k, name, v]) => el('div', { class: hit.has(k) ? 'hit' : null }, el('dt', { text: name }), el('dd', { text: v })))),
  );
}
const GROUPS = [['UnitedHealthcare'], ['Humana'], ['Aetna'], ['Centene', 'Cigna', 'Georgia Medicaid']], ORDER = ['broken', 'zero', 'odd', 'fine'];
const all = [];
$('wall').append(...GROUPS.map((names) => el('div', {}, ...names.flatMap((name) => {
  const mine = ROWS.filter((r) => r.payer === name).sort((a, b) => ORDER.indexOf(face(a)) - ORDER.indexOf(face(b)));
  const dots = el('div', { class: 'dots', role: 'group', 'aria-label': `${name} reports. Use the arrow keys to move.` }, ...mine.map((r, i) => {
    const b = el('button', { type: 'button', 'aria-pressed': 'false', tabindex: i ? '-1' : '0', 'aria-label': `${r.plan} ${KIND[r.kind]}: ${r.found[0]?.name ?? 'adds up'}` }, el('i', { class: `d ${face(r)}` }));
    b.addEventListener('click', () => pick(b, r));
    b.addEventListener('keydown', (e) => {
      const to = { ArrowRight: b.nextElementSibling, ArrowDown: b.nextElementSibling, ArrowLeft: b.previousElementSibling, ArrowUp: b.previousElementSibling }[e.key];
      if (!to) return;
      e.preventDefault(); b.tabIndex = -1; to.tabIndex = 0; to.focus(); to.click();
    });
    all.push([b, r]);
    return b;
  }));
  return [el('h2', {}, name, el('span', { text: plural(mine.length, 'report') })), dots];
}))));
function pick(b, r) { for (const [x] of all) x.setAttribute('aria-pressed', x === b); detail(r); }
pick(...all.find(([, r]) => r.found.some((x) => x.id === 'time')));

const IDS = ['total', 'approved', 'approved_pct', 'denied', 'denied_pct', 'appeals', 'overturned', 'overturned_pct', 'upheld', 'mean', 'median'], PICK = ['kind', 'mean_unit', 'median_unit'];
const form = () => ({ ...Object.fromEntries(IDS.map((k) => [k, $(k).value.trim().replace(/[,%\s]/g, '') || null])), ...Object.fromEntries(PICK.map((k) => [k, $(k).value])) });
function judge() {
  const r = form();
  if (IDS.every((k) => r[k] === null)) { $('result').replaceChildren(el('p', { text: 'Type in the numbers and the checks run as you go.' })); return; }
  const bad = IDS.find((k) => r[k] !== null && !Number.isFinite(Number(r[k])));
  if (bad) { $('result').replaceChildren(el('p', { text: `"${r[bad]}" is not a number.` })); return; }
  const { found } = check(r);
  $('result').replaceChildren(el('h3', { text: found.length ? `${plural(found.length, 'thing')} to fix` : 'It adds up' }), el('ul', {}, ...found.map((x) => el('li', {}, el('b', { text: x.name }), x.say))));
}
function load(r) { for (const k of IDS) $(k).value = r?.[k] ?? ''; for (const k of PICK) $(k).value = r?.[k] ?? { kind: 'standard' }[k] ?? 'days'; judge(); }
$('form').addEventListener('input', judge);
$('form').addEventListener('submit', (e) => e.preventDefault());
$('clear').addEventListener('click', () => load(null));
$('georgia').addEventListener('click', () => load(ROWS.find((r) => r.payer === 'Georgia Medicaid')));
$('file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const rows = readCsv(await f.text());
  if (!rows.length || !('median' in rows[0] || 'approved_pct' in rows[0])) { $('result').replaceChildren(el('p', { text: 'I could not find the columns. Use the names in my data file.' })); return; }
  const got = rows.map((r) => [r, check(r).found]), bad = got.filter(([, x]) => x.length);
  $('result').replaceChildren(el('h3', { text: `${plural(bad.length, 'row')} of ${num(rows.length)} to look at` }), el('ul', {}, ...bad.slice(0, 40).map(([r, x]) => el('li', {}, el('b', { text: [r.payer, r.plan, r.kind].filter(Boolean).join(' ') || 'Row' }), x.map((q) => q.say).join(' ')))));
  e.target.value = '';
});
load(ROWS.find((r) => r.payer === 'Georgia Medicaid'));

$('table').append(el('thead', {}, el('tr', {}, ...['Insurer', 'Plans', 'Reports', 'Middle wait of zero', 'Average wait of zero', 'Share with a zero middle'].map((t) => el('th', { scope: 'col', text: t })))), el('tbody', {}, ...SUM.map((s) => el('tr', {}, el('th', { scope: 'row', text: s.payer }), ...[s.plans, s.sections, s.zero_median, s.zero_average, `${s.zero_share}%`].map((t) => el('td', { text: String(t) }))))));
$('tablenote').textContent = 'A report here is one plan and one kind of request, standard or urgent. The table comes from a SQL query in the code.';
