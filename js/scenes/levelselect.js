'use strict';
/* HOGWALL — campaign map: three regions, twelve levels, stars and difficulty. */

const LevelSelectScene = {
  enter() {
    this.t = 0;
    this.hover = null;
    this.openT = 0;
    Audio.startMusic('menu', { intensity: 0.1 });
    UI.focusId = null;
  },

  update(dt) {
    this.t += dt;
    this.openT = Math.min(1, this.openT + dt * 2.4);
    if (Input.actionPressed('back') || Input.keyPressed('Escape')) {
      Game.setScene('title');
    }
  },

  draw(ctx) {
    UI.begin();
    const t = this.t;
    // Backdrop
    const g = ctx.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, '#2C3746');
    g.addColorStop(0.42, '#4B4B57');
    g.addColorStop(1, '#2A2329');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 1080);

    ctx.save();
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? PAL.pork : PAL.straw;
      ctx.beginPath();
      ctx.arc(140 + i * 250, 980 + Math.sin(i * 2.1) * 40, 180, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Header
    Draw.text('CAMPAIGN', 70, 82, { size: 54, weight: 900, fill: PAL.cream, align: 'left', outline: 9, letterSpacing: 2 });
    Draw.text('Truffle Hollow and beyond', 72, 132, { size: 20, weight: 700, fill: 'rgba(255,232,201,0.65)', align: 'left', outline: 4 });

    // Back
    UI.button({
      id: 'ls:back', x: 1690, y: 52, w: 160, h: 58, label: 'BACK', variant: 'ghost',
      onClick: () => Game.setScene('title'), size: 22
    });

    // Star total
    const total = Game.totalStars();
    Draw.roundRect(1340, 52, 190, 58, 16);
    ctx.fillStyle = 'rgba(36,26,32,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,201,0.2)';
    ctx.lineWidth = 3;
    ctx.stroke();
    Draw.starIcon(1378, 81, 19, PAL.gold);
    Draw.text(total + ' / 36', 1406, 82, { size: 24, weight: 900, fill: PAL.cream, align: 'left', outline: 5 });

    // Difficulty selector
    const diffs = ['piglet', 'hogmarshal', 'boar'];
    Draw.text('DIFFICULTY', 1185, 36, { size: 15, weight: 900, fill: 'rgba(255,232,201,0.55)', align: 'right', letterSpacing: 1.5 });
    let dx = 930;
    for (let i = 0; i < diffs.length; i++) {
      const key = diffs[i];
      const active = Game.settings.difficulty === key;
      const w = 118;
      UI.button({
        id: 'ls:diff:' + key, x: dx, y: 46, w: w, h: 46,
        label: DIFFICULTIES[key].name, variant: active ? 'primary' : 'dark', size: 15,
        onClick: () => {
          Game.settings.difficulty = key;
          Game.saveGame();
        },
        tooltip: [DIFFICULTIES[key].desc]
      });
      dx += w + 7;
    }

    // Region bands
    for (let r = 0; r < REGIONS.length; r++) {
      const region = REGIONS[r];
      const by = 176 + r * 208;
      this.drawRegionBand(ctx, region, r, by, t);
    }

    // Endless panel
    this.drawEndless(ctx, t);

    UI.end();
  },

  drawRegionBand(ctx, region, r, y, t) {
    const theme = THEMES[region.theme];
    const x = 60, w = 1800, h = 190;
    const unlocked = Game.regionUnlocked(r);
    ctx.save();
    Draw.roundRect(x, y, w, h, 26);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, Util.rgba('#1B1318', 0.86));
    g.addColorStop(1, Util.rgba(theme.groundDark, 0.55));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = unlocked ? Util.rgba(PAL.cream, 0.25) : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Region art hint
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 26);
    ctx.clip();
    // Soft scrim keeps the region copy readable over the scenery.
    const scrim = ctx.createLinearGradient(x, y, x + 470, y);
    scrim.addColorStop(0, 'rgba(18,12,16,0.42)');
    scrim.addColorStop(1, 'rgba(18,12,16,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 6; i++) {
      const px = x + 340 + i * 42;
      Art.prop(ctx, theme.prop === 'bramble' ? 'thornTree' : (theme.prop === 'marsh' ? 'cattail' : 'tree'), px, y + h - 8, 0.9, 1, i * 3, t);
    }
    ctx.restore();

    // Region label
    Draw.text('REGION ' + (r + 1), x + 42, y + 42, { size: 16, weight: 900, fill: Util.rgba(PAL.straw, 0.9), align: 'left', letterSpacing: 2 });
    Draw.text(region.name, x + 40, y + 82, { size: 38, weight: 900, fill: PAL.cream, align: 'left', outline: 7 });
    Draw.text(region.tagline, x + 42, y + 120, { size: 19, weight: 700, fill: 'rgba(255,232,201,0.62)', align: 'left' });
    if (!unlocked) {
      Draw.text('Needs ' + REGION_STAR_GATES[r] + ' stars', x + 42, y + 152, { size: 18, weight: 900, fill: PAL.danger, align: 'left' });
    } else {
      Draw.text(region.blurb, x + 42, y + 152, {
        size: 16, weight: 600, fill: 'rgba(255,232,201,0.45)', align: 'left', maxWidth: 390
      });
    }

    // Level nodes
    const levels = Levels.filter((l) => l.region === r);
    const startX = 590;
    const gap = 348;
    // Dotted route
    ctx.save();
    ctx.setLineDash([10, 12]);
    ctx.strokeStyle = 'rgba(255,232,201,0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < levels.length; i++) {
      const nx = startX + i * gap;
      if (i === 0) ctx.moveTo(nx, y + 92);
      else {
        ctx.quadraticCurveTo(nx - gap / 2, y + 64, nx, y + 92);
      }
    }
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < levels.length; i++) {
      this.drawLevelNode(ctx, levels[i], startX + i * gap, y + 92, i, t);
    }
    ctx.restore();
  },

  drawLevelNode(ctx, level, x, y, index, t) {
    const unlocked = Game.levelUnlocked(level.id);
    const prog = Game.levelProgress(level.id);
    const r = 54;
    const hover = UI.hit(x - r, y - r, r * 2, r * 2) && !this.fadeBlocked();
    if (hover) UI.hot = 'level:' + level.id;
    const scale = hover ? 1.06 : 1;
    const wobble = hover ? Math.sin(t * 6) * 2 : 0;
    ctx.save();
    ctx.translate(x, y + wobble);
    ctx.scale(scale, scale);
    Draw.shadowEllipse(0, r * 0.72, r * 1.15, r * 0.42, 0.6);

    // Platform disc
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = unlocked ? (level.theme === 2 ? '#6B5A84' : '#C79A3E') : '#4A4048';
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -4, r - 9, 0, TAU);
    ctx.fillStyle = unlocked ? (level.theme === 2 ? '#8A7AA8' : PAL.straw) : '#5B5058';
    ctx.fill();

    if (unlocked) {
      // Level number
      Draw.text(String(index + 1), 0, -6, {
        size: 42, weight: 900, fill: PAL.ink, outline: 0
      });
      // Earned stars sit in a neat row above the disc.
      if (prog.stars > 0) {
        for (let s = 0; s < prog.stars; s++) {
          const sx = (s - (prog.stars - 1) / 2) * 25;
          Draw.starIcon(sx, -r - 16, 10, PAL.gold, PAL.ink);
        }
      }
      // Cleared ring
      if (prog.cleared) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 5, 0, TAU);
        ctx.strokeStyle = PAL.gold;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      Draw.lock(0, -4, 26, '#B9AEB8');
    }
    ctx.restore();

    // Name
    Draw.text(level.name, x, y + r + 26, {
      size: 20, weight: 800, fill: unlocked ? PAL.cream : 'rgba(255,232,201,0.35)', outline: 5, maxWidth: 230
    });

    if (hover && unlocked) {
      UI.setTooltip(level.name, [
        level.blurb,
        { label: 'Waves', value: String(level.waves.length) },
        { label: 'Best score', value: Util.fmt(prog.best) },
        { label: 'Difficulty', value: DIFFICULTIES[Game.settings.difficulty].name }
      ]);
    } else if (hover && !unlocked) {
      UI.setTooltip(level.name, ['Locked. Clear the previous level and earn more stars.']);
    }

    if (hover && Input.mouse.pressed) {
      Audio.play('click');
      Game.setScene('play', { levelId: level.id, difficulty: Game.settings.difficulty });
    }
  },

  drawEndless(ctx, t) {
    const x = 60, y = 812, w = 1800, h = 168;
    const unlocked = Game.levelUnlocked('endless');
    ctx.save();
    Draw.roundRect(x, y, w, h, 26);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(36,26,32,0.92)');
    g.addColorStop(1, 'rgba(110,78,138,0.55)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = unlocked ? 'rgba(255,232,201,0.3)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Decorative thorn silhouette
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 26); ctx.clip();
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < 5; i++) Art.prop(ctx, 'thornBush', x + 820 + i * 76, y + h + 4, 1.1, i % 2 ? -1 : 1, i, t);
    ctx.restore();

    Draw.text('ENDLESS', x + 42, y + 44, { size: 16, weight: 900, fill: PAL.straw, align: 'left', letterSpacing: 2 });
    Draw.text('Endless Bramble', x + 40, y + 86, { size: 36, weight: 900, fill: PAL.cream, align: 'left', outline: 7 });
    Draw.text(unlocked ? 'No last wave. Only how long the wall stands.' : 'Earn 10 campaign stars to unlock.',
      x + 42, y + 126, { size: 18, weight: 700, fill: unlocked ? 'rgba(255,232,201,0.65)' : PAL.danger, align: 'left' });

    if (Game.save.endlessBest > 0) {
      Draw.text('BEST ' + Util.fmt(Game.save.endlessBest), x + 760, y + 86, { size: 26, weight: 900, fill: PAL.gold, align: 'left', outline: 5 });
    }

    const btnW = 300, btnX = x + w - btnW - 36;
    UI.button({
      id: 'ls:endless', x: btnX, y: y + 56, w: btnW, h: 60,
      label: unlocked ? 'ENTER THE HEDGE' : 'LOCKED', variant: unlocked ? 'primary' : 'dark',
      disabled: !unlocked, size: 21,
      onClick: () => Game.setScene('play', { levelId: 'endless', difficulty: Game.settings.difficulty }),
      tooltip: unlocked ? ['Waves never stop. Score is waves x100 + kills x5.'] : ['Earn 10 stars to unlock.']
    });
    ctx.restore();
  },

  fadeBlocked() {
    return !!Game.fade;
  }
};
