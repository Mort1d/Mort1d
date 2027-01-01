/**
 * The open wall: a tile for a project that merged my fixes, and a last tile for the pull requests in review. How many fit is in wall.json.
 * A tile says the brand, the product or the stars, and how many fixes: one red window is one fix, as in the city, with the number in words.
 * The last tile is stretched to the end of its row, so the wall never has a hole.
 */
import { plate } from './blocks.mjs';
import { data, esc, json, keyframes, n, outline, write } from './ui.mjs';

const known = json('projects.json');
export const WALL = json('wall.json');
const KIND = {
  wide: { cols: 5, W: 846, high: 62, gap: 6.4, rx: 14 },
  phone: { cols: 3, W: 308, high: 70, gap: 6, rx: 13 },
};
const LOOP = 9;
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Where the tile number i stands. The picture is a cell of the grid, the gap is a transparent part of it */
function cell(kind, i, span = 1) {
  const K = KIND[kind],
    col = i % K.cols,
    line = Math.floor(i / K.cols),
    step = K.W / K.cols,
    w = (K.W - (K.cols - 1) * K.gap) / K.cols;
  return { K, w: w * span + K.gap * (span - 1), left: (col * K.gap) / K.cols, W: step * span, H: K.high + K.gap, at: (col + line * 0.55) * 0.13 };
}
export const span = (kind, count) => KIND[kind].cols - (count % KIND[kind].cols);
export const share = (kind, cells = 1) => `${n((100 / KIND[kind].cols) * cells - (KIND[kind].cols === 3 && cells < 3 ? 0.004 : 0), 2)}%`;

/** Letters no wider than the room they have */
function fit(key, text, size, room, least) {
  for (let s = size; ; s -= 0.25) {
    const o = outline(key, text, s, key === 'name' ? -8 : 0);
    if (o.w <= room || s <= least) return o;
  }
}
function frame(kind, i, cells, title, color, inside, still, lamp = true) {
  const { K, w, left, W, H, at } = cell(kind, i, cells),
    k = hash(title) % 4,
    [lw, lh] = [kind === 'wide' ? 164 : 99, K.high],
    fold = data(`art/cards/tile-${kind}-${k}.webp`),
    x = w - lw,
    css = still
      ? ''
      : `<style>${keyframes('wave', LOOP, [
          [0, 'transform:translate(-90px,0)', 'hold'],
          [1.2 + at, 'transform:translate(-90px,0)', 'cubic-bezier(.4,0,.5,1)'],
          [2.5 + at + cells * 0.12, `transform:translate(${n(w + 90)}px,0)`, 'hold'],
          [LOOP, `transform:translate(${n(w + 90)}px,0)`],
        ])}.wave{animation:wave ${LOOP}s infinite}</style>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(W, 3)} ${n(H)}" width="${n(W, 3)}" height="${n(H)}" role="img"><title>${esc(
    title
  )}</title>${css}<defs><clipPath id="c"><rect width="${n(w)}" height="${K.high}" rx="${K.rx}"/></clipPath><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10141d"/><stop offset="1" stop-color="#07090e"/></linearGradient><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${
    kind === 'wide' ? 24 : 22
  }" cy="${kind === 'wide' ? 30 : 20}" r="58"><stop offset="0" stop-color="${color}" stop-opacity=".46"/><stop offset=".5" stop-color="${color}" stop-opacity=".13"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${n(
    w
  )}" height="${K.high}"><image id="f" x="${n(x)}" width="${lw}" height="${lh}" preserveAspectRatio="none" href="${fold}"/></mask><linearGradient id="s"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".17"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="t" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${color}" stop-opacity=".75"/><stop offset=".6" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity=".6"/></linearGradient><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0bd"/><stop offset=".45" stop-color="#ff5a48"/><stop offset="1" stop-color="#e0202c"/></linearGradient></defs><g transform="translate(${n(
    left,
    3
  )} 0)"><g clip-path="url(#c)"><rect width="${n(w)}" height="${K.high}" fill="url(#d)"/>${lamp ? `<rect width="${n(w)}" height="${K.high}" fill="url(#g)"/>` : ''}<rect width="${n(w)}" height="${K.high}" fill="${color}" opacity="${kind === 'wide' ? '.6' : '.44'}" mask="url(#m)"/><rect width="${n(w)}" height="1.1" fill="url(#t)"/>${
    still ? '' : `<g class="wave" transform="translate(-90 0)"><path d="M0 ${K.high}L26 0H82L56 ${K.high}Z" fill="url(#s)"/></g>`
  }${inside}</g></g></svg>\n`;
}
/** Red windows of the city: as many as there are fixes, or as many as fit */
function windows(count, x, y, room) {
  const w = 6,
    h = 8.6,
    step = 8.6,
    fits = Math.max(1, Math.floor((room + step - w) / step)),
    shown = Math.min(count, fits);
  let g = '';
  for (let i = 0; i < shown; i++)
    g += `<rect x="${n(x + i * step - 1.6)}" y="${n(y - h - 1.4)}" width="${w + 3.2}" height="${h + 3.2}" rx="2.6" fill="#ff2a34" opacity=".26"/><rect x="${n(
      x + i * step
    )}" y="${n(y - h + 0.2)}" width="${w}" height="${h}" rx="1.3" fill="url(#w)"/>`;
  return { g, w: shown * step - (step - w) };
}
const words = (count) => `${count} ${count === 1 ? 'fix' : 'fixes'}`;
export const about = (o) => {
  const k = known[o.repo] ?? {};
  return { brand: k.brand ?? o.name, second: k.product ?? o.note, full: k.full ?? o.name };
};
export const label = (o) => `${about(o).full}, ${o.note === 'official app' ? 'the official app' : o.note}, ${o.pulls.length} merged ${o.pulls.length === 1 ? 'fix' : 'fixes'}`;

export function drawTile(o, kind, i, { still = false } = {}) {
  const { w } = cell(kind, i),
    { brand, second } = about(o),
    count = o.pulls.length,
    color = known[o.repo]?.color ?? '#aab8d4';
  let inside;
  if (kind === 'wide') {
    const x = 49,
      room = w - x - 7,
      a = fit('name', brand, 15.5, room, 13),
      b = fit('text', second, 13, room, 13),
      c = outline('text', words(count), 13),
      lamps = windows(count, x + 1, 53.4, room - c.w - 7);
    inside =
      plate(o.repo, o.name, 10, 15, 31) +
      write(a, x, 19.6) +
      write(b, x, 36.4, '#cbd6e6') +
      lamps.g +
      write(c, x + lamps.w + 7, 53.4, '#ffc6bc');
  } else {
    const room = w - 14,
      a = fit('name', brand, 13.6, room, 12),
      b = fit('text', second, 12, room, 12),
      c = outline('text', words(count), 12);
    inside = plate(o.repo, o.name, 7, 7, 28) + write(c, w - 7 - c.w, 25.6, '#ffc6bc') + write(a, 7, 48.6) + write(b, 7, 63, '#cbd6e6');
  }
  return frame(kind, i, 1, label(o), color, inside, still);
}
/** The last tile leads to what is still in review, or, when nothing is, to the whole list on GitHub */
export function drawLast(open, kind, i, cells, { still = false } = {}) {
  const { w, K } = cell(kind, i, cells),
    wide = kind === 'wide',
    head = open ? `${open} more` : 'See them all',
    tail = open ? 'in review' : 'on GitHub',
    long = cells > 1,
    one = `${head} ${tail}`,
    size = wide ? 15.5 : 13.6,
    pad = wide ? 14 : 8;
  let inside;
  const arrow = (x, y) => `<path d="M${n(x)} ${n(y - 5)}l5 5-5 5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (long) {
    const o = outline('name', one, size + 1.5, -8),
      x = (w - o.w) / 2 - 8,
      y = K.high / 2 + o.cap / 2;
    inside = write(o, x, y) + arrow(x + o.w + 11, K.high / 2);
  } else {
    const a = fit('name', head, size + (wide ? 1.5 : 0), w - 2 * pad, 12),
      b = outline('text', tail, wide ? 13 : 12);
    inside = write(a, pad, wide ? 28 : 48.6) + write(b, pad, wide ? 45.6 : 63, '#cbd6e6') + arrow(w - pad - (wide ? 8 : 6), wide ? K.high / 2 : 21);
  }
  return frame(kind, i, cells, open ? `${open} more pull requests are in review` : 'All merged pull requests on GitHub', '#9fb2d8', inside, still, false);
}
