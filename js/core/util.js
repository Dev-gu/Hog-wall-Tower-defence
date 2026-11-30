'use strict';
/* HOGWALL — core utilities: math, easing, seeded RNG, colour, text measurement. */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const Util = {
  clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); },
  clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); },
  lerp(a, b, t) { return a + (b - a) * t; },
  invLerp(a, b, v) { return a === b ? 0 : (v - a) / (b - a); },
  /** Frame-rate independent exponential smoothing. */
  damp(a, b, rate, dt) { return a + (b - a) * (1 - Math.exp(-rate * dt)); },
  approach(a, b, step) {
    if (a < b) return Math.min(a + step, b);
    if (a > b) return Math.max(a - step, b);
    return b;
  },
  smoothstep(t) { t = Util.clamp01(t); return t * t * (3 - 2 * t); },
  smootherstep(t) { t = Util.clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); },
  sign(v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); },

  /** Deterministic tiny PRNG. Every random system gets its own stream. */
  mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  },
  rand(rng, a, b) { return a + (b - a) * rng(); },
  randInt(rng, a, b) { return Math.floor(a + (b - a + 1) * rng()); },
  pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; },
  shuffle(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  },
  chance(rng, p) { return rng() < p; },

  dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); },
  dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },
  angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },
  wrapAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  },
  lerpAngle(a, b, t) { return a + Util.wrapAngle(b - a) * t; },
  /** Shortest distance from point to segment — used for lane hit tests. */
  pointSegDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Util.dist(px, py, x1, y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Util.clamp01(t);
    return Util.dist(px, py, x1 + dx * t, y1 + dy * t);
  },

  /* ---------- colour ---------- */
  hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  },
  rgba(hex, a) {
    const c = Util.hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  },
  rgbToHex(r, g, b) {
    const f = (v) => Util.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return '#' + f(r) + f(g) + f(b);
  },
  mix(hexA, hexB, t) {
    const a = Util.hexToRgb(hexA), b = Util.hexToRgb(hexB);
    return Util.rgbToHex(Util.lerp(a.r, b.r, t), Util.lerp(a.g, b.g, t), Util.lerp(a.b, b.b, t));
  },
  /** amount -1 (black) .. 1 (white) */
  shade(hex, amount) {
    if (amount >= 0) return Util.mix(hex, '#ffffff', amount);
    return Util.mix(hex, '#000000', -amount);
  },
  /** Re-tint a colour toward a hue while keeping it flat (colourblind mode). */
  withAlpha(hex, a) { return Util.rgba(hex, a); },

  /* ---------- text ---------- */
  fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); },
  pad2(n) { return n < 10 ? '0' + n : '' + n; },
  formatTime(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + Util.pad2(s);
  },
  /** Greedy word wrap. Returns an array of lines. */
  wrap(ctx, text, maxWidth) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  },

  uid: (function () { let n = 1; return function () { return n++; }; })(),

  ease: {
    linear: (t) => t,
    inQuad: (t) => t * t,
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inOutQuad: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    inCubic: (t) => t * t * t,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    outQuart: (t) => 1 - Math.pow(1 - t, 4),
    outExpo: (t) => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    inExpo: (t) => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
    outBack: (t) => { const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    outElastic: (t) => {
      if (t === 0 || t === 1) return t;
      const c4 = TAU / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },
    outBounce: (t) => {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) { t -= 1.5 / d1; return n1 * t * t + 0.75; }
      if (t < 2.5 / d1) { t -= 2.25 / d1; return n1 * t * t + 0.9375; }
      t -= 2.625 / d1; return n1 * t * t + 0.984375;
    }
  }
};

/** Global visual-only RNG. Gameplay logic uses per-match seeded streams. */
const FXRng = Util.mulberry32(0x5f3a91);
