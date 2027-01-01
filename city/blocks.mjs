/** The button that opens the full list, the words of the maintainers and the small logos of the list */
import { data, esc, json, keyframes, n, outline, write } from './ui.mjs';

const known = json('projects.json');
const size = json('art/cards/layers.json');
const light = (id) =>
  size[id] ? `<image href="${data(`art/cards/${id}.webp`)}" width="${size[id][0]}" height="${size[id][1]}" preserveAspectRatio="none"/>` : '';

/** A logo on its plate, s points wide. The logo keeps its shape and colours. No logo: the first letter of the name */
const FULL = new Set(['excel-mcp-server', 'filament', 'buzz', 'telegram-macos', 'moneyprinterturbo']);
export function plate(repo, name, x, y, s) {
  const { logo, plate: fill = '#0b0d13', size: [w, h] = [1, 1], letter, color = '#aab8d4' } = known[repo] ?? {};
  let inside;
  if (logo) {
    const k = (s * (FULL.has(logo) ? 1 : w / h > 1.6 ? 0.9 : 0.8)) / Math.max(w, h);
    inside = `<image x="${n(x + (s - w * k) / 2)}" y="${n(y + (s - h * k) / 2)}" width="${n(w * k)}" height="${n(h * k)}" href="${data(
      `logo/${logo}.webp`
    )}"/>`;
  } else {
    const o = outline('name', letter ?? name[0].toUpperCase(), s * (letter ? 0.46 : 0.56));
    inside = write(o, x + (s - o.w) / 2, y + (s + o.cap) / 2, '#fff');
  }
  return `<rect x="${n(x)}" y="${n(y)}" width="${s}" height="${s}" rx="${n(s * 0.24)}" fill="${logo ? fill : '#0b0d13'}"/>${
    logo ? '' : `<rect x="${n(x)}" y="${n(y)}" width="${s}" height="${s}" rx="${n(s * 0.24)}" fill="${color}" opacity=".34"/>`
  }${inside}`;
}
const svg = (w, h, title, inside, css = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(title)}</title>${
    css && `<style>${css}</style>`
  }${inside}</svg>\n`;

export const drawLogo = (repo, name) => svg(48, 48, name, plate(repo, name, 0, 0, 48));

/** projects: the best known first. Their logos lie in a row on the button, so it is clear what is inside */
export function drawButton(count, projects, kind = 'wide', { still = false } = {}) {
  const W = kind === 'wide' ? 846 : 308,
    H = 58,
    label = `Show all ${count} fixes`,
    o = outline('name', label, 19, -6),
    x = kind === 'wide' ? (W - o.w) / 2 - 12 : 22,
    y = H / 2 + o.cap / 2 - 1,
    ax = kind === 'wide' ? x + o.w + 22 : W - 32,
    ay = H / 2 - 1;
  const row =
    kind === 'wide'
      ? projects
          .filter((p) => known[p.repo]?.logo)
          .slice(0, 5)
          .map((p, i) => plate(p.repo, p.name, 18 + i * 34, 15, 28))
          .join('')
      : '';
  const T = 4.6,
    css = still
      ? ''
      : keyframes('nod', T, [
          [0, 'transform:translate(0,0)', 'hold'],
          [2.6, 'transform:translate(0,0)', 'both'],
          [2.86, 'transform:translate(0,5px)', 'back'],
          [3.2, 'transform:translate(0,0)', 'both'],
          [3.44, 'transform:translate(0,3px)', 'back'],
          [3.8, 'transform:translate(0,0)', 'hold'],
          [T, 'transform:translate(0,0)'],
        ]) + `.nod{animation:nod ${T}s infinite}`;
  return svg(
    W,
    H,
    label,
    `<defs><clipPath id="c"><rect width="${W}" height="${H - 3}" rx="17"/></clipPath><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient><linearGradient id="t" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs><rect y="3" width="${W}" height="${
      H - 3
    }" rx="17" fill="#04060a"/><g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="#12161f"/>${light(
      `btn-${kind}`
    )}<rect width="${W}" height="${H}" fill="url(#f)"/><rect x="12" width="${W - 24}" height="1.2" fill="url(#t)"/></g>${row}${write(
      o,
      x,
      y
    )}<g class="nod"><path d="M${n(ax - 7)} ${n(ay - 3.5)}l7 7 7-7" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    css
  );
}

/** Words of the maintainers, letter by letter as they wrote them. What is left out is marked with an ellipsis */
export const QUOTES = json('quotes.json');
function lines(text, font, width) {
  const out = [''];
  for (const word of text.split(' ')) {
    const longer = out.at(-1) ? `${out.at(-1)} ${word}` : word;
    if (outline('name', longer, font, -8).w <= width) out[out.length - 1] = longer;
    else out.push(word);
  }
  return out;
}
/** slot 0 stands on the left, slot 1 on the right: the gap between them is a part of the picture */
export function drawQuote(q, kind = 'wide', slot = 0) {
  const wide = kind === 'wide',
    W = wide ? 418 : 308,
    H = wide ? 188 : 206,
    pad = wide ? 26 : 22,
    color = known[q.repo]?.color ?? '#aab8d4';
  let font = wide ? 21.5 : 20,
    text;
  do text = lines(`“${q.text}”`, (font -= 0.5), W - 2 * pad);
  while (text.length > (wide ? 3 : 4));
  const step = font * 1.32,
    name = outline('name', q.name, 15.5),
    from = outline('text', known[q.repo]?.name ?? q.repo, 13.4);
  const body = `<defs><clipPath id="c"><rect width="${W}" height="${H}" rx="22"/></clipPath><radialGradient id="g" cx=".92" cy="1.02" r=".8"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset=".45" stop-color="${color}" stop-opacity=".16"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><g transform="translate(${
    wide && slot ? 5 : 0
  } 0)"><g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="#05070b"/>${
    light(`${q.id}-${kind}`) || `<rect width="${W}" height="${H}" fill="url(#g)"/>`
  }${text.map((t, i) => write(outline('name', t, font, -8), pad, pad + font * 0.86 + i * step, '#fff')).join('')}${plate(
    q.repo,
    q.name,
    pad,
    H - pad - 36,
    38
  )}${write(name, pad + 50, H - pad - 19)}${write(from, pad + 50, H - pad - 1.5, '#c9d5e6')}</g></g>`;
  return svg(wide ? 423 : W, H + 10, `${q.text} ${q.name}, ${known[q.repo]?.name ?? q.repo}`, body);
}
