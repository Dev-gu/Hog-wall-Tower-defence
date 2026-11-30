'use strict';
/* HOGWALL — towers: the pigs themselves. Targeting, firing, auras, upgrades. */

class Tower {
  constructor(platform, type, match) {
    this.platform = platform;
    this.type = type;
    this.def = TOWERS[type];
    this.level = 0;
    this.x = platform.x;
    this.y = platform.y;
    this.cd = 0;
    this.aim = -Math.PI / 2;
    this.target = null;
    this.retarget = 0;
    this.recoil = 0;
    this.firing = 0;
    this.muzzle = 0;
    this.stunUntil = 0;
    this.phase = match.rng() * TAU;
    this.kills = 0;
    this.damageDealt = 0;
    this.invested = 0;
    this.buff = { rate: 0, dmg: 0, range: 0, crit: 0 };
    this.auraSources = 0;
    this.eff = {};
    this.range = 0;
    this.buildAnim = 1;
    this.refresh();
  }

  refresh() {
    const s = towerStats(this.type, this.level);
    const b = this.buff;
    this.eff = {
      dmg: s.dmg * (1 + b.dmg),
      rate: s.rate * (1 + b.rate),
      range: s.range * (1 + b.range),
      speed: s.speed,
      splash: s.splash || 0,
      slow: s.slow || 0,
      slowDur: s.slowDur || 0,
      freeze: s.freeze || 0,
      burn: s.burn || 0,
      burnDur: s.burnDur || 0,
      mud: s.mud || 0,
      mudDur: s.mudDur || 0,
      shots: s.shots || 1,
      tick: s.tick || 0.2,
      arc: s.arc || 50,
      rateBuff: s.rateBuff || 0,
      dmgBuff: s.dmgBuff || 0,
      rangeBuff: s.rangeBuff || 0,
      crit: (s.crit || 0) + (b.crit || 0),
      pierce: !!s.pierce
    };
    this.range = this.eff.range;
  }

  upgradeCost() {
    if (this.level >= this.def.tiers.length - 1) return null;
    return this.def.tiers[this.level + 1].cost;
  }

  sellValue() { return Math.floor(this.invested * 0.7); }

  canUpgrade() { return this.level < this.def.tiers.length - 1; }

  isStunned(match) { return match.time < this.stunUntil; }

  isBlinking(t) { return Math.sin(t * 2.2 + this.phase) > 0.972; }

  attackSpeed() { return this.eff.rate; }

  update(dt, match) {
    this.buildAnim = Math.max(0, this.buildAnim - dt * 3);
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.firing = Math.max(0, this.firing - dt);
    this.muzzle = Math.max(0, this.muzzle - dt * 4);
    if (this.isStunned(match)) return;
    if (this.def.attack === 'aura') {
      this.pulseTimer = (this.pulseTimer || 0) - dt;
      if (this.pulseTimer <= 0) {
        this.pulseTimer = 2.4;
        match.spawnAuraPulse(this);
        if (this.range > 0 && FXRng() < 0.5) Audio.play('bell', { volume: 0.35 });
      }
      return;
    }
    this.retarget -= dt;
    const tdx = this.target ? this.target.x - this.x : 0;
    const tdy = this.target ? this.target.y - this.y : 0;
    const keep = this.range + (this.target ? this.target.radius * 0.4 : 0);
    if (this.retarget <= 0 || !this.target || !this.target.active || this.target.hidden ||
      tdx * tdx + tdy * tdy > keep * keep) {
      this.target = this.findTarget(match);
      this.retarget = 0.16;
    }
    if (this.target) {
      const want = Math.atan2(this.target.y - (this.y - 2), this.target.x - this.x);
      this.aim = Util.lerpAngle(this.aim, want, 1 - Math.exp(-14 * dt));
    }
    this.cd -= dt;
    if (this.target && this.cd <= 0) {
      this.attack(match);
      this.cd = 1 / Math.max(0.05, this.eff.rate);
      if (this.def.attack === 'stream') this.cd = this.eff.tick;
    }
  }

  findTarget(match) {
    const mode = this.targetMode || 'first';
    let best = null;
    let bestScore = -Infinity;
    const list = match.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.active || e.hidden) continue;
      if (e.air && !this.def.air) continue;
      const dx = e.x - this.x, dy = e.y - (this.y - 4);
      const reach = this.range + e.radius * 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) continue;
      let score;
      if (mode === 'strong') score = e.hp;
      else if (mode === 'close') score = -d2;
      else score = e.dist;
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  attack(match) {
    const t = this.target;
    if (!t) return;
    const crit = this.eff.crit > 0 && FXRng() < this.eff.crit;
    const sx = this.x + Math.cos(this.aim) * 20;
    const sy = this.y - 4 + Math.sin(this.aim) * 20;
    switch (this.type) {
      case 'sling': {
        const shots = this.eff.shots;
        for (let i = 0; i < shots; i++) {
          Projectiles.fire({
            kind: 'pellet', x: sx + i * 3, y: sy + i * 5,
            target: t, speed: this.eff.speed, damage: this.eff.dmg,
            pierce: false, source: this, color: PAL.stone, crit: crit
          });
        }
        this.recoil = 1;
        this.muzzle = 1;
        if (FXRng() < 0.7) Audio.play('sling');
        break;
      }
      case 'mortar': {
        Projectiles.fire({
          kind: 'mud', x: sx, y: sy - 10, target: t,
          speed: this.eff.speed, damage: this.eff.dmg, splash: this.eff.splash,
          pierce: false, source: this, color: PAL.mud,
          mud: this.eff.mud, mudDur: this.eff.mudDur, crit: crit, hitAir: false
        });
        this.recoil = 1;
        this.muzzle = 1;
        Audio.play('mortar');
        break;
      }
      case 'frost': {
        // Pulse hits everything in range.
        const hit = [];
        for (let i = 0; i < match.enemies.length; i++) {
          const e = match.enemies[i];
          if (!e.active || e.hidden) continue;
          const dx = e.x - this.x, dy = e.y - this.y;
          const reach = this.range + e.radius * 0.5;
          if (dx * dx + dy * dy <= reach * reach) hit.push(e);
        }
        for (let i = 0; i < hit.length; i++) {
          const e = hit[i];
          const dmg = match.damageEnemy(e, this.eff.dmg, { source: this, color: PAL.frost, crit: crit });
          this.damageDealt += dmg;
          if (e.active) {
            e.applySlow(this.eff.slow, this.eff.slowDur, match);
            if (this.eff.freeze > 0 && FXRng() < this.eff.freeze) {
              e.applyStun(1.0, match);
              Particles.burst(e.x, e.y, { count: 4, color: PAL.frost, speed: 60, size: 3, life: 0.4 });
            }
          }
        }
        match.spawnFrostPulse(this);
        this.muzzle = 1;
        Audio.play('frost');
        break;
      }
      case 'ballista': {
        Projectiles.fire({
          kind: 'bolt', x: sx, y: sy, target: t,
          speed: this.eff.speed, damage: this.eff.dmg, pierce: true,
          source: this, color: PAL.straw, crit: crit
        });
        this.recoil = 1;
        this.muzzle = 1;
        Audio.play('bolt');
        break;
      }
      case 'hotsauce': {
        const arc = this.eff.arc * DEG;
        const hit = [];
        for (let i = 0; i < match.enemies.length; i++) {
          const e = match.enemies[i];
          if (!e.active || e.hidden) continue;
          const dx = e.x - this.x, dy = e.y - this.y;
          const reach = this.range + e.radius;
          if (dx * dx + dy * dy > reach * reach) continue;
          const a = Math.atan2(dy, dx);
          if (Math.abs(Util.wrapAngle(a - this.aim)) <= arc / 2) hit.push(e);
        }
        for (let i = 0; i < hit.length; i++) {
          const e = hit[i];
          const dmg = match.damageEnemy(e, this.eff.dmg, { source: this, pierce: true, color: PAL.flame, crit: crit });
          this.damageDealt += dmg;
          if (e.active) e.applyBurn(this.eff.burn, this.eff.burnDur, match, this);
        }
        this.firing = 0.14;
        if (FXRng() < 0.4) Audio.play('flame');
        break;
      }
      default: break;
    }
    if (crit) {
      Particles.spawn('star', t.x, t.y - t.radius, {
        life: 0.4, size: 10, color: PAL.gold, glow: true, grav: -60
      });
      Audio.play('crit');
    }
  }

  draw(ctx, t, o) {
    o = o || {};
    const stunned = o.match && this.isStunned(o.match);
    // Aura for support towers
    if (this.type === 'bell') {
      const r = this.range;
      ctx.save();
      const g = ctx.createRadialGradient(this.x, this.y - 8, r * 0.12, this.x, this.y - 8, r);
      g.addColorStop(0, 'rgba(255,200,90,0.14)');
      g.addColorStop(0.75, 'rgba(255,200,90,0.05)');
      g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(this.x, this.y - 8, r, 0, TAU); ctx.fill();
      if (o.showAuraRing) {
        ctx.strokeStyle = 'rgba(255,200,90,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 10]);
        ctx.beginPath(); ctx.arc(this.x, this.y - 8, r, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
    // Stream cone
    if (this.type === 'hotsauce' && this.firing > 0) {
      const arc = this.eff.arc * DEG;
      ctx.save();
      ctx.globalAlpha = (this.firing / 0.14) * 0.5;
      const g = ctx.createRadialGradient(this.x, this.y - 4, 8, this.x, this.y - 4, this.range);
      g.addColorStop(0, 'rgba(255,246,233,0.85)');
      g.addColorStop(0.5, 'rgba(255,200,90,0.5)');
      g.addColorStop(1, 'rgba(255,138,76,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - 4);
      ctx.arc(this.x, this.y - 4, this.range, this.aim - arc / 2, this.aim + arc / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    Art.tower(ctx, this, t, o);

    // Level pips above the pig
    const pips = this.level;
    if (pips > 0 && o.showPips !== false) {
      for (let i = 0; i < 3; i++) {
        const px = this.x - 12 + i * 12;
        const py = this.y - 56;
        ctx.beginPath();
        ctx.arc(px, py, 3.4, 0, TAU);
        ctx.fillStyle = i < pips ? PAL.gold : 'rgba(36,26,32,0.35)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(36,26,32,0.75)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    // Stun stars
    if (stunned) {
      for (let i = 0; i < 3; i++) {
        const a = t * 3 + i * (TAU / 3);
        Draw.starIcon(this.x + Math.cos(a) * 15, this.y - 62 + Math.sin(a) * 4, 5, PAL.frost);
      }
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = PAL.frost;
      ctx.beginPath(); ctx.arc(this.x, this.y - 10, 30, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // Build pop
    if (this.buildAnim > 0) {
      ctx.save();
      ctx.globalAlpha = this.buildAnim * 0.6;
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.x, this.y - 10, 20 + (1 - this.buildAnim) * 44, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
}
