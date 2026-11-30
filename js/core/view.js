'use strict';
/* HOGWALL — logical resolution, letterboxing, DPI handling. */

const View = {
  LOGICAL_W: 1920,
  LOGICAL_H: 1080,
  /* A 4K backing store is plenty for this game. Without a cap, a 4K-CSS
     surface at DPR 2 asks for 7680x4320 (132 MB) and can exhaust low-end GPUs.
     Keep each dimension under the 4096 texture limit common on old GPUs too. */
  MAX_CANVAS_PIXELS: 3840 * 2160,
  MAX_CANVAS_DIM: 3840,
  canvas: null,
  ctx: null,
  dpr: 1,
  cssW: 0,
  cssH: 0,
  scale: 1,
  ox: 0,
  oy: 0,

  init(canvas) {
    this.canvas = canvas;
    try { this.ctx = canvas.getContext('2d', { alpha: false }); }
    catch (e) { this.ctx = null; }
    if (!this.ctx) return false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // Mobile orientation changes can report stale sizes for a frame.
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
    return true;
  },

  resize() {
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssW = Math.max(320, window.innerWidth);
    const cssH = Math.max(240, window.innerHeight);
    dpr = Math.min(dpr, this.MAX_CANVAS_DIM / cssW, this.MAX_CANVAS_DIM / cssH);
    const rawPixels = cssW * cssH * dpr * dpr;
    if (rawPixels > this.MAX_CANVAS_PIXELS) {
      dpr *= Math.sqrt(this.MAX_CANVAS_PIXELS / rawPixels);
    }
    dpr = Math.max(0.01, dpr);
    this.dpr = dpr;
    this.cssW = cssW;
    this.cssH = cssH;
    this.scale = Math.min(cssW / this.LOGICAL_W, cssH / this.LOGICAL_H);
    this.ox = (cssW - this.LOGICAL_W * this.scale) / 2;
    this.oy = (cssH - this.LOGICAL_H * this.scale) / 2;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
  },

  /** Begin a logical-space frame: clears letterbox bars then sets the transform. */
  begin() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#171015';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, this.ox * this.dpr, this.oy * this.dpr);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.imageSmoothingEnabled = true;
  },

  /** Convert a pointer event to logical coordinates. */
  pointFromEvent(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - this.ox) / this.scale;
    const y = (e.clientY - rect.top - this.oy) / this.scale;
    return { x, y };
  },

  inside(x, y) {
    return x >= 0 && y >= 0 && x <= this.LOGICAL_W && y <= this.LOGICAL_H;
  }
};
