/**
 * The route over the roofs. Plans every push-off and landing, plays the skeleton through them and returns the frames of one loop.
 * calm: how much longer he rests in the still poses
 * roofs: [{ a, b, y, act }] from left to right. act: 'cut' (there is a block to cut), 'look' (stops and looks at you) or nothing
 */
import { clamp, lerp, makeSamurai, POSE, smooth } from './samurai.mjs';

export const FPS = 30;
const SUB = 8,
  H = 1 / (FPS * SUB),
  GRAVITY = 1500;

export function route({ roofs, z, speed, from, to, blocks, calm = 1, pause = 0 }) {
  const he = makeSamurai(z),
    size = z / 0.189,
    frames = [],
    events = [];
  let n = 0,
    mark = null,
    cuts = 0;
  const now = () => n * H,
    shot = () => {
      if (n % SUB === 0) frames.push({ ...he.bones(), t: now(), mark });
    },
    tick = (f) => {
      f();
      n++;
      shot();
    };

  /* Flights first: they decide where every roof is entered and left */
  const jumps = roofs.slice(0, -1).map((r, i) => {
    const q = roofs[i + 1],
      gap = q.a - r.b,
      up = r.y - q.y,
      flip = -up > 58 * size && r.b - r.a > 70 * size,
      room = (o) => (o.act === 'cut' ? 10 : Math.min(26, (o.b - o.a) * 0.2)) * size;
    let T = clamp(0.36 + (Math.max(0, up) * 0.0016) / size + (Math.max(0, -up) * 0.0018) / size, 0.3, 0.72);
    if (flip) T = Math.max(T, 0.66);
    const least = gap + 12 * size,
      most = gap + room(r) + room(q),
      d = clamp(speed * T, least, Math.max(least, most));
    if (flip || speed * T > most) T = Math.max(T * 0.8, d / speed);
    else T = d / speed;
    const spare = d - gap,
      k = clamp(room(r) / (room(r) + room(q)), 0.35, 0.65);
    return { from: r.b - spare * k, to: q.a + spare * (1 - k), T, flip, arc: (GRAVITY * size * T * T) / 8 };
  });

  const runTo = (x, v0, v1, ramp) => {
    /* Try a few step lengths, keep the one that brings the pushing foot to the edge at the right moment */
    const start = he.save(),
      n0 = n,
      x0 = he.x,
      speedAt = (x) => lerp(v0, v1, ramp ? smooth(-0.25, 1, (x - x0) / ramp) : 1);
    let best = null;
    for (let k = 0.8; k <= 1.081; k += 0.01) {
      he.load(start);
      let i = 0;
      while (he.x < x && i++ < 6000) he.run(H, Math.max(28 * size, speedAt(he.x)), k);
      const e = he.push + Math.abs(k - 1) * 0.06;
      if (!best || e < best.e) best = { e, k };
    }
    he.load(start);
    n = n0;
    while (he.x < x) tick(() => he.run(H, Math.max(28 * size, speedAt(he.x)), best.k));
  };
  const stay = (pose, sec, drift = 0) => {
    const m = Math.round(sec / H),
      v = (drift * 3) / sec;
    for (let i = 0; i < m; i++) {
      const k = 1 - i / m;
      tick(() => he.hold(H, pose, v * k * k * H));
    }
  };

  he.ground(-1e6, roofs[0].b, roofs[0].y);
  he.set(from - speed * 0.6, roofs[0].y);
  while (he.x < from) he.run(H, speed);
  shot();
  roofs.forEach((r, i) => {
    const j = jumps[i],
      last = i === roofs.length - 1,
      end = last ? to : j.from;
    he.ground(r.a, r.b, r.y);
    let ramp = 0,
      v0 = speed;
    if (i && jumps[i - 1].flip && r.act !== 'cut') {
      stay(POSE.landing, 0.62 * calm, 5 * size);
      v0 = 40 * size;
      ramp = 34 * size;
    }
    if (r.act === 'look') {
      const x = clamp((r.a + r.b) / 2 - 6 * size, he.x + 8 * size, end - 40 * size);
      if (x > he.x + 24 * size) runTo(x - 16 * size, v0, speed * 0.72, 30 * size);
      events.push({ kind: 'skid', t: now(), x: he.x, y: r.y });
      stay(POSE.brake, 0.3, 14 * size);
      mark = 'look';
      const t = now();
      stay(POSE.crouch, 2.1 * calm);
      events.push({ kind: 'look', t, end: now(), x: he.x, y: r.y });
      mark = null;
      v0 = 40 * size;
      ramp = 34 * size;
    }
    if (r.act === 'cut') {
      const block = blocks[cuts++],
        a = Math.max(block.x - block.w / 2 - 33 * size, r.a + 14 * size),
        b = Math.min(block.x + block.w / 2 + 34 * size, r.b - 16 * size);
      if (a > he.x + 10 * size) runTo(a - 9 * size, speed, speed * 0.8, 40 * size);
      const t0 = now();
      stay(POSE.windup, 0.36, Math.max(0, a - he.x));
      const x0 = he.x,
        m = Math.round(0.13 / H),
        t1 = now(),
        blade = [];
      for (let k = 1; k <= m; k++) {
        const u = k / m,
          x = lerp(x0, b, smooth(0.02, 1, u));
        tick(() => he.dash(H, x, r.y, u));
        const q = he.bones();
        blade.push([q.fist, q.tip]);
      }
      events.push({ kind: 'cut', t0, t: t1, end: now(), x0, x1: b, y: r.y, blade, ghost: frames.length });
      stay(POSE.lunge, 0.72 * calm, 3 * size);
      events.push({ kind: 'go', t: now() });
      v0 = 40 * size;
      ramp = 30 * size;
    }
    runTo(end, v0, speed, ramp);
    if (last) return;
    const q = roofs[i + 1],
      m = Math.max(6, Math.round(j.T / H)),
      x0 = he.x,
      vx = (j.to - x0) / (m * H);
    events.push({ kind: 'push', t: now(), x: x0, y: r.y });
    for (let k = 1; k <= m; k++) {
      const u = k / m,
        y = lerp(r.y, q.y, u) - 4 * j.arc * u * (1 - u);
      mark = `${i}`;
      tick(() => he.fly(H, lerp(x0, j.to, u), y, u, vx, j.flip ? smooth(0.08, 0.9, u) * Math.PI * 2 : 0, j.flip ? 1 : 0));
    }
    mark = null;
    he.ground(q.a, q.b, q.y);
    events.push({
      kind: 'land',
      t: now(),
      x: he.x,
      y: q.y,
      hard: j.flip ? 1 : clamp((q.y - r.y) / 90 + 0.25, 0.15, 0.7),
      roof: i + 1,
    });
  });
  for (let i = 0; i < pause / H || n % SUB; i++) tick(() => he.run(H, speed));
  if (n % SUB === 0) frames.pop();
  return { frames, events, jumps, seconds: frames.length / FPS };
}
