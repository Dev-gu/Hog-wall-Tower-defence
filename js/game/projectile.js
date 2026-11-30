'use strict';
/* HOGWALL — pooled projectiles with homing, arcs and splash damage. */

const Projectiles = {
  MAX: 260,
  pool: [],
  free: [],

  init() {
    if (this.pool.length) return;
    this.free = [];
    for (let i = 0; i < this.MAX; i++) {
      const p = {
        active: false, kind: 'pellet', x: 0, y: 0, px: 0, py: 0,
        target: null, tx: 0, ty: 0, speed: 600, damage: 10, splash: 0,
        pierce: false, burn: 0, burnDur: 3, mud: 0, mudDur: 0, airOk: true,
        source: null, color: PAL.cream, life: 3, arc: 0, arcH: 0, dist: 0,
        totalDist: 1, rot: 0, hitAir: true, crit: false, trail: 0
      };
      this.pool.push(p);
      this.free.push(p);
    }
  },

  clear() {
    this.free = [];
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      p.active = false;
      p.target = null;
      this.free.push(p);
    }
  },

  release(p) {
    p.active = false;
    p.target = null;
    this.free.push(p);
  },

  /** Keep the last aim point when a target dies; never read a recycled x/y. */
  dropDeadTargets() {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (p.active && p.target && !p.target.active) p.target = null;
    }
  },

  fire(o) {
    const p = this.free.pop();
    if (!p) return null;
    p.active = true;
    p.kind = o.kind || 'pellet';
    p.x = o.x; p.y = o.y; p.px = o.x; p.py = o.y;
    p.target = o.target || null;
    p.tx = p.target ? p.target.x : o.tx;
    p.ty = p.target ? p.target.y : o.ty;
    p.speed = o.speed || 600;
    p.damage = o.damage || 10;
    p.splash = o.splash || 0;
    p.pierce = !!o.pierce;
    p.burn = o.burn || 0;
    p.burnDur = o.burnDur || 3;
    p.mud = o.mud || 0;
    p.mudDur = o.mudDur || 0;
    p.source = o.source || null;
    p.color = o.color || PAL.cream;
    p.life = o.life || 3;
    p.crit = !!o.crit;
    p.hitAir = o.hitAir !== false;
    p.trail = 0;
    p.totalDist = p.target ? Util.dist(p.x, p.y, p.target.x, p.target.y) : 1;
    p.dist = 0;
    p.rot = Math.atan2(p.ty - p.y, p.tx - p.x);
    return p;
  },

  update(dt, match) {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.px = p.x; p.py = p.y;
      p.life -= dt;
      if (p.life <= 0) { this.release(p); continue; }
      if (p.target && (!p.target.active || p.target.hidden)) {
        // Keep flying to the last known spot, then splash or fade.
        p.tx = p.target.x; p.ty = p.target.y;
        p.target = null;
      }
      if (p.target) {
        p.tx = p.target.x;
        p.ty = p.target.y;
      }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const step = p.speed * dt;
      p.rot = Math.atan2(dy, dx);
      if (d <= step + 10) {
        p.x = p.tx; p.y = p.ty;
        this.impact(p, match);
        this.release(p);
        continue;
      }
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
      p.dist += step;
      // Trail particles for heavy shots
      p.trail -= dt;
      if (p.trail <= 0 && (p.kind === 'mud' || p.kind === 'bolt')) {
        p.trail = match.swarm ? 0.07 : 0.035;
        Particles.spawn('smoke', p.x, p.y, {
          vx: (FXRng() - 0.5) * 12, vy: (FXRng() - 0.5) * 12,
          life: 0.35, size: p.kind === 'mud' ? 5 : 3, color: p.kind === 'mud' ? PAL.mud : PAL.straw,
          alpha: 0.35, drag: 2, grav: 0
        });
      }
    }
  },

  impact(p, match) {
    const srcColor = p.color;
    if (p.splash > 0) {
      match.splashDamage(p.x, p.y, p.splash, p.damage, {
        pierce: p.pierce, burn: p.burn, burnDur: p.burnDur, source: p.source,
        crit: p.crit, airOk: p.hitAir
      });
      Particles.burst(p.x, p.y, {
        count: 10, color: [PAL.mud, PAL.mudDark, PAL.straw], speed: 150,
        size: 5, life: 0.5, grav: 380, drag: 1.6
      });
      Particles.spawn('ring', p.x, p.y, { size: p.splash * 0.4, life: 0.28, color: PAL.straw, glow: true });
      Audio.play('hit', { volume: 0.8 });
      if (p.mud > 0) match.addPuddle(p.x, p.y, p.splash * 0.85, p.mud, p.mudDur);
      Game.addShake(0.06);
      return;
    }
    if (p.target && p.target.active) {
      match.damageEnemy(p.target, p.damage, {
        pierce: p.pierce, source: p.source, crit: p.crit, color: srcColor
      });
      Particles.hit(p.x, p.y, srcColor, p.rot + Math.PI, 4);
    } else {
      Particles.spawn('ring', p.x, p.y, { size: 4, life: 0.2, color: srcColor });
    }
    if (p.burn > 0 && p.target) match.applyBurn(p.target, p.burn, p.burnDur, p.source);
  },

  draw(ctx, alpha, swarm) {
    ctx.save();
    // Pellets share one path and two fills in a swarm: hundreds of basic shots
    // should not cost hundreds of save/rotate/restore pairs.
    if (swarm) {
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < this.pool.length; i++) {
        const p = this.pool[i];
        if (!p.active || p.kind !== 'pellet') continue;
        const ox = Util.lerp(p.px, p.x, alpha);
        const oy = Util.lerp(p.py, p.y, alpha);
        if (ox < -40 || ox > 1960 || oy < -40 || oy > 1120) continue;
        ctx.moveTo(ox + 4.4, oy);
        ctx.arc(ox, oy, 4.4, 0, TAU);
        any = true;
      }
      if (any) {
        ctx.fillStyle = PAL.stone;
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      if (swarm && p.kind === 'pellet') continue;
      const ox = Util.lerp(p.px, p.x, alpha);
      const oy = Util.lerp(p.py, p.y, alpha);
      if (ox < -40 || ox > 1960 || oy < -40 || oy > 1120) continue;
      // Small arc for lobbed shots
      let height = 0;
      if (p.kind === 'mud') {
        const d = p.totalDist;
        const travelled = Math.max(0, Math.min(d, p.dist));
        height = Math.sin((travelled / Math.max(1, d)) * Math.PI) * Math.min(70, 26 + d * 0.12);
      }
      if (height > 1) {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#241A20';
        ctx.beginPath(); ctx.ellipse(ox, oy, 6, 3, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      const x = ox, y = oy - height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      switch (p.kind) {
        case 'pellet':
          ctx.fillStyle = PAL.stone;
          ctx.strokeStyle = PAL.ink;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath(); ctx.arc(-1.4, -1.4, 1.5, 0, TAU); ctx.fill();
          break;
        case 'mud':
          ctx.rotate(p.dist * 0.03);
          ctx.fillStyle = PAL.mud;
          ctx.strokeStyle = PAL.ink;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = PAL.mudDark;
          ctx.beginPath(); ctx.arc(2, -2, 2.4, 0, TAU); ctx.arc(-3, 3, 1.8, 0, TAU); ctx.fill();
          break;
        case 'bolt':
          ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
          ctx.fillStyle = PAL.straw;
          ctx.beginPath();
          ctx.moveTo(-10, -2); ctx.lineTo(8, -2); ctx.lineTo(13, 0); ctx.lineTo(8, 2); ctx.lineTo(-10, 2);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = PAL.cream; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(-10, -3); ctx.lineTo(-14, -6); ctx.moveTo(-10, 3); ctx.lineTo(-14, 6); ctx.stroke();
          break;
        default:
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
};
