/**
 * Three living cards: OpenAI, Telegram, Google. Each one shows the real bug and its repair in one loop:
 * it works and rests (the first frame) -> it breaks -> one cut of the katana -> it works again.
 * No scripts and no outside files: the layers are embedded WebP, the letters are outlines, only transforms and opacity move.
 */
import { data, esc, json, keyframes, n, outline, random, write } from './ui.mjs';

const size = json('art/cards/layers.json');
const layer = (id, x, y, more = '') => {
  const [w, h] = size[id];
  return `<image href="${data(`art/cards/${id}.webp`)}" x="${n(x)}" y="${n(y)}" width="${w}" height="${h}"${more}/>`;
};
/** One loop for all three. They break one after another, from left to right, so there is always one cut to see and never two */
const T = 11.2;
const box = 'transform-box:fill-box;transform-origin:center';

/** The cut: a white flash across the card in 0.12 s, a red trace, red squares like the bug block in the city */
function cut(at, [cx, cy], long, seed, floor, angle = -27) {
  const r = random(seed),
    pick = (a, b) => a + r() * (b - a),
    a = (angle * Math.PI) / 180,
    lens = (h) => `M${-long / 2} 0Q0 ${-h} ${long / 2} 0Q0 ${h} ${-long / 2} 0Z`,
    css = [
      keyframes('white', T, [
        [0, 'opacity:0;transform:scale(0,1)', 'hold'],
        [at, 'opacity:1;transform:scale(0,1)', 'cubic-bezier(.3,.1,.3,1)'],
        [at + 0.12, 'opacity:1;transform:scale(1,1)', 'in'],
        [at + 0.3, 'opacity:0;transform:scale(1,.1)', 'hold'],
        [T, 'opacity:0;transform:scale(0,1)'],
      ]),
      keyframes('red', T, [
        [0, 'opacity:0;transform:scale(0,1)', 'hold'],
        [at + 0.03, 'opacity:.95;transform:scale(0,1)', 'cubic-bezier(.3,.1,.3,1)'],
        [at + 0.15, 'opacity:.95;transform:scale(1,1)', 'line'],
        [at + 0.45, 'opacity:0;transform:scale(1,.5)', 'hold'],
        [T, 'opacity:0;transform:scale(0,1)'],
      ]),
      `.white{animation:white ${T}s infinite;transform-origin:${-long / 2}px 0}.red{animation:red ${T}s infinite;transform-origin:${-long / 2}px 0}`,
    ],
    bits = [];
  for (let i = 0; i < 11; i++) {
    const s = pick(-0.34, 0.34) * long,
      side = i % 2 ? 1 : -1,
      x = cx + s * Math.cos(a),
      y = cy + s * Math.sin(a),
      vx = pick(-20, 46) + side * 14,
      vy = -pick(20, 95),
      life = Math.min(pick(0.62, 0.95), (Math.sqrt(vy * vy + 840 * Math.max(4, floor - y)) - vy) / 420), // it is gone before it reaches the words
      t0 = at + 0.05 + 0.1 * (s / long + 0.34),
      w = pick(4.5, 8.5),
      pts = [[0, `opacity:0;transform:translate(0,0)`, 'hold']];
    for (let k = 0; k <= 5; k++) {
      const u = (life * k) / 5;
      pts.push([
        t0 + u,
        `opacity:${k < 4 ? 1 : k === 4 ? 0.7 : 0};transform:translate(${n(vx * u, 1)}px,${n(vy * u + 210 * u * u, 1)}px)`,
        k === 5 ? 'hold' : 'line',
      ]);
    }
    pts.push([T, 'opacity:0;transform:translate(0,0)']);
    css.push(keyframes(`b${i}`, T, pts), `.b${i}{animation:b${i} ${T}s infinite}`);
    bits.push(
      `<rect class="b${i}" opacity="0" x="${n(x - w / 2)}" y="${n(y - w / 2)}" width="${n(w)}" height="${n(w)}" rx="1.2" fill="${
        ['#ff5a52', '#e01c2b', '#ff3b3b', '#a80f1b', '#ffb0a2'][i % 5]
      }"/>`
    );
  }
  return {
    css: css.join(''),
    svg: `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${angle})"><path class="red" opacity="0" d="${lens(9)}" fill="url(#trace)"/><path class="white" opacity="0" d="${lens(
      4.2
    )}" fill="#fff"/></g>${bits.join('')}`,
    defs: `<linearGradient id="trace" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#ff1c2a" stop-opacity="0"/><stop offset=".3" stop-color="#ff1c2a" stop-opacity=".85"/><stop offset=".75" stop-color="#ff5a4a"/><stop offset="1" stop-color="#ff1c2a" stop-opacity="0"/></linearGradient>`,
  };
}
/** The light goes down while it is broken and comes back a little brighter for a moment */
const mood = (broke, at) => ({
  css:
    keyframes('dim', T, [
      [0, 'opacity:0', 'hold'],
      [broke, 'opacity:0', 'both'],
      [broke + 0.45, 'opacity:.56', 'hold'],
      [at + 0.08, 'opacity:.56', 'out'],
      [at + 0.75, 'opacity:0', 'hold'],
      [T, 'opacity:0'],
    ]) + `.dim{animation:dim ${T}s infinite}`,
});

/** The repeat sign of a scheduled message */
const ARROWS = (x, y) =>
  `<path d="M${n(x - 6.5)} ${y + 1}v-1.5a4 4 0 0 1 4-4h7m-2.8-3 3 3-3 3M${n(x + 6.5)} ${y - 1}v1.5a4 4 0 0 1-4 4h-7m2.8 3-3-3 3-3" fill="none" stroke="#eaf6ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;

const SCENE = {
  /* Three saved scans. The rows turn into unreadable signs and cannot be opened, one cut, they read and open again */
  ai(K) {
    const [dx, dy] = K.shift,
      x = 18 + dx,
      y = 74 + dy,
      step = 35,
      room = 25, // the opened scan pushes the other two down
      close = 1.9,
      broke = 2.35,
      at = 4.25,
      back = at + 0.14,
      open = at + 0.85,
      m = mood(broke, at),
      c = cut(at, [136 + dx, 134 + dy], 262, 19, K.floor),
      r = random(5),
      css = [m.css, c.css];
    const both = (name, on, off, ease = 'both') =>
      css.push(
        keyframes(name, T, [
          [0, on, 'hold'],
          [close, on, ease],
          [close + 0.38, off, 'hold'],
          [open, off, ease],
          [open + 0.5, on, 'hold'],
          [T, on],
        ]),
        `.${name}{animation:${name} ${T}s infinite}`
      );
    both('down', `transform:translate(0,${room}px)`, 'transform:translate(0,0)');
    both('turn', 'transform:rotate(90deg)', 'transform:rotate(0deg)', 'back');
    both('found', 'opacity:1;transform:translate(0,0)', 'opacity:0;transform:translate(0,-9px)');
    both('wide', 'opacity:1', 'opacity:0');
    both('shut', 'opacity:0', 'opacity:1');
    css.push(`.turn{${box}}`);
    const signs = '#%{?&@/~]$=*<^+!'.split(''),
      rows = [104, 78, 92].map((w, i) => {
        const cy = y + i * step + 15,
          t0 = broke + i * 0.06,
          t1 = back + i * 0.09,
          line = () => outline('name', Array.from({ length: 11 - (i === 1 ? 3 : i) }, () => signs[Math.floor(r() * signs.length)]).join(''), 15, 60);
        css.push(
          keyframes(`ok${i}`, T, [
            [0, 'opacity:1;transform:translate(0,0)', 'hold'],
            [t0, 'opacity:1;transform:translate(0,0)', 'line'],
            [t0 + 0.08, 'opacity:0;transform:translate(0,0)', 'hold'],
            [t1, 'opacity:0;transform:translate(-10px,0)', 'out'],
            [t1 + 0.4, 'opacity:1;transform:translate(0,0)', 'hold'],
            [T, 'opacity:1;transform:translate(0,0)'],
          ]),
          keyframes(`bad${i}`, T, [
            [0, 'opacity:0;transform:translate(0,0)', 'hold'],
            [t0 + 0.04, 'opacity:1;transform:translate(3px,0)', 'hold'],
            [t0 + 0.12, 'opacity:1;transform:translate(-2px,0)', 'hold'],
            [t0 + 0.2, 'opacity:1;transform:translate(0,0)', 'hold'],
            [t1, 'opacity:0;transform:translate(0,0)', 'hold'],
            [T, 'opacity:0;transform:translate(0,0)'],
          ]),
          keyframes(`flick${i}`, 0.62, [
            [0, 'opacity:1', 'hold'],
            [0.31 + i * 0.05, 'opacity:0', 'hold'],
            [0.62, 'opacity:1'],
          ]),
          keyframes(`flock${i}`, 0.62, [
            [0, 'opacity:0', 'hold'],
            [0.31 + i * 0.05, 'opacity:1', 'hold'],
            [0.62, 'opacity:0'],
          ]),
          `.ok${i}{animation:ok${i} ${T}s infinite}.bad${i}{animation:bad${i} ${T}s infinite}.fa${i}{animation:flick${i} .62s infinite}.fb${i}{animation:flock${i} .62s infinite}`
        );
        const chevron = `<path d="M${x + 216} ${cy - 4.5}l4.5 4.5-4.5 4.5" fill="none" stroke="#e8ecff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"${i ? '' : ' class="turn" transform="rotate(90 ' + (x + 218.25) + ' ' + cy + ')"'}/>`;
        const bad = [line(), line()];
        return `<g${i ? ` class="down" transform="translate(0 ${room})"` : ''}>${
          i ? `<use href="#row" x="${x}" y="${y + i * step}"/>` : `<g class="shut" opacity="0"><use href="#row" x="${x}" y="${y}"/></g><g class="wide">${layer('ai-open', x - 8, y - 4)}</g>`
        }${
          i
            ? ''
            : `<g class="found">${[
                [14, 46, '#ffb547'],
                [88, 34, '#ffe066'],
                [150, 40, '#6fb6ff'],
              ]
                .map(
                  ([a, w, f]) =>
                    `<circle cx="${x + a + 5}" cy="${cy + 24.5}" r="4.6" fill="${f}"/><rect x="${x + a + 15}" y="${cy + 21.5}" width="${w}" height="6" rx="3" fill="#cfd8ff" opacity=".78"/>`
                )
                .join('')}</g>`
        }<use href="#shield" x="${x + 9}" y="${cy - 13}"/><g class="ok${i}"><path d="M${x + 16.7} ${cy - 0.3}l3 3 5.2-5.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><rect x="${x + 43}" y="${cy - 4}" width="${w}" height="8" rx="4" fill="#eef1ff"/>${chevron}</g><g class="bad${i}" opacity="0"><g class="fa${i}">${write(bad[0], x + 43, cy + 5.5, '#e4e8ff')}</g><g class="fb${i}" opacity="0">${write(bad[1], x + 43, cy + 5.5, '#e4e8ff')}</g></g></g>`;
      });
    return {
      css: css.join(''),
      defs: c.defs + `<svg id="row" width="252" height="46" overflow="visible">${layer('ai-row', -8, -4)}</svg><svg id="shield" width="24" height="26">${layer('ai-shield', 0, 0)}</svg>`,
      under: `<rect class="dim" opacity="0" width="${K.W}" height="${K.H}" fill="#03030c"/>`,
      body: rows.reverse().join('') + c.svg,
    };
  },
  /* The round gauge of Lighthouse. A red question mark instead of the score, one cut, the arc runs up to the score */
  lh(K) {
    const [dx, dy] = K.shift,
      cx = 136 + dx,
      cy = 137 + dy,
      R = 46,
      L = 2 * Math.PI * R,
      score = 94,
      broke = 7.8,
      at = 9.4,
      run = at + 0.22,
      done = run + 1.1,
      m = mood(broke, at),
      c = cut(at, [cx, cy], 250, 31, K.floor),
      GREEN = '#0cce6b',
      ORANGE = '#ffa400',
      off = (v) => `stroke-dashoffset:${n(L * (1 - v / 100), 1)}`,
      ease = (u) => 1 - (1 - u) ** 2.6;
    /* A strip of numbers moves behind a small window, one number at a time */
    const list = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => Math.round(score * ease(i / 13))),
      high = 60,
      shift = (i) => `transform:translate(0,${-(list.length - 1 - i) * -high}px)`;
    const css = [
      m.css,
      c.css,
      keyframes('arc', T, [
        [0, `${off(score)};stroke:${GREEN}`, 'hold'],
        [broke, `${off(score)};stroke:${GREEN}`, 'in'],
        [broke + 0.4, `${off(0)};stroke:${GREEN}`, 'hold'],
        [broke + 0.41, `${off(0)};stroke:${ORANGE}`, 'hold'],
        ...list.map((v, i) => [run + ((done - run) * i) / 13, `${off(v)};stroke:${v < 90 ? ORANGE : GREEN}`, 'line']),
        [done + 0.01, `${off(score)};stroke:${GREEN}`, 'hold'],
        [T, `${off(score)};stroke:${GREEN}`],
      ]),
      keyframes('strip', T, [[0, shift(13), 'hold'], ...list.map((_, i) => [run + ((done - run) * i) / 13, shift(i), 'hold']), [T, shift(13)]]),
      keyframes('num', T, [
        [0, 'opacity:1', 'hold'],
        [broke, 'opacity:1', 'line'],
        [broke + 0.18, 'opacity:0', 'hold'],
        [run, 'opacity:1', 'hold'],
        [T, 'opacity:1'],
      ]),
      keyframes('what', T, [
        [0, 'opacity:0;transform:scale(.6)', 'hold'],
        [broke + 0.3, 'opacity:0;transform:scale(.6)', 'back'],
        [broke + 0.62, 'opacity:1;transform:scale(1)', 'hold'],
        [at + 0.09, 'opacity:0;transform:scale(1)', 'hold'],
        [T, 'opacity:0;transform:scale(.6)'],
      ]),
      keyframes('ring', T, [
        [0, 'opacity:0;transform:scale(.8)', 'hold'],
        [done - 0.06, 'opacity:.55;transform:scale(.86)', 'out'],
        [done + 0.9, 'opacity:0;transform:scale(1.34)', 'hold'],
        [T, 'opacity:0;transform:scale(.8)'],
      ]),
      keyframes('sweep', T, [
        [0, 'transform:rotate(-24deg)', 'line'],
        [T, 'transform:rotate(156deg)'],
      ]),
      keyframes('lamp', T, [
        [0, 'opacity:.8', 'hold'],
        [broke, 'opacity:.8', 'line'],
        [broke + 0.3, 'opacity:0', 'hold'],
        [run + 0.3, 'opacity:0', 'both'],
        [done, 'opacity:1', 'both'],
        [T, 'opacity:.8'],
      ]),
      `.arc{animation:arc ${T}s infinite}.strip{animation:strip ${T}s infinite}.num{animation:num ${T}s infinite}.what{animation:what ${T}s infinite;${box}}.ring{animation:ring ${T}s infinite;${box}}.sweep{animation:sweep ${T}s infinite;${box}}.lamp{animation:lamp ${T}s infinite}`,
    ];
    const digits = list
      .map((v, i) => {
        const o = outline('name', String(v), 40, -20);
        return write(o, cx - o.w / 2, cy + o.cap / 2 - (13 - i) * high, v < 90 ? ORANGE : '#2fe388');
      })
      .join('');
    const q = outline('name', '?', 52);
    return {
      css: css.join(''),
      defs: c.defs + `<clipPath id="win"><rect x="${cx - 40}" y="${cy - 26}" width="80" height="52"/></clipPath>`,
      under: `<rect class="dim" opacity="0" width="${K.W}" height="${K.H}" fill="#02040a"/>`,
      body: `<g class="lamp" opacity=".8"><g class="sweep" transform="rotate(-24 ${cx} ${cy})">${layer('lh-beam', cx - 150, cy - 150)}</g></g>${layer(
        'lh-disc',
        cx - 90,
        cy - 86
      )}<circle class="ring" opacity="0" cx="${cx}" cy="${cy}" r="${R + 10}" fill="none" stroke="${GREEN}" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#9fc0ff" stroke-opacity=".15" stroke-width="11"/><circle class="arc" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${GREEN}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${n(
        L,
        1
      )}" stroke-dashoffset="${n(L * (1 - score / 100), 1)}" transform="rotate(-90 ${cx} ${cy})"/><g class="num" clip-path="url(#win)"><g class="strip">${digits}</g></g><g class="what" opacity="0">${write(
        q,
        cx - q.w / 2,
        cy + q.cap / 2,
        '#ff4e42'
      )}</g>${c.svg}`,
    };
  },
  /* A message with a price flies from one chat into another. The price falls off, one cut, the price is back */
  tg(K) {
    const [dx, dy] = K.shift,
      X = 109 + dx,
      Y = 105 + dy,
      leave = 5,
      go = 5.4,
      land = go + 0.78,
      off = go + 0.4,
      at = 7.4,
      back = at + 0.2,
      from = [-93, -4],
      m = mood(off + 0.1, at),
      c = cut(at, [178 + dx, 142 + dy], 250, 7, K.floor);
    const fly = [[0, 'opacity:0;transform:translate(0,0) scale(1)', 'hold']];
    fly.push([go, `opacity:0;transform:translate(${from[0]}px,${from[1]}px) scale(.64)`, 'line'], [go + 0.07, `opacity:1;transform:translate(${from[0]}px,${from[1] - 3}px) scale(.66)`, 'line']);
    for (let i = 1; i <= 10; i++) {
      const u = i / 10,
        e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2,
        lift = -26 * Math.sin(Math.PI * e);
      fly.push([
        go + 0.07 + (land - go - 0.07) * u,
        `opacity:1;transform:translate(${n(from[0] * (1 - e), 1)}px,${n(from[1] * (1 - e) + lift, 1)}px) scale(${n(0.66 + 0.34 * e, 3)})`,
        'line',
      ]);
    }
    fly.push([land + 0.1, 'opacity:1;transform:translate(0,2px) scale(.985)', 'out'], [land + 0.4, 'opacity:1;transform:translate(0,0) scale(1)', 'hold'], [T, 'opacity:1;transform:translate(0,0) scale(1)']);
    const css = [
      keyframes('old', T, [
        [0, 'opacity:1;transform:translate(0,0)', 'hold'],
        [leave, 'opacity:1;transform:translate(0,0)', 'in'],
        [leave + 0.36, 'opacity:0;transform:translate(0,-40px)', 'hold'],
        [T, 'opacity:0;transform:translate(0,0)'],
      ]),
      keyframes('fly', T, fly),
      keyframes('pill', T, [
        [0, 'opacity:1;transform:translate(0,0) rotate(0deg) scale(1)', 'hold'],
        [off, 'opacity:1;transform:translate(0,0) rotate(0deg) scale(1)', 'in'],
        [off + 0.26, 'opacity:1;transform:translate(-9px,9px) rotate(-9deg) scale(1)', 'line'], // it is gone before it reaches the words,
        [off + 0.46, 'opacity:0;transform:translate(-17px,17px) rotate(-15deg) scale(.88)', 'hold'],
        [back, 'opacity:0;transform:translate(0,0) rotate(0deg) scale(.3)', 'line'],
        [back + 0.14, 'opacity:1;transform:translate(0,0) rotate(0deg) scale(1.16)', 'both'],
        [back + 0.3, 'opacity:1;transform:translate(0,0) rotate(0deg) scale(.96)', 'both'],
        [back + 0.44, 'opacity:1;transform:translate(0,0) rotate(0deg) scale(1)', 'hold'],
        [T, 'opacity:1;transform:translate(0,0) rotate(0deg) scale(1)'],
      ]),
      keyframes('again', T, [
        [0, 'opacity:1;transform:rotate(0deg)', 'hold'],
        [off, 'opacity:1;transform:rotate(0deg)', 'line'],
        [off + 0.15, 'opacity:0;transform:rotate(0deg)', 'hold'],
        [back + 0.16, 'opacity:0;transform:rotate(-300deg)', 'out'],
        [back + 0.9, 'opacity:1;transform:rotate(0deg)', 'hold'],
        [T, 'opacity:1;transform:rotate(0deg)'],
      ]),
      keyframes('ring', T, [
        [0, 'opacity:0;transform:scale(.5)', 'hold'],
        [back + 0.06, 'opacity:.9;transform:scale(.5)', 'out'],
        [back + 0.8, 'opacity:0;transform:scale(1.28)', 'hold'],
        [T, 'opacity:0;transform:scale(.5)'],
      ]),
      keyframes('glint', T, [
        [0, 'transform:translate(-26px,0)', 'hold'],
        [2.6, 'transform:translate(-26px,0)', 'both'],
        [3.4, 'transform:translate(80px,0)', 'hold'],
        [T, 'transform:translate(-26px,0)'],
      ]),
      `.old{animation:old ${T}s infinite}.fly{animation:fly ${T}s infinite;transform-box:view-box;transform-origin:${X + 66}px ${Y + 40}px}.pill{animation:pill ${T}s infinite;${box}}.again{animation:again ${T}s infinite;${box}}.ring{animation:ring ${T}s infinite;${box}}.glint{animation:glint ${T}s infinite}`,
      m.css,
      c.css,
    ];
    const px = X + 10,
      py = Y + 40,
      ax = X + 112,
      ay = Y + 59;
    const bubble = (again, pill) =>
      `<use href="#msg"/><g class="${again}">${ARROWS(ax, ay)}</g>${
        pill ? `<ellipse class="ring" opacity="0" cx="${px + 36}" cy="${py + 17}" rx="58" ry="34" fill="url(#warm)"/>` : ''
      }<g class="${pill}"><use href="#price"/>${
        pill ? '' : `<g clip-path="url(#pc)"><path class="glint" d="M${px + 2} ${py + 34}l9-34h13l-9 34z" fill="url(#shine)" transform="translate(-26 0)"/></g>`
      }</g>`;
    return {
      css: css.join(''),
      defs:
        c.defs +
        layer('tg-bubble', X - 4, Y - 4, ' id="msg"') +
        layer('tg-pill', px, py, ' id="price"') +
        `<clipPath id="chat"><path d="M0 0H${K.W}V${K.H}H0ZM${96 + dx} ${72 + dy}H${254 + dx}V${98 + dy}H${96 + dx}Z" clip-rule="evenodd"/></clipPath><clipPath id="pc"><rect x="${px + 4}" y="${py + 3}" width="64" height="29" rx="14.5"/></clipPath><radialGradient id="warm"><stop offset="0" stop-color="#ffd75e" stop-opacity=".9"/><stop offset=".4" stop-color="#ffb21c" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a00" stop-opacity="0"/></radialGradient><linearGradient id="shine"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
      under: `<rect class="dim" opacity="0" width="${K.W}" height="${K.H}" fill="#02050a"/>`,
      body: `<g clip-path="url(#chat)"><g class="old">${bubble('', '')}</g></g><g class="fly" opacity="0">${bubble('again', 'pill')}</g>${c.svg}`,
    };
  },
};

export const CARDS = [
  { id: 'openai', scene: 'ai', name: 'OpenAI', full: 'Codex Security', lines: ['Saved scans open', 'even without Git'], logo: 'codex-security', repo: 'openai/codex-security', number: 4504, alt: 'OpenAI Codex Security. Saved security scans turned into unreadable signs and did not open. I fixed it: saved scans open even without Git.' },
  { id: 'telegram', scene: 'tg', name: 'Telegram', full: 'Telegram for macOS', lines: ['Forwarded messages', 'keep their price'], logo: 'telegram-macos', repo: 'TelegramMessenger/telegram-macos', number: 4927, alt: 'Telegram. A forwarded message lost its price on the way to another chat. I fixed it: forwarded messages keep their price.' },
  { id: 'google', scene: 'lh', name: 'Google', full: 'Lighthouse', lines: ['Audits stopped crashing', 'on some pages'], logo: 'lighthouse', repo: 'GoogleChrome/lighthouse', number: 17777, alt: 'Google Lighthouse. The audit crashed and showed a question mark instead of the score. I fixed it: audits stopped crashing on some pages.' },
];
/** The words never touch the edge */
const fit = (t, font, room) => {
  const o = outline('text', t, font, -6);
  return o.w > room ? outline('text', t, (font * room) / o.w, -6) : o;
};
/** git-merge from Octicons, MIT */
const MERGE =
  'M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0 0 .005V3.25Z';
const KIND = {
  wide: { W: 272, H: 256, shift: [0, 0], text: 226, floor: 205, step: 19.5, font: 15.6 },
  phone: { W: 308, H: 226, shift: [18, -8], text: 211, floor: 193, step: 0, font: 15.2 },
};
/** slot: 0, 1, 2 in the row of three. The gap between the cards is a part of the picture, because GitHub glues the pictures together */
export function drawCard(card, kind = 'wide', { still = false, slot = 0 } = {}) {
  const K = KIND[kind],
    s = SCENE[card.scene](K),
    left = kind === 'wide' ? slot * 5 : 0,
    W = kind === 'wide' ? 282 : K.W,
    H = kind === 'wide' ? K.H : K.H + 12,
    name = outline('name', card.name, 26, -14),
    full = outline('text', card.full, 13.4, 0),
    rows = kind === 'wide' ? card.lines : [card.lines.join(' ')];
  /* The sign every GitHub reader knows: this one is merged. It stands in the free corner */
  const merged = outline('text', 'Merged', 13.4),
    mx = K.W - 18 - merged.w,
    my = kind === 'wide' ? K.text + K.step : 38,
    text =
      rows.map((t, i) => write(fit(t, K.font, K.W - 38), 18, K.text + i * K.step, '#f3f8ff')).join('') +
      write(merged, mx, my, '#cdb0ff') +
      `<path transform="translate(${n(mx - 20)} ${n(my - 12.6)})" d="${MERGE}" fill="#b58cff"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${esc(card.alt)}</title><style>${
    still ? '' : s.css
  }</style><defs>${s.defs}<clipPath id="card"><rect width="${K.W}" height="${K.H}" rx="22"/></clipPath></defs><g${
    left ? ` transform="translate(${left} 0)"` : ''
  }><g clip-path="url(#card)">${layer(`${card.scene}-${kind}`, 0, 0)}${s.under}${s.body}<image href="${data(
    `logo/${card.logo}.webp`
  )}" x="16" y="15" width="46" height="46"/>${write(name, 71, 38)}${write(full, 71.5, 56, '#c4d3e4')}${text}</g></g></svg>\n`;
}
