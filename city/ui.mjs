/** Shared by the cards, the button and the quotes: letters as outlines, embedded pictures, CSS motion inside the SVG */
import { readFileSync } from 'node:fs';

export const read = (p) => readFileSync(new URL(p, import.meta.url));
export const json = (p) => JSON.parse(read(p));
export const data = (p) => `data:image/${p.endsWith('.png') ? 'png' : p.endsWith('.svg') ? 'svg+xml' : 'webp'};base64,${read(p).toString('base64')}`;
export const n = (v, d = 2) => String(+v.toFixed(d)).replace(/^(-?)0\./, '$1.');
export const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const random = (seed) => {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
};

const font = json('art/font-ui.json');
/** One line of text as one path. track: extra space between letters, in thousandths of the size */
export function outline(key, str, size, track = 0) {
  const f = font[key];
  let x = 0,
    d = '',
    prev = '';
  for (const c of str) {
    const [w, path] = f.glyphs[c] ?? f.glyphs['?'];
    x += (f.kern[prev + c] ?? 0) + (prev ? track : 0);
    d += path.replace(/([MLHVQC])([^MLHVQCZ]*)/g, (_, cmd, args) => {
      const v = args.match(/-?\d+/g).map(Number);
      return cmd + (cmd === 'V' ? v : v.map((q, i) => (cmd === 'H' || i % 2 === 0 ? Math.round(q + x) : q))).join(' ').replace(/ -/g, '-');
    });
    x += w;
    prev = c;
  }
  return { d, w: (x * size) / 1000, k: size / 1000, cap: (f.cap * size) / 1000 };
}
/** Text with its baseline at y */
export const write = (o, x, y, fill = '#fff', more = '') =>
  `<path transform="matrix(${n(o.k, 4)} 0 0 ${n(-o.k, 4)} ${n(x)} ${n(y)})" d="${o.d}" fill="${fill}"${more}/>`;

/** Keyframes given in seconds. steps: [second, css, easing of the way to the next one] */
export const keyframes = (name, T, steps) =>
  `@keyframes ${name}{${steps
    .map(([t, css, ease]) => `${n((t / T) * 100, 3)}%{${css}${ease ? `;animation-timing-function:${EASE[ease] ?? ease}` : ''}}`)
    .join('')}}`;
export const EASE = {
  out: 'cubic-bezier(.16,1,.3,1)',
  in: 'cubic-bezier(.6,0,.9,.4)',
  both: 'cubic-bezier(.65,0,.25,1)',
  back: 'cubic-bezier(.3,1.7,.45,1)',
  line: 'linear',
  hold: 'step-end',
};
