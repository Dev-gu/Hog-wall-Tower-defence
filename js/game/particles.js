'use strict';
/* HOGWALL — pooled particles and floating combat text. No allocation in the
   hot loop: all objects are created once and recycled. */

const Particles = {
  MAX: 720,
  NUMBER_MAX: 64,
  items: [],
  numbers: [],
  free: [],
  lod: 1,

  init() {
    if (this.items.length) return;
    this.free = [];
    for (let i = 0; i < this.MAX; i++) {
      const p = {
        active: false, kind: 'dot', x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0,
        life: 0, maxLife: 1, size: 4, color: '#FFF6E9', rot: 0, vr: 0,
        grav: 0, drag: 0, glow: false, alpha: 1, shrink: true
      };
      this.items.push(p);
      this.free.push(p);
    }
    for (let i = 0; i < this.NUMBER_MAX; i++) {
      this.numbers.push({
        active: false, x: 0, y: 0, vy: 0, life: 0, maxLife: 1, text: '',
        color: '#FFF6E9', size: 26, pop: 0, drift: 0
      });
    }
  },

  clear() {
    this.free = [];
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
      this.free.push(this.items[i]);
    }
    for (let i = 0; i < this.numbers.length; i++) this.numbers[i].active = false;
    this.lod = 1;
  },

  spawn(kind, x, y, o) {
    o = o || {};
    const p = this.free.pop();
    if (!p) return null;
    p.active = true;
    p.kind = kind;
    p.x = x; p.y = y; p.px = x; p.py = y;
    p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.life = o.life || 0.6; p.maxLife = p.life;
    p.size = o.size || 4;
    p.color = o.color || PAL.paper;
    p.rot = o.rot || 0;
    p.vr = o.vr || 0;
    p.grav = o.grav || 0;
    p.drag = o.drag || 0;
    p.glow = !!o.glow;
    p.alpha = o.alpha == null ? 1 : o.alpha;
    p.shrink = o.shrink !== false;
    return p;
  },

  burst(x, y, o) {
    o = o || {};
    let n = o.count || 8;
    if (typeof Game !== 'undefined' && Game.reduceFX && Game.reduceFX()) n = Math.max(2, Math.round(n * 0.4));
    if (this.lod < 1) n = Math.max(1, Math.round(n * this.lod));
    const color = o.color || PAL.paper;
    const speed = o.speed || 120;
    const spread = o.spread == null ? TAU : o.spread;
    const base = o.angle == null ? 0 : o.angle;
    const po = {}; // reused per particle: spawn copies fields, never retains it
    for (let i = 0; i < n; i++) {
      const a = base + (FXRng() - 0.5) * spread;
      const sp = speed * (0.4 + FXRng() * 0.9);
      const kind = o.kind || (FXRng() < 0.5 ? 'dot' : 'shard');
      po.vx = Math.cos(a) * sp;
      po.vy = Math.sin(a) * sp;
      po.life = (o.life || 0.55) * (0.6 + FXRng() * 0.8);
      po.size = (o.size || 4) * (0.6 + FXRng() * 0.8);
      po.color = Array.isArray(color) ? color[Math.floor(FXRng() * color.length)] : color;
      po.grav = o.grav == null ? 340 : o.grav;
      po.drag = o.drag == null ? 2.2 : o.drag;
      po.rot = FXRng() * TAU;
      po.vr = (FXRng() - 0.5) * 12;
      po.glow = o.glow;
      po.shrink = o.shrink;
      this.spawn(kind, x + (FXRng() - 0.5) * (o.radius || 8), y + (FXRng() - 0.5) * (o.radius || 8), po);
    }
  },

  hit(x, y, color, angle, amount) {
    this.burst(x, y, {
      count: amount || 5, color: color || PAL.cream, speed: 150,
      angle: angle == null ? -Math.PI / 2 : angle, spread: 1.9,
      size: 3.6, life: 0.32, grav: 240
    });
  },

  death(x, y, color, size) {
    this.burst(x, y, {
      count: 14, color: [color, PAL.thornDark, PAL.grass], speed: 130 + size * 3,
      size: 5, life: 0.75, grav: 420, drag: 1.6
    });
    this.spawn('ring', x, y, { size: size * 0.6, life: 0.3, color: color, glow: true });
    for (let i = 0; i < 4; i++) {
      this.spawn('smoke', x + (FXRng() - 0.5) * 18, y + (FXRng() - 0.5) * 16, {
        vx: (FXRng() - 0.5) * 40, vy: -30 - FXRng() * 30,
        life: 0.6 + FXRng() * 0.4, size: 8 + FXRng() * 8, color: '#6E4E8A', alpha: 0.32, grav: -10, drag: 1
      });
    }
  },

  coin(x, y) {
    for (let i = 0; i < 3; i++) {
      this.spawn('coin', x + (FXRng() - 0.5) * 14, y, {
        vx: (FXRng() - 0.5) * 60, vy: -110 - FXRng() * 60,
        life: 0.7, size: 6, color: PAL.gold, grav: 380, drag: 0.6
      });
    }
  },

  smoke(x, y, color, size) {
    this.spawn('smoke', x, y, {
      vx: (FXRng() - 0.5) * 20, vy: -22 - FXRng() * 20,
      life: 0.6, size: size || 7, color: color || '#FFF6E9', alpha: 0.3, drag: 1.2, grav: -14
    });
  },

  number(x, y, text, color, size, o) {
    o = o || {};
    for (let i = 0; i < this.numbers.length; i++) {
      if (!this.numbers[i].active) {
        const n = this.numbers[i];
        n.active = true;
        n.x = x + (o.dx || 0); n.y = y + (o.dy || 0);
        n.vy = o.vy == null ? -64 : o.vy;
        n.life = o.life || 0.9;
        n.maxLife = n.life;
        n.text = text;
        n.color = color || PAL.paper;
        n.size = size || 24;
        n.pop = 0;
        n.drift = (FXRng() - 0.5) * 30;
        return;
      }
    }
  },

  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.px = p.x; p.py = p.y;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; this.free.push(p); continue; }
      if (p.drag) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy *= d;
      }
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'smoke') p.size += dt * 16;
    }
    for (let i = 0; i < this.numbers.length; i++) {
      const n = this.numbers[i];
      if (!n.active) continue;
      n.life -= dt;
      n.pop = Math.min(1, n.pop + dt * 9);
      if (n.life <= 0) { n.active = false; continue; }
      n.vy += 120 * dt;
      n.y += n.vy * dt;
      n.x += n.drift * dt;
    }
  },

  draw(ctx, alpha) {
    alpha = alpha == null ? 1 : alpha;
    ctx.save();
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      const x = Util.lerp(p.px, p.x, alpha);
      const y = Util.lerp(p.py, p.y, alpha);
      if (x < -60 || x > 1980 || y < -60 || y > 1140) continue;
      const t = p.life / p.maxLife;
      ctx.globalAlpha = p.alpha * Math.min(1, t * 2.2);
      if (p.glow && this.lod >= 1) { ctx.shadowColor = p.color; ctx.shadowBlur = 14; } else { ctx.shadowBlur = 0; }
      switch (p.kind) {
        case 'dot':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x, y, p.size * (p.shrink ? (0.4 + t * 0.6) : 1), 0, TAU);
          ctx.fill();
          break;
        case 'shard': {
          const c = Math.cos(p.rot), s = Math.sin(p.rot);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(-p.size * c - p.size * 0.6 * s, -p.size * s + p.size * 0.6 * c);
          ctx.lineTo(p.size * s, -p.size * c);
          ctx.lineTo(p.size * 0.8 * c - p.size * 0.4 * s, p.size * 0.8 * s + p.size * 0.4 * c);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'leaf':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(x, y, p.size, p.size * 0.5, p.rot, 0, TAU);
          ctx.fill();
          break;
        case 'smoke':
          ctx.fillStyle = p.color;
          ctx.globalAlpha *= 0.6;
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, TAU);
          ctx.fill();
          break;
        case 'spark':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.5, p.size * 0.5);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - p.vx * 0.03, y - p.vy * 0.03);
          ctx.stroke();
          break;
        case 'ring':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(2, p.size * 0.18);
          ctx.beginPath();
          ctx.arc(x, y, p.size + (1 - t) * 44, 0, TAU);
          ctx.stroke();
          break;
        case 'coin': {
          const spin = Math.sin(p.rot) * 0.8;
          ctx.fillStyle = PAL.gold;
          ctx.beginPath();
          ctx.ellipse(x, y, p.size, p.size * 0.72, spin, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
          break;
        }
        case 'star':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const r = k % 2 ? p.size * 0.32 : p.size;
            const a = (k / 8) * TAU + p.rot;
            const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
          break;
        default: break;
      }
    }
    ctx.shadowBlur = 0;
    // Floating numbers on top
    for (let i = 0; i < this.numbers.length; i++) {
      const n = this.numbers[i];
      if (!n.active) continue;
      const t = n.life / n.maxLife;
      const pop = Util.ease.outBack(Math.min(1, n.pop));
      const scale = 0.7 + pop * 0.4;
      ctx.globalAlpha = Math.min(1, t * 3);
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(scale, scale);
      Draw.text(n.text, 0, 0, {
        size: n.size, weight: 900, fill: n.color, outline: 5, outlineColor: 'rgba(36,26,32,0.85)'
      });
      ctx.restore();
    }
    ctx.restore();
  }
};
