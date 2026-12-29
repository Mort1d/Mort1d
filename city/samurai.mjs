/**
 * The little samurai: a 2D skeleton on springs, seen from the side.
 * Feet are placed on the roof and stay there, the knees are solved from the feet, everything else follows with a delay.
 * Units: one skeleton unit is `z` picture points. Angles are measured from the vertical, forward is positive.
 */
const PI = Math.PI,
  TAU = PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const damp = (a, b, rate, h) => a + (b - a) * (1 - Math.exp(-rate * h));
const wrap = (a) => a - TAU * Math.round(a / TAU);

/** Bone lengths */
export const BODY = 108.6,
  HEAD = 53,
  BLADE = 104,
  ARM = [48.8, 54.3],
  LEG = [64.1, 70.1],
  SOLE = 22.3,
  TOE = 29,
  HEEL = -13;
/** Scarf: links per tail and their length */
export const LINKS = 6,
  LINK = 25;
/** Joint limits: arm with the sword, free arm, far leg, near leg, nod */
const LO = [-2.9, -0.05, -2.9, -0.05, -1.3, -2.4, -1.3, -2.4, -0.7],
  HI = [3.4, 2.5, 3.4, 2.5, 2.1, 0.04, 2.1, 0.04, 0.7];

/** Standing poses: lean, hips forward and up, far foot, near foot, sword arm (shoulder, elbow), free arm, nod */
export const POSE = {
  brake: { p: [0.2, -20, 112, -36, 60, -1, 0.4, 1, 0.55, -0.1], toe: [0, 0.3], k: 300, soft: 0.66 },
  crouch: { p: [-0.5, -10, 92, -44, 34, -1.15, 0.35, 0.5, 1.25, -0.3], k: 200, soft: 0.8 },
  landing: { p: [-0.98, -6, 72, -34, 30, -1.1, 0.3, 0.62, 0.1, -0.5], k: 460, soft: 0.74 },
  windup: { p: [-0.72, -16, 80, -46, 34, -1.5, 0.28, 0.75, 1.5, -0.45], k: 620, soft: 0.8 },
  lunge: { p: [-0.2, 22, 98, -72, 64, 1.78, 0.02, -0.95, 1.5, 0.02], toe: [-0.5, 0], k: 760, soft: 0.7 },
};
/** Air poses: arms, legs, nod */
const AIR = {
  push: [-1.5, 0.5, 1.9, 0.6, -0.55, -0.1, 1.05, -1.5, -0.25],
  leap: [-1.1, 0.5, 1.15, 1.35, 0.1, -0.55, 1.7, -2.05, -0.05],
  tuck: [0.7, 1.5, 0.95, 1.6, 1.8, -2.25, 2, -2.35, 0.5],
  land: [-1.3, 0.5, 1.35, 0.7, 0.22, -0.3, 0.8, -1.05, 0.1],
};
/** Where the foot lands: share of the support phase that lies ahead of the body */
const REACH = 0.36;
/** Step length: with longer steps the leg would not reach the roof */
const STEP = 0.86;
const DASH = { from: [-1.5, 0.25, 0.7, 1.3], to: [1.78, 0.02, -0.95, 1.4], legs: [-0.95, -0.22, 1.3, -1.05, 0.05] };

export function makeSamurai(z) {
  const size = z / 0.189,
    G = 1580 * size;
  let X = 0,
    Y = 0,
    cx = 0,
    cy = 0,
    s = 0,
    sw = 0,
    skirt = 0,
    skv = 0,
    t = 0;
  const r = new Float64Array(9),
    w = new Float64Array(9),
    hip = [0, 150, 0, 0],
    P = new Float64Array(10);
  const foot = [0, 1].map(() => ({ x: 0, y: 0, ax: 0, ay: 0, bx: 0, by: 0, t: 1, T: 0.16, rise: 11, up: 0, pitch: 0, on: true }));
  let going = false,
    ph = 0,
    aloft = false,
    airT = 0,
    offX = 0,
    offY = 0,
    offS = 0,
    acc = 0,
    vs = 0,
    muscle = 200,
    firm = 0.8,
    held = null,
    roof = [-1e9, 1e9],
    swap = false;
  const tails = [0, 1].map(() => ({
    x: new Float64Array(LINKS + 1),
    y: new Float64Array(LINKS + 1),
    u: new Float64Array(LINKS + 1),
    v: new Float64Array(LINKS + 1),
  }));
  let ripple = 0;

  const neck = () => [cx - (Math.sin(s) * BODY * z) / 2, cy - (Math.cos(s) * BODY * z) / 2],
    pelvis = () => [cx + (Math.sin(s) * BODY * z) / 2, cy + (Math.cos(s) * BODY * z) / 2];
  const ankle = (n) => {
    const [hx, hy] = pelvis(),
      a = s + r[4 + n * 2],
      b = a + r[5 + n * 2];
    return [hx + z * (Math.sin(a) * LEG[0] + Math.sin(b) * LEG[1]), hy + z * (Math.cos(a) * LEG[0] + Math.cos(b) * LEG[1])];
  };
  /** In the air the boot follows the shin */
  const bootAngle = (n) => (aloft ? s + r[4 + n * 2] + r[5 + n * 2] - 0.8 : foot[n].pitch);
  /** Lowest point of the boot */
  const boot = (n) => {
    const a = bootAngle(n),
      q = Math.sin(a);
    return ankle(n)[1] + z * (SOLE * Math.cos(a) - Math.min(HEEL * q, TOE * q));
  };

  function lean(h, a, k, soft) {
    const sa = k * (a - s) - 2 * soft * Math.sqrt(k) * sw;
    sw += sa * h;
    s += sw * h;
    return sa;
  }
  /** Limbs chase the pose `p` like springs: k is strength, (wx, wy) is the pull of speed and weight, sa is how sharply the body turns */
  function limbs(h, p, k, soft, wx, wy, sa) {
    const c = 2 * soft * Math.sqrt(k),
      R = 24 * size,
      pull = (a) => (wx * Math.cos(a) - wy * Math.sin(a)) / R;
    sa = clamp(sa, -260, 260);
    const to = s + clamp((r[4] + r[6]) * 0.19, -0.4, 0.66);
    skv += (150 * (to - skirt) - 13 * skv - wx * 0.012) * h;
    skirt += skv * h;
    if (Math.abs(skirt - s) > 0.9) skirt = s + clamp(skirt - s, -0.9, 0.9);
    const stop = (i) => {
      if (r[i] < LO[i]) {
        r[i] = LO[i];
        if (w[i] < 0) w[i] *= -0.2;
      } else if (r[i] > HI[i]) {
        r[i] = HI[i];
        if (w[i] > 0) w[i] *= -0.2;
      }
    };
    for (const i of [0, 2, 4, 6]) {
      const a = s + r[i],
        b = a + r[i + 1],
        j = k * (p[i] - r[i]) - c * w[i] + pull(a) - sa * 0.7;
      w[i] += j * h;
      r[i] += w[i] * h;
      stop(i);
      w[i + 1] += (k * 1.2 * (p[i + 1] - r[i + 1]) - c * w[i + 1] + pull(b) - (sa + clamp(j, -300, 300)) * 0.3) * h;
      r[i + 1] += w[i + 1] * h;
      stop(i + 1);
    }
    const n = Math.max(k, 90);
    w[8] += (n * (p[8] - r[8]) - 1.3 * Math.sqrt(n) * w[8] + sa * 0.22) * h;
    r[8] += w[8] * h;
    stop(8);
  }
  const place = () => {
    cx = X + z * (hip[0] - (Math.sin(s) * BODY) / 2);
    cy = Y - z * (hip[1] + (Math.cos(s) * BODY) / 2);
  };
  /** Hips and feet are known, the knee is geometry. The boot rolls from heel to toe and the toe never slides */
  function plant() {
    const [a, b] = LEG,
      long = (a + b) * 0.9993,
      to = foot.map((q) => {
        const tip = q.pitch < 0 ? TOE : HEEL,
          cp = Math.cos(q.pitch),
          sp = Math.sin(q.pitch);
        return [(q.x - X) / z + tip - tip * cp - SOLE * sp, SOLE * cp - tip * sp + q.up - (q.y - Y) / z];
      });
    /* A leg cannot get longer: when a planted foot is too far, the hips come down */
    foot.forEach((q, n) => {
      if (!q.on || q.t < 1) return;
      const dx = to[n][0] - hip[0],
        most = Math.sqrt(Math.max(0, long * long - dx * dx)) + to[n][1];
      if (hip[1] > most) {
        hip[1] = most;
        hip[3] = Math.min(hip[3], 0);
      }
    });
    place();
    for (const n of [0, 1]) {
      const i = 4 + n * 2;
      let dx = to[n][0] - hip[0],
        dy = hip[1] - to[n][1];
      const d0 = Math.hypot(dx, dy) || 1e-6,
        d = clamp(d0, 9, long);
      dx *= d / d0;
      dy *= d / d0;
      const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1),
        sa = Math.sqrt(1 - ca * ca),
        kx = (dx / d) * ca * a + (dy / d) * sa * a,
        ky = (dy / d) * ca * a - (dx / d) * sa * a,
        up = Math.atan2(kx, ky),
        lo = Math.atan2(dx - kx, dy - ky);
      r[i] += wrap(up - s - r[i]);
      r[i + 1] += wrap(lo - up - r[i + 1]);
      w[i] = w[i + 1] = 0;
    }
  }
  const tread = (x) => clamp(x, roof[0] + 5 * size, roof[1] - 5 * size);
  const want = new Float64Array(9);
  function stand(h) {
    const c = 2 * firm * Math.sqrt(muscle);
    for (const i of [0, 1]) {
      hip[i + 2] += (muscle * (P[1 + i] - hip[i]) - c * hip[i + 2]) * h;
      hip[i] += hip[i + 2] * h;
    }
    if (!going)
      for (const n of [0, 1]) {
        const q = foot[n];
        if (q.t < 1) {
          q.t = Math.min(1, q.t + h / q.T);
          const e = smooth(0, 1, q.t);
          q.x = lerp(q.ax, q.bx, e);
          q.y = lerp(q.ay, q.by, e);
          if (q.t >= 1) q.on = true;
        }
        const arc = Math.sin(PI * q.t);
        q.up = damp(q.up, arc * q.rise, q.t < 1 ? 60 : 26, h);
        q.pitch = damp(q.pitch, -arc * 0.35 + (q.t < 1 ? 0 : held?.toe?.[n] ?? 0), 24, h);
      }
    for (let i = 0; i < 4; i++) {
      want[i] = P[5 + i];
      want[4 + i] = r[4 + i];
    }
    want[8] = P[9];
    limbs(h, want, muscle * 1.15, firm * 0.8, 0, G * 0.12, lean(h, P[0], muscle, firm));
    plant();
  }
  function touch(hard) {
    aloft = false;
    s = wrap(s);
    hip[0] = clamp((cx - X) / z, -60, 60) + (Math.sin(s) * BODY) / 2;
    hip[1] = clamp((Y - cy) / z - (Math.cos(s) * BODY) / 2, 24, 150);
    hip[2] = 0;
    hip[3] = -120 - 420 * hard;
    for (const n of [0, 1]) {
      const q = foot[n],
        [ax, ay] = ankle(n);
      q.x = q.ax = q.bx = tread(ax);
      q.y = q.ay = q.by = Y;
      q.t = 1;
      q.up = clamp((Y - ay) / z - SOLE, 0, 90);
      q.pitch = 0;
      q.on = true;
    }
    going = false;
    held = null;
  }
  const stride = (q, x, T, rise) => {
    q.ax = q.x;
    q.ay = q.y;
    q.bx = tread(x);
    q.by = Y;
    q.t = 0;
    q.T = T;
    q.rise = rise;
    q.on = false;
  };

  /** Wind keeps the scarf up, the body drags it along */
  function cloth(h, v) {
    const a = s,
      ax = neck()[0] + z * (7 * Math.sin(a) - 15 * Math.cos(a)),
      ay = neck()[1] + z * (7 * Math.cos(a) + 15 * Math.sin(a)),
      len = LINK * z;
    ripple += 14 * h;
    tails.forEach((q, k) => {
      const breeze = Math.sin(t * (7 + k * 1.7) + k) * 260,
        lift = aloft ? 620 + k * 160 : k ? 700 : -60,
        push = aloft ? 1150 : 1700,
        wave = aloft ? 300 : 2200,
        drag = 0.972 ** (h * 240);
      q.x[0] = ax;
      q.y[0] = ay + k * 2 * z;
      for (let i = 1; i <= LINKS; i++) {
        const a1 = (q.x[i] - q.u[i]) * drag,
          b1 = (q.y[i] - q.v[i]) * drag;
        q.u[i] = q.x[i];
        q.v[i] = q.y[i];
        q.x[i] += a1 + (breeze * (i / 7) - push * (1 - k * 0.16)) * size * h * h;
        q.y[i] += b1 + (lift + breeze * 1.4 * (i / 7) + wave * Math.sin(ripple - i * 1.25 + k * 2.1) * (i / 7)) * size * h * h;
      }
      for (let n = 0; n < 5; n++)
        for (let i = 1; i <= LINKS; i++) {
          const dx = q.x[i] - q.x[i - 1],
            dy = q.y[i] - q.y[i - 1],
            d = Math.hypot(dx, dy) || 1e-6,
            c = (d - len) / d,
            e = i === 1 ? 1 : 0.5;
          q.x[i] -= dx * c * e;
          q.y[i] -= dy * c * e;
          if (i > 1) {
            q.x[i - 1] += dx * c * 0.5;
            q.y[i - 1] += dy * c * 0.5;
          }
        }
      if (!aloft) for (let i = 1; i <= LINKS; i++) if (q.y[i] > Y - 2 && q.x[i] > roof[0] && q.x[i] < roof[1]) q.y[i] = Y - 2;
    });
  }

  const vars = () => [
    X,
    Y,
    cx,
    cy,
    s,
    sw,
    skirt,
    skv,
    t,
    going,
    ph,
    aloft,
    airT,
    offX,
    offY,
    offS,
    acc,
    vs,
    muscle,
    firm,
    held,
    roof,
    swap,
    ripple,
  ];
  const lists = [r, w, hip, P, ...tails.flatMap((q) => [q.x, q.y, q.u, q.v])];

  return {
    save: () => ({ v: vars(), l: lists.map((a) => a.slice()), f: foot.map((q) => ({ ...q })) }),
    load(m) {
      [
        X,
        Y,
        cx,
        cy,
        s,
        sw,
        skirt,
        skv,
        t,
        going,
        ph,
        aloft,
        airT,
        offX,
        offY,
        offS,
        acc,
        vs,
        muscle,
        firm,
        held,
        roof,
        swap,
        ripple,
      ] = m.v;
      m.l.forEach((a, i) => {
        for (let k = 0; k < a.length; k++) lists[i][k] = a[k];
      });
      m.f.forEach((q, i) => Object.assign(foot[i], q));
    },
    get x() {
      return X;
    } /** How good this moment is for a push-off: 0 is perfect, the planted foot is about to leave the roof */,
    get push() {
      const duty = lerp(0.5, 0.3, smooth(70, 250, vs / size)),
        d = (q) => {
          const a = (q - 0.93 * duty + 1) % 1;
          return Math.min(a, 1 - a);
        };
      return Math.min(d(ph), d((ph + 0.5) % 1));
    },
    get aloft() {
      return aloft;
    },
    set(x, y) {
      X = x;
      Y = y;
      hip[0] = 0;
      hip[1] = 130;
      s = -0.5;
      plant();
      const [ax, ay] = neck();
      for (const q of tails)
        for (let i = 0; i <= LINKS; i++) {
          q.x[i] = q.u[i] = ax - i * LINK * z;
          q.y[i] = q.v[i] = ay + i;
        }
    },
    /** The roof he is on: from, to, height */
    ground(a, b, y) {
      roof = [a, b];
      Y = y;
    },
    /** Real steps: a cycle is counted by the distance covered. A planted foot does not move, a flying one goes where the body will be */
    run(h, v, scale = 1) {
      if (aloft) touch(0.35);
      t += h;
      X += v * h;
      held = null;
      const run = smooth(70, 250, v / size),
        L = lerp(52, 126, run) * size * STEP * (scale || 1),
        duty = lerp(0.5, 0.3, run),
        round = L / Math.max(v, 46 * size);
      acc = damp(acc, (v - vs) / h / size, 9, h);
      vs = v;
      if (!going) {
        going = true;
        ph = duty - 0.03 - (foot[0].x < foot[1].x ? 0 : 0.5);
        if (ph < 0) ph += 1;
        for (const q of foot) {
          q.on = true;
          q.t = 1;
        }
      }
      ph = (ph + h / round) % 1;
      const fast = lerp(0.35, 1.05, run);
      foot.forEach((o, n) => {
        const q = (ph + n * 0.5) % 1,
          on = q < duty;
        if (on && !o.on) {
          o.on = true;
          o.x = o.bx;
          o.y = o.by;
        }
        if (!on && o.on) {
          o.on = false;
          o.ax = o.x;
          o.ay = o.y;
        }
        if (o.on) {
          const p = q / duty;
          o.up = 0;
          o.pitch = p < 0.2 ? lerp(0.3 * run, 0, p / 0.2) : -fast * smooth(0.48, 1, p) ** 1.3;
          return;
        }
        const p = (q - duty) / (1 - duty);
        if (p < 0.84) {
          o.bx = tread(X + v * (1 - p) * (1 - duty) * round + duty * L * REACH);
          o.by = Y;
        }
        const e = smooth(-0.08, 1.04, p);
        o.x = lerp(o.ax, o.bx, e);
        o.y = lerp(o.ay, o.by, smooth(0.05, 0.7, p));
        o.up = lerp(13, 50, run) * Math.sin(PI * Math.min(1, p * 1.03)) ** 0.9;
        o.pitch = lerp(-fast, 0.3 * run, smooth(0.1, 0.92, p));
      });
      const c = TAU * ph,
        beat = Math.cos(2 * (c - PI * duty)),
        swing = Math.cos(c - 0.35),
        push = clamp(acc / 2600, -0.42, 0.3);
      muscle = 460;
      firm = 0.82;
      P.set([
        lerp(-0.1, -0.9, run) - push,
        lerp(0, -5, run),
        lerp(151, 121, run) - lerp(1.5, 6.5, run) * beat - 14 * Math.max(0, -push),
        0,
        0,
        lerp(-0.3, -0.5, run) + 0.16 * swing,
        0.3,
        lerp(0.1, 0.32, run) - lerp(0.35, 1.02, run) * swing,
        lerp(0.35, 1.4, run) + 0.25 * swing,
        0,
      ]);
      P[9] = s + 0.14 - push * 0.3;
      stand(h);
      cloth(h, v);
    },
    /** Standing: the body moves to the pose, the feet step to their places one after another */
    hold(h, pose, dx = 0) {
      if (aloft) touch(pose === POSE.landing ? 1 : 0.4);
      t += h;
      X += dx;
      vs = 0;
      acc = 0;
      if (going) {
        going = false;
        for (const o of foot)
          if (!o.on) {
            const u = o.up;
            stride(o, o.bx, 0.11, 0);
            o.up = u;
          }
      }
      if (pose !== held) {
        held = pose;
        P.set(pose.p);
        muscle = pose.k;
        firm = pose.soft;
      }
      foot.forEach((o, n) => {
        if (o.t < 1 || foot[1 - n].t < 0.55) return;
        const to = tread(X + z * pose.p[3 + n]);
        if (Math.abs(to - o.x) > 3.2 * size) stride(o, to, pose.k > 320 ? 0.1 : 0.15, 10);
      });
      stand(h);
      cloth(h, 0);
    },
    /** In the air. (x, y) is where his feet would be on the arc, u is the part of the flight done, spin is the somersault */
    fly(h, x, y, u, v, spin = 0, turns = 0) {
      const base = [lerp(BODY / 2 + 148, 207.5, u) - (turns ? 62 : 24) * Math.sin(PI * clamp(u)), lerp(-0.34, 0.02, u)];
      if (!aloft) {
        aloft = true;
        airT = 0;
        swap = going && foot[1].on && !foot[0].on;
        going = false;
        held = null;
        offX = cx - x;
        offY = cy - (y - base[0] * z);
        offS = wrap(s - base[1]);
      }
      t += h;
      airT += h;
      X = x;
      Y = y;
      const e = Math.exp(-10 * airT),
        a = 1 - smooth(0.02, turns ? 0.17 : 0.28, u),
        p = smooth(turns ? 0.72 : 0.6, 0.94, u),
        k = Math.max(0, 1 - a - p),
        mid = turns ? AIR.tuck : AIR.leap;
      for (let i = 0; i < 9; i++) {
        const j = swap && i > 3 && i < 8 ? (i < 6 ? i + 2 : i - 2) : i;
        want[i] = AIR.push[j] * a + mid[j] * k + AIR.land[j] * p;
      }
      s = base[1] - spin + offS * e;
      sw = 0;
      limbs(h, want, turns ? 720 : 260, 0.8, -v * 1.2, 0, 0);
      cx = x + offX * e;
      cy = y - base[0] * z + offY * e;
      if (u > 0.6) {
        const d = Math.max(boot(0), boot(1)) - y;
        cy -= d * smooth(0.6, 0.97, u);
      }
      cloth(h, v);
    },
    /** The cut: a flat leap through the target, the blade swings from behind to the front. u goes from 0 to 1 */
    dash(h, x, y, u) {
      if (!aloft) {
        aloft = true;
        airT = 0;
        going = false;
        held = null;
        offX = cx - x;
        offY = cy - y;
        offS = s;
      }
      t += h;
      airT += h;
      X = x;
      Y = y;
      const e = 1 - smooth(0, 0.7, u),
        q = smooth(0.12, 0.82, u);
      for (let i = 0; i < 4; i++) want[i] = r[i] = lerp(DASH.from[i], DASH.to[i], q);
      for (let i = 0; i < 4; i++) {
        w[i] = 0;
        want[4 + i] = DASH.legs[i];
      }
      want[8] = DASH.legs[4];
      s = lerp(offS, lerp(-0.95, -0.35, smooth(0.5, 1, u)), 1 - e);
      sw = 0;
      limbs(h, want, 2400, 0.9, 0, 0, 0);
      for (let i = 0; i < 4; i++) {
        r[i] = want[i];
        w[i] = 0;
      }
      cx = x + offX * e;
      cy = lerp(y + offY, y - z * 160, 1 - e);
      const d = Math.max(boot(0), boot(1)) - (y - 2 * size);
      cy -= d * smooth(0.2, 0.9, u);
      cloth(h, 0);
    },
    /** Everything a picture needs */
    bones() {
      const [hx, hy] = pelvis(),
        out = {
          x: hx,
          y: hy,
          ground: Y,
          torso: s,
          skirt,
          head: s + PI - r[8],
          armA: [r[0], r[1]],
          armB: [r[2], r[3]],
          legA: [s + r[4], r[5]],
          legB: [s + r[6], r[7]],
          boots: [bootAngle(0), bootAngle(1)],
          soles: [boot(0), boot(1)],
          ankles: [ankle(0), ankle(1)],
          on: aloft ? [false, false] : foot.map((q) => q.on && q.up < 0.5),
          feet: foot.map((q) => q.x),
          scarf: tails.map((q) => Array.from({ length: LINKS }, (_, i) => Math.atan2(q.x[i + 1] - q.x[i], q.y[i + 1] - q.y[i]))),
        };
      const [nx, ny] = neck(),
        a0 = s + r[0],
        a1 = a0 + r[1],
        sx = nx + z * (20 * Math.sin(s) - 2 * Math.cos(s)),
        sy = ny + z * (20 * Math.cos(s) + 2 * Math.sin(s)),
        ex = sx + z * ARM[0] * Math.sin(a0),
        ey = sy + z * ARM[0] * Math.cos(a0);
      out.fist = [ex + z * ARM[1] * Math.sin(a1), ey + z * ARM[1] * Math.cos(a1)];
      out.tip = [out.fist[0] + z * BLADE * Math.sin(a1), out.fist[1] + z * BLADE * Math.cos(a1)];
      out.top = ny + z * (HEAD * 2) * Math.cos(out.head);
      return out;
    },
  };
}
