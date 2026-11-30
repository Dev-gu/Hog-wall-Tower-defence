'use strict';
/* HOGWALL — title screen: animated logo, marching pigs, main menu. */

const TitleScene = {
  enter() {
    this.t = 0;
    this.enterT = 0;
    this.selected = null;
    this.pigs = [];
    for (let i = 0; i < 6; i++) {
      // Start the queue on screen so the meadow is alive immediately.
      this.pigs.push({ x: 30 + i * 330 + FXRng() * 40, y: 0, phase: FXRng() * 10, size: 0.8 + FXRng() * 0.4 });
    }
    Audio.startMusic('title', { intensity: 0.1 });
  },

  update(dt) {
    this.t += dt;
    this.enterT = Math.min(1, this.enterT + dt * 0.9);
    for (let i = 0; i < this.pigs.length; i++) {
      const p = this.pigs[i];
      p.x += dt * 34 * (0.8 + p.size * 0.2);
      if (p.x > 2100) { p.x = -180 - FXRng() * 260; p.phase = FXRng() * 10; }
    }
    if (Input.actionPressed('confirm') && !UI.focusId) {
      this.startCampaign();
    }
    if (Input.keyPressed('KeyM')) Audio.play('click');
  },

  draw(ctx) {
    UI.begin();
    const t = this.t;
    this.drawBackdrop(ctx, t);

    // Logo
    const logoDrop = Util.ease.outBack(Util.clamp01(this.enterT * 1.2));
    const ly = -220 + logoDrop * 340;
    this.drawLogo(ctx, 600, ly + 60, t);

    // Menu panel
    const px = 120, pw = 430;
    const py = 380 + (1 - Util.clamp01(this.enterT * 1.4)) * 40;
    const endlessOpen = Game.levelUnlocked('endless');
    const items = [
      { label: 'CAMPAIGN', sub: '12 levels · 3 regions', action: () => this.startCampaign(), variant: 'primary' },
      { label: 'ENDLESS', sub: !endlessOpen ? 'Earn 10 stars to unlock' : (Game.save.endlessBest ? 'Best score ' + Game.save.endlessBest : 'How long can you hold?'), action: () => this.startEndless(), variant: 'wood', disabled: !endlessOpen },
      { label: 'CODEX', sub: 'Towers & Bramblekin', action: () => Game.setScene('codex'), variant: 'paper' },
      { label: 'SETTINGS', sub: 'Audio, controls, access', action: () => Game.setScene('settings'), variant: 'paper' },
      { label: 'CREDITS', sub: 'Who made this mess', action: () => Game.setScene('credits'), variant: 'ghost' }
    ];
    let y = py;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      UI.button({
        id: 'title:' + it.label, x: px, y: y, w: pw, h: 68, label: it.label, sub: it.sub,
        variant: it.variant, disabled: it.disabled, onClick: it.action, size: 30,
        tooltip: it.disabled ? ['Earn 10 stars in the campaign to unlock Endless mode.'] : null
      });
      y += 82;
    }

    // Footer
    Draw.text('A pig. A wall. A very rude forest.', 1920 / 2, 1032, {
      size: 22, weight: 700, fill: 'rgba(255,232,201,0.7)', outline: 4
    });
    Draw.text('v1.0  ·  everything drawn in code  ·  no assets, no excuses', 1920 / 2, 1062, {
      size: 16, weight: 600, fill: 'rgba(255,232,201,0.42)'
    });

    // Star total
    const total = Game.totalStars();
    if (total > 0) {
      Draw.starIcon(px + 30, py - 42, 16, PAL.gold);
      Draw.text(total + ' / 36 stars', px + 54, py - 42, { size: 22, weight: 800, fill: PAL.cream, align: 'left', outline: 5 });
    }

    UI.end();
  },

  drawBackdrop(ctx, t) {
    // Warm sky
    const g = ctx.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, '#3F5670');
    g.addColorStop(0.35, '#7E8199');
    g.addColorStop(0.58, '#E5B48F');
    g.addColorStop(0.75, '#F3C7A8');
    g.addColorStop(1, '#8A9C64');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 1080);

    // Sun
    ctx.save();
    ctx.globalAlpha = 0.75;
    const sg = ctx.createRadialGradient(1480, 300, 20, 1480, 300, 220);
    sg.addColorStop(0, 'rgba(255,232,201,0.95)');
    sg.addColorStop(0.4, 'rgba(255,200,90,0.35)');
    sg.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(1480, 300, 220, 0, TAU); ctx.fill();
    ctx.restore();
    Draw.circle(1480, 300, 62);
    ctx.fillStyle = '#FFE8C9';
    ctx.fill();

    // Clouds
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 520 + t * 13) % 2300) - 200;
      const cy = 150 + i * 70;
      this.cloud(ctx, cx, cy, 0.8 + i * 0.15, 0.35);
    }

    // Distant hills
    ctx.fillStyle = '#6C7D74';
    ctx.beginPath();
    ctx.moveTo(0, 700);
    ctx.quadraticCurveTo(300, 560, 700, 690);
    ctx.quadraticCurveTo(1100, 800, 1450, 640);
    ctx.quadraticCurveTo(1750, 520, 1920, 660);
    ctx.lineTo(1920, 1080);
    ctx.lineTo(0, 1080);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5E7666';
    ctx.beginPath();
    ctx.moveTo(0, 760);
    ctx.quadraticCurveTo(400, 660, 820, 760);
    ctx.quadraticCurveTo(1250, 860, 1620, 740);
    ctx.quadraticCurveTo(1800, 690, 1920, 730);
    ctx.lineTo(1920, 1080);
    ctx.lineTo(0, 1080);
    ctx.closePath();
    ctx.fill();

    // Bramble silhouette on the right
    ctx.save();
    ctx.fillStyle = '#2E2338';
    ctx.globalAlpha = 0.92;
    for (let i = 0; i < 9; i++) {
      const bx = 1560 + i * 44;
      const bh = 120 + ((i * 37) % 90);
      ctx.beginPath();
      ctx.moveTo(bx - 40, 800);
      ctx.quadraticCurveTo(bx - 6, 800 - bh * 0.6, bx, 800 - bh);
      ctx.quadraticCurveTo(bx + 8, 800 - bh * 0.5, bx + 40, 800);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - 6, 800 - bh * 0.5);
      ctx.lineTo(bx - 30, 800 - bh * 0.72);
      ctx.lineTo(bx - 2, 800 - bh * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ground
    ctx.fillStyle = '#7FA85C';
    ctx.beginPath();
    ctx.moveTo(0, 820);
    ctx.quadraticCurveTo(500, 790, 1000, 815);
    ctx.quadraticCurveTo(1500, 840, 1920, 805);
    ctx.lineTo(1920, 1080);
    ctx.lineTo(0, 1080);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6E9A52';
    ctx.beginPath();
    ctx.moveTo(0, 880);
    ctx.quadraticCurveTo(600, 850, 1100, 880);
    ctx.quadraticCurveTo(1550, 905, 1920, 875);
    ctx.lineTo(1920, 1080);
    ctx.lineTo(0, 1080);
    ctx.closePath();
    ctx.fill();

    // Fortress on the hill
    Art.fortress(ctx, 1450, 760, { hp: 1, t: t, hurt: 0 });

    // Marching pigs along a curved path
    for (let i = 0; i < this.pigs.length; i++) {
      const p = this.pigs[i];
      const bob = Math.abs(Math.sin(t * 5 + p.phase)) * 6;
      const sy = 900 + Math.sin(p.x * 0.004 + p.phase) * 14;
      ctx.save();
      ctx.globalAlpha = 0.95;
      Draw.shadowEllipse(p.x, sy + 12, 26 * p.size, 9 * p.size, 0.55);
      Art.pig(ctx, p.x, sy - bob, {
        scale: p.size, body: PAL.pork, accent: PAL.cream, tier: 1,
        breathe: 1, lookX: 0.7, lookY: 0, blink: Math.sin(t * 2 + p.phase) > 0.97
      });
      // pitchfork
      ctx.strokeStyle = PAL.mudDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x + 24 * p.size, sy - 4); ctx.lineTo(p.x + 36 * p.size, sy - 62 * p.size);
      ctx.stroke();
      ctx.strokeStyle = PAL.stone;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + 30 * p.size, sy - 56 * p.size);
      ctx.lineTo(p.x + 40 * p.size, sy - 66 * p.size);
      ctx.moveTo(p.x + 36 * p.size, sy - 62 * p.size);
      ctx.lineTo(p.x + 30 * p.size, sy - 70 * p.size);
      ctx.stroke();
      ctx.restore();
    }

    // Vignette
    const vg = ctx.createRadialGradient(960, 520, 340, 960, 540, 1150);
    vg.addColorStop(0, 'rgba(20,14,22,0)');
    vg.addColorStop(1, 'rgba(20,14,22,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 1920, 1080);
  },

  cloud(ctx, x, y, scale, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#FFF6E9';
    ctx.beginPath();
    ctx.ellipse(x, y, 90 * scale, 34 * scale, 0, 0, TAU);
    ctx.ellipse(x - 55 * scale, y + 8 * scale, 55 * scale, 24 * scale, 0, 0, TAU);
    ctx.ellipse(x + 62 * scale, y + 6 * scale, 48 * scale, 22 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  },

  drawLogo(ctx, cx, cy, t) {
    const bob = Math.sin(t * 1.5) * 5;
    // Shield
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.save();
    ctx.shadowColor = 'rgba(20,14,22,0.5)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 14;
    ctx.beginPath();
    ctx.moveTo(-168, -150);
    ctx.lineTo(168, -150);
    ctx.quadraticCurveTo(168, 40, 0, 128);
    ctx.quadraticCurveTo(-168, 40, -168, -150);
    ctx.closePath();
    ctx.fillStyle = '#B5703F';
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-152, -136);
    ctx.lineTo(152, -136);
    ctx.quadraticCurveTo(152, 34, 0, 112);
    ctx.quadraticCurveTo(-152, 34, -152, -136);
    ctx.closePath();
    ctx.fillStyle = '#8E5B3C';
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-152, -136);
    ctx.lineTo(152, -136);
    ctx.quadraticCurveTo(152, 34, 0, 112);
    ctx.quadraticCurveTo(-152, 34, -152, -136);
    ctx.closePath();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Snout emblem
    ctx.beginPath();
    ctx.ellipse(0, -34, 92, 70, 0, 0, TAU);
    ctx.fillStyle = PAL.pork;
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -6, 46, 34, 0, 0, TAU);
    ctx.fillStyle = PAL.porkDeep;
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = PAL.ink;
    ctx.beginPath();
    ctx.ellipse(-15, -6, 7, 11, -0.1, 0, TAU);
    ctx.ellipse(15, -6, 7, 11, 0.1, 0, TAU);
    ctx.fill();
    // Ears
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.moveTo(s * 56, -92);
      ctx.quadraticCurveTo(s * 92, -138, s * 110, -104);
      ctx.quadraticCurveTo(s * 92, -70, s * 68, -78);
      ctx.closePath();
      ctx.fillStyle = PAL.porkDeep;
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    // Eyes
    ctx.save();
    ctx.translate(0, -34);
    Art.eye(ctx, -30, 0, 12, PAL.ink, 0.2, 0.1, Math.sin(t * 1.8) > 0.97);
    Art.eye(ctx, 30, 0, 12, PAL.ink, 0.2, 0.1, Math.sin(t * 1.8) > 0.97);
    ctx.restore();
    // Inner shield trim instead of a strap across the face
    ctx.beginPath();
    ctx.moveTo(-138, -122);
    ctx.lineTo(138, -122);
    ctx.quadraticCurveTo(138, 26, 0, 98);
    ctx.quadraticCurveTo(-138, 26, -138, -122);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,200,90,0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Wordmark
    const word = 'HOGWALL';
    const size = 112;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 ' + size + 'px ' + FONT_STACK;
    const w = ctx.measureText(word).width;
    const wx = cx + 168 + 30 + w / 2;
    const wy = cy - 34;
    ctx.lineJoin = 'round';
    // Extrusion
    for (let i = 8; i > 0; i--) {
      ctx.fillStyle = Util.shade('#7A4A2A', -0.02 * i);
      ctx.fillText(word, wx + 2, wy + i * 2.2);
    }
    // Outline
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 18;
    ctx.strokeText(word, wx, wy);
    // Fill
    const tg = ctx.createLinearGradient(wx, wy - 60, wx, wy + 40);
    tg.addColorStop(0, '#FFF0C6');
    tg.addColorStop(0.5, PAL.straw);
    tg.addColorStop(1, '#D9942A');
    ctx.fillStyle = tg;
    ctx.fillText(word, wx, wy);
    ctx.restore();

    // Subtitle ribbon
    ctx.save();
    ctx.translate(cx + 168 + 30 + w / 2, cy + 44);
    ctx.rotate(-0.015);
    Draw.roundRect(-186, -22, 372, 48, 10);
    ctx.fillStyle = '#3B2A34';
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 4;
    ctx.stroke();
    Draw.text('HOLD THE HOLLOW', 0, 0, {
      size: 26, weight: 900, fill: PAL.cream, letterSpacing: 4
    });
    ctx.restore();
  },

  startCampaign() {
    Audio.play('click');
    Game.setScene('levels');
  },

  startEndless() {
    if (!Game.levelUnlocked('endless')) { Audio.play('error'); return; }
    Audio.play('click');
    Game.setScene('play', { levelId: 'endless', difficulty: Game.settings.difficulty });
  },

  exit() {}
};
