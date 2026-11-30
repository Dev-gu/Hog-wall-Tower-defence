'use strict';
/* HOGWALL — one level in progress: waves, economy, abilities, win/lose. */

const DIFFICULTIES = {
  piglet: { key: 'piglet', name: 'Piglet', hp: 0.85, gold: 1.12, leak: 0.85, desc: 'Enemies have 15% less health and pay 12% more gold.' },
  hogmarshal: { key: 'hogmarshal', name: 'Hogmarshal', hp: 1, gold: 1, leak: 1, desc: 'The intended HOGWALL experience.' },
  boar: { key: 'boar', name: 'Boar', hp: 1.18, gold: 0.92, leak: 1.15, desc: 'Enemies have 18% more health and hit the gate harder.' }
};

const SIM_STEP = 1 / 60;
/* Beyond this many live Bramblekin the renderer switches to baked sprites
   and cheap status bars. Normal waves never reach it. */
const SWARM_THRESHOLD = 150;

function shakeScreen(amount) {
  if (typeof Game !== 'undefined' && Game.addShake) Game.addShake(amount);
}

class Match {
  constructor(level, difficultyKey, opts) {
    opts = opts || {};
    this.level = level;
    this.diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.hogmarshal;
    this.diffKey = this.diff.key;
    this.seed = (opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed) >>> 0;
    this.rng = Util.mulberry32(this.seed);

    this.gold = level.gold;
    this.hearts = level.hearts;
    this.maxHearts = level.hearts;
    this.fortressHurt = 0;

    this.enemies = [];
    this.enemyPool = [];
    this.towers = [];
    this.puddles = [];
    this.fx = [];
    this.swarm = false;

    this.time = 0;
    this.acc = 0;
    this.speed = 1;
    this.state = 'build';
    this.finished = false;
    this.won = false;
    this.stars = 0;
    this.resultTime = 0;

    this.waveIndex = -1;
    this.currentWave = null;
    this.spawnQueue = [];
    this.spawnIdx = 0;
    this.waveClock = 0;
    this.countdown = level.autoWave;
    this.waitingForFirstTower = true;
    this.state = 'build';

    this.selectedPlatform = null;
    this.focusTower = null;
    this.hints = { placed: false, started: false, upgraded: false, sped: false, ability: false };

    this.abilities = {
      squeal: { cd: 0, max: 45, name: 'War Squeal', key: 'Q' },
      slide: { cd: 0, max: 28, name: 'Mud Slide', key: 'E' }
    };

    this.stats = {
      kills: 0, leaks: 0, leaked: 0, goldEarned: 0, damage: 0,
      built: 0, upgraded: 0, sold: 0, wavesCleared: 0, abilities: 0
    };

    this.announcement = null;
    this.buildPulse = 0;
    this.score = 0;
    Projectiles.init();
    Projectiles.clear();
    Particles.clear();
  }

  /* ------------------------------ update ------------------------------ */
  update(dt) {
    if (dt > 0.25) dt = 0.25;
    if (this.finished) {
      this.time += dt;
      // Let the last hit/death burst settle under the result panel.
      Particles.update(dt);
      for (let i = 0; i < this.fx.length; i++) this.fx[i].life -= dt;
      if (this.fx.length) this.fx = this.fx.filter((f) => f.life > 0);
      return;
    }
    this.acc += dt * this.speed;
    let guard = 0;
    while (this.acc >= SIM_STEP && guard++ < 12) {
      this.simulate(SIM_STEP);
      this.acc -= SIM_STEP;
    }
  }

  simulate(dt) {
    this.time += dt;
    this.fortressHurt = Math.max(0, this.fortressHurt - dt * 1.6);
    this.buildPulse += dt;

    // Abilities
    for (const k in this.abilities) {
      const a = this.abilities[k];
      if (a.cd > 0) a.cd = Math.max(0, a.cd - dt);
    }
    if (this.announcement) {
      this.announcement.timer -= dt;
      if (this.announcement.timer <= 0) this.announcement = null;
    }

    // Build-phase countdown
    if (this.state === 'build' && !this.waitingForFirstTower) {
      this.countdown -= dt;
      if (this.countdown <= 0) this.startWave(false);
    }

    // Spawners
    if (this.state === 'wave') {
      this.waveClock += dt;
      while (this.spawnIdx < this.spawnQueue.length && this.spawnQueue[this.spawnIdx].t <= this.waveClock) {
        const s = this.spawnQueue[this.spawnIdx++];
        this.spawnEnemy(s.type, s.lane, 0);
      }
    }

    // Enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.active) e.update(dt, this);
    }

    // Puddles slow everything standing in them
    for (let i = 0; i < this.puddles.length; i++) {
      const p = this.puddles[i];
      p.life -= dt;
      for (let j = 0; j < this.enemies.length; j++) {
        const e = this.enemies[j];
        if (!e.active || e.air) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        const reach = p.r + e.radius * 0.4;
        if (dx * dx + dy * dy <= reach * reach) {
          e.applySlow(p.slow, 0.3, this);
        }
      }
    }
    if (this.puddles.length) this.puddles = this.puddles.filter((p) => p.life > 0);

    // Towers
    for (let i = 0; i < this.towers.length; i++) this.towers[i].update(dt, this);

    // Projectiles and particles
    Projectiles.update(dt, this);
    Particles.update(dt);

    // FX
    for (let i = 0; i < this.fx.length; i++) this.fx[i].life -= dt;
    if (this.fx.length) this.fx = this.fx.filter((f) => f.life > 0);

    // Clear any projectile still pointing at an enemy killed earlier in this
    // tick (possibly before that projectile was visited) before resetting it.
    Projectiles.dropDeadTargets();

    // Clean up dead enemies (in place, no allocation)
    let write = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.active) this.enemies[write++] = e;
      else this.recycleEnemy(e);
    }
    this.enemies.length = write;

    // One owner for the render tier: the scene reads this during draw.
    this.swarm = this.enemies.length > SWARM_THRESHOLD;
    Particles.lod = this.swarm ? 0.45 : 1;

    // Wave completion
    if (this.state === 'wave' && this.spawnIdx >= this.spawnQueue.length && !this.anyEnemyAlive()) {
      this.completeWave();
    }
  }

  anyEnemyAlive() {
    for (let i = 0; i < this.enemies.length; i++) if (this.enemies[i].active) return true;
    return false;
  }

  /* ------------------------------ waves ------------------------------ */
  getWave(i) {
    if (this.level.endless) return this.endlessWave(i);
    return i >= 0 && i < this.level.waves.length ? this.level.waves[i] : null;
  }

  waveCountLabel() {
    if (this.level.endless) return '∞';
    return String(this.level.waves.length);
  }

  buildSpawnQueue(wave) {
    const q = [];
    let gi = 0;
    for (let g = 0; g < wave.groups.length; g++) {
      const grp = wave.groups[g];
      const def = ENEMIES[grp.type];
      if (!def) { gi++; continue; }
      const lanes = def.air ? this.level.airLanes : this.level.lanes;
      for (let i = 0; i < grp.count; i++) {
        const laneIdx = lanes.length > 1 ? (gi + i) % lanes.length : 0;
        q.push({ t: grp.delay + i * grp.gap, type: grp.type, lane: lanes[laneIdx] });
      }
      gi++;
    }
    q.sort((a, b) => a.t - b.t);
    return q;
  }

  startWave(manual) {
    if (this.state !== 'build' || this.finished) return false;
    const idx = this.waveIndex + 1;
    const wave = this.getWave(idx);
    if (!wave) { this.finish(true); return false; }
    const early = manual ? Math.min(60, Math.round(Math.max(0, this.countdown)) * 6) : 0;
    this.waveIndex = idx;
    this.currentWave = wave;
    this.state = 'wave';
    this.waveClock = 0;
    this.spawnQueue = this.buildSpawnQueue(wave);
    this.spawnIdx = 0;
    this.countdown = 0;
    this.waitingForFirstTower = false;
    this.hints.started = true;
    if (early > 0) {
      this.earn(early);
      Particles.number(this.level.fortress.x, this.level.fortress.y - 90, '+' + early + ' early', PAL.gold, 22, { life: 1.4 });
    }
    const boss = wave.groups.some((g) => ENEMIES[g.type].boss);
    this.announce(
      boss ? 'BOSS WAVE' : 'WAVE ' + (idx + 1) + ' / ' + this.waveCountLabel(),
      wave.note || (wave.groups.length ? this.waveSummary(wave) : ''),
      boss ? PAL.danger : PAL.cream,
      boss ? 2.8 : 2.2
    );
    Audio.play('waveStart');
    if (boss) {
      Audio.play('boss');
      shakeScreen(0.18);
      const b = this.enemies[0];
      if (b) this.addFx('shock', this.level.fortress.x, this.level.fortress.y, 60, 260, PAL.danger, 0.8);
    }
    return true;
  }

  waveSummary(wave) {
    const counts = {};
    for (let i = 0; i < wave.groups.length; i++) {
      const g = wave.groups[i];
      counts[g.type] = (counts[g.type] || 0) + g.count;
    }
    const names = Object.keys(counts).map((k) => ENEMIES[k].name + ' ×' + counts[k]);
    return names.slice(0, 3).join('   ');
  }

  completeWave() {
    const wave = this.currentWave;
    const bonus = wave ? wave.bonus : 20;
    this.earn(bonus);
    this.stats.wavesCleared++;
    this.state = 'build';
    this.announce('WAVE CLEARED', '+' + bonus + ' gold', PAL.gold, 2.0);
    Particles.number(this.level.fortress.x, this.level.fortress.y - 96, '+' + bonus, PAL.gold, 28, { life: 1.3, vy: -40 });
    Audio.play('waveClear');
    if (!this.level.endless && this.waveIndex >= this.level.waves.length - 1) {
      this.finish(true);
      return;
    }
    this.countdown = this.level.autoWave;
  }

  endlessWave(i) {
    const rng = Util.mulberry32((this.seed ^ (i * 2654435761)) >>> 0);
    const wave = {
      index: i,
      groups: [],
      hpMul: Math.pow(1.095, i),
      bossHpMul: Math.pow(1.075, i),
      bonus: 20 + Math.round(i * 3.5),
      boss: false,
      note: ''
    };
    const add = (type, count, gap, delay) => {
      wave.groups.push({ type, count: Math.max(1, Math.min(34, Math.round(count))), gap: gap || 0.6, delay: delay || 0 });
    };
    const basics = ['sprout', 'flea', 'hound'];
    add(basics[Math.floor(rng() * basics.length)], 8 + i * 1.3, Math.max(0.3, 0.72 - i * 0.012));
    if (i >= 1) add('hound', 4 + i * 0.7, 0.6, 1.5);
    if (i >= 2) add('wasp', 4 + i * 0.8, 0.75, 2);
    if (i >= 4) add('knight', 2 + Math.floor(i / 3), 1.9, 3);
    if (i >= 6) add('moth', 1 + Math.floor(i / 6), 2.2, 4);
    if (i >= 8) add('pod', 2 + Math.floor(i / 4), 1.8, 5);
    if (i >= 10) {
      const mix = ['mistling', 'ember', 'wisp'];
      add(mix[Math.floor(rng() * mix.length)], 3 + Math.floor(i / 4), 1.4, 6);
    }
    if (i >= 12) add('brute', 3 + Math.floor(i / 3), 1.6, 7);
    if (i >= 10 && i % 10 === 0) {
      const bosses = ['hulk', 'thornjaw', 'titan', 'greatbramble'];
      const boss = bosses[Math.min(3, Math.floor(i / 10) - 1)];
      add(boss, 1 + Math.floor(i / 20), 6, 2);
      wave.boss = true;
      wave.note = ENEMIES[boss].name;
    }
    return wave;
  }

  /* ------------------------------ spawning ------------------------------ */
  takeEnemy() {
    return this.enemyPool.pop() || new Enemy();
  }

  /** Reuse dead enemy objects. `Projectiles.dropDeadTargets` runs immediately
      before this, so homing shots never read a reset position. */
  recycleEnemy(e) {
    e.reset();
    if (this.enemyPool.length < 600) this.enemyPool.push(e);
  }

  spawnEnemy(type, lane, dist) {
    const def = ENEMIES[type];
    if (!def) return null;
    const e = this.takeEnemy();
    e.init(def, type, this, lane, dist, this.currentWave || { hpMul: 1, bossHpMul: 1 }, {});
    this.enemies.push(e);
    return e;
  }

  spawnAt(type, lane, dist, waveOverride) {
    const def = ENEMIES[type];
    if (!def) return null;
    const wave = waveOverride || this.currentWave || { hpMul: 1, bossHpMul: 1 };
    const e = this.takeEnemy();
    e.init(def, type, this, lane, dist, wave, {});
    this.enemies.push(e);
    Particles.burst(e.x, e.y, { count: 6, color: def.color, speed: 80, size: 4, life: 0.5 });
    return e;
  }

  /* ------------------------------ damage ------------------------------ */
  damageEnemy(e, amount, opts) {
    if (!e.active) return 0;
    const dealt = e.damage(amount, opts);
    this.stats.damage += dealt;
    if (opts && opts.source) opts.source.damageDealt += dealt;
    const numbersOn = !(typeof Game !== 'undefined' && Game.settings && Game.settings.damageNumbers === false);
    // In a dense swarm, only notable hits get floating text; readable, and it
    // keeps per-frame text rendering bounded when dozens of pigs fire at once.
    const floor = this.swarm ? 35 : 5;
    const big = numbersOn && (dealt >= floor || (opts && opts.crit));
    if (big) {
      const colour = (opts && opts.crit) ? PAL.gold : (dealt < amount * 0.55 ? '#C2CBD1' : PAL.paper);
      Particles.number(e.x + (FXRng() - 0.5) * 16, e.y - e.radius - 6, (opts && opts.crit ? Math.round(dealt) + '!' : Math.round(dealt)), colour, dealt >= 90 ? 30 : 22, { life: 0.7, vy: -70 });
      if (dealt >= 150 && typeof Game !== 'undefined' && Game.addHitStop) Game.addHitStop(0.045);
    }
    if (e.hp <= 0) this.killEnemy(e, opts);
    return dealt;
  }

  splashDamage(x, y, radius, amount, opts) {
    opts = opts || {};
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active || e.hidden) continue;
      if (e.air && opts.airOk === false) continue;
      const dx = e.x - x, dy = e.y - y;
      const reach = radius + e.radius * 0.4;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) continue;
      const d = Math.sqrt(d2);
      const falloff = 1 - Util.clamp01(d / (radius + 0.001)) * 0.45;
      this.damageEnemy(e, amount * falloff, opts);
    }
  }

  applyBurn(e, dps, dur, source) {
    if (!e || !e.active) return;
    e.applyBurn(dps, dur, this, source);
  }

  killEnemy(e, opts) {
    if (!e.active) return;
    e.active = false;
    this.stats.kills++;
    this.earn(e.gold);
    const size = e.radius;
    Particles.death(e.x, e.y, e.def.color, size);
    Particles.coin(e.x, e.y - size * 0.4);
    if (e.boss) {
      Audio.play('death');
      shakeScreen(0.45);
      for (let i = 0; i < 3; i++) {
        this.addFx('shock', e.x, e.y, 20, 120 + i * 40, e.def.accent, 0.7 + i * 0.1);
      }
      Particles.burst(e.x, e.y, { count: 28, color: [PAL.thorn, PAL.gold, PAL.cream], speed: 260, size: 7, life: 1.1 });
      this.announce('BOSS DOWN', ENEMIES[e.type].name + ' destroyed', PAL.gold, 2.6);
    } else if (FXRng() < 0.55) {
      Audio.play('death', { volume: 0.7 });
    }
    if (e.def.split) {
      const sw = this.currentWave || { hpMul: 1, bossHpMul: 1 };
      for (let i = 0; i < e.def.split.count; i++) {
        this.spawnAt(e.def.split.type, e.lane, Math.max(0, e.dist - 10 - i * 16), sw);
      }
    }
    if (e.def.tags.indexOf('treasure') >= 0) {
      Particles.number(e.x, e.y - 30, '+' + e.gold, PAL.gold, 30, { life: 1.2 });
    }
  }

  leakEnemy(e) {
    if (!e.active) return;
    e.active = false;
    this.stats.leaks++;
    this.stats.leaked += e.leak;
    this.hearts = Math.max(0, this.hearts - e.leak);
    this.fortressHurt = 1;
    Audio.play('leak');
    shakeScreen(0.4);
    Particles.burst(this.level.fortress.x, this.level.fortress.y - 20, {
      count: 14, color: [PAL.danger, PAL.cream, PAL.thorn], speed: 150, size: 5, life: 0.7
    });
    Particles.number(this.level.fortress.x, this.level.fortress.y - 90, '-' + e.leak, PAL.danger, 32, { life: 1.1 });
    this.announce('THE GATE IS HIT', '-' + e.leak + ' hearts', PAL.danger, 1.6);
    if (this.hearts <= 0) this.finish(false);
  }

  /* ------------------------------ towers ------------------------------ */
  build(platform, type) {
    if (this.finished || !platform || platform.tower) return false;
    const cost = TOWERS[type].tiers[0].cost;
    if (this.gold < cost) {
      Audio.play('error');
      this.announce('NOT ENOUGH GOLD', TOWERS[type].name + ' costs ' + cost, PAL.danger, 1.4);
      return false;
    }
    this.gold -= cost;
    const tower = new Tower(platform, type, this);
    tower.invested = cost;
    tower.targetMode = 'first';
    platform.tower = tower;
    this.towers.push(tower);
    this.refreshBuffs();
    this.stats.built++;
    this.hints.placed = true;
    this.waitingForFirstTower = false;
    if (this.state === 'build' && this.countdown <= 0) this.countdown = this.level.autoWave;
    Audio.play('place');
    Particles.burst(platform.x, platform.y, {
      count: 12, color: [PAL.cream, PAL.straw, PAL.stone], speed: 120, size: 4.5, life: 0.5
    });
    if (typeof Game !== 'undefined' && Game.addShake) Game.addShake(0.08);
    return true;
  }

  upgrade(tower) {
    if (!tower || !tower.canUpgrade()) { Audio.play('error'); return false; }
    const cost = tower.upgradeCost();
    if (this.gold < cost) {
      Audio.play('error');
      this.announce('NOT ENOUGH GOLD', 'Upgrade costs ' + cost, PAL.danger, 1.4);
      return false;
    }
    this.gold -= cost;
    tower.level++;
    tower.invested += cost;
    tower.buildAnim = 1;
    this.refreshBuffs();
    this.stats.upgraded++;
    this.hints.upgraded = true;
    Audio.play('upgrade');
    Particles.burst(tower.x, tower.y - 12, {
      count: 16, color: [PAL.gold, PAL.cream, PAL.paper], speed: 150, size: 5, life: 0.7, grav: 180
    });
    Particles.number(tower.x, tower.y - 54, 'LV ' + (tower.level + 1), PAL.gold, 24, { life: 1.0 });
    return true;
  }

  sell(tower) {
    if (!tower) return false;
    const refund = tower.sellValue();
    this.gold += refund;
    this.stats.sold++;
    tower.platform.tower = null;
    const idx = this.towers.indexOf(tower);
    if (idx >= 0) this.towers.splice(idx, 1);
    if (this.selectedPlatform === tower.platform) this.selectedPlatform = null;
    this.refreshBuffs();
    Audio.play('sell');
    Particles.coin(tower.x, tower.y - 10);
    Particles.number(tower.x, tower.y - 40, '+' + refund, PAL.gold, 24, { life: 1.0 });
    return true;
  }

  refreshBuffs() {
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      t.buff.rate = 0; t.buff.dmg = 0; t.buff.range = 0; t.buff.crit = 0;
      t.auraSources = 0;
    }
    for (let i = 0; i < this.towers.length; i++) {
      const bell = this.towers[i];
      if (bell.type !== 'bell') continue;
      const s = towerStats('bell', bell.level);
      for (let j = 0; j < this.towers.length; j++) {
        const t = this.towers[j];
        if (t === bell) continue;
        if (Util.dist(t.x, t.y, bell.x, bell.y) <= bell.range) {
          t.buff.rate += s.rateBuff;
          t.buff.dmg += s.dmgBuff;
          t.buff.range += s.rangeBuff || 0;
          t.buff.crit = Math.max(t.buff.crit, s.crit || 0);
          t.auraSources++;
        }
      }
    }
    for (let i = 0; i < this.towers.length; i++) this.towers[i].refresh();
  }

  /* ------------------------------ fx ------------------------------ */
  addFx(kind, x, y, r0, r1, color, life) {
    this.fx.push({ kind: kind, x: x, y: y, r0: r0, r1: r1, color: color, life: life, maxLife: life });
  }

  spawnFrostPulse(tower) {
    this.addFx('frost', tower.x, tower.y - 6, 12, tower.range, PAL.frost, 0.42);
    Particles.burst(tower.x, tower.y - 8, {
      count: 5, color: [PAL.frost, '#E9FBFF'], speed: 60, size: 3.5, life: 0.45, grav: -30
    });
  }

  spawnAuraPulse(tower) {
    this.addFx('aura', tower.x, tower.y - 10, tower.range * 0.55, tower.range, PAL.gold, 0.9);
  }

  spawnHealPulse(x, y, r, color) {
    this.addFx('heal', x, y, r * 0.4, r, color || PAL.heal, 0.6);
  }

  stompTowers(x, y, radius, dur) {
    let hit = 0;
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (Util.dist(t.x, t.y, x, y) <= radius) {
        t.stunUntil = Math.max(t.stunUntil, this.time + dur);
        hit++;
      }
    }
    this.addFx('shock', x, y, 30, radius, PAL.mudDark, 0.55);
    Particles.burst(x, y + 12, { count: 14, color: [PAL.mud, PAL.mudDark, PAL.straw], speed: 180, size: 5, life: 0.6 });
    shakeScreen(0.35);
    Audio.play('mortar');
    if (hit > 0) this.announce('STOMPED', 'Nearby pigs are dazed', PAL.danger, 1.3);
  }

  addPuddle(x, y, r, slow, dur) {
    this.puddles.push({ x: x, y: y, r: r, slow: slow, life: dur, maxLife: dur });
    this.addFx('mud', x, y, r * 0.4, r, PAL.mud, 0.35);
  }

  useAbility(id, x, y) {
    const a = this.abilities[id];
    if (!a || a.cd > 0 || this.finished) { Audio.play('error'); return false; }
    if (id === 'squeal') {
      const radius = 185;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.active) continue;
        const dx = e.x - x, dy = e.y - y;
        const reach = radius + e.radius;
        if (dx * dx + dy * dy <= reach * reach) {
          this.damageEnemy(e, 95, { pierce: true, color: PAL.cream });
          if (e.active) e.applyStun(1.3, this);
        }
      }
      this.addFx('shock', x, y, 20, radius, PAL.cream, 0.55);
      this.addFx('squeal', x, y, 10, radius, PAL.porkLight, 0.5);
      Particles.burst(x, y, { count: 20, color: [PAL.cream, PAL.porkLight, PAL.paper], speed: 260, size: 5, life: 0.6 });
      Audio.play('squeal');
      Audio.play('ability');
      shakeScreen(0.25);
      this.announce('WAR SQUEAL', 'Enemies stunned', PAL.cream, 1.2);
    } else {
      const radius = 150;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.active) continue;
        const dx = e.x - x, dy = e.y - y;
        const reach = radius + e.radius;
        if (dx * dx + dy * dy <= reach * reach) {
          this.damageEnemy(e, 70, { pierce: true, color: PAL.mud });
          if (e.active) e.applySlow(0.45, 4, this);
        }
      }
      this.addFx('mud', x, y, 20, radius, PAL.mud, 0.5);
      for (let i = 0; i < 3; i++) {
        this.addFx('mud', x + (FXRng() - 0.5) * 50, y + (FXRng() - 0.5) * 40, 12, radius * 0.6, PAL.mudDark, 0.6);
      }
      Particles.burst(x, y, { count: 18, color: [PAL.mud, PAL.mudDark, PAL.straw], speed: 200, size: 5.5, life: 0.7 });
      Audio.play('ability');
      Audio.play('mortar');
      shakeScreen(0.18);
      this.announce('MUD SLIDE', 'Enemies slowed', PAL.mud, 1.2);
    }
    a.cd = a.max;
    this.stats.abilities++;
    this.hints.ability = true;
    return true;
  }

  /* ------------------------------ economy ------------------------------ */
  earn(n) {
    if (!n) return;
    this.gold += n;
    this.stats.goldEarned += n;
  }

  spend(n) { this.gold -= n; }

  announce(title, sub, color, dur) {
    this.announcement = {
      title: title, sub: sub || '', color: color || PAL.cream,
      timer: dur || 2, maxTimer: dur || 2
    };
  }

  /* ------------------------------ end state ------------------------------ */
  finish(won) {
    if (this.finished) return;
    this.finished = true;
    this.won = won;
    this.state = won ? 'won' : 'lost';
    this.resultTime = this.time;
    if (won) {
      this.stars = this.stats.leaks === 0 ? 3 : (this.hearts / this.maxHearts >= 0.6 ? 2 : 1);
      this.score = this.waveIndex * 100 + this.stats.kills * 5 + this.hearts * 10;
      Audio.play('victory');
      Particles.burst(this.level.fortress.x, this.level.fortress.y - 30, {
        count: 40, color: [PAL.gold, PAL.cream, PAL.porkLight, PAL.paper], speed: 300, size: 6, life: 1.4, grav: 160
      });
    } else {
      this.stars = 0;
      this.score = this.waveIndex * 100 + this.stats.kills * 5;
      Audio.play('defeat');
      shakeScreen(0.7);
      Particles.burst(this.level.fortress.x, this.level.fortress.y - 20, {
        count: 30, color: [PAL.danger, PAL.inkSoft, PAL.mudDark], speed: 260, size: 6, life: 1.3
      });
    }
    if (typeof Game !== 'undefined' && Game.recordMatch) Game.recordMatch(this);
  }

  /* ------------------------------ helpers ------------------------------ */
  bossActive() {
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].active && this.enemies[i].boss) return this.enemies[i];
    }
    return null;
  }

  nextWavePreview() {
    return this.getWave(this.waveIndex + 1);
  }

  totalWaves() { return this.level.endless ? Infinity : this.level.waves.length; }

  towerAt(platform) { return platform ? platform.tower : null; }

  selectedTower() { return this.selectedPlatform ? this.selectedPlatform.tower : null; }

  speedLabel() { return this.speed > 1 ? '2×' : '1×'; }
}
