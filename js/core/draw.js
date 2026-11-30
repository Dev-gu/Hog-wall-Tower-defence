'use strict';
/* HOGWALL — drawing primitives. Sticker-art look:
   bold flat fills, thick warm-black outlines, soft shadows, glossy highlights. */

const FONT_STACK = "system-ui, -apple-system, 'Segoe UI', 'Trebuchet MS', 'DejaVu Sans', sans-serif";
const INK = '#241A20';
const INK_SOFT = '#3B2A34';

const Draw = {
  ctx: null,

  setContext(ctx) { this.ctx = ctx; },

  /* ---------- geometry ---------- */
  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
    return ctx;
  },

  circle(x, y, r) { this.ctx.beginPath(); this.ctx.arc(x, y, Math.max(0, r), 0, TAU); return this.ctx; },
  ellipse(x, y, rx, ry, rot) { this.ctx.beginPath(); this.ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU); return this.ctx; },

  poly(points) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) {
      if (i === 0) ctx.moveTo(points[0], points[1]);
      else ctx.lineTo(points[i], points[i + 1]);
    }
    ctx.closePath();
    return ctx;
  },

  star(x, y, outer, inner, spikes, rot) {
    const ctx = this.ctx;
    ctx.beginPath();
    const n = spikes * 2;
    for (let i = 0; i < n; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / n) * TAU - Math.PI / 2 + (rot || 0);
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    return ctx;
  },

  heart(x, y, size) {
    const ctx = this.ctx, s = size / 16;
    ctx.beginPath();
    ctx.moveTo(x, y + 6 * s);
    ctx.bezierCurveTo(x - 12 * s, y - 4 * s, x - 6 * s, y - 12 * s, x, y - 5 * s);
    ctx.bezierCurveTo(x + 6 * s, y - 12 * s, x + 12 * s, y - 4 * s, x, y + 6 * s);
    ctx.closePath();
    return ctx;
  },

  /** Wobbly organic blob — the base shape for Bramblekin. */
  blob(x, y, rx, ry, wobble, t, lobes) {
    const ctx = this.ctx;
    const n = lobes || 9;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const w = 1 + Math.sin(a * (n / 2) + t * 3.1) * wobble;
      pts.push([x + Math.cos(a) * rx * w, y + Math.sin(a) * ry * w]);
    }
    ctx.beginPath();
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let m = mid(pts[0], pts[1]);
    ctx.moveTo(m[0], m[1]);
    for (let i = 1; i <= n; i++) {
      const cur = pts[i % n];
      const nxt = pts[(i + 1) % n];
      const mm = mid(cur, nxt);
      ctx.quadraticCurveTo(cur[0], cur[1], mm[0], mm[1]);
    }
    ctx.closePath();
    return ctx;
  },

  /* ---------- fills ---------- */
  fill(fill, alpha) {
    const ctx = this.ctx;
    ctx.save();
    if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  },

  stroke(color, lw) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.restore();
  },

  fillStroke(fill, strokeColor, lw) {
    const ctx = this.ctx;
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = lw || 4; ctx.stroke(); }
  },

  _shadowSprite: null,
  _shadowFailed: false,

  /** One baked radial sprite replaces a fresh gradient per shadow, which was
      costing milliseconds once a wave had hundreds of feet on the road. */
  shadowSprite() {
    if (this._shadowFailed) return null;
    if (!this._shadowSprite) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      let g = null;
      try { g = c.getContext('2d'); } catch (e) { g = null; }
      if (!g) { this._shadowFailed = true; return null; }
      const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      grad.addColorStop(0, 'rgba(36,26,32,0.46)');
      grad.addColorStop(0.6, 'rgba(36,26,32,0.21)');
      grad.addColorStop(1, 'rgba(36,26,32,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(64, 64, 62, 0, TAU);
      g.fill();
      this._shadowSprite = c;
    }
    return this._shadowSprite;
  },

  shadowEllipse(x, y, rx, ry, alpha) {
    const ctx = this.ctx;
    if (rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.globalAlpha *= (alpha == null ? 1 : alpha);
    const sprite = this.shadowSprite();
    if (sprite) {
      ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
    } else {
      ctx.fillStyle = 'rgba(36,26,32,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },

  /** Outline-only shape used for selection / placement so it stays crisp. */
  dashed(pathFn, color, lw, dash) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setLineDash(dash || [10, 10]);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 3;
    ctx.beginPath();
    pathFn(ctx);
    ctx.stroke();
    ctx.restore();
  },

  /* ---------- UI surfaces ---------- */
  panel(x, y, w, h, o) {
    o = o || {};
    const ctx = this.ctx;
    const r = o.r == null ? 22 : o.r;
    const fill = o.fill || '#FFF6E9';
    ctx.save();
    if (o.shadow !== false) {
      ctx.shadowColor = 'rgba(36,26,32,0.30)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
    }
    this.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();

    if (o.rim !== false) {
      this.roundRect(x + 5, y + 5, w - 10, h - 10, Math.max(4, r - 5));
      ctx.strokeStyle = o.rimColor || 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (o.stroke !== false) {
      this.roundRect(x, y, w, h, r);
      ctx.strokeStyle = o.strokeColor || INK;
      ctx.lineWidth = o.lw || 4;
      ctx.stroke();
    }
  },

  pill(x, y, w, h, fill, strokeColor, lw) {
    this.roundRect(x, y, w, h, h / 2);
    if (fill) { this.ctx.fillStyle = fill; this.ctx.fill(); }
    if (strokeColor !== null) {
      this.ctx.strokeStyle = strokeColor || INK;
      this.ctx.lineWidth = lw || 3.5;
      this.ctx.stroke();
    }
  },

  /* ---------- text ---------- */
  text(str, x, y, o) {
    o = o || {};
    const ctx = this.ctx;
    const size = o.size || 28;
    const weight = o.weight || 800;
    ctx.save();
    ctx.font = weight + ' ' + size + 'px ' + (o.font || FONT_STACK);
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.baseline || 'middle';
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.letterSpacing != null && 'letterSpacing' in ctx) ctx.letterSpacing = o.letterSpacing + 'px';

    const raw = String(str);
    const lines = o.maxWidth ? Util.wrap(ctx, raw, o.maxWidth) : raw.split('\n');
    const lh = o.lineHeight || size * 1.16;
    let baseY = y;
    if (o.valign === 'top') baseY = y + size * 0.42;
    else if (o.valign === 'bottom') baseY = y - (lines.length - 1) * lh - size * 0.42;
    else baseY = y - ((lines.length - 1) * lh) / 2;

    for (let i = 0; i < lines.length; i++) {
      const ly = baseY + i * lh;
      if (o.shadow) {
        ctx.fillStyle = o.shadowColor || 'rgba(36,26,32,0.25)';
        ctx.fillText(lines[i], x + (o.shadowX || 0), ly + (o.shadowY || 3));
      }
      if (o.outline) {
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.strokeStyle = o.outlineColor || INK;
        ctx.lineWidth = o.outline;
        ctx.strokeText(lines[i], x, ly);
      }
      ctx.fillStyle = o.fill || '#FFF6E9';
      ctx.fillText(lines[i], x, ly);
    }
    ctx.restore();
    return lines.length;
  },

  measure(str, size, weight) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT_STACK;
    const w = ctx.measureText(str).width;
    ctx.restore();
    return w;
  },

  /* ---------- icons (all code-drawn) ---------- */
  coin(x, y, r, t) {
    const ctx = this.ctx;
    const bob = Math.sin((t || 0) * 2) * 0.5;
    this.circle(x, y + bob, r);
    ctx.fillStyle = '#FFC85A';
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.16); ctx.stroke();
    this.circle(x, y + bob, r * 0.62);
    ctx.strokeStyle = '#D9942A'; ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.stroke();
    this.circle(x - r * 0.28, y - r * 0.3 + bob, r * 0.16);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  },

  heartIcon(x, y, r, fill) {
    const ctx = this.ctx;
    this.heart(x, y, r * 2);
    ctx.fillStyle = fill || '#E2584E';
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.22); ctx.stroke();
    this.circle(x - r * 0.42, y - r * 0.42, r * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  },

  starIcon(x, y, r, fill, strokeColor) {
    const ctx = this.ctx;
    this.star(x, y, r, r * 0.46, 5, 0);
    ctx.fillStyle = fill || '#FFC85A';
    ctx.fill();
    ctx.strokeStyle = strokeColor || INK; ctx.lineWidth = Math.max(2, r * 0.18); ctx.stroke();
  },

  clock(x, y, r, color) {
    const ctx = this.ctx;
    this.circle(x, y, r);
    ctx.fillStyle = color || '#FFF6E9'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.18); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - r * 0.5); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.42, y + r * 0.18); ctx.stroke();
  },

  lock(x, y, r, color) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = color || '#FFE8C9';
    ctx.lineWidth = Math.max(3, r * 0.22);
    ctx.beginPath();
    ctx.arc(x, y - r * 0.1, r * 0.45, Math.PI, TAU);
    ctx.stroke();
    ctx.restore();
    this.roundRect(x - r * 0.65, y - r * 0.08, r * 1.3, r * 0.95, r * 0.2);
    ctx.fillStyle = color || '#FFE8C9';
    ctx.fill();
    this.circle(x, y + r * 0.34, r * 0.13);
    ctx.fillStyle = 'rgba(36,26,32,0.75)'; ctx.fill();
  },

  pauseIcon(x, y, r, color) {
    const ctx = this.ctx;
    this.roundRect(x - r * 0.62, y - r * 0.75, r * 0.42, r * 1.5, r * 0.16);
    ctx.fillStyle = color; ctx.fill();
    this.roundRect(x + r * 0.2, y - r * 0.75, r * 0.42, r * 1.5, r * 0.16);
    ctx.fill();
  },

  playIcon(x, y, r, color) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.35, y - r * 0.7);
    ctx.lineTo(x + r * 0.75, y);
    ctx.lineTo(x - r * 0.35, y + r * 0.7);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  },

  speedIcon(x, y, r, color) {
    const ctx = this.ctx;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.25 + i * r * 0.5, y - r * 0.6);
      ctx.lineTo(x + r * 0.75 + i * r * 0.5 - r * 0.35, y);
      ctx.lineTo(x - r * 0.25 + i * r * 0.5, y + r * 0.6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  },

  skewerIcon(x, y, r, color) {
    const ctx = this.ctx;
    ctx.strokeStyle = color; ctx.lineWidth = r * 0.22;
    ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.6); ctx.lineTo(x + r * 0.75, y - r * 0.55); ctx.stroke();
    this.circle(x - r * 0.72, y + r * 0.36, r * 0.42);
    ctx.fillStyle = '#F49C9E'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = r * 0.14; ctx.stroke();
  },

  /* ---------- cache ---------- */
  _cache: Object.create(null),
  _cacheOrder: [],
  /* Terrain is 8.3 MB per level. Keep only a few so a full campaign browse
     cannot pin ~100 MB of canvases on a low-memory machine. */
  _cacheMax: 3,

  /** Render a static piece of art once into an offscreen canvas. */
  cached(key, w, h, drawFn) {
    if (this._cache[key]) {
      const at = this._cacheOrder.indexOf(key);
      if (at >= 0) { this._cacheOrder.splice(at, 1); this._cacheOrder.push(key); }
      return this._cache[key];
    }
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    let g = null;
    try { g = c.getContext('2d'); } catch (e) { g = null; }
    if (!g) return null;
    const prev = this.ctx;
    try {
      this.ctx = g;
      g.translate(0, 0);
      drawFn(g);
    } finally {
      this.ctx = prev;
    }
    this._cache[key] = c;
    this._cacheOrder.push(key);
    while (this._cacheOrder.length > this._cacheMax) {
      const old = this._cacheOrder.shift();
      if (old !== key) delete this._cache[old];
    }
    return c;
  },

  clearCache() { this._cache = Object.create(null); this._cacheOrder = []; }
};

Draw.setContext(null);
