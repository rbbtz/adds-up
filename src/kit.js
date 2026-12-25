// Small helpers shared by the projects that use the color system.
export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const svg = ['svg', 'g', 'circle', 'path', 'line', 'text', 'rect', 'title', 'defs', 'pattern', 'ellipse'].includes(tag);
  const n = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.filter((k) => k !== null && k !== undefined));
  return n;
}
export const num = (n) => Math.round(n).toLocaleString('en-US');
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export async function getJson(url, options) {
  const r = await fetch(url, options);
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url, location.href).host}`);
  return r.json();
}
export async function copy(text, button) {
  const was = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copying is blocked here';
  }
  setTimeout(() => { button.textContent = was; }, 1800);
}
// Pack circles without overlap: biggest first, each as close to the middle as it fits.
export function pack(items, gap = 2) {
  const placed = [];
  for (const it of [...items].sort((a, b) => b.r - a.r)) {
    if (!placed.length) { placed.push({ ...it, x: 0, y: 0 }); continue; }
    let best = null;
    for (const p of placed)
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2, d = p.r + it.r + gap;
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, s = x * x * 0.42 + y * y;
        if (best && s >= best.s) continue;
        if (placed.every((q) => (q.x - x) ** 2 + (q.y - y) ** 2 >= (q.r + it.r + gap) ** 2 - 0.01)) best = { x, y, s };
      }
    placed.push({ ...it, x: best.x, y: best.y });
  }
  return placed;
}
// A swarm: keep each dot at its place on the line and nudge it up or down until it fits.
export function swarm(items, gap = 2) {
  const placed = [];
  for (const it of [...items].sort((a, b) => b.r - a.r || a.x - b.x)) {
    let y = 0;
    const near = placed.filter((p) => Math.abs(p.x - it.x) < p.r + it.r + gap);
    const tries = [0];
    for (const p of near) {
      const d = p.r + it.r + gap, h = Math.sqrt(Math.max(0, d * d - (p.x - it.x) ** 2));
      tries.push(p.y + h, p.y - h);
    }
    tries.sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const t of tries) if (near.every((p) => (p.x - it.x) ** 2 + (p.y - t) ** 2 >= (p.r + it.r + gap) ** 2 - 0.5)) { y = t; break; }
    placed.push({ ...it, y });
  }
  return placed;
}
