'use strict';
/* HOGWALL — the match scene: world, HUD, dock, tower panel, overlays. */

const drawDepth = (a, b) => a.y - b.y;

const PlayScene = {
  enter(opts) {
    opts = opts || {};
    this.level = levelById(opts.levelId || 'l1');
    this.diffKey = opts.difficulty || Game.settings.difficulty;
    this.match = new Match(this.level, this.diffKey, { seed: opts.seed });
    this.t = 0;
    this.uiTime = 0;
    this.buildType = null;
    this.aimAbility = null;
    this.paused = false;
    this.showSettings = false;
    this.briefing = true;
    this.resultT = 0;
    this.resultShown = false;
    this.starsShown = 0;
    this.starTimer = 0;
    this.radial = null;
    this.drawList = [];
    this.drawPool = [];
    this.drawCount = 0;
    this.terrain = Art.terrain(this.level);
    this.scenery = Art.scatter(this.level);
    if (!Art.swarmPrewarmed) {
      Art.swarmPrewarmed = true;
      Art.prewarmEnemySprites(ENEMIES);
    }
    this.dGold = this.match.gold;
    this.dHearts = this.match.hearts;
    this.lastGold = this.match.gold;
    this.lastHearts = this.match.hearts;
    this.goldPulse = 0;
    this.heartPulse = 0;
    this.hoverPlatform = null;
    this.hoverEnemy = null;
    this.alpha = 0;
    this.uiRects = [];
    // Invalidate the layout cache: this scene object is reused across matches.
    this.L = null;
    this.towerDrawOpts = { match: null, showAuraRing: false, showPips: true };
    this.hintDismissed = false;
    this.computeLayout();
    UI.focusId = null;
    Audio.startMusic(this.level.endless ? 'endless' : 'battle', { intensity: 0.35 });
  },

  exit() {
    Audio.setIntensity(0);
    Particles.lod = 1;
  },

  onBlur() {
    if (this.briefing || this.match.finished) return;
    if (!this.showSettings) this.paused = true;
  },

  wantsCrosshair() {
    return !!(this.buildType || this.aimAbility);
  },

  /* ------------------------------ layout ------------------------------ */
  computeLayout() {
    const S = Util.clamp(Game.settings.uiScale || 1, 0.9, 1.15);
    const selected = this.match ? this.match.selectedPlatform : null;
    const selectedHasTower = !!(selected && selected.tower);
    if (this.L && this.layoutScale === S && this.layoutSelected === selected && this.layoutTower === selectedHasTower) return;
    this.layoutScale = S;
    this.layoutSelected = selected;
    this.layoutTower = selectedHasTower;
    const bar = { x: 14, y: 10, w: 1892, h: 64 * S };
    const dockH = 84 * S;
    const dock = { x: 14, y: 1080 - dockH - 8, w: 1892, h: dockH };
    const pad = 8;
    const gap = 8;
    const abilityW = 92 * S;
    const waveW = 330 * S;
    const inner = dock.w - pad * 2 - waveW - abilityW * 2 - gap * 4;
    const cardW = inner / 6;
    const cards = [];
    let cx = dock.x + pad;
    for (let i = 0; i < TOWER_ORDER.length; i++) {
      cards.push({
        x: cx + gap / 2, y: dock.y + pad, w: cardW - gap, h: dock.h - pad * 2,
        type: TOWER_ORDER[i]
      });
      cx += cardW;
    }
    cx += gap;
    const abilities = [];
    for (let i = 0; i < 2; i++) {
      abilities.push({ x: cx + i * (abilityW + gap), y: dock.y + pad, w: abilityW, h: dock.h - pad * 2, id: i === 0 ? 'squeal' : 'slide' });
    }
    cx += abilityW * 2 + gap * 2;
    const wave = { x: cx + gap, y: dock.y + pad, w: dock.x + dock.w - pad - (cx + gap), h: dock.h - pad * 2 };
    const preview = { x: 20, y: bar.y + bar.h + 12, w: 430 * S, h: 136 * S };
    const side = { x: 1906 - 392 * S, y: preview.y, w: 392 * S, h: 452 * S };
    const btn = 46 * S;
    const pause = { x: bar.x + bar.w - 12 - btn, y: bar.y + (bar.h - btn) / 2, w: btn, h: btn };
    const speed = { x: pause.x - btn - 8, y: pause.y, w: btn, h: btn };
    const sound = { x: speed.x - btn - 8, y: pause.y, w: btn, h: btn };
    const goldW = 168 * S, heartW = 150 * S;
    const gold = { x: sound.x - 14 - goldW, y: bar.y + 8, w: goldW, h: bar.h - 16 };
    const hearts = { x: gold.x - 8 - heartW, y: bar.y + 8, w: heartW, h: bar.h - 16 };
    const boss = { x: 560, y: bar.y + bar.h + 8, w: 800, h: 38 };
    const S_ = S;
    this.L = { S: S_, bar: bar, dock: dock, cards: cards, abilities: abilities, wave: wave, preview: preview, side: side, pause: pause, speed: speed, sound: sound, gold: gold, hearts: hearts, boss: boss };
    this.uiRects = [bar, dock, preview];
    if (this.match && this.match.selectedPlatform && this.match.selectedPlatform.tower) this.uiRects.push(side);
  },

  pointOverUI(x, y) {
    for (let i = 0; i < this.uiRects.length; i++) {
      const r = this.uiRects[i];
      if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4) return true;
    }
    return false;
  },

  /* ------------------------------ update ------------------------------ */
  update(dt) {
    this.t += dt;
    this.uiTime += dt;
    this.computeLayout();
    Audio.setIntensity(this.match.state === 'wave' ? Math.min(1, 0.35 + this.match.waveIndex * 0.05) : 0.15);

    // Smooth HUD numbers
    this.dGold = Util.damp(this.dGold, this.match.gold, 14, dt);
    this.dHearts = Util.damp(this.dHearts, this.match.hearts, 14, dt);
    if (this.match.gold > this.lastGold + 0.5) this.goldPulse = 1;
    if (this.match.hearts < this.lastHearts) this.heartPulse = 1;
    this.lastGold = this.match.gold;
    this.lastHearts = this.match.hearts;
    this.goldPulse = Math.max(0, this.goldPulse - dt * 4);
    this.heartPulse = Math.max(0, this.heartPulse - dt * 2);

    if (this.briefing) {
      if (Input.mouse.pressed || Input.actionPressed('confirm') || Input.keyPressed('Space') || Input.actionPressed('back')) {
        this.briefing = false;
        Audio.play('click');
      }
      return;
    }
    if (this.showSettings) {
      if (Input.actionPressed('back')) { this.showSettings = false; Audio.play('back'); }
      return;
    }
    if (this.match.finished) {
      this.resultT += dt;
      if (!this.resultShown && this.resultT > 1.1) {
        this.resultShown = true;
        this.starTimer = 0;
        this.starsShown = 0;
      }
      if (this.resultShown) {
        this.starTimer += dt;
        if (this.starTimer > 0.4 && this.starsShown < this.match.stars) {
          this.starsShown++;
          this.starTimer = 0;
          Audio.play('star');
        }
      }
      // Let lingering particles settle.
      if (Game.hitStop <= 0) this.match.update(dt);
      return;
    }
    if (this.paused) {
      if (Input.actionPressed('pause')) this.paused = false;
      return;
    }

    // Keyboard
    if (Input.actionPressed('pause')) {
      if (this.aimAbility) this.aimAbility = null;
      else if (this.buildType) this.buildType = null;
      else this.paused = true;
      Audio.play('back');
      return;
    }
    if (Input.keyPressed('Space')) {
      if (this.match.state === 'build') {
        this.buildType = null;
        this.aimAbility = null;
        this.match.startWave(true);
      }
    }
    if (Input.keyPressed('KeyF')) {
      this.match.speed = this.match.speed === 1 ? 2 : 1;
      this.match.hints.sped = true;
      Audio.play('click');
    }
    for (let i = 0; i < 6; i++) {
      if (Input.keyPressed('Digit' + (i + 1))) this.armBuild(TOWER_ORDER[i]);
    }
    if (Input.keyPressed('KeyQ')) this.armAbility('squeal');
    if (Input.keyPressed('KeyE')) this.armAbility('slide');

    if (Input.mouse.rightPressed) {
      if (this.aimAbility) this.aimAbility = null;
      else if (this.buildType) this.buildType = null;
      else this.match.selectedPlatform = null;
      Audio.play('back');
    }

    this.updateHover();

    if (Game.hitStop <= 0) this.match.update(dt);
    if (Game.hitStop <= 0) this.updateClicks();

    if (this.match.hints.upgraded && !Game.save.seenHints) {
      Game.save.seenHints = true;
      Game.saveGame();
    }
    this.alpha = Util.clamp01(this.match.acc / SIM_STEP);
  },

  armBuild(type) {
    if (this.match.gold < TOWERS[type].tiers[0].cost) {
      Audio.play('error');
      this.match.announce('NOT ENOUGH GOLD', TOWERS[type].name + ' costs ' + TOWERS[type].tiers[0].cost, PAL.danger, 1.4);
      return;
    }
    this.aimAbility = null;
    if (this.buildType === type) { this.buildType = null; return; }
    this.buildType = type;
    Audio.play('click');
    const p = this.match.selectedPlatform;
    if (p && !p.tower) {
      this.match.build(p, type);
      this.buildType = null;
    }
    this.match.selectedPlatform = null;
  },

  armAbility(id) {
    const a = this.match.abilities[id];
    if (!a || a.cd > 0) { Audio.play('error'); return; }
    this.buildType = null;
    this.aimAbility = this.aimAbility === id ? null : id;
    this.match.selectedPlatform = null;
    Audio.play('click');
  },

  updateHover() {
    this.hoverPlatform = null;
    this.hoverEnemy = null;
    if (!View.inside(Input.mouse.x, Input.mouse.y)) return;
    if (this.pointOverUI(Input.mouse.x, Input.mouse.y)) return;
    const m = Input.mouse;
    let best = 60;
    for (let i = 0; i < this.level.platforms.length; i++) {
      const p = this.level.platforms[i];
      const d = Util.dist(m.x, m.y, p.x, p.y - 8);
      if (d < best) { best = d; this.hoverPlatform = p; }
    }
    let bestE = null, bestD = Infinity;
    for (let i = 0; i < this.match.enemies.length; i++) {
      const e = this.match.enemies[i];
      if (!e.active) continue;
      const dx = m.x - e.x, dy = m.y - (e.y - 6);
      const reach = e.radius * 1.2 + 8;
      const d2 = dx * dx + dy * dy;
      if (d2 < reach * reach && d2 < bestD) { bestD = d2; bestE = e; }
    }
    this.hoverEnemy = bestE;
  },

  updateClicks() {
    const m = Input.mouse;
    if (!m.pressed) return;
    if (!View.inside(m.x, m.y)) return;
    if (this.pointOverUI(m.x, m.y)) return;

    if (this.aimAbility) {
      const ok = this.match.useAbility(this.aimAbility, m.x, m.y);
      if (ok) this.aimAbility = null;
      return;
    }
    if (this.buildType) {
      const p = this.hoverPlatform;
      if (p && !p.tower) {
        this.match.build(p, this.buildType);
        this.buildType = null;
        return;
      }
      if (p && p.tower) {
        this.match.selectedPlatform = p;
        this.buildType = null;
        Audio.play('click');
        return;
      }
      this.buildType = null;
      return;
    }
    if (this.radial) {
      for (let i = 0; i < this.radial.length; i++) {
        const r = this.radial[i];
        if (Util.dist(m.x, m.y, r.x, r.y) <= r.r + 6) {
          if (this.match.gold >= r.cost) {
            this.match.build(this.match.selectedPlatform, r.type);
          } else {
            Audio.play('error');
            this.match.announce('NOT ENOUGH GOLD', 'Need ' + r.cost, PAL.danger, 1.2);
          }
          return;
        }
      }
    }
    if (this.hoverPlatform) {
      const changed = this.match.selectedPlatform !== this.hoverPlatform;
      this.match.selectedPlatform = this.match.selectedPlatform === this.hoverPlatform ? null : this.hoverPlatform;
      if (changed) Audio.play('click');
      return;
    }
    if (this.match.selectedPlatform) {
      this.match.selectedPlatform = null;
      Audio.play('back');
    }
  },

  /* ------------------------------ draw ------------------------------ */
  draw(ctx) {
    UI.begin();
    this.computeLayout();
    this.computeRadial();
    this.drawWorld(ctx);
    this.drawVignette(ctx);
    this.drawTopBar(ctx);
    const playing = !this.briefing && !this.paused && !this.showSettings && !this.match.finished;
    if (playing) {
      this.drawWavePreview(ctx);
      this.drawBossBar(ctx);
    }
    this.drawDock(ctx);
    if (playing) {
      this.drawSpeedLines(ctx);
      this.drawAnnouncement(ctx);
      this.drawHints(ctx);
      this.drawSidePanel(ctx);
      this.drawRadial(ctx);
      this.drawCursor(ctx);
      this.drawTooltips();
    }
    if (this.briefing) this.drawBriefing(ctx);
    if (this.paused) this.drawPause(ctx);
    if (this.showSettings) this.drawSettings(ctx);
    if (this.match.finished && this.resultShown) this.drawResult(ctx);
    UI.end();
  },

  drawWorld(ctx) {
    const sh = Game.shakeOffset();
    ctx.save();
    ctx.translate(sh.x, sh.y);
    if (this.terrain) ctx.drawImage(this.terrain, 0, 0, 1920, 1080);
    else Art.drawFallbackGround(ctx, this.level);
    Art.airLanes(ctx, this.level, this.t);

    // Drifting pollen keeps the meadow from feeling like a still image.
    ctx.save();
    ctx.fillStyle = 'rgba(255,246,233,0.55)';
    for (let i = 0; i < 16; i++) {
      const px = ((this.t * (7 + (i % 5) * 3) + i * 137) % 1980) - 30;
      const py = 200 + ((i * 211 + Math.sin(this.t * 0.6 + i) * 34) % 760);
      ctx.globalAlpha = 0.18 + 0.14 * Math.sin(this.t * 1.5 + i * 2.1);
      ctx.beginPath();
      ctx.arc(px, py, 1.6 + (i % 3) * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Ground decals: puddles and mud
    for (let i = 0; i < this.match.puddles.length; i++) {
      const p = this.match.puddles[i];
      const a = Util.clamp01(p.life / Math.max(0.1, p.maxLife));
      ctx.save();
      ctx.globalAlpha = 0.42 * Math.min(1, a * 2);
      ctx.fillStyle = PAL.mud;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.5 * Math.min(1, a * 2);
      ctx.strokeStyle = PAL.mudDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Portals + fortress
    for (let i = 0; i < this.level.spawns.length; i++) {
      Art.portal(ctx, this.level.spawns[i].x, this.level.spawns[i].y, this.t + i, false);
    }
    for (let i = 0; i < this.level.airSpawns.length; i++) {
      const s = this.level.airSpawns[i];
      Art.portal(ctx, s.x, s.y, this.t + 2 + i, true);
    }
    Art.fortress(ctx, this.level.fortress.x, this.level.fortress.y, {
      hp: this.match.hearts / this.match.maxHearts,
      t: this.t,
      hurt: this.match.fortressHurt
    });

    // Platforms
    for (let i = 0; i < this.level.platforms.length; i++) {
      const p = this.level.platforms[i];
      const armed = !!this.buildType && !p.tower;
      const hot = armed && this.hoverPlatform === p;
      Art.platform(ctx, p.x, p.y, {
        t: this.t,
        built: !!p.tower,
        empty: !p.tower,
        hot: hot,
        selected: this.match.selectedPlatform === p
      });
      if (armed) {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(this.t * 3 + p.id) * 0.12;
        ctx.strokeStyle = PAL.gold;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 8, 38, 26, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Range previews beneath the units
    const sel = this.match.selectedTower ? this.match.selectedTower() : null;
    if (sel) this.drawRange(ctx, sel.x, sel.y - 6, sel.range, PAL.gold, 0.5);
    if (this.hoverPlatform && this.hoverPlatform.tower && this.hoverPlatform.tower !== sel) {
      const ht = this.hoverPlatform.tower;
      this.drawRange(ctx, ht.x, ht.y - 6, ht.range, PAL.cream, 0.28);
    }

    // Ghost placement
    if (this.buildType && this.hoverPlatform && !this.hoverPlatform.tower) {
      const s = towerStats(this.buildType, 0);
      this.drawRange(ctx, this.hoverPlatform.x, this.hoverPlatform.y - 6, s.range, PAL.gold, 0.75);
      ctx.save();
      ctx.globalAlpha = 0.55;
      const ghost = { type: this.buildType, level: 0, x: this.hoverPlatform.x, y: this.hoverPlatform.y, aim: -Math.PI / 2, phase: 0, recoil: 0, firing: 0, range: s.range, isBlinking: () => false };
      Art.tower(ctx, ghost, this.t, { showPips: false, showAuraRing: true });
      ctx.restore();
    }

    // Entities, depth sorted with props. Entries are recycled so a dense wave
    // does not allocate a thousand throwaway objects every frame.
    const swarm = this.match.swarm;
    const list = this.drawList;
    list.length = 0;
    this.drawCount = 0;
    for (let i = 0; i < this.scenery.length; i++) this.addDrawItem('prop', this.scenery[i], this.scenery[i].y);
    for (let i = 0; i < this.level.platforms.length; i++) {
      if (this.level.platforms[i].tower) this.addDrawItem('tower', this.level.platforms[i].tower, this.level.platforms[i].y);
    }
    for (let i = 0; i < this.match.enemies.length; i++) {
      const e = this.match.enemies[i];
      if (e.active) this.addDrawItem('enemy', e, e.y + (e.air ? 60 : 0));
    }
    list.sort(drawDepth);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.kind === 'prop') {
        const p = item.o;
        Art.prop(ctx, p.kind, p.x, p.y, p.scale, p.flip, p.seed, this.t);
      } else if (item.kind === 'tower') {
        const opts = this.towerDrawOpts;
        opts.match = this.match;
        opts.showAuraRing = this.match.selectedPlatform === item.o.platform;
        opts.showPips = true;
        item.o.draw(ctx, this.t, opts);
      } else {
        item.o.draw(ctx, this.alpha, this.t, swarm);
      }
    }

    this.drawTelegraphs(ctx);
    if (Game.settings.colorblind) this.drawEnemyBadges(ctx);
    Projectiles.draw(ctx, this.alpha, swarm);
    this.drawFx(ctx);
    Particles.draw(ctx, this.alpha);
    ctx.restore();
  },

  /** Reuses one depth-sort entry object per entity instead of allocating. */
  addDrawItem(kind, o, y) {
    const i = this.drawCount++;
    let item = this.drawPool[i];
    if (!item) { item = { kind: '', o: null, y: 0 }; this.drawPool[i] = item; }
    item.kind = kind;
    item.o = o;
    item.y = y;
    this.drawList.push(item);
  },

  /* Dangerous boss attacks are telegraphed before they land. */
  drawTelegraphs(ctx) {
    for (let i = 0; i < this.match.enemies.length; i++) {
      const e = this.match.enemies[i];
      if (!e.active || !e.def.stomp) continue;
      const warn = 0.9;
      if (e.stompTimer > warn) continue;
      const k = 1 - e.stompTimer / warn;
      const r = e.def.stomp.radius;
      ctx.save();
      ctx.globalAlpha = 0.45 + Math.sin(this.t * 18) * 0.18;
      ctx.strokeStyle = PAL.danger;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 9]);
      ctx.lineDashOffset = -this.t * 30;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.08 + k * 0.14;
      ctx.fillStyle = PAL.danger;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, TAU);
      ctx.fill();
      ctx.restore();
      // Warning mark over the boss
      const markY = e.y - (e.def.boss ? e.radius * 2.3 : e.radius) - 30;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(e.x, markY, 12, 0, TAU);
      ctx.fillStyle = PAL.danger;
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      Draw.text('!', e.x, markY + 1, { size: 18, weight: 900, fill: PAL.cream });
    }
  },

  /* Shape cues for colourblind players: every special trait gets a badge. */
  drawEnemyBadges(ctx) {
    for (let i = 0; i < this.match.enemies.length; i++) {
      const e = this.match.enemies[i];
      if (!e.active) continue;
      let kind = null;
      if (e.boss) kind = 'boss';
      else if (e.def.air) kind = 'air';
      else if (e.def.heal) kind = 'heal';
      else if (e.armor >= 8) kind = 'armor';
      else if (e.speed >= 88) kind = 'fast';
      if (!kind) continue;
      const x = e.x;
      const y = e.y - (e.def.boss ? e.radius * 1.9 : e.radius) - (e.air ? 48 : 36);
      const fills = { air: '#8FD3E8', armor: '#BDB4A6', heal: '#9BE07E', boss: '#E2584E', fast: '#FFC85A' };
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, TAU);
      ctx.fillStyle = fills[kind] || PAL.cream;
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = PAL.ink;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      if (kind === 'air') {
        ctx.beginPath();
        ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y + 3); ctx.lineTo(x - 5, y + 3);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'armor') {
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y - 5);
        ctx.lineTo(x + 5, y + 1); ctx.quadraticCurveTo(x, y + 6, x, y + 6);
        ctx.quadraticCurveTo(x, y + 6, x - 5, y + 1);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'heal') {
        ctx.fillRect(x - 1.7, y - 5, 3.4, 10);
        ctx.fillRect(x - 5, y - 1.7, 10, 3.4);
      } else if (kind === 'boss') {
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 4); ctx.lineTo(x - 6, y - 2); ctx.lineTo(x - 3, y + 1);
        ctx.lineTo(x, y - 5); ctx.lineTo(x + 3, y + 1); ctx.lineTo(x + 6, y - 2);
        ctx.lineTo(x + 6, y + 4); ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 6, y - 3); ctx.lineTo(x - 1, y + 2); ctx.lineTo(x - 6, y + 7);
        ctx.moveTo(x + 1, y - 3); ctx.lineTo(x + 6, y + 2); ctx.lineTo(x + 1, y + 7);
        ctx.stroke();
      }
      ctx.restore();
    }
  },

  drawRange(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.setLineDash([10, 9]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r);
    g.addColorStop(0, Util.rgba(color, 0));
    g.addColorStop(1, Util.rgba(color, 0.14));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  },

  drawFx(ctx) {
    for (let i = 0; i < this.match.fx.length; i++) {
      const f = this.match.fx[i];
      const t = 1 - f.life / f.maxLife;
      const r = Util.lerp(f.r0, f.r1, Util.ease.outCubic(t));
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = f.kind === 'shock' ? 8 * (1 - t) + 2 : 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, TAU);
      ctx.stroke();
      if (f.kind === 'frost' || f.kind === 'heal') {
        ctx.globalAlpha = (1 - t) * 0.18;
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.fill();
      }
      if (f.kind === 'aura') {
        ctx.globalAlpha = (1 - t) * 0.35;
        ctx.setLineDash([12, 12]);
        ctx.strokeStyle = PAL.gold;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
    // Ability aim preview
    if (this.aimAbility) {
      const m = Input.mouse;
      const r = this.aimAbility === 'squeal' ? 185 : 150;
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = this.aimAbility === 'squeal' ? PAL.cream : PAL.mud;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = this.aimAbility === 'squeal' ? PAL.cream : PAL.mud;
      ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.fill();
      ctx.restore();
    }
  },

  drawVignette(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 150);
    g.addColorStop(0, 'rgba(20,14,18,0.55)');
    g.addColorStop(1, 'rgba(20,14,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 150);
    const g2 = ctx.createLinearGradient(0, 940, 0, 1080);
    g2.addColorStop(0, 'rgba(20,14,18,0)');
    g2.addColorStop(1, 'rgba(20,14,18,0.6)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 940, 1920, 140);
  },

  drawTopBar(ctx) {
    const L = this.L, bar = L.bar, S = L.S;
    Draw.panel(bar.x, bar.y, bar.w, bar.h, {
      fill: 'rgba(34,24,30,0.88)', stroke: false, rim: false, r: 18
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,200,90,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bar.x + 24, bar.y + bar.h - 2);
    ctx.lineTo(bar.x + bar.w - 24, bar.y + bar.h - 2);
    ctx.stroke();
    ctx.restore();

    // Level identity
    Draw.text(this.level.name.toUpperCase(), bar.x + 26, bar.y + bar.h * 0.34, {
      size: 23 * S, weight: 900, fill: PAL.cream, align: 'left', letterSpacing: 1
    });
    const waveText = this.level.endless
      ? 'WAVE ' + (this.match.waveIndex + 1) + '  ·  ENDLESS'
      : 'WAVE ' + Math.max(1, this.match.waveIndex + 1) + ' / ' + this.level.waves.length;
    Draw.text(waveText, bar.x + 26, bar.y + bar.h * 0.7, {
      size: 14 * S, weight: 800, fill: 'rgba(255,232,201,0.6)', align: 'left', letterSpacing: 1
    });
    Draw.text(DIFFICULTIES[this.diffKey].name.toUpperCase(), bar.x + 230, bar.y + bar.h * 0.7, {
      size: 13 * S, weight: 800, fill: 'rgba(255,200,90,0.65)', align: 'left', letterSpacing: 1
    });

    // Hearts chip
    const hp = L.hearts;
    Draw.roundRect(hp.x, hp.y, hp.w, hp.h, 14);
    ctx.fillStyle = 'rgba(226,88,78,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226,88,78,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const hpScale = 1 + this.heartPulse * 0.25;
    ctx.save();
    ctx.translate(hp.x + 26, hp.y + hp.h / 2);
    ctx.scale(hpScale, hpScale);
    Draw.heartIcon(0, 0, 13);
    ctx.restore();
    Draw.text(Math.ceil(this.dHearts) + '', hp.x + 52, hp.y + hp.h / 2, {
      size: 24 * S, weight: 900, fill: PAL.cream, align: 'left', outline: 4
    });
    Draw.text('/' + this.match.maxHearts, hp.x + 52 + Draw.measure(Math.ceil(this.dHearts) + '', 24 * S, 900) + 4, hp.y + hp.h / 2 + 2, {
      size: 14 * S, weight: 700, fill: 'rgba(255,232,201,0.45)', align: 'left'
    });

    // Gold chip
    const gp = L.gold;
    Draw.roundRect(gp.x, gp.y, gp.w, gp.h, 14);
    ctx.fillStyle = 'rgba(255,200,90,0.13)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,90,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const gScale = 1 + this.goldPulse * 0.18;
    ctx.save();
    ctx.translate(gp.x + 26, gp.y + gp.h / 2);
    ctx.scale(gScale, gScale);
    Draw.coin(0, 0, 13, this.uiTime);
    ctx.restore();
    Draw.text(Util.fmt(this.dGold), gp.x + 52, gp.y + gp.h / 2, {
      size: 24 * S, weight: 900, fill: PAL.gold, align: 'left', outline: 4
    });

    // Sound button
    const sb = L.sound;
    const soundHover = UI.tapTarget('hud:sound', sb.x, sb.y, sb.w, sb.h, () => {
      Game.muted = !Game.muted;
      Audio.setVolumes(Game.muted ? { master: 0 } : { master: Game.settings.master });
    });
    this.drawIconButton(ctx, sb, soundHover, Game.muted ? 'muted' : 'sound', false);

    // Speed button
    const sp = L.speed;
    const speedHover = UI.tapTarget('hud:speed', sp.x, sp.y, sp.w, sp.h, () => {
      this.match.speed = this.match.speed === 1 ? 2 : 1;
      this.match.hints.sped = true;
      Audio.play('click');
    });
    this.drawIconButton(ctx, sp, speedHover, 'speed', this.match.speed > 1, this.match.speed > 1 ? '2×' : '1×');

    // Pause button
    const pb = L.pause;
    const pauseHover = UI.tapTarget('hud:pause', pb.x, pb.y, pb.w, pb.h, () => {
      this.paused = true;
    });
    this.drawIconButton(ctx, pb, pauseHover, 'pause', false);
    if (pauseHover.hover) UI.setTooltip('Pause', ['Esc / P also pauses.', 'The game auto-pauses when the tab loses focus.']);
  },

  drawIconButton(ctx, r, state, kind, active, text) {
    Draw.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = state.hover ? 'rgba(255,246,233,0.2)' : 'rgba(255,246,233,0.09)';
    ctx.fill();
    ctx.strokeStyle = active ? PAL.gold : 'rgba(255,232,201,0.28)';
    ctx.lineWidth = active ? 3 : 2;
    ctx.stroke();
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    if (kind === 'pause') {
      Draw.pauseIcon(cx, cy, r.h * 0.32, PAL.cream);
    } else if (kind === 'speed') {
      Draw.speedIcon(cx - r.w * 0.12, cy, r.h * 0.24, active ? PAL.gold : PAL.cream);
      if (text) Draw.text(text, cx + r.w * 0.16, cy + 1, { size: 15, weight: 900, fill: active ? PAL.gold : PAL.cream });
    } else if (kind === 'muted') {
      ctx.save();
      ctx.strokeStyle = PAL.cream;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 4); ctx.lineTo(cx - 4, cy - 4); ctx.lineTo(cx + 3, cy - 11);
      ctx.lineTo(cx + 3, cy + 11); ctx.lineTo(cx - 4, cy + 4); ctx.lineTo(cx - 10, cy + 4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy - 7); ctx.lineTo(cx + 16, cy + 7);
      ctx.moveTo(cx + 16, cy - 7); ctx.lineTo(cx + 8, cy + 7);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = PAL.cream;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 4); ctx.lineTo(cx - 4, cy - 4); ctx.lineTo(cx + 3, cy - 11);
      ctx.lineTo(cx + 3, cy + 11); ctx.lineTo(cx - 4, cy + 4); ctx.lineTo(cx - 10, cy + 4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 4, cy, 9, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
    }
    if (state.focused) UI.focusRing(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 16);
  },

  drawWavePreview(ctx) {
    const r = this.L.preview, S = this.L.S;
    const wave = this.match.nextWavePreview();
    if (!wave || this.match.finished) return;
    const isWave = this.match.state === 'wave';
    Draw.roundRect(r.x, r.y, r.w, r.h, 16);
    ctx.fillStyle = 'rgba(28,19,25,0.97)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,201,0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header strip
    ctx.save();
    Draw.roundRect(r.x + 1, r.y + 1, r.w - 2, 34, 15);
    ctx.fillStyle = 'rgba(255,232,201,0.07)';
    ctx.fill();
    ctx.restore();

    const counts = {};
    for (let i = 0; i < wave.groups.length; i++) {
      const g = wave.groups[i];
      counts[g.type] = (counts[g.type] || 0) + g.count;
    }
    const types = Object.keys(counts);
    const totalWaves = this.level.endless ? '∞' : this.level.waves.length;
    const waveNo = this.level.endless
      ? this.match.waveIndex + 1
      : Math.min(this.match.waveIndex + (isWave ? 1 : 2), this.level.waves.length);
    Draw.text(isWave ? 'WAVE IN PROGRESS' : 'NEXT WAVE', r.x + 16, r.y + 22, {
      size: 14 * S, weight: 900, fill: isWave ? PAL.gold : 'rgba(255,232,201,0.72)', align: 'left', letterSpacing: 1
    });
    Draw.text('WAVE ' + waveNo + ' / ' + totalWaves, r.x + r.w - 16, r.y + 22, {
      size: 13 * S, weight: 900, fill: 'rgba(255,232,201,0.55)', align: 'right', letterSpacing: 0.5
    });

    if (isWave) {
      let alive = 0;
      for (let i = 0; i < this.match.enemies.length; i++) if (this.match.enemies[i].active) alive++;
      const remaining = this.match.spawnQueue.length - this.match.spawnIdx;
      const total = Math.max(1, this.match.spawnQueue.length);
      Draw.text(alive + ' on the road', r.x + 16, r.y + 66, { size: 19 * S, weight: 900, fill: PAL.cream, align: 'left' });
      Draw.text(remaining + ' still to come', r.x + 16, r.y + 92, { size: 14 * S, weight: 600, fill: 'rgba(255,232,201,0.55)', align: 'left' });
      const frac = Util.clamp01(1 - (alive + remaining) / total);
      Draw.roundRect(r.x + 16, r.y + 108, r.w - 32, 9, 5);
      ctx.fillStyle = 'rgba(255,246,233,0.12)';
      ctx.fill();
      if (frac > 0.01) {
        Draw.roundRect(r.x + 16, r.y + 108, (r.w - 32) * frac, 9, 5);
        ctx.fillStyle = PAL.gold;
        ctx.fill();
      }
      return;
    }

    // Two-column enemy list with exact counts
    const colW = (r.w - 30) / 2;
    for (let i = 0; i < Math.min(types.length, 6); i++) {
      const type = types[i];
      const cx = r.x + 15 + (i % 2) * colW;
      const cy = r.y + 58 + Math.floor(i / 2) * 24;
      Art.enemyIcon(ctx, type, cx + 12, cy, 10);
      Draw.text(ENEMIES[type].name, cx + 28, cy + 1, {
        size: 12.5 * S, weight: 700, fill: PAL.cream, align: 'left', maxWidth: colW - 54
      });
      Draw.text('×' + counts[type], cx + colW - 10, cy + 1, {
        size: 13 * S, weight: 900, fill: PAL.gold, align: 'right'
      });
    }

    // Threat chips
    let warn = '';
    for (let i = 0; i < types.length; i++) {
      const d = ENEMIES[types[i]];
      if (d.air) warn += 'AIR ';
      if (d.armor >= 8) warn += 'ARMOUR ';
      if (d.heal) warn += 'HEALS ';
      if (d.boss) warn += 'BOSS ';
    }
    if (warn) {
      Draw.text(warn.trim(), r.x + 16, r.y + r.h - 13, {
        size: 11 * S, weight: 900, fill: PAL.danger, align: 'left', letterSpacing: 0.6
      });
    }
    // Early call hint
    if (this.match.state === 'build' && !this.match.waitingForFirstTower) {
      const early = Math.min(60, Math.round(this.match.countdown) * 6);
      if (early > 0) {
        Draw.text('CALL EARLY +' + early, r.x + r.w - 16, r.y + r.h - 13, {
          size: 11 * S, weight: 900, fill: PAL.gold, align: 'right', letterSpacing: 0.5
        });
      }
    }
  },

  drawBossBar(ctx) {
    const boss = this.match.bossActive();
    if (!boss) return;
    const r = this.L.boss;
    Draw.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = 'rgba(28,19,25,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226,88,78,0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const frac = Util.clamp01(boss.hp / boss.maxHp);
    Draw.roundRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16, 7);
    ctx.fillStyle = 'rgba(36,26,32,0.9)';
    ctx.fill();
    const fw = (r.w - 16) * frac;
    if (fw > 2) {
      Draw.roundRect(r.x + 8, r.y + 8, fw, r.h - 16, 7);
      const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      g.addColorStop(0, '#FF8A4C');
      g.addColorStop(1, '#B3382F');
      ctx.fillStyle = g;
      ctx.fill();
    }
    Draw.text(boss.def.name.toUpperCase(), r.x + 18, r.y + r.h / 2, {
      size: 16, weight: 900, fill: PAL.cream, align: 'left', outline: 4
    });
    Draw.text(Math.ceil(boss.hp) + ' / ' + boss.maxHp, r.x + r.w - 18, r.y + r.h / 2, {
      size: 14, weight: 800, fill: PAL.cream, align: 'right', outline: 4
    });
  },

  drawDock(ctx) {
    const L = this.L, dock = L.dock, S = L.S;
    Draw.panel(dock.x, dock.y, dock.w, dock.h, {
      fill: 'rgba(30,21,27,0.94)', stroke: false, rim: false, r: 18
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,200,90,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dock.x + 20, dock.y + 1);
    ctx.lineTo(dock.x + dock.w - 20, dock.y + 1);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < L.cards.length; i++) this.drawTowerCard(ctx, L.cards[i], S);
    for (let i = 0; i < L.abilities.length; i++) this.drawAbilityButton(ctx, L.abilities[i], S);
    this.drawWaveButton(ctx, L.wave, S);
  },

  drawTowerCard(ctx, r, S) {
    const def = TOWERS[r.type];
    const cost = def.tiers[0].cost;
    const afford = this.match.gold >= cost;
    const armed = this.buildType === r.type;
    const state = UI.tapTarget('dock:' + r.type, r.x, r.y, r.w, r.h, () => this.armBuild(r.type));
    const hover = state.hover;
    const lift = state.pressed ? 3 : 0;
    const y = r.y + lift;

    Draw.roundRect(r.x, y + 4, r.w, r.h, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fill();
    Draw.roundRect(r.x, y, r.w, r.h, 14);
    ctx.fillStyle = armed ? 'rgba(255,200,90,0.22)' : (hover ? 'rgba(255,246,233,0.13)' : 'rgba(255,246,233,0.06)');
    ctx.fill();
    ctx.strokeStyle = armed ? PAL.gold : (hover ? 'rgba(255,232,201,0.5)' : 'rgba(255,232,201,0.16)');
    ctx.lineWidth = armed ? 3.5 : 2;
    ctx.stroke();
    if (state.focused) UI.focusRing(r.x - 4, y - 4, r.w + 8, r.h + 8, 18);

    ctx.save();
    if (!afford) ctx.globalAlpha = 0.5;
    Art.towerIcon(ctx, r.type, r.x + 30, y + r.h / 2, 22 * S, this.uiTime);
    ctx.restore();

    const nameSize = Math.min(16 * S, r.w * 0.075);
    Draw.text(def.name, r.x + 58 * S, y + r.h * 0.38, {
      size: nameSize, weight: 900, fill: afford ? PAL.cream : 'rgba(255,232,201,0.5)', align: 'left',
      maxWidth: r.w - 64 * S
    });
    ctx.save();
    ctx.translate(r.x + 62 * S, y + r.h * 0.7);
    Draw.coin(0, 0, 7 * S, this.uiTime);
    ctx.restore();
    Draw.text(String(cost), r.x + 74 * S, y + r.h * 0.7, {
      size: 15 * S, weight: 900, fill: afford ? PAL.gold : 'rgba(255,200,90,0.5)', align: 'left'
    });
    // hotkey, tucked into the bottom corner so long names never collide
    const kb = 19 * S;
    Draw.roundRect(r.x + r.w - kb - 8, y + r.h - kb - 7, kb, kb, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    Draw.text(def.hotkey, r.x + r.w - kb / 2 - 8, y + r.h - kb / 2 - 7, {
      size: 11 * S, weight: 900, fill: 'rgba(255,232,201,0.55)'
    });

    if (hover) {
      const s = def.tiers[0];
      const lines = [
        def.role,
        { label: 'Cost', value: String(cost) },
        def.attack === 'aura'
          ? { label: 'Aura', value: '+' + Math.round(s.rateBuff * 100) + '% rate' }
          : { label: 'Damage', value: Math.round(towerDps(r.type, 0)) + ' DPS' },
        { label: 'Range', value: String(Math.round(s.range)) },
        def.air ? 'Targets ground and air.' : 'Ground only — cannot hit flyers.',
        def.blurb
      ];
      UI.setTooltip(def.name, lines);
    }
  },

  drawAbilityButton(ctx, r, S) {
    const a = this.match.abilities[r.id];
    const ready = a.cd <= 0;
    const armed = this.aimAbility === r.id;
    const state = UI.tapTarget('ability:' + r.id, r.x, r.y, r.w, r.h, () => this.armAbility(r.id));
    const hover = state.hover;
    const lift = state.pressed ? 3 : 0;
    const y = r.y + lift;
    Draw.roundRect(r.x, y + 4, r.w, r.h, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fill();
    Draw.roundRect(r.x, y, r.w, r.h, 14);
    ctx.fillStyle = armed ? 'rgba(255,200,90,0.24)' : (ready ? (hover ? 'rgba(255,246,233,0.14)' : 'rgba(255,246,233,0.07)') : 'rgba(255,246,233,0.03)');
    ctx.fill();
    ctx.strokeStyle = armed ? PAL.gold : (ready ? 'rgba(255,232,201,0.25)' : 'rgba(255,232,201,0.1)');
    ctx.lineWidth = armed ? 3.5 : 2;
    ctx.stroke();
    if (state.focused) UI.focusRing(r.x - 4, y - 4, r.w + 8, r.h + 8, 18);

    const cx = r.x + r.w / 2, cy = y + r.h * 0.44;
    ctx.save();
    if (!ready) ctx.globalAlpha = 0.4;
    if (r.id === 'squeal') {
      // Pig head with sound rings
      Art.pig(ctx, cx, cy + 2, { scale: 0.44 * S, body: PAL.pork, accent: PAL.cream, tier: 0, breathe: 1, lookX: 0.3 });
      ctx.strokeStyle = PAL.cream;
      ctx.lineWidth = 2.5 * S;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.arc(cx + 16 * S, cy, (10 + i * 8) * S, -0.8, 0.8);
        ctx.stroke();
      }
    } else {
      // Mud puddle with drops
      ctx.fillStyle = PAL.mud;
      ctx.strokeStyle = PAL.mudDark;
      ctx.lineWidth = 3 * S;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4 * S, 16 * S, 10 * S, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PAL.mud;
      for (let i = 0; i < 3; i++) {
        const a2 = -2.4 + i * 0.8;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a2) * 15 * S, cy + Math.sin(a2) * 13 * S, 4 * S, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    Draw.text(a.name.split(' ')[1] || a.name, r.x + r.w / 2, y + r.h - 14 * S, {
      size: 11 * S, weight: 900, fill: ready ? 'rgba(255,232,201,0.7)' : 'rgba(255,232,201,0.35)', align: 'center', letterSpacing: 0.5
    });
    Draw.text(a.key, r.x + r.w - 10 * S, y + 12 * S, {
      size: 11 * S, weight: 900, fill: 'rgba(255,232,201,0.5)', align: 'right'
    });

    if (!ready) {
      const frac = 1 - a.cd / a.max;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 32 * S, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fill();
      ctx.restore();
      Draw.text(Math.ceil(a.cd) + 's', cx, cy + 2, { size: 16 * S, weight: 900, fill: PAL.cream, outline: 4 });
    }
    if (hover) {
      UI.setTooltip(a.name, [
        r.id === 'squeal' ? 'Shockwave: stuns enemies in a large area and deals 95 damage.' : 'Mud Slide: slows enemies heavily and deals 70 damage in a wide area.',
        { label: 'Cooldown', value: a.max + 's' },
        { label: 'Status', value: ready ? 'Ready' : Math.ceil(a.cd) + 's left' },
        'Click, then click the ground to aim.'
      ]);
    }
  },

  drawWaveButton(ctx, r, S) {
    const m = this.match;
    const ready = m.state === 'build' && !m.waitingForFirstTower;
    const label = m.waitingForFirstTower ? 'PLACE A PIG FIRST' : (m.state === 'wave' ? 'WAVE IN PROGRESS' : 'CALL WAVE');
    const early = Math.min(60, Math.round(Math.max(0, m.countdown)) * 6);
    const sub = m.state === 'build'
      ? (m.waitingForFirstTower ? 'Build a tower by clicking a build spot' : (early > 0 ? 'Early bonus +' + early + ' gold   ·   ' + Math.ceil(m.countdown) + 's' : 'Ready'))
      : 'Hold the line';
    const state = UI.tapTarget('dock:wave', r.x, r.y, r.w, r.h, () => {
      if (m.state === 'build' && !m.waitingForFirstTower) {
        this.buildType = null;
        this.aimAbility = null;
        m.startWave(true);
      } else {
        Audio.play('error');
      }
    });
    const hover = state.hover && ready;
    const lift = state.pressed ? 4 : 0;
    const y = r.y + lift;
    Draw.roundRect(r.x, y + 6, r.w, r.h, 16);
    ctx.fillStyle = ready ? '#B8792A' : 'rgba(0,0,0,0.3)';
    ctx.fill();
    Draw.roundRect(r.x, y, r.w, r.h, 16);
    const g = ctx.createLinearGradient(r.x, y, r.x, y + r.h);
    if (ready) {
      g.addColorStop(0, hover ? '#FFDB86' : '#FFC85A');
      g.addColorStop(1, '#E8A33C');
    } else {
      g.addColorStop(0, 'rgba(255,246,233,0.10)');
      g.addColorStop(1, 'rgba(255,246,233,0.05)');
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = ready ? INK : 'rgba(255,232,201,0.18)';
    ctx.lineWidth = ready ? 3.5 : 2;
    ctx.stroke();
    if (state.focused) UI.focusRing(r.x - 4, y - 4, r.w + 8, r.h + 8, 20);

    Draw.text(label, r.x + r.w / 2, y + r.h * 0.38, {
      size: Math.min(22 * S, r.w * 0.062), weight: 900, fill: ready ? INK : 'rgba(255,232,201,0.4)', letterSpacing: 0.6,
      maxWidth: r.w - 64
    });
    Draw.text(sub, r.x + r.w / 2, y + r.h * 0.72, {
      size: Math.min(12 * S, r.w * 0.038), weight: 800, fill: ready ? 'rgba(36,26,32,0.7)' : 'rgba(255,232,201,0.35)',
      maxWidth: r.w - 44
    });
    if (m.state === 'build' && !m.waitingForFirstTower) {
      // countdown arc
      const frac = Util.clamp01(1 - m.countdown / Math.max(1, this.level.autoWave));
      ctx.save();
      ctx.strokeStyle = 'rgba(36,26,32,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x + 26, y + r.h / 2, 13, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
      ctx.stroke();
      ctx.restore();
      Draw.clock(r.x + 26, y + r.h / 2, 11, 'rgba(36,26,32,0.15)');
    }
  },

  drawSpeedLines(ctx) {
    if (this.match.speed === 1) return;
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.strokeStyle = PAL.cream;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = 200 + i * 70 + Math.sin(this.uiTime * 5 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(190, y - 14);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawAnnouncement(ctx) {
    const a = this.match.announcement;
    if (!a) return;
    const t = a.timer / a.maxTimer;
    const inT = Util.clamp01((1 - t) * 6);
    const outT = Util.clamp01(t * 5);
    const alpha = Math.min(inT, outT);
    const pop = Util.ease.outBack(Util.clamp01((1 - t) * 5));
    ctx.save();
    ctx.globalAlpha = alpha;
    const y = 250 - (1 - inT) * 20;
    ctx.translate(960, y);
    ctx.scale(0.8 + pop * 0.2, 0.8 + pop * 0.2);
    const w = Math.max(360, Draw.measure(a.title, 56, 900) + 120);
    Draw.roundRect(-w / 2, -46, w, a.sub ? 96 : 74, 18);
    ctx.fillStyle = 'rgba(24,16,21,0.82)';
    ctx.fill();
    ctx.strokeStyle = Util.rgba(a.color, 0.65);
    ctx.lineWidth = 3;
    ctx.stroke();
    Draw.text(a.title, 0, -12, {
      size: 40, weight: 900, fill: a.color, outline: 7, letterSpacing: 2
    });
    if (a.sub) {
      Draw.text(a.sub, 0, 26, { size: 17, weight: 700, fill: PAL.cream, maxWidth: w - 50 });
    }
    ctx.restore();
  },

  drawHints(ctx) {
    if (!this.level.tutorial || this.hintDismissed) return;
    if (Game.save.seenHints && this.match.hints.upgraded) return;
    let text = null;
    let anchor = null;
    if (!this.match.hints.placed) {
      text = 'Pick a pig from the dock below, then click a glowing build spot beside the road.';
      anchor = { x: this.L.dock.x + 40, y: this.L.dock.y - 10 };
    } else if (!this.match.hints.started) {
      text = 'Press SPACE or CALL WAVE when you are ready. Calling early pays bonus gold.';
      anchor = { x: this.L.wave.x, y: this.L.wave.y - 10 };
    } else if (!this.match.hints.upgraded && this.match.state === 'build' && this.match.waveIndex >= 1) {
      text = 'Click a pig to see its stats and upgrade it. Upgrades are worth more than more pigs.';
      anchor = null;
    } else if (this.match.hints.sped) {
      text = 'Right-click or Esc cancels. Q and E cast War Squeal and Mud Slide. Good luck, Hogmarshal.';
      anchor = null;
    }
    if (!text) return;
    const r = { x: 470, y: this.L.bar.y + this.L.bar.h + 26, w: 980, h: 64 };
    Draw.panel(r.x, r.y, r.w, r.h, { fill: '#2C2029', strokeColor: 'rgba(255,232,201,0.4)', lw: 2.5, r: 16 });
    ctx.save();
    ctx.globalAlpha = 0.9;
    Art.pig(ctx, r.x + 34, r.y + r.h / 2 + 4, { scale: 0.5, body: PAL.pork, accent: PAL.straw, tier: 1, breathe: 1, lookX: 0.4 });
    ctx.restore();
    Draw.text(text, r.x + 66, r.y + r.h / 2, {
      size: 18, weight: 700, fill: PAL.cream, align: 'left', maxWidth: r.w - 130
    });
    // dismiss
    const dismiss = { x: r.x + r.w - 42, y: r.y + r.h / 2 - 15, w: 30, h: 30 };
    const st = UI.tapTarget('hint:close', dismiss.x, dismiss.y, dismiss.w, dismiss.h, () => { this.hintDismissed = true; });
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = PAL.cream;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dismiss.x + 9, dismiss.y + 9); ctx.lineTo(dismiss.x + 21, dismiss.y + 21);
    ctx.moveTo(dismiss.x + 21, dismiss.y + 9); ctx.lineTo(dismiss.x + 9, dismiss.y + 21);
    ctx.stroke();
    ctx.restore();
    if (anchor) {
      const bob = Math.sin(this.uiTime * 4) * 6;
      ctx.save();
      ctx.translate(anchor.x, anchor.y + bob);
      ctx.fillStyle = PAL.gold;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, -26); ctx.lineTo(16, -26); ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  },

  computeRadial() {
    this.radial = null;
    const p = this.match.selectedPlatform;
    if (!p) return;
    if (p.tower) return;
    if (this.buildType) return;
    if (this.match.finished) return;
    const R = 92;
    const arr = [];
    // At the screen edges a ring cannot fit, so the menu becomes a neat column
    // beside the mound rather than six icons stacked on top of each other.
    const edge = p.x < 210 || p.x > 1710 || (p.y < 300 && p.x < 520);
    if (edge) {
      const colX = p.x < 210 ? Math.min(p.x + 86, 1840) : Math.max(p.x - 86, 80);
      const gap = 78;
      const total = (TOWER_ORDER.length - 1) * gap;
      const top = Util.clamp(p.y - 8 - total / 2, 156, 944 - total);
      for (let i = 0; i < TOWER_ORDER.length; i++) {
        arr.push({
          type: TOWER_ORDER[i], x: colX, y: top + i * gap, r: 25,
          cost: TOWERS[TOWER_ORDER[i]].tiers[0].cost
        });
      }
      this.radial = arr;
      this.radialCenter = { x: colX, y: top + total / 2, px: p.x, py: p.y - 8, column: true };
      return;
    }
    const cx = Util.clamp(p.x, 124, 1796);
    const cy = Util.clamp(p.y - 8, 196, 862);
    for (let i = 0; i < TOWER_ORDER.length; i++) {
      const type = TOWER_ORDER[i];
      const ang = -Math.PI / 2 + (i / TOWER_ORDER.length) * TAU;
      const x = cx + Math.cos(ang) * R;
      const y = cy + Math.sin(ang) * R;
      arr.push({ type: type, x: x, y: y, r: 27, cost: TOWERS[type].tiers[0].cost });
    }
    this.radial = arr;
    this.radialCenter = { x: cx, y: cy, px: p.x, py: p.y - 8, column: false };
  },

  drawRadial(ctx) {
    this.computeRadial();
    if (!this.radial) return;
    const c = this.radialCenter;
    ctx.save();
    if (Math.abs(c.x - c.px) > 1 || Math.abs(c.y - c.py) > 1) {
      ctx.strokeStyle = 'rgba(255,232,201,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(c.px, c.py);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,232,201,0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    if (!c.column) ctx.arc(c.x, c.y, 92, 0, TAU);
    else { ctx.moveTo(c.px, c.py); ctx.lineTo(c.x, c.y); }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    if (c.column) {
      const top = this.radial[0].y - 34;
      const bot = this.radial[this.radial.length - 1].y + 34;
      Draw.panel(c.x - 37, top, 74, bot - top, {
        fill: 'rgba(24,16,21,0.93)', strokeColor: 'rgba(255,232,201,0.3)', lw: 2, r: 20
      });
    }

    for (let i = 0; i < this.radial.length; i++) {
      const r = this.radial[i];
      const def = TOWERS[r.type];
      const afford = this.match.gold >= r.cost;
      const hover = Util.dist(Input.mouse.x, Input.mouse.y, r.x, r.y) <= r.r + 2 && !this.pointOverUI(Input.mouse.x, Input.mouse.y);
      const scale = hover ? 1.12 : 1;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.scale(scale, scale);
      Draw.shadowEllipse(0, 30, 28, 10, 0.55);
      ctx.beginPath();
      ctx.arc(0, 0, r.r, 0, TAU);
      ctx.fillStyle = 'rgba(30,21,27,0.94)';
      ctx.fill();
      ctx.strokeStyle = hover ? PAL.gold : Util.rgba(def.color, 0.9);
      ctx.lineWidth = hover ? 4 : 3;
      ctx.stroke();
      ctx.save();
      if (!afford) ctx.globalAlpha = 0.42;
      Art.towerIcon(ctx, r.type, 0, 2, 20, this.uiTime);
      ctx.restore();
      // cost chip
      Draw.roundRect(-24, r.r - 6, 48, 18, 9);
      ctx.fillStyle = afford ? PAL.gold : 'rgba(90,80,88,0.95)';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      Draw.text(String(r.cost), 0, r.r + 3, {
        size: 12, weight: 900, fill: afford ? INK : 'rgba(255,246,233,0.5)'
      });
      ctx.restore();
      if (hover) {
        const s = def.tiers[0];
        UI.setTooltip(def.name, [
          def.role,
          { label: 'Cost', value: String(r.cost) },
          def.attack === 'aura' ? { label: 'Aura', value: '+' + Math.round(s.rateBuff * 100) + '% rate' } : { label: 'DPS', value: String(Math.round(towerDps(r.type, 0))) },
          { label: 'Range', value: String(Math.round(s.range)) },
          def.blurb
        ]);
      }
    }
    // label (kept clear of the menu and the mound itself)
    const labelY = c.column ? this.radial[0].y - 50 : c.y + 126;
    Draw.text('BUILD HERE', c.x, labelY, {
      size: 13, weight: 900, fill: 'rgba(255,232,201,0.7)', outline: 4, letterSpacing: 1
    });
  },

  drawSidePanel(ctx) {
    const tower = this.match.selectedTower ? this.match.selectedTower() : null;
    if (!tower) return;
    const r = this.L.side, S = this.L.S;
    const def = tower.def;
    const s = towerStats(tower.type, tower.level);
    const tierName = s.name;
    Draw.panel(r.x, r.y, r.w, r.h, { fill: 'rgba(30,21,27,0.95)', strokeColor: 'rgba(255,232,201,0.28)', lw: 2.5, r: 18 });

    // close
    const xb = { x: r.x + r.w - 44, y: r.y + 12, w: 30, h: 30 };
    const xst = UI.tapTarget('panel:close', xb.x, xb.y, xb.w, xb.h, () => {
      this.match.selectedPlatform = null;
    });
    ctx.save();
    ctx.globalAlpha = xst.hover ? 1 : 0.6;
    ctx.strokeStyle = PAL.cream;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xb.x + 9, xb.y + 9); ctx.lineTo(xb.x + 21, xb.y + 21);
    ctx.moveTo(xb.x + 21, xb.y + 9); ctx.lineTo(xb.x + 9, xb.y + 21);
    ctx.stroke();
    ctx.restore();

    // portrait
    Art.towerIcon(ctx, tower.type, r.x + 46, r.y + 58, 30, this.uiTime);
    Draw.text(tierName, r.x + 88, r.y + 38, {
      size: 22 * S, weight: 900, fill: PAL.cream, align: 'left', maxWidth: r.w - 140
    });
    Draw.text(def.role, r.x + 88, r.y + 64, {
      size: 14 * S, weight: 700, fill: 'rgba(255,232,201,0.6)', align: 'left'
    });

    // level pips
    const pipY = r.y + 92;
    for (let i = 0; i < 4; i++) {
      const px = r.x + 26 + i * 26;
      ctx.beginPath();
      ctx.arc(px, pipY, 8, 0, TAU);
      ctx.fillStyle = i <= tower.level ? PAL.gold : 'rgba(255,246,233,0.12)';
      ctx.fill();
      ctx.strokeStyle = i <= tower.level ? PAL.ink : 'rgba(255,232,201,0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    Draw.text('TIER ' + (tower.level + 1) + ' / 4', r.x + 140, pipY, {
      size: 13 * S, weight: 900, fill: 'rgba(255,232,201,0.6)', align: 'left', letterSpacing: 1
    });

    // stats
    const buffed = tower.buff.dmg + tower.buff.rate + tower.buff.range > 0.001;
    const rows = [];
    if (def.attack === 'aura') {
      rows.push(['Aura radius', Math.round(tower.range)]);
      rows.push(['Fire rate buff', '+' + Math.round(s.rateBuff * 100) + '%']);
      rows.push(['Damage buff', '+' + Math.round(s.dmgBuff * 100) + '%']);
      if (s.rangeBuff) rows.push(['Range buff', '+' + Math.round(s.rangeBuff * 100) + '%']);
      if (s.crit) rows.push(['Crit chance', Math.round(s.crit * 100) + '%']);
      rows.push(['Towers buffed', tower.auraSources === 0 ? '—' : (this.countBuffedBy(tower) + '')]);
    } else {
      rows.push(['Damage', Math.round(tower.eff.dmg) + (s.shots ? ' ×' + s.shots : '')]);
      rows.push(['Rate', tower.eff.rate.toFixed(2) + '/s']);
      rows.push(['Range', Math.round(tower.range)]);
      rows.push(['DPS', Math.round(towerDps(tower.type, tower.level) * (1 + tower.buff.dmg) * (1 + tower.buff.rate)) + '']);
      if (s.splash) rows.push(['Splash', Math.round(s.splash)]);
      if (s.slow) rows.push(['Slow', Math.round(s.slow * 100) + '% / ' + s.slowDur + 's']);
      if (s.burn) rows.push(['Burn', s.burn + '/s']);
    }
    let ry = r.y + 122;
    for (let i = 0; i < rows.length; i++) {
      Draw.text(rows[i][0], r.x + 24, ry, { size: 15 * S, weight: 700, fill: 'rgba(255,232,201,0.6)', align: 'left' });
      Draw.text(String(rows[i][1]), r.x + r.w - 24, ry, { size: 17 * S, weight: 900, fill: PAL.cream, align: 'right' });
      ry += 26 * S;
    }
    if (buffed) {
      Draw.text('Buffed by ' + tower.auraSources + ' Bell Boar' + (tower.auraSources > 1 ? 's' : ''), r.x + 24, ry + 2, {
        size: 13 * S, weight: 800, fill: PAL.gold, align: 'left'
      });
      ry += 22 * S;
    } else if (tower.type !== 'bell' && s.pierce) {
      Draw.text('Ignores armour', r.x + 24, ry + 2, { size: 13 * S, weight: 800, fill: PAL.gold, align: 'left' });
      ry += 22 * S;
    }

    // Upgrade
    const upY = r.y + r.h - 150;
    const cost = tower.upgradeCost();
    if (cost != null) {
      const afford = this.match.gold >= cost;
      const ns = TOWERS[tower.type].tiers[tower.level + 1];
      UI.button({
        id: 'panel:upgrade', x: r.x + 18, y: upY, w: r.w - 36, h: 54,
        label: 'UPGRADE  ' + cost, variant: afford ? 'primary' : 'dark', disabled: false, size: 20,
        onClick: () => this.match.upgrade(tower),
        tooltip: [
          ns.name,
          { label: 'Damage', value: Math.round(ns.dmg || 0) + '' },
          { label: 'Range', value: Math.round(ns.range) + '' },
          { label: 'Rate', value: (ns.rate || 0).toFixed(2) + '/s' },
          'Upgrading keeps the tower firing.'
        ]
      });
      if (!afford) {
        Draw.text('Need ' + (cost - Math.floor(this.match.gold)) + ' more gold', r.x + r.w / 2, upY + 64, {
          size: 12, weight: 700, fill: 'rgba(226,88,78,0.8)'
        });
      }
    } else {
      UI.button({
        id: 'panel:maxed', x: r.x + 18, y: upY, w: r.w - 36, h: 54,
        label: 'FULLY UPGRADED', variant: 'green', disabled: true, size: 19
      });
    }

    // Sell
    const sellY = r.y + r.h - 84;
    UI.button({
      id: 'panel:sell', x: r.x + 18, y: sellY, w: (r.w - 46) / 2, h: 46,
      label: 'SELL ' + tower.sellValue(), variant: 'ghost', size: 17,
      onClick: () => this.match.sell(tower),
      tooltip: ['Refunds 70% of everything spent on this pig.']
    });

    // Target modes
    if (this.match.selectedTower().def.attack !== 'aura') {
      const modes = [['first', 'FIRST'], ['strong', 'STRONG'], ['close', 'CLOSE']];
      const groupW = (r.w - 46) / 2;
      const bw = (groupW - 8) / 3;
      let bx = r.x + 18 + groupW + 10;
      for (let i = 0; i < modes.length; i++) {
        const active = (tower.targetMode || 'first') === modes[i][0];
        UI.button({
          id: 'panel:target:' + modes[i][0], x: bx, y: sellY, w: bw, h: 46,
          label: modes[i][1], variant: active ? 'primary' : 'dark', size: 12,
          onClick: () => { tower.targetMode = modes[i][0]; Audio.play('click'); },
          tooltip: [
            modes[i][0] === 'first' ? 'Targets the enemy furthest along the road.' :
              modes[i][0] === 'strong' ? 'Targets the enemy with the most health.' :
                'Targets the enemy nearest this tower.'
          ]
        });
        bx += bw + 3;
      }
    }
  },

  countBuffedBy(bell) {
    let n = 0;
    for (let i = 0; i < this.match.towers.length; i++) {
      const t = this.match.towers[i];
      if (t === bell) continue;
      if (Util.dist(t.x, t.y, bell.x, bell.y) <= bell.range) n++;
    }
    return n;
  },

  drawCursor(ctx) {
    if (!this.buildType && !this.aimAbility) return;
    const m = Input.mouse;
    if (!View.inside(m.x, m.y)) return;
    if (this.pointOverUI(m.x, m.y)) return;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = this.aimAbility ? PAL.cream : PAL.gold;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, 14, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(m.x - 22, m.y); ctx.lineTo(m.x - 8, m.y);
    ctx.moveTo(m.x + 8, m.y); ctx.lineTo(m.x + 22, m.y);
    ctx.moveTo(m.x, m.y - 22); ctx.lineTo(m.x, m.y - 8);
    ctx.moveTo(m.x, m.y + 8); ctx.lineTo(m.x, m.y + 22);
    ctx.stroke();
    ctx.restore();
  },

  drawTooltips() {
    if (this.match.selectedPlatform && !this.match.selectedPlatform.tower && !this.buildType) return;
    const m = Input.mouse;
    if (this.pointOverUI(m.x, m.y)) return;
    // A hovered enemy can die between update and draw; pooled objects reset def.
    if (this.hoverEnemy && (!this.hoverEnemy.active || !this.hoverEnemy.def)) this.hoverEnemy = null;
    if (this.hoverEnemy) {
      const e = this.hoverEnemy;
      const def = e.def;
      const rows = [
        def.role + (def.air ? ' · FLYING' : ''),
        { label: 'Health', value: Math.ceil(e.hp) + ' / ' + e.maxHp },
        { label: 'Armour', value: String(e.armor) },
        { label: 'Speed', value: Math.round(e.speed) + (e.air ? ' (air)' : '') },
        { label: 'Bounty', value: e.gold + ' gold' }
      ];
      if (e.hp < e.maxHp - 0.5) rows.push({ label: 'Damage taken', value: Math.round((1 - e.hp / e.maxHp) * 100) + '%' });
      rows.push(def.desc);
      UI.setTooltip(def.name, rows);
      return;
    }
    if (this.hoverPlatform) {
      const p = this.hoverPlatform;
      if (p.tower) {
        const t = p.tower;
        const s = towerStats(t.type, t.level);
        UI.setTooltip(s.name, [
          t.def.role,
          { label: 'DPS', value: t.def.attack === 'aura' ? '—' : String(Math.round(towerDps(t.type, t.level) * (1 + t.buff.dmg) * (1 + t.buff.rate))) },
          { label: 'Range', value: String(Math.round(t.range)) },
          { label: 'Kills', value: String(t.kills) },
          'Click to open upgrades.'
        ]);
      } else if (this.buildType) {
        const def = TOWERS[this.buildType];
        const s = def.tiers[0];
        const afford = this.match.gold >= s.cost;
        UI.setTooltip('Place ' + def.name, [
          afford ? 'Click to build here.' : 'Not enough gold (' + s.cost + ').',
          { label: 'Cost', value: String(s.cost) },
          { label: 'Range', value: String(Math.round(s.range)) }
        ]);
      } else {
        UI.setTooltip('Build spot', ['Click to choose a pig for this mound.']);
      }
    }
  },

  drawBriefing(ctx) {
    ctx.fillStyle = 'rgba(18,12,16,0.72)';
    ctx.fillRect(0, 0, 1920, 1080);
    const w = 940, h = 620;
    const x = (1920 - w) / 2, y = (1080 - h) / 2;
    Draw.panel(x, y, w, h, { fill: '#2C2029', strokeColor: PAL.cream, lw: 3, r: 26 });
    // Banner
    ctx.save();
    Draw.roundRect(x + 20, y + 20, w - 40, 118, 18);
    const g = ctx.createLinearGradient(x, y, x + w, y + 140);
    g.addColorStop(0, Util.rgba(this.level.themeDef.groundDark, 0.9));
    g.addColorStop(1, 'rgba(30,21,27,0.6)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,201,0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.25;
      Art.prop(ctx, this.level.themeDef.prop === 'bramble' ? 'thornTree' : (this.level.themeDef.prop === 'marsh' ? 'cattail' : 'tree'),
        x + 60 + i * 160, y + 142, 1.1, i % 2 ? -1 : 1, i, this.uiTime);
    }
    ctx.restore();

    Draw.text(this.level.regionDef.name.toUpperCase(), x + 46, y + 50, {
      size: 16, weight: 900, fill: PAL.straw, align: 'left', letterSpacing: 2
    });
    Draw.text(this.level.name, x + 44, y + 92, {
      size: 44, weight: 900, fill: PAL.cream, align: 'left', outline: 8
    });
    Draw.text(this.level.blurb, x + 46, y + 122, {
      size: 17, weight: 600, fill: 'rgba(255,232,201,0.7)', align: 'left'
    });

    // Body
    Draw.text(this.level.intro, x + 46, y + 196, {
      size: 20, weight: 600, fill: PAL.cream, align: 'left', maxWidth: w - 92, lineHeight: 28
    });

    const facts = [
      ['Waves', this.level.endless ? 'Endless' : String(this.level.waves.length)],
      ['Starting gold', String(this.level.gold)],
      ['Gate hearts', String(this.level.hearts)],
      ['Difficulty', DIFFICULTIES[this.diffKey].name],
      ['Build spots', String(this.level.platforms.length)]
    ];
    let fx = x + 46;
    for (let i = 0; i < facts.length; i++) {
      Draw.text(facts[i][0].toUpperCase(), fx, y + 330, { size: 12, weight: 900, fill: 'rgba(255,232,201,0.45)', align: 'left', letterSpacing: 1 });
      Draw.text(facts[i][1], fx, y + 356, { size: 22, weight: 900, fill: PAL.gold, align: 'left' });
      fx += (w - 92) / facts.length;
    }

    // Controls reminder
    Draw.roundRect(x + 46, y + 398, w - 92, 94, 14);
    ctx.fillStyle = 'rgba(255,246,233,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,201,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    Draw.text('HOW TO PIG', x + 64, y + 422, { size: 13, weight: 900, fill: PAL.straw, align: 'left', letterSpacing: 1.5 });
    const controls = [
      'Click a mound to build  ·  1-6 pick a pig',
      'Click a pig to upgrade  ·  Space calls the wave',
      'Q War Squeal  ·  E Mud Slide  ·  F speed  ·  Esc pause'
    ];
    for (let i = 0; i < controls.length; i++) {
      Draw.text(controls[i], x + 64, y + 448 + i * 20, {
        size: 16, weight: 600, fill: 'rgba(255,232,201,0.7)', align: 'left'
      });
    }

    UI.button({
      id: 'briefing:go', x: x + w / 2 - 170, y: y + h - 92, w: 340, h: 62,
      label: 'TO THE WALL', variant: 'primary', size: 24,
      onClick: () => { this.briefing = false; Audio.play('click'); },
      hotkey: 'SPACE', showHotkey: false
    });
    Draw.text('Click anywhere to begin', 960, y + h - 16, {
      size: 13, weight: 600, fill: 'rgba(255,232,201,0.35)'
    });
  },

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(14,10,14,0.72)';
    ctx.fillRect(0, 0, 1920, 1080);
    const w = 640, h = 596, x = (1920 - w) / 2, y = (1080 - h) / 2;
    Draw.panel(x, y, w, h, { fill: '#2C2029', strokeColor: PAL.cream, lw: 3, r: 26 });
    Draw.text('PAUSED', 960, y + 66, { size: 46, weight: 900, fill: PAL.cream, outline: 8, letterSpacing: 3 });
    Draw.text(this.level.name + '  ·  wave ' + Math.max(1, this.match.waveIndex + 1) + ' / ' + this.match.waveCountLabel(), 960, y + 108, {
      size: 16, weight: 700, fill: 'rgba(255,232,201,0.6)'
    });
    const buttons = [
      { label: 'RESUME', variant: 'primary', action: () => { this.paused = false; } },
      { label: 'SETTINGS', variant: 'paper', action: () => { this.showSettings = true; } },
      { label: 'RESTART', variant: 'paper', action: () => Game.setScene('play', { levelId: this.level.id, difficulty: this.diffKey }) },
      { label: 'LEVEL SELECT', variant: 'ghost', action: () => Game.setScene('levels') }
    ];
    let by = y + 150;
    for (let i = 0; i < buttons.length; i++) {
      UI.button({
        id: 'pause:' + buttons[i].label, x: x + 120, y: by, w: w - 240, h: 56,
        label: buttons[i].label, variant: buttons[i].variant, size: 21, onClick: buttons[i].action
      });
      by += 68;
    }
    Draw.text('Esc / P resumes  ·  the game pauses when you tab away', 960, y + h - 28, {
      size: 13, weight: 600, fill: 'rgba(255,232,201,0.4)'
    });
  },

  drawSettings(ctx) {
    ctx.fillStyle = 'rgba(10,8,12,0.75)';
    ctx.fillRect(0, 0, 1920, 1080);
    SettingsUI.draw(ctx, {
      onClose: () => { this.showSettings = false; },
      inGame: true
    });
  },

  drawResult(ctx) {
    const m = this.match;
    ctx.fillStyle = 'rgba(12,8,12,0.78)';
    ctx.fillRect(0, 0, 1920, 1080);
    const w = 820, h = 660;
    const x = (1920 - w) / 2, y = (1080 - h) / 2;
    const appear = Util.ease.outBack(Util.clamp01((this.resultT - 1.1) * 3));
    ctx.save();
    ctx.translate(960, 540);
    ctx.scale(0.85 + appear * 0.15, 0.85 + appear * 0.15);
    ctx.translate(-960, -540);
    Draw.panel(x, y, w, h, {
      fill: m.won ? '#2F2A22' : '#2C2029',
      strokeColor: m.won ? PAL.gold : PAL.danger, lw: 3, r: 28
    });
    ctx.save();
    Draw.roundRect(x + 20, y + 20, w - 40, 120, 20);
    const g = ctx.createLinearGradient(x, y, x + w, y + 160);
    if (m.won) { g.addColorStop(0, 'rgba(255,200,90,0.28)'); g.addColorStop(1, 'rgba(255,200,90,0.02)'); }
    else { g.addColorStop(0, 'rgba(226,88,78,0.3)'); g.addColorStop(1, 'rgba(226,88,78,0.02)'); }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    Draw.text(m.won ? (this.level.endless ? 'THE WALL HOLDS' : 'VICTORY') : 'THE GATE IS BREACHED', 960, y + 70, {
      size: 50, weight: 900, fill: m.won ? PAL.gold : PAL.danger, outline: 9, letterSpacing: 2
    });
    Draw.text(this.level.name + (this.level.endless ? '  ·  ' + (m.waveIndex + 1) + ' waves' : ''), 960, y + 126, {
      size: 18, weight: 700, fill: 'rgba(255,232,201,0.7)'
    });

    // Stars
    if (m.won && !this.level.endless) {
      for (let i = 0; i < 3; i++) {
        const filled = i < this.starsShown;
        const cx = 960 + (i - 1) * 90;
        const cy = y + 196;
        const pulse = filled ? 1 + Math.sin(this.uiTime * 4 + i) * 0.04 : 1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(pulse, pulse);
        if (filled) {
          ctx.save();
          ctx.shadowColor = 'rgba(255,200,90,0.8)';
          ctx.shadowBlur = 22;
          Draw.starIcon(0, 0, 38, PAL.gold);
          ctx.restore();
        } else {
          ctx.globalAlpha = 0.25;
          Draw.starIcon(0, 0, 38, '#8A7A80');
        }
        ctx.restore();
      }
      if (this.starsShown >= m.stars && this.starsShown < 3) {
        Draw.text(this.starsShown === 0 ? 'No leaks keeps all three stars.' : 'Star rating saved.', 960, y + 248, {
          size: 14, weight: 600, fill: 'rgba(255,232,201,0.5)'
        });
      }
    } else if (this.level.endless) {
      Draw.text('SCORE ' + Util.fmt(m.score), 960, y + 188, { size: 44, weight: 900, fill: PAL.gold, outline: 8 });
      Draw.text('BEST ' + Util.fmt(Game.save.endlessBest), 960, y + 232, {
        size: 18, weight: 700, fill: 'rgba(255,232,201,0.6)'
      });
    } else {
      Draw.text('The Bramblekin got through. Rebuild and try another plan.', 960, y + 196, {
        size: 17, weight: 600, fill: 'rgba(255,232,201,0.65)', maxWidth: w - 140
      });
    }

    // Stats
    const rows = [
      ['Waves cleared', (this.level.endless ? String(m.waveIndex + 1) : m.stats.wavesCleared + ' / ' + this.level.waves.length)],
      ['Bramblekin destroyed', String(m.stats.kills)],
      ['Leaks', String(m.stats.leaks)],
      ['Gold earned', Util.fmt(m.stats.goldEarned)],
      ['Time', Util.formatTime(m.time)]
    ];
    let ry = y + (m.won ? 300 : 250);
    for (let i = 0; i < rows.length; i++) {
      Draw.text(rows[i][0], x + 60, ry, { size: 17, weight: 700, fill: 'rgba(255,232,201,0.6)', align: 'left' });
      Draw.text(rows[i][1], x + w - 60, ry, { size: 19, weight: 900, fill: PAL.cream, align: 'right' });
      ctx.strokeStyle = 'rgba(255,232,201,0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 60, ry + 16); ctx.lineTo(x + w - 60, ry + 16);
      ctx.stroke();
      ry += 38;
    }

    // Buttons
    const nextId = this.level.id !== 'endless' ? (Levels[levelIndexById(this.level.id) + 1] || null) : null;
    const by = y + h - 96;
    if (m.won && nextId && Game.levelUnlocked(nextId.id)) {
      UI.button({
        id: 'res:next', x: x + 54, y: by, w: 260, h: 60, label: 'NEXT LEVEL', variant: 'primary', size: 21,
        onClick: () => Game.setScene('play', { levelId: nextId.id, difficulty: this.diffKey })
      });
      UI.button({
        id: 'res:replay', x: x + 324, y: by, w: 200, h: 60, label: 'REPLAY', variant: 'paper', size: 19,
        onClick: () => Game.setScene('play', { levelId: this.level.id, difficulty: this.diffKey })
      });
      UI.button({
        id: 'res:map', x: x + 534, y: by, w: 230, h: 60, label: 'LEVEL SELECT', variant: 'ghost', size: 18,
        onClick: () => Game.setScene('levels')
      });
    } else {
      UI.button({
        id: 'res:retry', x: x + 54, y: by, w: 260, h: 60, label: m.won ? 'PLAY AGAIN' : 'TRY AGAIN', variant: 'primary', size: 21,
        onClick: () => Game.setScene('play', { levelId: this.level.id, difficulty: this.diffKey })
      });
      UI.button({
        id: 'res:map2', x: x + 330, y: by, w: 230, h: 60, label: 'LEVEL SELECT', variant: 'ghost', size: 18,
        onClick: () => Game.setScene('levels')
      });
      if (this.level.endless) {
        UI.button({
          id: 'res:settings', x: x + 576, y: by, w: 190, h: 60, label: 'SETTINGS', variant: 'paper', size: 18,
          onClick: () => { this.showSettings = true; }
        });
      }
    }
    ctx.restore();
  }
};
