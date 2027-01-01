/**
 * Draws the night city as one SVG. Every tower is a project that merged my code, every lit window is one merged pull request.
 * No scripts, no outside files: pictures are embedded, letters are outlines, the motion is SMIL, so it works inside <img>.
 */
import { readFileSync } from 'node:fs';
import { FPS, route } from './run.mjs';
import { ARM, BODY, clamp, LEG, lerp, LINK, LINKS, smooth } from './samurai.mjs';

const read = (p) => readFileSync(new URL(p, import.meta.url)),
  json = (p) => JSON.parse(read(p));
const art = json('art/art.json'),
  body = json('body/body.json'),
  font = json('art/font.json'),
  known = json('projects.json');
const data = (p) => `data:image/webp;base64,${read(p).toString('base64')}`;
const n = (v, d = 1) => String(+v.toFixed(d)).replace(/^(-?)0\./, '$1.');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = (s) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
const random = (seed) => {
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

const KIND = {
  wide: {
    W: 846,
    H: 400,
    water: 354,
    side: [34, 34, 30, 24, 14, 12, 10, 8],
    gap: [38, 34, 28, 22, 16, 13, 12, 11, 10],
    tall: [150, 222],
    most: 25,
    z: 0.218,
    speed: 182,
    block: 41,
    moon: 116,
    first: 0.74, // the first frame: how far he is through the jumps before the cut
    min: 68,
    heavy: 1.3,
    far: 1,
  },
  phone: {
    W: 340,
    H: 400,
    water: 356,
    side: [8],
    gap: [12, 12, 12],
    tall: [152, 222],
    most: 11,
    z: 0.2,
    speed: 150,
    block: 33,
    moon: 92,
    first: 0.9,
    min: 84,
    heavy: 1.46,
    far: 0.82,
  },
};
const STYLES = ['glass', 'eaves', 'deco', 'works', 'stone'];

/* ── Letters ── */
function outline(key, str, size) {
  const f = font[key];
  let x = 0,
    d = '',
    prev = '';
  for (const c of str) {
    const [w, path] = f.glyphs[c] ?? f.glyphs['?'];
    x += f.kern[prev + c] ?? 0;
    d += path.replace(/([MLHVQC])([^MLHVQCZ]*)/g, (_, cmd, args) => {
      const v = args.match(/-?\d+/g).map(Number);
      return cmd + (cmd === 'V' ? v : v.map((q, i) => (cmd === 'H' || i % 2 === 0 ? q + x : q))).join(' ').replace(/ -/g, '-');
    });
    x += w;
    prev = c;
  }
  return { d, w: (x * size) / 1000, k: size / 1000, cap: (f.cap * size) / 1000 };
}
/** Neon: the letters are bone white, the halo is three strokes. Blur filters would be redrawn on every frame */
const small = (o, x, y) =>
  `<path transform="matrix(${n(o.k, 4)} 0 0 ${n(-o.k, 4)} ${n(x, 2)} ${n(y, 2)})" d="${o.d}" fill="#c9d1e0"/>`;
const neon = (o, x, y) =>
  `<g transform="matrix(${n(o.k, 4)} 0 0 ${n(-o.k, 4)} ${n(x, 2)} ${n(
    y,
    2
  )})" stroke="#cfdaf0" stroke-linejoin="round"><path d="${o.d}" fill="none" stroke-width="${n(
    8 / o.k,
    0
  )}" stroke-opacity=".07"/><path d="${o.d}" fill="#fbf7f1" paint-order="stroke" stroke-width="${n(
    2.4 / o.k,
    0
  )}" stroke-opacity=".16"/></g>`;

/**
 * The sign: the logo of the project on a lit plate, the name and the stars under it. The logo itself is never touched:
 * the light comes from the plate behind it. A project without a logo has its first letter there, as on the wall
 */
const TILE = 38;
function sign(t) {
  const w = t.w,
    top = 9,
    room = w - 15,
    about = known[t.repo] ?? {},
    logo = about.logo,
    name = about.sign ?? t.name,
    words = name.split(' '),
    cut = (from, to) => words.slice(from, to).join(' '),
    ways = [[name]];
  for (let i = 1; i < words.length; i++) ways.push([cut(0, i), cut(i)]);
  let best = null;
  for (const lines of ways)
    for (let size = 18; size >= 10; size -= 0.5) {
      const o = lines.map((s) => outline('sign', s, size));
      if (Math.max(...o.map((q) => q.w)) > room && size > 10) continue;
      const score = size - (lines.length - 1) * 3.4;
      if (!best || score > best.score) best = { o, size, score };
      break;
    }
  const wide = outline('text', t.note, 11.6),
    b = wide.w > room ? outline('text', t.note, (11.6 * room) / wide.w) : wide,
    step = best.size * 0.92,
    head = TILE + 8,
    tall = 7 + head + best.o.length * step + 17,
    low = top + tall,
    sill = t.art.rows.map((y) => y - t.art.top + t.art.win[1] / 2 + 1).find((y) => y > low && y < low + t.art.win[1] * 0.6), // no slivers of glass under a board: it covers the whole row
    high = sill ? sill - top : tall,
    y0 = top + (high - tall) / 2 + 7,
    mid = w / 2,
    color = about.color ?? '#dfe7f6';
  t.low = top + high;
  t.color = color;
  let out = `<rect x="4" y="${n(top)}" width="${n(w - 8)}" height="${n(high)}" rx="5" fill="#07080b" fill-opacity=".94"/><path d="M9 ${n(
    top + 0.5
  )}H${n(w - 9)}" stroke="${color}" stroke-opacity=".7" stroke-linecap="round"/>`;
  const x = mid - TILE / 2,
    square = (p, fill, more = '') =>
      `<rect x="${n(x - p)}" y="${n(y0 - p)}" width="${n(TILE + 2 * p)}" height="${n(TILE + 2 * p)}" rx="${n(9 + p)}" fill="${fill}"${more}/>`;
  out += square(5, color, ' opacity=".16"') + square(2.4, color, ' opacity=".34"') + square(0, about.plate ?? '#0b0d13');
  if (logo) {
    const [lw, lh] = about.size ?? [1, 1],
      full = Math.min(lw, lh) / Math.max(lw, lh) > 0.97 && FULL.has(logo),
      k = (full ? TILE : TILE - (lw / lh > 1.6 ? 4 : 7)) / Math.max(lw, lh);
    out += `<image x="${n(mid - (lw * k) / 2)}" y="${n(y0 + TILE / 2 - (lh * k) / 2)}" width="${n(lw * k)}" height="${n(lh * k)}" href="${data(
      `logo/${logo}.webp`
    )}"/>`;
  } else {
    const o = outline('sign', about.letter ?? name[0].toUpperCase(), 27);
    out += square(0, color, ' opacity=".34"') + `<path transform="matrix(${n(o.k, 4)} 0 0 ${n(-o.k, 4)} ${n(mid - o.w / 2, 2)} ${n(y0 + (TILE + o.cap) / 2, 2)})" d="${o.d}" fill="#fff"/>`;
  }
  t.glow = [mid, top + high * 0.62]; // the light comes from the sign, not from the roof
  best.o.forEach((o, i) => {
    out += neon(o, (w - o.w) / 2, y0 + head + step * (i + 0.5) + o.cap / 2 - 0.5);
  });
  return out + small(b, (w - b.w) / 2, y0 + head + best.o.length * step + 10);
}
/** These logos are tiles themselves and fill the whole plate */
const FULL = new Set(['excel-mcp-server', 'filament', 'buzz', 'telegram-macos', 'moneyprinterturbo']);

/* ── Plan of the city ── */
/** A facade keeps its left and right edges, extra window columns in the middle are left out */
function facade(style, target) {
  const a = art.towers[style];
  let best = null;
  for (let c = 2; c <= 7; c++) {
    const l = Math.ceil(c / 2),
      r = c - l,
      cutL = c === 7 ? a.w : (a.cols[l - 1] + a.cols[l]) / 2,
      cutR = c === 7 ? a.w : (a.cols[6 - r] + a.cols[7 - r]) / 2,
      w = cutL + a.w - cutR,
      k = clamp(target / w, 0.86, 1.08),
      e = Math.abs(w * k - target);
    if (!best || e < best.e - 0.01)
      best = {
        e,
        c,
        l,
        r,
        cutL,
        cutR,
        k,
        w: w * k,
        cols: [...a.cols.slice(0, l), ...a.cols.slice(7 - r).map((x) => x - cutR + cutL)].map((x) => x * k),
      };
  }
  return { style, art: a, ...best };
}
/** The loop stays under 16 seconds: with too many projects only the best known ones get a tower, and the three from the cards */
const choose = (projects, most) => {
  if (projects.length <= most) return projects;
  const rank = [...projects].sort((a, b) => !!known[b.repo]?.card - !!known[a.repo]?.card || b.stars - a.stars || a.repo.localeCompare(b.repo));
  return projects.filter((p) => rank.indexOf(p) < most);
};
function plan(projects, K) {
  const list = choose(projects, K.most).map((p, i) => ({ ...p, style: STYLES[i % STYLES.length] })),
    high = (s) => clamp((Math.log10(Math.max(s, 100)) - 2) / 3.25),
    order = [...list].sort((a, b) => b.stars - a.stars || a.repo.localeCompare(b.repo)),
    row = [];
  order.forEach((p, i) => (i % 2 ? row.unshift(p) : row.push(p)));
  /* The tallest one goes first, then left, right, left: the skyline is a mountain and the jumps stay possible */
  const count = row.length,
    gap = K.gap[Math.min(count, K.gap.length + 2) - 3] ?? K.gap[0],
    heavy = K.heavy,
    side = K.side[Math.min(count, K.side.length + 2) - 3] ?? K.side[0],
    unit = (K.W - 2 * side - (count - 1) * gap) / (count + heavy - 1),
    ring = unit < K.min,
    w1 = ring ? K.min + 10 : unit,
    top = order[0];
  const towers = row.map((p) => ({
      ...p,
      ...facade(p.style, Math.min(w1 * (p === top ? heavy : p.merged > 6 ? 1.6 : p.merged > 4 ? 1.22 : 1), 232)),
      h: lerp(...K.tall, high(p.stars)),
      top: p === top,
    })),
    total = towers.reduce((s, t) => s + t.w + gap, 0) - (ring ? 0 : gap);
  let x = ring ? 0 : (K.W - total) / 2;
  for (const t of towers) {
    // a tower is tall enough for its sign and for every window under the sign
    t.board = sign(t);
    const rows = t.art.rows.map((y) => y - t.art.top).filter((y) => y - t.art.win[1] / 2 > t.low + AIR[0]),
      need = rows[Math.min(Math.ceil(t.merged / t.cols.length), rows.length) - 1] ?? 0;
    t.h = clamp(Math.max(t.h, need + t.art.win[1] / 2 + AIR[1] + 2), 0, 232);
    t.x = x;
    t.y = Math.round(K.water - t.h);
    x += t.w + gap;
  }
  return { towers, gap, ring, length: total };
}
/** A lit window has a frame of light, the board above and the embankment below do not cut it */
const AIR = [6, 15];
/** Which windows are lit: far from each other, always the same ones for the same project */
function lit(t, count, K) {
  const r = random(hash(t.repo)),
    tall = t.art.win[1],
    all = t.cols
      .flatMap((x, c) => t.art.rows.map((y, q) => ({ x, y: y - t.art.top, c, q, v: r() })))
      .filter((o) => o.y + tall / 2 < t.h - AIR[1]),
    clear = all.filter((o) => o.y - tall / 2 > t.low + AIR[0]), // the sign does not cover it
    cells = clear.length >= count ? clear : all.filter((o) => o.y > t.low);
  const got = [],
    cx = t.w * lerp(0.3, 0.7, r());
  while (got.length < count && cells.length) {
    const near = (o) =>
        got.length ? Math.min(...got.map((g) => Math.hypot((g.x - o.x) * 1.1, g.y - o.y))) : 60 - Math.abs(o.x - cx) - o.q * 6,
      pick = cells.reduce((a, b) => (Math.min(near(b), 70) + b.v * 14 > Math.min(near(a), 70) + a.v * 14 ? b : a));
    got.push(pick);
    cells.splice(cells.indexOf(pick), 1);
  }
  return got;
}

/* ── Motion ── */
function clock(T, start) {
  const loc = (t) => (((t - start) % T) + T) % T;
  return {
    T,
    loc,
    /** Values over one loop: outside of the given points it rests at `rest`. Points are [second, value or list] */
    keys(attr, pts, rest, type) {
      const list = (v) => (Array.isArray(v) ? v : [v]),
        first = loc(pts[0][0]),
        P = pts.map(([t, v]) => [first + (t - pts[0][0]), list(v)]),
        R = list(rest),
        end = P.at(-1)[0];
      const val = (t) => {
        for (const s of [t, t + T]) {
          if (s < P[0][0] - 1e-6 || s > end + 1e-6) continue;
          for (let i = 1; i < P.length; i++)
            if (s <= P[i][0] + 1e-6) {
              const [a, va] = P[i - 1],
                [b, vb] = P[i],
                q = b - a < 1e-6 ? 1 : clamp((s - a) / (b - a));
              return va.map((x, k) => lerp(x, vb[k], q));
            }
        }
        return R;
      };
      const eps = 0.004,
        at = new Set([0, T]);
      for (const [t] of P) at.add(+(t % T).toFixed(4));
      for (const t of [P[0][0] - eps, end + eps]) at.add(+(((t % T) + T) % T).toFixed(4));
      const ks = [...at].sort((a, b) => a - b),
        vs = ks.map((t) =>
          val(t === T ? 0 : t)
            .map((v) => n(v, 2))
            .join(' ')
        );
      const time = `values="${vs.join(';')}" keyTimes="${ks.map((t) => n(t / T, 5)).join(';')}" dur="${n(
        T,
        3
      )}s" repeatCount="indefinite"`;
      return type
        ? `<animateTransform attributeName="transform" type="${type}" ${time}/>`
        : `<animate attributeName="${attr}" ${time}/>`;
    },
  };
}

/* ── The light follows him ── */
/** Ahead of him the windows only smoulder, under his feet the house flares up, behind him it burns. Points are [second after he came, strength] */
const BURN = [
    [0, 0],
    [0.09, 1],
  ],
  FLASH = [
    [0, 0],
    [0.09, 1],
    [0.75, 0],
  ],
  CLIMB = [
    [0.1, 0],
    [0.7, 1],
  ];
/** What one house shows during the loop of T seconds when he comes at second `at`. The copies of a house are one loop apart, so there is no seam */
function follow(points, at, T) {
  const value = (s) => {
      const i = points.findIndex(([q]) => s < q);
      if (i < 1) return points.at(i)[1]; // before the first point or after the last one
      const [a, va] = points[i - 1],
        [b, vb] = points[i];
      return lerp(va, vb, (s - a) / (b - a));
    },
    ks = [0, ...points.map(([s]) => at + s).filter((t) => t > 0.002 && t < T - 0.002), T],
    vs = ks.map((t) => n(value(t - at), 2));
  return {
    rest: vs[0],
    move: vs.every((v) => v === vs[0])
      ? ''
      : `<animate attributeName="opacity" values="${vs.join(';')}" keyTimes="${ks.map((t) => n(t / T, 5)).join(';')}" dur="${n(
          T,
          3
        )}s" repeatCount="indefinite"/>`,
  };
}

/* ── The samurai ── */
const deg = (a) => (-a * 180) / Math.PI;
/** One bone drawn along +y from its joint */
const boneImage = (name, len, broad = 1) => {
  const [w, h, u, v, a, long] = body.parts[name],
    c = broad / body.q,
    k = len / long / body.q;
  return `<image id="b-${name}" width="${w}" height="${h}" x="${-u}" y="${-v}" transform="matrix(${n(c * Math.cos(a), 3)} ${n(
    k * Math.sin(a),
    3
  )} ${n(-c * Math.sin(a), 3)} ${n(k * Math.cos(a), 3)} 0 0)" href="${data(`body/${name}.webp`)}"/>`;
};
const PARTS = [
  ['uaS', ARM[0]],
  ['faS', ARM[1]],
  ['thS', LEG[0] * 0.85],
  ['knS', 16],
  ['shS', LEG[1]],
  ['ftS', 24],
];
const bodyDefs = () =>
  [
    ...PARTS.flatMap(([p, l]) => [boneImage(p, l), boneImage(`${p}-far`, l)]),
    boneImage('chS', BODY * 0.655, 1.12),
    boneImage('skS', 61, 1.08),
    boneImage('h3', 53),
    boneImage('h2', 53),
    boneImage('h1', 53),
    boneImage('katana', 122, 1.45),
    ...[0, 1].flatMap((k) => Array.from({ length: LINKS }, (_, i) => boneImage(`cloth${k + 1}-${i}`, LINK, k ? 1.6 : 1.4))),
  ].join('');
// far limbs share the joints of the near ones
for (const [p] of PARTS) body.parts[`${p}-far`] = body.parts[p];

/** Joint angles of every frame, each relative to its parent */
function joints(f) {
  const s = f.torso,
    [a0, a1] = f.armA,
    [b0, b1] = f.armB,
    leg = ([t, k], boot) => [deg(t), deg(k), deg(boot - t - k), deg(k * 0.52)],
    bend = ([, k]) => lerp(2, 11, clamp((Math.hypot(LEG[0] + LEG[1] * Math.cos(k), LEG[1] * Math.sin(k)) / 2 - 44) / 22));
  return {
    torso: deg(s),
    skirt: deg(f.skirt - s),
    head: deg(f.head - s),
    armA: deg(a0),
    foreA: deg(a1),
    armB: deg(b0),
    foreB: deg(b1),
    far: leg(f.legA, f.boots[0]),
    near: leg(f.legB, f.boots[1]),
    kneeA: bend(f.legA),
    kneeB: bend(f.legB),
    scarf: f.scarf.map((q) => q.map((a, i) => deg(a - (i ? q[i - 1] : s)))),
  };
}
/** `turn(path, inner, x, y)` wraps a part into a joint. The same drawing serves the live samurai and his frozen shadows */
function figure(turn, extra = '') {
  const use = (id) => `<use href="#b-${id}"/>`,
    tail = (k) => {
      let g = '';
      for (let i = LINKS - 1; i >= 0; i--) g = turn(['scarf', k, i], use(`cloth${k + 1}-${i}`) + g, 0, i ? LINK : 0);
      return g;
    };
  const arm = (a, b, far, blade) =>
    turn(
      [a],
      use(`uaS${far}`) +
        turn([b], (blade ? `<g transform="translate(0 ${ARM[1]})">${use('katana')}</g>` : '') + use(`faS${far}`), 0, ARM[0]),
      -2,
      20 - BODY
    );
  const leg = (q, bend, far) =>
    turn(
      [q, 0],
      `<g transform="translate(0 ${n(LEG[0] * 0.15)})">${use(`thS${far}`)}</g>` +
        turn([q, 1], turn([q, 2], use(`ftS${far}`), 0, LEG[1]) + use(`shS${far}`), 0, LEG[0]) +
        `<g transform="translate(0 ${LEG[0]})">${turn(
          [q, 3],
          turn([bend], `<g transform="translate(0 -10)">${use(`knS${far}`)}</g>`, 0, 0, 'slide'),
          0,
          0
        )}</g>`,
      0,
      0
    );
  return (
    turn(
      ['torso'],
      `<g transform="translate(-15 ${n(7 - BODY)})"><g transform="translate(0 2)">${tail(1)}</g>${tail(0)}</g>` +
        arm('armB', 'foreB', '-far'),
      0,
      0
    ) +
    leg('far', 'kneeA', '-far') +
    leg('near', 'kneeB', '') +
    turn(
      ['torso'],
      turn(['skirt'], use('skS'), 0, -BODY * 0.345) +
        `<g transform="translate(0 ${-BODY})">${use('chS')}</g>` +
        arm('armA', 'foreA', '', true) +
        turn(['head'], extra || use('h3'), 3, 2 - BODY),
      0,
      0
    )
  );
}
const pull = (o, path) => path.reduce((q, k) => q[k], o);
const frozen = (f, z) => {
  const j = joints(f);
  return `<g transform="translate(${n(f.x, 2)} ${n(f.y, 2)}) scale(${z})">${figure((path, inner, x, y, how) => {
    const v = pull(j, path),
      move = x || y ? `translate(${n(x)} ${n(y)})` : '';
    return `<g transform="${move}${how === 'slide' ? `translate(${n(v)} 0)` : `rotate(${n(v)})`}">${inner}</g>`;
  })}</g>`;
};
/** lap: how far from the start he is when the loop ends, on a street that goes round */
function alive(frames, z, T, extra, lap) {
  const js = frames.map(joints),
    time = `dur="${n(T, 3)}s" repeatCount="indefinite"`;
  const turn = (path, inner, x, y, how) => {
    // unwrap, then close the loop with the same angle plus whole turns
    let last = null;
    const v = js.map((j) => {
      let a = pull(j, path);
      if (how !== 'slide' && last !== null) a += 360 * Math.round((last - a) / 360);
      last = a;
      return a;
    });
    v.push(how === 'slide' ? v[0] : v[0] + 360 * Math.round((last - v[0]) / 360));
    // the scarf moves softly, half of the frames are enough for it
    const some = path[0] === 'scarf' ? Math.round(js.length / 2) : 0,
      thin = some
        ? Array.from({ length: some + 1 }, (_, i) => {
            const p = (i * js.length) / some,
              k = Math.min(Math.floor(p), js.length - 1);
            return lerp(v[k], v[k + 1], p - k);
          })
        : v;
    const values = thin.map((a) => n(a)).join(';'),
      g =
        how === 'slide'
          ? `<g><animateTransform attributeName="transform" type="translate" values="${values}" ${time}/>${inner}</g>`
          : `<g transform="rotate(${n(
              v[0]
            )})"><animateTransform attributeName="transform" type="rotate" values="${values}" ${time}/>${inner}</g>`;
    return x || y ? `<g transform="translate(${n(x)} ${n(y)})">${g}</g>` : g;
  };
  const xy = [...frames, { x: frames[0].x + lap, y: frames[0].y }].map((f) => `${n(f.x, 2)} ${n(f.y, 2)}`);
  return `<g transform="translate(${xy[0]})"><animateTransform attributeName="transform" type="translate" values="${xy.join(
    ';'
  )}" ${time}/><g transform="scale(${z})">${figure(turn, extra)}</g></g>`;
}

/* ── The picture ── */
export function drawCity(projects, kind = 'wide', { still = false } = {}) {
  const K = KIND[kind],
    { W, H, water } = K,
    { towers, gap, ring, length } = plan(projects, K),
    size = K.z / 0.189,
    tall = towers.find((t) => t.top),
    first = towers[0],
    lastT = towers.at(-1),
    out = [],
    defs = [],
    seen = new Set();
  const image = (id, file, w, h) => {
    if (!seen.has(id)) {
      seen.add(id);
      defs.push(`<image id="${id}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none" href="${data(file)}"/>`);
    }
    return `#${id}`;
  };
  const r = random(97),
    pick = (a, b) => a + r() * (b - a),
    use = (href, x, y, more = '') => `<use href="${href}" x="${n(x)}" y="${n(y)}"${more}/>`,
    loop = (attr, values, dur, begin = 0, type) =>
      still
        ? ''
        : type
        ? `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${n(dur, 2)}s" begin="${n(
            -begin,
            2
          )}s" repeatCount="indefinite"/>`
        : `<animate attributeName="${attr}" values="${values}" dur="${n(dur, 2)}s" begin="${n(
            -begin,
            2
          )}s" repeatCount="indefinite"/>`;

  /* The road: a dark neighbour on each side, he comes from one and leaves over the other */
  // on a narrow roof the block is smaller and stands a little to the left, so he does not land inside it
  const narrow = tall.w < 97 * size + K.block,
    bw = narrow ? clamp(tall.w * 0.28, 20, K.block) : K.block,
    cut = tall.x + tall.w * (narrow ? 0.44 : 0.5),
    stop = towers.filter((t) => !t.top && t.w > 84 * size).sort((a, b) => a.x - b.x)[0],
    roof = (t, dx = 0) => ({
      a: t.x + dx + 1,
      b: t.x + dx + t.w - 1,
      y: t.y,
      act: t.top ? 'cut' : t === stop ? 'look' : undefined,
    });
  const left = { a: -400, b: first.x - gap, y: Math.min(water - 58, first.y + 34 * size) },
    right = { a: lastT.x + lastT.w + gap, b: W + 400, y: Math.min(water - 52, lastT.y + 40 * size) };
  let way,
    view = null;
  if (ring) {
    // too many towers for the picture: the world is a ring and the picture follows him
    const lap = (k) => towers.map((t) => roof(t, k * length)),
      all = [...lap(0), ...lap(1), ...lap(2).slice(0, 1)],
      from = towers[0].x + 12;
    // two laps are planned and the second one is shown: it starts exactly as it ends. He hurries a little when the lap gets longer than 16 seconds
    let m = 0;
    for (let hurry = 1; hurry < 1.3; hurry += 0.05) {
      way = route({
        roofs: all,
        z: K.z,
        speed: K.speed * hurry,
        calm: 1 / hurry,
        from,
        to: from + 2 * length,
        blocks: [0, 1].map((k) => ({ x: cut + k * length, w: bw })),
      });
      m = way.frames.findIndex((q) => q.x >= from + length);
      if ((way.frames.length - m) / FPS <= 15.9) break;
    }
    // the lap ends where it began, otherwise he lands on the first roof twice
    const f = way.frames,
      over = f.findIndex((q) => q.x >= from + 2 * length);
    way.frames = f.slice(m, over < 0 ? undefined : over);
    way.seconds = way.frames.length / FPS;
    way.events = way.events.filter((e) => e.t >= m / FPS && e.t < m / FPS + way.seconds).map((e) => ({ ...e }));
    way.t0 = m / FPS;
    view = true;
  } else {
    // a short road is taken slower, so that the loop lasts about ten seconds
    for (let ease = 0; ease < 5 && !(way?.seconds >= 10); ease++)
      way = route({
        roofs: [left, ...towers.map((t) => roof(t)), right],
        z: K.z,
        speed: K.speed * (1 - 0.055 * ease),
        calm: 1 + 0.2 * ease,
        from: -22 * size,
        to: W + 50 * size,
        blocks: [{ x: cut, w: bw }],
      });
    way.t0 = 0;
  }
  const shift0 = ring ? length : 0,
    event = (kindOf) => way.events.filter((e) => e.kind === kindOf),
    hit = event('cut')[0],
    F = way.frames,
    T = way.seconds,
    flight = F.map((f, i) => [f, i])
      .filter(([f]) => f.t < hit.t && f.mark !== null && f.mark !== 'look' && f.t > hit.t - 2.6)
      .map(([, i]) => i),
    poster = still ? F.findIndex((f) => f.t >= hit.end + 0.42) : flight[Math.floor(flight.length * K.first)] ?? 0,
    start = F[poster].t,
    time = clock(T, start),
    frames = [...F.slice(poster), ...F.slice(0, poster)],
    // the cut: the blade goes through, the top half slides, the block falls apart
    t1 = hit.t,
    tc = t1 + 0.06,
    slide = tc + 0.42,
    burst = tc + 0.72;
  const X = (x) => x - shift0;
  for (const f of frames) f.x = X(f.x);
  let cams = null;
  if (ring) {
    // soft camera, one lap per loop
    const raw = frames.map((f) => f.x),
      N = raw.length,
      wrapAt = frames.findIndex((f, i) => i && f.x < frames[i - 1].x - length / 2),
      un = raw.map((x, i) => (wrapAt > 0 && i >= wrapAt ? x + length : x));
    let c = un[0];
    const pass = [];
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < N; i++) {
        const goal = un[i] + k * length;
        c += (goal - c) * (1 - Math.exp(-2.6 / FPS));
        pass.push(c);
      }
    cams = pass.slice(2 * N).map((c, i) => c - 2 * length - W * 0.4);
    frames.forEach((f, i) => {
      f.x = un[i];
    });
  }
  const copies = ring ? [-1, 0, 1, 2].map((k) => k * length) : [0],
    shown = (x, w) => !ring || (x + w > Math.min(...cams) - 20 && x < Math.max(...cams) + W + 20);

  /* Sky, moon, the far city */
  const my = clamp(tall.y - 8, K.moon * 0.86, 190),
    mx = ring ? W * 0.56 : clamp(tall.x + tall.w * 0.3, K.moon * 0.7, W - K.moon * 0.7),
    R = K.moon;
  defs.push(
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040506"/><stop offset=".42" stop-color="#090a0d"/><stop offset=".72" stop-color="#1a1c23"/><stop offset=".89" stop-color="#383c47"/><stop offset="1" stop-color="#474b58"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#e3e8f2" stop-opacity=".50"/><stop offset=".42" stop-color="#a9b1c1" stop-opacity=".25"/><stop offset=".7" stop-color="#6a7182" stop-opacity=".09"/><stop offset="1" stop-color="#3a3f4c" stop-opacity="0"/></radialGradient><linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6c7384" stop-opacity="0"/><stop offset="1" stop-color="#6c7384" stop-opacity=".40"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15171c"/><stop offset=".35" stop-color="#08090b"/><stop offset="1" stop-color="#030304"/></linearGradient><radialGradient id="spark"><stop offset="0" stop-color="#ffd9c4"/><stop offset=".28" stop-color="#ff5a40" stop-opacity=".9"/><stop offset="1" stop-color="#ff1420" stop-opacity="0"/></radialGradient><radialGradient id="lamp"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#cdd8ee" stop-opacity=".75"/><stop offset="1" stop-color="#8f9bb4" stop-opacity="0"/></radialGradient><radialGradient id="eye"><stop offset="0" stop-color="#fff"/><stop offset=".16" stop-color="#eaf6ff" stop-opacity=".95"/><stop offset=".45" stop-color="#ff8a80" stop-opacity=".35"/><stop offset="1" stop-color="#ff2030" stop-opacity="0"/></radialGradient><radialGradient id="dust"><stop offset="0" stop-color="#d6dae2" stop-opacity=".6"/><stop offset="1" stop-color="#a8aebb" stop-opacity="0"/></radialGradient><linearGradient id="swing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff1c2a" stop-opacity="0"/><stop offset=".45" stop-color="#ff2a34" stop-opacity=".5"/><stop offset="1" stop-color="#ffd9cc" stop-opacity=".9"/></linearGradient><radialGradient id="flare"><stop offset="0" stop-color="#fff1e8" stop-opacity=".95"/><stop offset=".3" stop-color="#ff4a4a" stop-opacity=".6"/><stop offset="1" stop-color="#ff1420" stop-opacity="0"/></radialGradient>`
  );
  out.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  for (let i = 0; i < W / 20; i++)
    out.push(
      `<circle cx="${n(pick(0, W))}" cy="${n(pick(4, 150))}" r="${n(pick(0.35, 0.8), 2)}" fill="#dfe6f4" opacity="${n(
        pick(0.12, 0.5),
        2
      )}"/>`
    );
  out.push(
    `<circle cx="${n(mx)}" cy="${n(my)}" r="${n(R * 2.3)}" fill="url(#glow)"/>`,
    use(image('moon', 'art/moon.webp', 2 * R, 2 * R), mx - R, my - R)
  );
  const mist = image('mist', 'art/mist.webp', 430, 72);
  for (let i = 0; i < W / 240; i++) {
    const x = ((i * 0.37 + 0.62) % 1) * W - 215,
      y = pick(6, 120);
    out.push(
      `<g opacity="${n(pick(0.1, 0.2), 2)}">${loop(
        '',
        `0 0;${n(pick(-60, 60))} 0;0 0`,
        pick(40, 60),
        pick(0, 40),
        'translate'
      )}${use(mist, x, y)}</g>`
    );
  }
  const cloud = image('cloud', 'art/cloud.webp', R * 3, R * 0.3); // above his head and below the roof, never behind him
  for (const [dy, dur, at, op] of [
    [-0.86, 58, 0.42, 1],
    [0.3, 74, 0.2, 1],
  ])
    out.push(
      `<g opacity="${op}"><g transform="translate(${n(mx - R * 1.4)} ${n(my + dy * R)})">${loop(
        '',
        `${n(mx - R * 4)} ${n(my + dy * R)};${n(mx + R * 1.3)} ${n(my + dy * R)}`,
        dur,
        dur * at,
        'translate'
      )}<use href="${cloud}"/></g>${loop('opacity', `0;${op};${op};0`, dur, dur * at)}</g>`
    );
  const fw = art.far[0] * 0.72 * K.far,
    fh = art.far[1] * 0.72 * K.far,
    far = image('far', 'art/far.webp', fw, fh);
  for (let x = kind === 'wide' ? 0 : -fw * 0.3; x < W; x += fw - 0.5) out.push(use(far, x, water - fh));
  out.push(`<rect y="${water - 120}" width="${W}" height="120" fill="url(#haze)"/>`);
  /* Fog drifts between the far city and the towers */
  for (let i = 0; i < Math.ceil(W / 240) + 1; i++) {
    const x = i * 240 - 170 + pick(-30, 30),
      y = water - pick(62, 84),
      go = pick(26, 46) * (i % 2 ? -1 : 1);
    out.push(
      `<g opacity="${n(pick(0.34, 0.6), 2)}">${loop('', `0 0;${n(go)} 0;0 0`, pick(19, 31), pick(0, 19), 'translate')}${use(
        mist,
        x,
        y
      )}</g>`
    );
  }

  /* Towers */
  const world = [],
    slice = (t, h) => {
      const id = image(`t-${t.style}`, `art/${t.style}.webp`, t.art.w, t.art.h),
        v = h + t.art.top,
        part = (x, w, from) =>
          `<svg x="${n(x, 2)}" y="${-t.art.top}" width="${n(w * t.k, 2)}" height="${n(v)}" viewBox="${n(from, 2)} 0 ${n(
            w,
            2
          )} ${n(v)}" preserveAspectRatio="none"><use href="${id}"/></svg>`;
      return t.c === 7 ? part(0, t.art.w, 0) : part(0, t.cutL, 0) + part(t.cutL * t.k, t.art.w - t.cutR, t.cutR);
    };
  const prop = (name, x, y, op = 1) => {
    const [w, h] = art.props[name];
    return use(image(`p-${name}`, `art/prop-${name}.webp`, w, h), x - w / 2, y - h + 1.5, op < 1 ? ` opacity="${op}"` : '');
  };
  if (!ring) {
    // dark neighbours at the edges
    const block = (style, x, w, y) => {
      const t = { ...facade(style, clamp(w, 40, 220)), h: water - y };
      return `<g transform="translate(${n(x)} ${n(y)})">${slice(t, t.h)}<rect x="0" y="0" width="${n(t.w)}" height="${n(
        t.h
      )}" fill="#040507" opacity=".5"/></g>`;
    };
    if (left.b > 6) {
      const w = Math.max(left.b + 30, 96);
      world.push(block('works', left.b - w, w, left.y));
      if (left.b > 40) world.push(prop('tank', left.b * 0.32, left.y));
    }
    if (right.a < W - 6) {
      world.push(block('stone', right.a, Math.max(W - right.a + 30, 96), right.y));
      if (W - right.a > 40) world.push(prop('torii', lerp(right.a, W, 0.62), right.y));
    }
  }
  const houses = [],
    boards = [],
    own = ['pipes', 'dish', 'fans', 'box', 'mast', 'cabin'];
  /* When he comes to each house, in seconds of the loop, for its copy number 0. The tallest one waits until the bug is cut */
  const laps = (e) => Math.floor(e.roof / towers.length) - 1,
    comes = (t, i) => {
      if (!ring) return 0;
      if (t.top) return burst - start;
      const e = event('land').find((q) => q.roof % towers.length === i);
      return e ? e.t - start - laps(e) * T : -T;
    };
  /** Shines only as bright as its house. In a still picture, and on a street that fits the frame, every light is on */
  const burning = (h, points, inner) => {
    if (still || !ring) return inner;
    const { rest, move } = follow(points, h.at, T);
    return move ? `<g opacity="${rest}">${move}${inner}</g>` : rest === '0' ? '' : rest === '1' ? inner : `<g opacity="${rest}">${inner}</g>`;
  };
  /** What moves by chance is made once for a house and repeated in its copies: nothing jumps when the loop starts again */
  const once = (make) => {
    const made = new Map();
    return (h) => {
      if (!made.has(h.t)) made.set(h.t, make(h.t));
      return h.dx ? `<g transform="translate(${n(h.dx)} 0)">${made.get(h.t)}</g>` : made.get(h.t);
    };
  };
  const flare = (x, y, size, more, inner = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(size)}" fill="url(#flare)"${more}>${inner}</circle>`;
  /* The light of the signs: one soft gradient and one wet reflection for every colour */
  const tints = new Map(),
    tint = (color) => {
      if (!tints.has(color)) {
        tints.set(color, tints.size);
        const id = tints.size - 1;
        defs.push(
          `<radialGradient id="g${id}"><stop offset="0" stop-color="${color}" stop-opacity=".85"/><stop offset=".3" stop-color="${color}" stop-opacity=".48"/><stop offset=".64" stop-color="${color}" stop-opacity=".15"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
        );
      }
      return tints.get(color);
    };
  towers.forEach((t, i) => {
    const { board } = t;
    t.lights = lit(t, t.merged, K);
    const [lw, lh] = t.art.lit,
      glass = image(`l-${t.style}`, `art/${t.style}-lit.webp`, lw, lh),
      glow = `<ellipse cx="${n(t.glow[0])}" cy="${n(t.glow[1])}" rx="${n(t.w * 0.95)}" ry="${n(t.glow[1] + 30)}" fill="url(#g${tint(t.color)})"/>`,
      panes = (href) => t.lights.map((c) => use(href, c.x - lw / 2, c.y - lh / 2)).join(''),
      lamps = panes(glass),
      wall = slice(t, t.h) + glow + (ring && !still ? panes(image(`e-${t.style}`, `art/${t.style}-ember.webp`, lw, lh)) : ''),
      at = comes(t, i);
    if (ring) defs.push(`<g id="w${i}">${wall}</g><g id="o${i}">${lamps}</g><g id="n${i}">${board}</g>`);
    // his step: the edge of the roof and the wall flare up in the colour of the project, the windows in red
    if (ring && !still)
      defs.push(
        `<g id="f${i}">${glow}<g fill="none" stroke-linecap="round"><path d="M2 .5H${n(t.w - 2)}" stroke="${t.color}" stroke-width="2.6"/><path d="M4 .3H${n(
          t.w - 4
        )}" stroke="#fff" stroke-width=".9" stroke-opacity=".8"/></g>${
          t.top ? '' : t.lights.map((c) => flare(c.x, c.y, Math.max(...t.art.win) * 1.05, ' opacity=".6"')).join('')
        }</g>`
      );
    for (const dx of copies) {
      const x = t.x + dx;
      if (!shown(x, t.w)) continue;
      const h = { t, dx, at: at + (dx / length) * T },
        put = (id) => `<use href="#${id}${i}" x="${n(x)}" y="${t.y}"/>`,
        roomy = t.w > 118 && !t.top;
      houses.push(h);
      if (roomy) world.push(prop(own[hash(t.repo) % own.length], x + t.w * (i % 2 ? 0.86 : 0.14), t.y));
      world.push(
        ring ? put('w') + burning(h, BURN, put('o')) + (still ? '' : burning(h, FLASH, put('f'))) : `<g transform="translate(${n(x)} ${t.y})">${wall}${lamps}</g>`
      );
      boards.push(ring ? put('n') : `<g transform="translate(${n(x)} ${t.y})">${board}</g>`);
    }
  });
  world.push(
    `<rect x="${ring ? n(Math.min(...cams) - 40) : 0}" y="${water - 46}" width="${
      ring ? n(length + W * 2) : W
    }" height="46" fill="url(#haze)"/>`
  );

  /* The block with the bug and what is left of it */
  const bx = cut,
    by = tall.y - bw - 1.5,
    live = [],
    cells = [],
    q = bw / 5,
    bug = outline('text', 'bug', bw * 0.46),
    k0 = [bx - bw / 2, by + bw * 0.86],
    k1 = [bx + bw / 2, by + bw * 0.12];
  defs.push(
    `<linearGradient id="bug" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a58"/><stop offset=".45" stop-color="#d3111f"/><stop offset="1" stop-color="#7a0811"/></linearGradient><clipPath id="up"><path d="M${n(
      bx - bw
    )} ${n(by - bw)}H${n(bx + bw)}V${n(k1[1] - (((k0[1] - k1[1]) / bw) * bw) / 2)}L${n(bx - bw)} ${n(
      k0[1] + (((k0[1] - k1[1]) / bw) * bw) / 2
    )}Z"/></clipPath><clipPath id="low"><path d="M${n(bx - bw)} ${n(by + bw * 2)}H${n(bx + bw)}V${n(
      k1[1] - (((k0[1] - k1[1]) / bw) * bw) / 2
    )}L${n(bx - bw)} ${n(k0[1] + (((k0[1] - k1[1]) / bw) * bw) / 2)}Z"/></clipPath><g id="cube"><rect x="${n(
      bx - bw / 2
    )}" y="${n(by)}" width="${bw}" height="${bw}" rx="3.5" fill="url(#bug)"/><rect x="${n(bx - bw / 2 + 0.6)}" y="${n(
      by + 0.6
    )}" width="${n(bw - 1.2)}" height="${n(
      bw - 1.2
    )}" rx="3" fill="none" stroke="#ffb9ae" stroke-width="1" stroke-opacity=".85"/><path d="M${n(bx - bw / 2 + 4)} ${n(
      by + 3.2
    )}H${n(
      bx + bw / 2 - 4
    )}" stroke="#fff" stroke-width="1" stroke-opacity=".5" stroke-linecap="round"/><path transform="matrix(${n(bug.k, 4)} 0 0 ${n(
      -bug.k,
      4
    )} ${n(bx - bug.w / 2, 2)} ${n(by + bw / 2 + bug.cap * 0.42, 2)})" d="${bug.d}" fill="#fff6f0"/></g>`
  );
  // the next block shows up while he rests on the first roof, so he has something to wait for. On a street that goes round it drops ahead of him, at the edge of the picture
  const rest = event('look')[0],
    back = (ring ? hit.t0 - (0.36 * W) / K.speed : Math.min(hit.t0 - 2.1, Math.max((rest?.t ?? 99) + 0.55, hit.t0 - 4.2))) + T,
    fall = [
      [back, [0, -26]],
      [back + 0.3, [0, 0]],
      [back + 0.38, [0, -3.4]],
      [back + 0.48, [0, 0]],
    ],
    arc = hit.blade.map(([a, b]) => [
      [X(a[0]), a[1]],
      [X(b[0]), b[1]],
    ]),
    lx = -bw * 0.17,
    ly = (bw * 0.17 * (k0[1] - k1[1])) / bw;
  const swing = arc.slice(Math.floor(arc.length * 0.16)),
    tips = swing.map(([, b]) => b),
    roots = swing.map(([a, b], i) => {
      const q = 1 - 0.62 * (i / (swing.length - 1)) ** 1.4;
      return [lerp(a[0], b[0], q), lerp(a[1], b[1], q)];
    }),
    poly = (l) => l.map((v) => `${n(v[0])} ${n(v[1])}`).join('L'),
    trail = `M${poly(tips)}L${poly([...roots].reverse())}Z`,
    slash = `M${n(k0[0] - 9)} ${n(k0[1] + 6.6)}L${n(k1[0] + 9)} ${n(k1[1] - 6.6)}`,
    scene = [];
  const halves = (a, b) =>
    `<g clip-path="url(#up)">${a}<use href="#cube"/></g><g clip-path="url(#low)">${b}<use href="#cube"/></g>`;
  if (still)
    scene.push(
      `<circle cx="${n(bx)}" cy="${n(by + bw / 2)}" r="${n(
        bw * 1.25
      )}" fill="url(#flare)" opacity=".45"/><g transform="translate(${n(lx)} ${n(
        ly
      )})"><g clip-path="url(#up)"><use href="#cube"/></g></g><g clip-path="url(#low)"><use href="#cube"/></g><path d="${slash}" stroke="#ff5648" stroke-width="3.4" stroke-opacity=".5" stroke-linecap="round"/><path d="${slash}" stroke="#fff3ea" stroke-width="1.3" stroke-linecap="round"/>`
    );
  else {
    const K0 = (p, rest, attr = 'opacity', type) => time.keys(attr, p, rest, type);
    scene.push(
      `<circle cx="${n(bx)}" cy="${n(by + bw / 2)}" r="${n(bw * 1.25)}" fill="url(#flare)" opacity=".34">${K0(
        [
          [t1, 0.34],
          [tc, 1],
          [tc + 0.3, 0.6],
          [burst, 0.85],
          [burst + 0.5, 0],
          [back, 0],
          [back + 0.5, 0.34],
        ],
        0.34
      )}</circle>`
    );
    scene.push(
      `<g>${K0(
        [
          [t1, 1],
          [burst, 1],
          [burst + 0.02, 0],
          [back, 0],
          [back + 0.22, 1],
        ],
        1
      )}<g>${K0(
        [
          [hit.t0, [0, 0]],
          [hit.t0 + 0.12, [0.7, -0.5]],
          [hit.t0 + 0.2, [-0.6, 0.2]],
          [hit.t0 + 0.28, [0.6, -0.3]],
          [hit.t0 + 0.36, [0, 0]],
          ...fall,
        ],
        [0, 0],
        '',
        'translate'
      )}<g clip-path="url(#up)"><g>${K0(
        [
          [slide, [0, 0]],
          [slide + 0.12, [lx * 0.25, ly * 0.25]],
          [burst, [lx, ly]],
          [burst + 0.02, [lx, ly]],
          [burst + 0.2, [0, 0]],
        ],
        [0, 0],
        '',
        'translate'
      )}<use href="#cube"/></g></g><g clip-path="url(#low)"><use href="#cube"/></g></g></g>`
    );
    if (ring) {
      // the street goes round: at the end of the loop he runs towards the same house one lap further, its block has to be there
      const wait = (v) => [
        [start + 0.02, 0],
        [back, 0],
        [back + 0.22, v],
        [start + T - 0.01, v],
      ];
      scene.push(
        `<g transform="translate(${n(length)} 0)">${flare(bx, by + bw / 2, bw * 1.25, ' opacity="0"', K0(wait(0.34), 0.34))}<g opacity="0">${K0(
          wait(1),
          1
        )}<g>${K0(fall, [0, 0], '', 'translate')}<use href="#cube"/></g></g></g>`
      );
    }
    scene.push(
      `<g fill="none" stroke-linecap="round" opacity="0">${K0(
        [
          [tc - 0.03, 0],
          [tc, 1],
          [slide, 0.95],
          [burst, 0.5],
          [burst + 0.05, 0],
        ],
        0
      )}<path d="${slash}" stroke="#ff4a3c" stroke-width="4.4" stroke-opacity=".45"/><path d="${slash}" stroke="#fff6ee" stroke-width="1.5"/></g>`
    );
    for (let i = 0; i < 25; i++) {
      // it falls apart into squares, like a contribution graph
      const cx = bx - bw / 2 + ((i % 5) + 0.5) * q,
        cy = by + (Math.floor(i / 5) + 0.5) * q,
        high = cy < k0[1] + ((cx - k0[0]) * (k1[1] - k0[1])) / bw,
        vx = pick(-34, 58) + (cx - bx) * 1.6,
        vy = -pick(40, 150),
        g = 330,
        life = pick(0.75, 1.15),
        x0 = cx + (high ? lx : 0),
        y0 = cy + (high ? ly : 0),
        pts = [];
      for (let k = 0; k <= 7; k++) {
        const s = (life * k) / 7;
        let y = y0 + vy * s + (g * s * s) / 2;
        const x = x0 + vx * s;
        if (x > tall.x && x < tall.x + tall.w) y = Math.min(y, tall.y - q * 0.4);
        pts.push([burst + s, [x, y]]);
      }
      const w = q * pick(0.62, 0.9);
      cells.push(
        `<g opacity="0">${K0(
          [
            [burst - 0.01, 0],
            [burst, 1],
            [burst + life * 0.6, 1],
            [burst + life, 0],
          ],
          0
        )}<g>${K0(pts, pts.at(-1)[1], '', 'translate')}<rect x="${n(-w / 2)}" y="${n(-w / 2)}" width="${n(w)}" height="${n(
          w
        )}" rx="1" fill="${['#ff5a52', '#e01c2b', '#a80f1b', '#ffb0a2', '#7a0b14'][Math.floor(pick(0, 5))]}"/></g></g>`
      );
    }
    /* Blade: two frozen shadows and the glowing arc */
    const dash = F.filter((f) => f.t > hit.t && f.t < hit.end),
      shades = [dash[0], dash[Math.floor(dash.length / 2)]].filter(Boolean);
    shades.forEach((f, i) => {
      const at = f.t;
      live.push(
        `<g opacity="0">${K0(
          [
            [at - 0.01, 0],
            [at + 0.03, 0.42 - i * 0.08],
            [at + 0.3, 0],
          ],
          0
        )}${frozen(f, K.z)}</g>`
      );
    });
    live.push(
      `<g opacity="0">${K0(
        [
          [t1 + 0.02, 0],
          [t1 + 0.07, 1],
          [hit.end, 0.95],
          [hit.end + 0.34, 0],
        ],
        0
      )}<path d="${trail}" fill="url(#swing)" stroke="#ff4a40" stroke-width="2.4" stroke-opacity=".25" stroke-linejoin="round"/><path d="M${poly(
        tips.slice(Math.floor(tips.length * 0.3))
      )}" fill="none" stroke="#fff4ec" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></g>`
    );
  }
  /* Dust under his feet */
  if (!still)
    for (const e of way.events) {
      if (!['land', 'push', 'skid', 'cut'].includes(e.kind)) continue;
      const at = e.kind === 'cut' ? e.end : e.t,
        x = X(e.kind === 'cut' ? e.x1 : e.x) + (ring && e.t < start ? length : 0), // what comes before the first frame is played at the end, one lap further
        k = (e.kind === 'land' ? 0.8 + e.hard * 0.8 : e.kind === 'push' ? 0.65 : 0.95) * size;
      if (!ring && (x < -10 || x > W + 10)) continue;
      const puff = `<ellipse cx="-9" cy="-2.5" rx="9" ry="4" fill="url(#dust)"/><ellipse cx="9" cy="-2.5" rx="9" ry="4" fill="url(#dust)"/><ellipse cy="-3.5" rx="7" ry="4.5" fill="url(#dust)"/>`;
      live.push(
        `<g transform="translate(${n(x)} ${n(e.y)})" opacity="0">${time.keys(
          'opacity',
          [
            [at - 0.01, 0],
            [at + 0.04, 0.85],
            [at + 0.55, 0],
          ],
          0
        )}<g>${time.keys(
          '',
          [
            [at, [0.35 * k, 0.5 * k]],
            [at + 0.16, [1.15 * k, 0.95 * k]],
            [at + 0.55, [1.9 * k, 1.25 * k]],
          ],
          [0.35, 0.5],
          'scale'
        )}${puff}</g></g>`
      );
    }

  /* Himself. Eyes flare before the cut and when he looks at you */
  const heads = event('look')[0],
    face = (h, turned) => {
      if (still || !heads) return h === 'h3' ? '<use href="#b-h3"/>' : '';
      const a = heads.t + 0.22,
        b = heads.end - 0.16,
        on = {
          h3: [
            [a, 0],
            [b, 0],
          ],
          h2: [
            [a, 1],
            [a + 0.07, 1],
          ],
          h1: [
            [a + 0.07, 1],
            [b - 0.07, 1],
          ],
          hx: [
            [b - 0.07, 1],
            [b, 1],
          ],
        }[turned];
      return `<g opacity="${h === 'h3' ? 1 : 0}">${time.keys('opacity', on, h === 'h3' ? 1 : 0)}<use href="#b-${h}"/></g>`;
    };
  const eyes = still
    ? ''
    : `<g opacity="0">${time.keys(
        'opacity',
        [
          [hit.t0 + 0.06, 0],
          [hit.t0 + 0.16, 1],
          [hit.t, 0.9],
          [hit.end + 0.1, 0],
        ],
        0
      )}<circle cx="-21" cy="25" r="34" fill="url(#eye)"/></g>${
        heads
          ? `<g opacity="0">${time.keys(
              'opacity',
              [
                [heads.t + 0.42, 0],
                [heads.t + 0.54, 1],
                [heads.t + 0.7, 0.35],
                [heads.end - 0.2, 0],
              ],
              0
            )}<circle cx="-22" cy="26.5" r="20" fill="url(#eye)"/><circle cx="-8" cy="26" r="24" fill="url(#eye)"/></g>`
          : ''
      }`;
  if (still) live.push(frozen(frames[0], K.z));
  else {
    const head = face('h3', 'h3') + face('h2', 'h2') + face('h1', 'h1') + face('h2', 'hx') + eyes,
      wrapped = frames.length - poster,
      hide = ring
        ? ''
        : `<animate attributeName="opacity" calcMode="discrete" values="1;0;1" keyTimes="0;${n(
            (wrapped - 1.5) / frames.length,
            5
          )};${n((wrapped + 0.6) / frames.length, 5)}" dur="${n(T, 3)}s" repeatCount="indefinite"/>`;
    live.push(`<g>${hide}${alive(frames, K.z, T, head, ring ? length : 0)}</g>`);
  }
  /* The windows of the tallest house answer the cut. On a street that fits the frame the others follow in a wave */
  if (!still)
    for (const { t, dx } of houses)
      if (!ring || (t.top && !dx))
        t.lights.forEach((c, k) => {
          const at = burst + (t.top ? 0.02 + k * 0.07 : 0.28 + Math.abs(t.x + c.x - bx) / 900);
          scene.push(
            flare(
              t.x + c.x,
              t.y + c.y,
              Math.max(...t.art.win) * (t.top ? 1.5 : 1.05),
              ' opacity="0"',
              time.keys(
                'opacity',
                [
                  [at, 0],
                  [at + 0.09, t.top ? 0.95 : 0.55],
                  [at + 0.8, 0],
                ],
                0
              )
            )
          );
        });

  /* Sparks climb out of the lit windows and nowhere else */
  const each = houses.reduce((s, h) => s + h.t.lights.length, 0) > 8 ? 2 : 4,
    climb = once((t) => {
      let g = '';
      for (const c of t.lights)
        for (let i = 0; i < each; i++) {
          const w = t.art.win[0] * 0.4,
            x = t.x + c.x + pick(-w, w),
            y = t.y + c.y - t.art.win[1] * 0.2,
            d = pick(4.2, 7.5),
            b = pick(0, 9),
            dx = pick(-16, 22),
            rise = pick(60, 130);
          g += `<circle r="${n(pick(0.9, 1.9))}" fill="url(#spark)" opacity="0">${loop(
            '',
            `${n(x)} ${n(y)};${n(x + dx * 0.3)} ${n(y - rise * 0.5)};${n(x + dx)} ${n(y - rise)}`,
            d,
            b,
            'translate'
          )}${loop('opacity', '0;.95;.7;0', d, b)}</circle>`;
        }
      return g;
    }),
    sparks = still ? [] : houses.map((h) => burning(h, CLIMB, climb(h)));

  const inside = [...world, ...sparks, ...boards, ...scene, ...cells, ...live].join('');
  out.push(
    ring
      ? `<g transform="translate(${n(-(still ? bx - W * 0.45 : cams[0]))} 0)">${
          still
            ? ''
            : `<animateTransform attributeName="transform" type="translate" values="${[...cams, cams[0] + length]
                .map((c) => `${n(-c, 2)} 0`)
                .join(';')}" dur="${n(T, 3)}s" repeatCount="indefinite"/>`
        }${inside}</g>`
      : inside
  );

  /* Water: the moon's path and a trembling streak under every light */
  const sea = H - water;
  out.push(
    `<rect y="${water}" width="${W}" height="${sea}" fill="url(#sea)"/>`,
    use(image('path', 'art/moonpath.webp', R * 1.9, sea * 1.25), mx - R * 0.95, water, ' opacity=".8"')
  );
  const streak = [0, 1].map((k) => image(`s${k}`, `art/streak${k}.webp`, 22, sea * 1.12)),
    tremble = once((t) =>
      t.lights
        .map((c) => {
          const d = pick(1.5, 2.6),
            b = pick(0, 2),
            x = t.x + c.x - 11;
          return `<g>${loop('opacity', '1;.15;1', d, b)}<use href="${streak[0]}" x="${n(x)}" y="${water}"/></g>${
            still
              ? ''
              : `<g opacity=".15">${loop('opacity', '.15;1;.15', d, b)}<use href="${streak[1]}" x="${n(x)}" y="${water}"/></g>`
          }`;
        })
        .join('')
    ),
    drops = houses.map((h) => burning(h, BURN, tremble(h))).join('');
  /* A sign in the water: short ripples of its colour, two drawings take turns */
  for (const k of [0, 1]) {
    let g = '';
    for (let y = 1.6; y < sea; ) {
      const deep = y / sea,
        half = lerp(13, 8, deep) * pick(0.35, 1),
        dx = pick(-4.5, 4.5) * (0.35 + deep);
      g += `<ellipse cx="${n(dx)}" cy="${n(y)}" rx="${n(half)}" ry="${n(lerp(0.75, 1.15, deep), 2)}" opacity="${n(
        0.95 * (1 - deep) ** 0.9 * pick(0.6, 1),
        2
      )}"/>`;
      y += lerp(1.5, 2.7, deep) * pick(0.8, 1.25);
    }
    defs.push(`<g id="r${k}" fill="currentColor">${g}</g>`);
  }
  const mirror = once((t) => {
      const d = pick(2.1, 3.4),
        b = pick(0, 3);
      return `<g transform="translate(${n(t.x + t.w / 2)} ${water})" color="${t.color}"><ellipse cy="2" rx="30" ry="${n(
        sea * 0.95
      )}" fill="url(#g${tint(t.color)})" opacity=".55"/><g opacity=".9">${loop('opacity', '.9;.12;.9', d, b)}<use href="#r0"/></g>${
        still ? '' : `<g opacity=".12">${loop('opacity', '.12;.9;.12', d, b)}<use href="#r1"/></g>`
      }</g>`;
    }),
    wet = houses.map(mirror).join('');
  out.push(
    ring && !still
      ? `<g transform="translate(${n(-cams[0])} 0)"><animateTransform attributeName="transform" type="translate" values="${[
          ...cams,
          cams[0] + length,
        ]
          .filter((_, i, a) => i % 3 === 0 || i === a.length - 1)
          .map((c) => `${n(-c)} 0`)
          .join(';')}" keyTimes="${[...cams, 0]
          .map((_, i, a) => [i, a.length - 1])
          .filter(([i, m]) => i % 3 === 0 || i === m)
          .map(([i, m]) => n(i / m, 5))
          .join(';')}" dur="${n(T, 3)}s" repeatCount="indefinite"/>${wet}${drops}</g>`
      : ring
      ? `<g transform="translate(${n(-(bx - W * 0.45))} 0)">${wet}${drops}</g>`
      : wet + drops
  );
  for (let i = 0; i < 5; i++) {
    const y = water + 6 + i * (sea / 6),
      d = pick(9, 15);
    out.push(
      `<path d="M-120 ${n(y)}H${W + 120}" stroke="#c7d1e4" stroke-width=".7" stroke-opacity="${n(
        0.2 - i * 0.026,
        2
      )}" stroke-dasharray="${n(pick(14, 34))} ${n(pick(20, 60))} ${n(pick(5, 12))} ${n(pick(30, 70))}">${loop(
        '',
        i % 2 ? '0 0;46 0;0 0' : '0 0;-46 0;0 0',
        d,
        pick(0, 9),
        'translate'
      )}</path>`
    );
  }
  /* The embankment */
  out.push(
    `<rect y="${water - 6}" width="${W}" height="7" fill="#07080a"/><rect y="${n(
      water - 6.4
    )}" width="${W}" height=".9" fill="#c3ccde" opacity=".55"/>`
  );
  for (let x = (W % 94) / 2; x < W; x += 94)
    out.push(
      `<rect x="${n(x - 0.7)}" y="${water - 13}" width="1.4" height="7" fill="#15171b"/><circle cx="${n(x)}" cy="${
        water - 14
      }" r="4" fill="url(#lamp)" opacity=".7"/>`
    );
  defs.push(bodyDefs());
  const names = towers.map((t) => `${t.name} (${t.merged})`).join(', ');
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>Projects that merged my code, one lit window for every merged pull request: ${esc(
      names
    )}</title><defs>${defs.join('')}<clipPath id="frame"><rect width="${W}" height="${H}" rx="${kind === 'phone' ? 24 : 22}"/></clipPath></defs><g clip-path="url(#frame)">${out.join('')}</g></svg>\n`,
    info: { seconds: T, towers, frames, events: way.events, ring, hit },
  };
}
