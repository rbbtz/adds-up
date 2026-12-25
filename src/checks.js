// The checks. Each one is arithmetic or a line in the federal template, so nobody has to take my word for it.
export const FIELDS = ['total', 'approved', 'denied', 'approved_pct', 'denied_pct', 'appeals', 'overturned', 'upheld', 'overturned_pct', 'mean', 'median'];
const has = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const places = (v) => (String(v).split('.')[1] ?? '').length;
const f = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 3 });
const inDays = (v, unit) => (unit === 'hours' ? v / 24 : v);
const unit = (n, u) => `${f(n)} ${Number(n) === 1 ? u.slice(0, -1) : u}`;
/** The largest true value that could have been printed as v, whether it was rounded or cut short. */
const most = (v) => Number(v) + 10 ** -places(v);
/** The smallest true value that rounds to v. */
const least = (v) => Number(v) - 0.5 * 10 ** -places(v);

/** Three grades. broken: cannot be true. rule: the federal template says not to. odd: true if rounded, and worth a look. */
export const CHECKS = [
  { id: 'time', grade: 'broken', name: 'The average and the middle cannot both be right', run(r) {
    if (!has(r.mean) || !has(r.median) || !r.mean_unit || !r.median_unit) return null;
    // Half the waits are at least the median, so the average is at least half of it.
    const top = inDays(most(r.mean), r.mean_unit), half = inDays(least(r.median), r.median_unit) / 2;
    return top <= half ? `Half the decisions took about ${unit(r.median, r.median_unit)} or more. The average then has to be at least ${unit(Math.floor(least(r.median) * 50) / 100, r.median_unit)}, even after rounding. The report says ${unit(r.mean, r.mean_unit)}.` : null;
  } },
  { id: 'share', grade: 'broken', name: 'A percentage does not match its own count', run(r) {
    for (const [n, of, p, what] of [[r.approved, r.total, r.approved_pct, 'approved'], [r.denied, r.total, r.denied_pct, 'denied'], [r.overturned, r.appeals, r.overturned_pct, 'approved after appeal']]) {
      if (!has(n) || !has(of) || !has(p) || Number(of) === 0) continue;
      const real = (100 * n) / of;
      // Some reports round and some cut the last digit, so one step either way is fine. Trailing zeros are not printed, so allow a tenth for whole numbers.
      if (Math.abs(real - p) > Math.max(10 ** -places(p), 0.011) + 1e-9) return `${f(n)} of ${f(of)} is ${real.toFixed(2)}%. The report says ${p}% were ${what}.`;
    }
    return null;
  } },
  { id: 'sum', grade: 'broken', name: 'Approved and denied do not add up', run(r) {
    if (has(r.total) && has(r.approved) && has(r.denied)) {
      const gap = r.total - r.approved - r.denied;
      return gap === 0 ? null : `${f(r.approved)} approved and ${f(r.denied)} denied make ${f(Number(r.approved) + Number(r.denied))}. The report counts ${f(r.total)} requests, so ${f(Math.abs(gap))} are ${gap > 0 ? 'missing' : 'extra'}.`;
    }
    if (has(r.approved_pct) && has(r.denied_pct)) {
      const s = Number(r.approved_pct) + Number(r.denied_pct), slack = 2 * 10 ** -Math.min(places(r.approved_pct), places(r.denied_pct));
      return Math.abs(s - 100) > Math.min(slack, 1) + 1e-9 ? `${r.approved_pct}% approved and ${r.denied_pct}% denied make ${f(s)}%.` : null;
    }
    return null;
  } },
  { id: 'appeals', grade: 'broken', name: 'More appeals than denials', run: (r) => (has(r.appeals) && has(r.denied) && Number(r.appeals) > Number(r.denied) ? `Only a denial can be appealed. The report has ${f(r.denied)} denials and ${f(r.appeals)} appeals.` : null) },
  { id: 'ended', grade: 'broken', name: 'Appeals do not add up', run: (r) => (has(r.appeals) && has(r.overturned) && has(r.upheld) && Number(r.overturned) + Number(r.upheld) !== Number(r.appeals) ? `${f(r.overturned)} won and ${f(r.upheld)} lost make ${f(Number(r.overturned) + Number(r.upheld))}, not ${f(r.appeals)}.` : null) },
  { id: 'zero', grade: 'rule', name: 'The typical wait is zero', run: (r) => (has(r.median) && Number(r.median) === 0 ? `The middle wait is printed as 0${r.median_unit ? ` ${r.median_unit}` : ', with no unit'}. The federal template says a wait under a day must be given in hours, not rounded to 0 days.` : null) },
  { id: 'unit', grade: 'rule', name: 'A wait has no unit', run: (r) => ((has(r.mean) && !r.mean_unit) || (has(r.median) && !r.median_unit) ? 'The template asks for hours or calendar days next to every wait.' : null) },
  { id: 'missing', grade: 'rule', name: 'A required number is missing', run(r) {
    const gone = [];
    if (!has(r.approved_pct)) gone.push('percent approved');
    if (!has(r.denied_pct)) gone.push('percent denied');
    if (r.kind === 'standard' && !has(r.overturned_pct) && Number(r.appeals ?? 1) !== 0 && !(has(r.denied) && Number(r.denied) === 0) && Number(r.denied_pct) !== 0) gone.push('percent approved after appeal');
    if (!has(r.mean)) gone.push('average wait');
    if (!has(r.median)) gone.push('middle wait');
    return gone.length ? `Not found: ${gone.join(', ')}.` : null;
  } },
  { id: 'cut', grade: 'odd', name: 'The average is well under the middle', run(r) {
    if (!has(r.mean) || !has(r.median) || !r.mean_unit || !r.median_unit || CHECKS[0].run(r)) return null;
    return inDays(most(r.mean), r.mean_unit) <= inDays(least(r.median), r.median_unit) ? `The average is ${unit(r.mean, r.mean_unit)} and the middle is ${unit(r.median, r.median_unit)}. A few long waits usually pull an average up, not down.${places(r.mean) ? '' : ' It may have been cut to a whole number.'}` : null;
  } },
  { id: 'none', grade: 'odd', name: 'The average wait is zero', run: (r) => (has(r.mean) && Number(r.mean) === 0 && Number(r.total ?? 99) > 10 ? `An average of 0 ${r.mean_unit} tells a patient nothing. Hours would.` : null) },
];
export const GRADES = ['broken', 'rule', 'odd', 'fine'];
export function check(r) {
  const found = CHECKS.map((c) => ({ ...c, say: c.run(r) })).filter((c) => c.say);
  return { found, grade: GRADES.find((g) => found.some((x) => x.grade === g)) ?? 'fine' };
}
export function readCsv(text) {
  const rows = [[]]; let cell = '', q = false; const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += c; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += c;
  }
  rows.at(-1).push(cell);
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), FIELDS.includes(h.trim()) ? (r[i]?.trim() ? r[i].trim().replace(/[,%]/g, '') : null) : (r[i] ?? '').trim()])));
}
