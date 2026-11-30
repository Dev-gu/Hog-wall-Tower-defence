'use strict';
/* HOGWALL — the Bramblekin: pooled enemies, lane movement, status effects. */

const PathUtil = {
  prepare(lane) {
    if (lane.segments) return lane;
    const segs = [];
    let cum = 0;
    for (let i = 1; i < lane.world.length; i++) {
      const a = lane.world[i - 1], b = lane.world[i];
      const len = Util.dist(a.x, a.y, b.x, b.y);
      segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, len: len, cum: cum });
      cum += len;
    }
    lane.segments = segs;
    lane.length = cum;
    return lane;
  },

  posAt(lane, dist) {
    const segs = lane.segments;
    if (!segs || !segs.length) return { x: lane.world[0].x, y: lane.world[0].y, angle: 0 };
    let d = Util.clamp(dist, 0, lane.length);
    let seg = segs[0];
    for (let i = 0; i < segs.length; i++) {
      if (d <= segs[i].cum + segs[i].len || i === segs.length - 1) { seg = segs[i]; break; }
    }
    const t = seg.len === 0 ? 0 : Util.clamp01((d - seg.cum) / seg.len);
    return {
      x: Util.lerp(seg.ax, seg.bx, t),
      y: Util.lerp(seg.ay, seg.by, t),
      angle: Math.atan2(seg.by - seg.ay, seg.bx - seg.ax)
    };
  }
};

class Enemy {
  constructor() {
    this.active = false;
    this.id = 0;
    // Reused every frame so a swarm does not allocate options per enemy.
    this.render = { t: 0, scale: 1, phase: 0, blink: false, hurt: false, rushing: false, alpha: 1, type: '' };
    this.reset();
  }

  reset() {
    this.def = null;
    this.type = '';
    this.lane = null;
    this.dist = 0;
    this.x = 0; this.y = 0; this.px = 0; this.py = 0;
    this.hp = 1; this.maxHp = 1;
    this.armor = 0;
    this.speed = 60;
    this.radius = 16;
    this.air = false;
    this.boss = false;
    this.miniBoss = false;
    this.gold = 0;
    this.leak = 1;
    this.hidden = false;
    this.hitFlash = 0;
    this.stunUntil = 0;
    this.slowUntil = 0;
    this.slowFactor = 1;
    this.burnDps = 0;
    this.burnUntil = 0;
    this.burnTick = 0;
    this.burnSource = null;
    this.healTimer = 0;
    this.summonTimer = 0;
    this.stompTimer = 0;
    this.enraged = false;
    this.facing = 1;
    this.phase = 0;
    this.bob = 0;
    this.lastDamaged = -99;
    this.spawnT = 0;
    this.dmgMul = 1;
    this.anim = 0;
    this.angle = 0;
    this.now = 0;
  }

  init(def, type, match, lane, dist, wave, opts) {
    opts = opts || {};
    this.active = true;
    this.def = def;
    this.type = type;
    this.lane = PathUtil.prepare(lane);
    this.dist = dist;
    this.armor = def.armor || 0;
    this.speed = def.speed * (opts.speedMul || 1);
    this.radius = def.radius;
    this.air = !!def.air;
    this.boss = !!def.boss;
    this.miniBoss = !!def.miniBoss;
    this.gold = Math.round(def.gold * (match.diff.gold || 1));
    this.leak = Math.max(1, Math.round(def.leak * (match.diff.leak || 1)));
    this.maxHp = Math.max(1, Math.round(enemyHp(def, wave) * (match.diff.hp || 1)));
    this.hp = this.maxHp;
    this.phase = match.rng() * TAU;
    this.bob = match.rng() * TAU;
    this.spawnT = match.time;
    this.anim = 0;
    this.healTimer = 0;
    this.summonTimer = def.summon ? def.summon.interval * 0.7 : 0;
    this.stompTimer = def.stomp ? def.stomp.interval * 0.8 : 0;
    this.position();
    this.px = this.x; this.py = this.y;
    return this;
  }

  position() {
    const p = PathUtil.posAt(this.lane, this.dist);
    this.x = p.x; this.y = p.y;
    this.angle = p.angle;
    const dirX = Math.cos(p.angle);
    if (Math.abs(dirX) > 0.12) this.facing = dirX > 0 ? 1 : -1;
  }

  applySlow(factor, dur, match) {
    let f = factor;
    if (this.def.slowResist) f = 1 - (1 - factor) * (1 - this.def.slowResist);
    if (match.time < this.slowUntil) {
      // strongest wins, durations refresh to the longer remainder
      this.slowFactor = Math.min(this.slowFactor, f);
      this.slowUntil = Math.max(this.slowUntil, match.time + dur);
    } else {
      this.slowFactor = f;
      this.slowUntil = match.time + dur;
    }
  }

  applyStun(dur, match) {
    if (this.boss) dur *= 0.6;
    this.stunUntil = Math.max(this.stunUntil, match.time + dur);
  }

  applyBurn(dps, dur, match, source) {
    if (this.def.immuneBurn) return;
    if (match.time < this.burnUntil) {
      this.burnDps = Math.max(this.burnDps, dps);
      this.burnUntil = match.time + dur;
    } else {
      this.burnDps = dps;
      this.burnUntil = match.time + dur;
    }
    this.burnSource = source || this.burnSource;
  }

  update(dt, match) {
    if (!this.active) return;
    this.px = this.x; this.py = this.y;
    this.anim += dt;
    this.now = match.time;
    this.hitFlash = Math.max(0, this.hitFlash - dt);

    // Burn ticks ignore armour.
    if (match.time < this.burnUntil && this.burnDps > 0) {
      this.burnTick -= dt;
      if (this.burnTick <= 0) {
        this.burnTick = 0.25;
        const tick = this.burnDps * 0.25;
        this.hp -= tick;
        match.stats.damage += tick;
        if (FXRng() < (match.swarm ? 0.18 : 0.5)) {
          Particles.spawn('dot', this.x + (FXRng() - 0.5) * this.radius, this.y - this.radius * 0.4, {
            vx: (FXRng() - 0.5) * 20, vy: -50 - FXRng() * 30, life: 0.4,
            size: 3 + FXRng() * 3, color: FXRng() < 0.5 ? PAL.flame : PAL.gold, grav: -30, drag: 1
          });
        }
        if (this.hp <= 0) { match.killEnemy(this, { burn: true }); return; }
      }
    }

    if (this.def.regen) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.def.regen * dt);
    }

    // Movement
    const stunned = match.time < this.stunUntil;
    let mul = 1;
    if (stunned) mul = 0;
    else if (match.time < this.slowUntil) mul = this.slowFactor;
    if (this.enraged) mul *= this.def.enrage.speed;
    if (mul > 0) {
      this.dist += this.speed * mul * dt;
      this.position();
    }
    this.hidden = false;
    if (this.def.phase) {
      const c = (match.time + this.phase) % this.def.phase.cycle;
      this.hidden = c < this.def.phase.off;
    }

    // Healer behaviour
    if (this.def.heal) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = this.def.heal.interval;
        let healed = 0;
        for (let i = 0; i < match.enemies.length; i++) {
          const e = match.enemies[i];
          if (!e.active || e === this) continue;
          const dx = e.x - this.x, dy = e.y - this.y;
          if (dx * dx + dy * dy <= this.def.heal.radius * this.def.heal.radius && e.hp < e.maxHp) {
            e.hp = Math.min(e.maxHp, e.hp + this.def.heal.amount * (match.diff.hp || 1));
            healed++;
          }
        }
        if (healed > 0) {
          match.spawnHealPulse(this.x, this.y, this.def.heal.radius, this.def.accent);
          Particles.burst(this.x, this.y, {
            count: 4, color: this.def.accent, speed: 50, size: 3.5, life: 0.7, grav: -40, drag: 1.2
          });
        }
      }
    }

    // Boss summon
    if (this.def.summon) {
      this.summonTimer -= dt;
      if (this.summonTimer <= 0) {
        this.summonTimer = this.def.summon.interval;
        for (let i = 0; i < this.def.summon.count; i++) {
          match.spawnAt(this.def.summon.type, this.lane, Math.max(0, this.dist - 50 - i * 26), {
            hpMul: match.currentWave ? match.currentWave.hpMul : 1,
            bossHpMul: match.currentWave ? match.currentWave.bossHpMul : 1
          });
        }
        Particles.burst(this.x, this.y, {
          count: 10, color: PAL.thorn, speed: 130, size: 5, life: 0.6
        });
      }
    }

    // Boss stomp stuns nearby towers
    if (this.def.stomp) {
      this.stompTimer -= dt;
      if (this.stompTimer <= 0) {
        this.stompTimer = this.def.stomp.interval;
        match.stompTowers(this.x, this.y, this.def.stomp.radius, this.def.stomp.stun);
      }
    }

    // Root Hulk enrage
    if (this.def.enrage && !this.enraged && this.hp / this.maxHp <= this.def.enrage.at) {
      this.enraged = true;
      Particles.burst(this.x, this.y, { count: 16, color: PAL.danger, speed: 190, size: 5, life: 0.6 });
      Game.addShake(0.22);
      Audio.play('boss', { volume: 0.6 });
    }

    // Reached the gate
    if (this.dist >= this.lane.length) {
      match.leakEnemy(this);
      return;
    }
  }

  damage(amount, o) {
    o = o || {};
    if (!this.active) return 0;
    let dmg = amount;
    if (!o.pierce && this.armor > 0) dmg = Math.max(1, dmg - this.armor);
    if (o.crit) dmg *= 1.8;
    this.hp -= dmg;
    this.hitFlash = 0.09;
    this.lastDamaged = 0;
    return dmg;
  }

  draw(ctx, alpha, t, swarm) {
    if (!this.active) return;
    const x = Util.lerp(this.px, this.x, alpha);
    const y = Util.lerp(this.py, this.y, alpha);
    if (x < -90 || x > 2010 || y < -90 || y > 1170) return;
    const def = this.def;
    const shadowY = y + (this.air ? 26 : 18);
    Draw.shadowEllipse(x, shadowY, this.radius * (this.air ? 0.8 : 1.15), this.radius * 0.42, this.air ? 0.5 : 0.85);

    const blink = Math.sin(t * 2.4 + this.phase) > 0.975;
    const useSprite = swarm && !def.boss && !def.miniBoss;
    const ro = this.render;
    ro.t = t + this.bob;
    ro.scale = def.boss ? 1.45 : 1;
    ro.phase = this.phase;
    ro.blink = blink;
    ro.hurt = this.hitFlash > 0;
    ro.rushing = def.tags.indexOf('fast') >= 0;
    ro.alpha = 1;
    ro.type = this.type;
    ctx.save();
    let a = 1;
    if (this.hidden) a = 0.35;
    if (this.air) a *= 0.98;
    ctx.globalAlpha = a;
    if (useSprite) {
      Art.enemySwarm(ctx, def, x, y, ro);
    } else {
      Art.enemy(ctx, def, x, y, ro);
    }
    // Additive flash is far cheaper than ctx.filter and reads clearly at any size.
    if (this.hitFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * Math.min(1, this.hitFlash / 0.09) * 0.32;
      ctx.fillStyle = '#FFF6E9';
      ctx.beginPath();
      ctx.ellipse(x, y, this.radius * 0.72, this.radius * 0.72, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Status effects — one state save, and fewer shapes when the road is dense.
    const now = this.now == null ? 0 : this.now;
    const showSlow = now < this.slowUntil;
    const showBurn = now < this.burnUntil;
    const showStun = now < this.stunUntil;
    if (showSlow || showBurn || showStun) {
      ctx.save();
      if (showSlow) {
        ctx.globalAlpha = swarm ? 0.5 : 0.8;
        ctx.strokeStyle = PAL.frost;
        ctx.lineWidth = swarm ? 2 : 2.5;
        if (!swarm) ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.ellipse(x, y + 16, this.radius * 1.05, this.radius * 0.45, 0, 0, TAU);
        ctx.stroke();
        if (!swarm) ctx.setLineDash([]);
      }
      if (showBurn) {
        const flames = swarm ? 1 : 3;
        ctx.globalAlpha = 0.65;
        for (let i = 0; i < flames; i++) {
          const fy = y - this.radius - 4 - i * 5;
          ctx.fillStyle = i === 0 ? PAL.gold : PAL.flame;
          ctx.beginPath();
          ctx.ellipse(x + Math.sin(t * 8 + i * 2) * 5, fy, 4 - i * 0.6, 7 - i, 0, 0, TAU);
          ctx.fill();
        }
      }
      if (showStun) {
        ctx.globalAlpha = 1;
        const stars = swarm ? 1 : 3;
        for (let i = 0; i < stars; i++) {
          const a2 = t * 3 + i * (TAU / 3);
          Draw.starIcon(x + Math.cos(a2) * 13, y - this.radius - 16 + Math.sin(a2) * 4, 4.5, PAL.gold);
        }
      }
      ctx.restore();
    }

    // Health bar (only once damaged). Swarms use two plain rects per enemy.
    if (this.hp < this.maxHp - 0.01) {
      const bw = Math.max(30, this.radius * 1.9);
      const bh = this.boss ? 9 : 6;
      const bx = x - bw / 2;
      const by = y - this.radius - (this.boss ? 34 : 24) - (this.air ? 12 : 0);
      const frac = Util.clamp01(this.hp / this.maxHp);
      const fill = this.boss ? PAL.gold : (frac > 0.5 ? PAL.heal : frac > 0.25 ? PAL.gold : PAL.danger);
      if (swarm && !this.boss) {
        ctx.fillStyle = 'rgba(36,26,32,0.7)';
        ctx.fillRect(bx, by, bw, bh);
        if (frac > 0) {
          ctx.fillStyle = fill;
          ctx.fillRect(bx + 1, by + 1, Math.max(1, (bw - 2) * frac), bh - 2);
        }
      } else {
        Draw.roundRect(bx, by, bw, bh, bh / 2);
        ctx.fillStyle = 'rgba(36,26,32,0.7)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(36,26,32,0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (frac > 0) {
          Draw.roundRect(bx + 1.5, by + 1.5, Math.max(2, (bw - 3) * frac), bh - 3, (bh - 3) / 2);
          ctx.fillStyle = fill;
          ctx.fill();
        }
      }
    }
  }
}
