'use strict';
/* HOGWALL — settings panel, codex, credits. */

const SettingsUI = {
  confirmReset: false,
  rebinding: null,

  draw(ctx, opts) {
    opts = opts || {};
    const w = 1160, h = 820;
    const x = (1920 - w) / 2, y = 130;
    Draw.panel(x, y, w, h, { fill: '#2C2029', strokeColor: PAL.cream, lw: 3, r: 28 });
    Draw.text('SETTINGS', x + 44, y + 52, {
      size: 40, weight: 900, fill: PAL.cream, align: 'left', outline: 8, letterSpacing: 2
    });
    Draw.text('Tune the pigs to your liking', x + 46, y + 86, {
      size: 15, weight: 600, fill: 'rgba(255,232,201,0.5)', align: 'left'
    });

    // Close
    const xb = { x: x + w - 74, y: y + 30, w: 44, h: 44 };
    UI.button({
      id: 'settings:close', x: xb.x, y: xb.y, w: xb.w, h: xb.h, label: '✕',
      variant: 'ghost', size: 22, onClick: () => { SettingsUI.confirmReset = false; opts.onClose(); }
    });

    const S = Game.settings;
    const lx = x + 44, lw = 500;
    const rx = x + 590, rw = 526;
    let ly = y + 180;

    // ---------------- Audio ----------------
    this.section(ctx, 'AUDIO', lx, ly - 80);
    const audios = [
      ['Master volume', 'master'],
      ['Music volume', 'music'],
      ['Effects volume', 'sfx']
    ];
    for (let i = 0; i < audios.length; i++) {
      UI.slider({
        id: 'set:' + audios[i][1], x: lx, y: ly, w: lw, h: 40,
        label: audios[i][0], value: S[audios[i][1]], min: 0, max: 1, step: 0.05,
        onChange: (v) => {
          S[audios[i][1]] = v;
          Audio.setVolumes(S);
          Game.saveGame();
        },
        format: (v) => Math.round(v * 100) + '%'
      });
      ly += 62;
    }

    // ---------------- Display ----------------
    ly += 28;
    this.section(ctx, 'DISPLAY & ACCESSIBILITY', lx, ly - 30);
    const toggles = [
      ['Screen shake', 'shake', 'Camera shake on big impacts.'],
      ['Reduce effects', 'reduceFX', 'Tones down particles, shake and hit-stop.'],
      ['Damage numbers', 'damageNumbers', 'Floating numbers over struck enemies.'],
      ['Colourblind mode', 'colorblind', 'Adds shape badges for flying, armoured, healing, fast and boss enemies.']
    ];
    for (let i = 0; i < toggles.length; i++) {
      const key = toggles[i][1];
      Draw.text(toggles[i][0], lx, ly + 18, { size: 19, weight: 700, fill: PAL.cream, align: 'left' });
      UI.toggle({
        id: 'set:tg:' + key, x: lx + lw - 86, y: ly, w: 86, h: 38, value: S[key],
        onChange: (v) => { S[key] = v; Game.saveGame(); Audio.play(v ? 'click' : 'back'); },
        tooltip: [toggles[i][2]]
      });
      ly += 48;
    }

    // Interface scale
    Draw.text('Interface scale', lx, ly + 20, { size: 19, weight: 700, fill: PAL.cream, align: 'left' });
    const scales = [0.9, 1, 1.15];
    for (let i = 0; i < scales.length; i++) {
      UI.button({
        id: 'set:scale:' + scales[i], x: lx + lw - 260 + i * 88, y: ly, w: 80, h: 38,
        label: Math.round(scales[i] * 100) + '%', variant: S.uiScale === scales[i] ? 'primary' : 'dark', size: 15,
        onClick: () => { S.uiScale = scales[i]; Game.saveGame(); }
      });
    }
    ly += 56;

    // Fullscreen
    Draw.text('Fullscreen', lx, ly + 18, { size: 19, weight: 700, fill: PAL.cream, align: 'left' });
    UI.toggle({
      id: 'set:fullscreen', x: lx + lw - 86, y: ly, w: 86, h: 38, value: !!document.fullscreenElement,
      onChange: (v) => {
        try {
          if (v && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
          else if (!v && document.exitFullscreen) document.exitFullscreen();
        } catch (e) { /* ignore */ }
      },
      tooltip: ['F11 also works in most browsers.']
    });
    ly += 58;

    // ---------------- Controls ----------------
    this.section(ctx, 'CONTROLS', rx, y + 108);
    const actions = [
      ['pause', 'Pause / back'], ['wave', 'Call wave'], ['speed', 'Toggle speed'],
      ['ability1', 'War Squeal'], ['ability2', 'Mud Slide'],
      ['left', 'Menu left'], ['right', 'Menu right'], ['up', 'Menu up'], ['down', 'Menu down'],
      ['restart', 'Restart level']
    ];
    let cy = y + 130;
    for (let i = 0; i < actions.length; i++) {
      const key = actions[i][0];
      Draw.text(actions[i][1], rx, cy + 16, { size: 17, weight: 700, fill: 'rgba(255,232,201,0.78)', align: 'left' });
      const current = Input.binds[key] && Input.binds[key][0];
      const isRebinding = this.rebinding === key;
      UI.button({
        id: 'set:bind:' + key, x: rx + rw - 132, y: cy, w: 132, h: 34,
        label: isRebinding ? 'PRESS A KEY' : Input.codeLabel(current),
        variant: isRebinding ? 'primary' : 'dark', size: 13,
        onClick: () => {
          this.rebinding = key;
          Input.startRebind(key, () => {
            this.rebinding = null;
            Game.saveGame();
            Audio.play('click');
          });
        },
        tooltip: isRebinding ? ['Press any key, or Esc to cancel.'] : ['Click to rebind.']
      });
      cy += 42;
    }
    if (Input.rebindingAction) {
      Draw.text('Listening for a key…', rx, cy + 8, { size: 14, weight: 800, fill: PAL.gold, align: 'left' });
    }

    // Reset progress
    const resY = y + h - 124;
    ctx.strokeStyle = 'rgba(255,232,201,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, resY - 22); ctx.lineTo(x + w - 44, resY - 22);
    ctx.stroke();
    Draw.text('Progress', lx, resY + 14, { size: 18, weight: 800, fill: PAL.cream, align: 'left' });
    Draw.text('Stars ' + Game.totalStars() + ' / 36  ·  best endless ' + Util.fmt(Game.save.endlessBest), lx, resY + 42, {
      size: 14, weight: 600, fill: 'rgba(255,232,201,0.5)', align: 'left'
    });
    if (this.confirmReset) {
      UI.button({
        id: 'set:resetYes', x: rx + rw - 300, y: resY, w: 140, h: 44,
        label: 'DELETE IT', variant: 'danger', size: 15,
        onClick: () => {
          Game.resetProgress();
          this.confirmReset = false;
          Audio.play('upgrade');
        }
      });
      UI.button({
        id: 'set:resetNo', x: rx + rw - 148, y: resY, w: 148, h: 44,
        label: 'KEEP MY PIGS', variant: 'paper', size: 13,
        onClick: () => { this.confirmReset = false; }
      });
      Draw.text('This wipes all stars and unlocks. Are you sure?', rx + rw - 300, resY - 20, {
        size: 13, weight: 700, fill: PAL.danger, align: 'left'
      });
    } else {
      UI.button({
        id: 'set:reset', x: rx + rw - 290, y: resY, w: 290, h: 44,
        label: 'RESET PROGRESS', variant: 'ghost', size: 15,
        onClick: () => { this.confirmReset = true; Audio.play('back'); }
      });
    }

    // Footer
    Draw.text('Changes save automatically.', x + w / 2, y + h - 22, {
      size: 13, weight: 600, fill: 'rgba(255,232,201,0.35)'
    });
  },

  section(ctx, label, x, y) {
    Draw.text(label, x, y, {
      size: 13, weight: 900, fill: PAL.straw, align: 'left', letterSpacing: 2
    });
    ctx.strokeStyle = 'rgba(255,200,90,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x + (label.length > 12 ? 500 : 260), y + 12);
    ctx.stroke();
  }
};

const SettingsScene = {
  enter() {
    this.t = 0;
    SettingsUI.confirmReset = false;
    Audio.startMusic('menu', { intensity: 0.1 });
    UI.focusId = null;
  },
  update(dt) {
    this.t += dt;
    if (Input.actionPressed('back')) Game.setScene('title');
  },
  draw(ctx) {
    UI.begin();
    const g = ctx.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, '#2C3746');
    g.addColorStop(0.5, '#4B4B57');
    g.addColorStop(1, '#2A2329');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.save();
    ctx.globalAlpha = 0.1;
    for (let i = 0; i < 7; i++) {
      Art.prop(ctx, i % 2 ? 'tree' : 'bush', 120 + i * 280, 1040 + Math.sin(i) * 20, 1.4, 1, i, this.t);
    }
    ctx.restore();
    SettingsUI.draw(ctx, { onClose: () => Game.setScene('title') });
    UI.end();
  }
};

const CodexScene = {
  enter() {
    this.t = 0;
    this.tab = 'towers';
    this.selTower = 'sling';
    this.selEnemy = 'sprout';
    this.scroll = 0;
    Audio.startMusic('menu', { intensity: 0.08 });
    UI.focusId = null;
  },
  update(dt) {
    this.t += dt;
    if (Input.actionPressed('back')) Game.setScene('title');
    if (Input.keyPressed('Tab')) {
      this.tab = this.tab === 'towers' ? 'enemies' : 'towers';
      Audio.play('click');
    }
    if (Input.mouse.wheel) {
      this.scroll = Util.clamp(this.scroll + Input.mouse.wheel * 40, 0, 260);
    }
  },
  draw(ctx) {
    UI.begin();
    const g = ctx.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, '#26313E');
    g.addColorStop(0.5, '#403B48');
    g.addColorStop(1, '#251F26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 1080);

    Draw.text('CODEX', 60, 84, { size: 50, weight: 900, fill: PAL.cream, align: 'left', outline: 9, letterSpacing: 2 });
    Draw.text('Everything that squeals, stabs or soaks up bolts.', 62, 126, {
      size: 17, weight: 600, fill: 'rgba(255,232,201,0.55)', align: 'left'
    });

    UI.button({
      id: 'codex:back', x: 1690, y: 54, w: 170, h: 56, label: 'BACK', variant: 'ghost', size: 20,
      onClick: () => Game.setScene('title')
    });

    const tabs = [['towers', 'PIG GARRISON'], ['enemies', 'BRAMBLEKIN']];
    for (let i = 0; i < tabs.length; i++) {
      UI.button({
        id: 'codex:tab:' + tabs[i][0], x: 60 + i * 260, y: 168, w: 240, h: 52,
        label: tabs[i][1], variant: this.tab === tabs[i][0] ? 'primary' : 'dark', size: 18,
        onClick: () => { this.tab = tabs[i][0]; this.scroll = 0; }
      });
    }

    const px = 60, py = 240, pw = 1800, ph = 780;
    Draw.panel(px, py, pw, ph, { fill: 'rgba(30,21,27,0.9)', strokeColor: 'rgba(255,232,201,0.18)', lw: 2.5, r: 24 });

    if (this.tab === 'towers') this.drawTowers(ctx, px, py, pw, ph);
    else this.drawEnemies(ctx, px, py, pw, ph);

    UI.end();
  },

  drawTowers(ctx, px, py, pw, ph) {
    const listW = 420;
    const listX = px + 24, listY = py + 24;
    for (let i = 0; i < TOWER_ORDER.length; i++) {
      const type = TOWER_ORDER[i];
      const def = TOWERS[type];
      const r = { x: listX, y: listY + i * 104, w: listW, h: 92 };
      const active = this.selTower === type;
      const st = UI.tapTarget('codex:t:' + type, r.x, r.y, r.w, r.h, () => { this.selTower = type; });
      Draw.roundRect(r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = active ? 'rgba(255,200,90,0.16)' : (st.hover ? 'rgba(255,246,233,0.08)' : 'rgba(255,246,233,0.03)');
      ctx.fill();
      ctx.strokeStyle = active ? PAL.gold : 'rgba(255,232,201,0.12)';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.stroke();
      Art.towerIcon(ctx, type, r.x + 50, r.y + r.h / 2, 32, this.t);
      Draw.text(def.name, r.x + 96, r.y + 30, { size: 22, weight: 900, fill: PAL.cream, align: 'left' });
      Draw.text(def.role, r.x + 96, r.y + 56, { size: 15, weight: 600, fill: 'rgba(255,232,201,0.55)', align: 'left' });
      Draw.text('KEY ' + def.hotkey, r.x + r.w - 18, r.y + 24, {
        size: 12, weight: 900, fill: 'rgba(255,232,201,0.4)', align: 'right'
      });
    }

    const def = TOWERS[this.selTower];
    const dx = px + listW + 70, dw = pw - listW - 100;
    const dy = py + 30;
    Draw.text(def.name, dx, dy + 18, { size: 38, weight: 900, fill: PAL.cream, align: 'left', outline: 7 });
    Draw.text(def.role + '  ·  ' + def.tips.length + ' field notes', dx, dy + 54, {
      size: 15, weight: 700, fill: PAL.gold, align: 'left'
    });
    Draw.text(def.blurb, dx, dy + 92, {
      size: 18, weight: 600, fill: 'rgba(255,232,201,0.75)', align: 'left', maxWidth: dw, lineHeight: 25
    });

    // Tier table
    const tx = dx, ty = dy + 150;
    const cols = ['TIER', 'UPGRADE', 'DMG', 'RATE', 'RANGE', 'COST'];
    const colW = [80, 280, 80, 80, 90, 100];
    let cx = tx;
    for (let i = 0; i < cols.length; i++) {
      Draw.text(cols[i], cx, ty, { size: 12, weight: 900, fill: 'rgba(255,232,201,0.45)', align: 'left', letterSpacing: 1 });
      cx += colW[i];
    }
    ctx.strokeStyle = 'rgba(255,232,201,0.15)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tx, ty + 16); ctx.lineTo(tx + dw, ty + 16); ctx.stroke();

    for (let i = 0; i < def.tiers.length; i++) {
      const t = def.tiers[i];
      const ry = ty + 44 + i * 42;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,246,233,0.03)';
        ctx.fillRect(tx - 8, ry - 20, dw + 16, 38);
      }
      cx = tx;
      Draw.text(String(i + 1), cx, ry, { size: 16, weight: 900, fill: PAL.gold, align: 'left' }); cx += colW[0];
      Draw.text(t.name, cx, ry, { size: 17, weight: 800, fill: PAL.cream, align: 'left' }); cx += colW[1];
      Draw.text(def.attack === 'aura' ? '—' : String(t.dmg || 0), cx, ry, { size: 16, weight: 700, fill: PAL.cream, align: 'left' }); cx += colW[2];
      Draw.text(def.attack === 'aura' ? '—' : (t.rate || 0).toFixed(2), cx, ry, { size: 16, weight: 700, fill: PAL.cream, align: 'left' }); cx += colW[3];
      Draw.text(String(Math.round(t.range)), cx, ry, { size: 16, weight: 700, fill: PAL.cream, align: 'left' }); cx += colW[4];
      Draw.text(t.cost ? String(t.cost) : 'base ' + t.cost, cx, ry, { size: 16, weight: 700, fill: PAL.gold, align: 'left' });
    }

    // Notes
    let ny = ty + 240;
    Draw.text('FIELD NOTES', tx, ny, { size: 13, weight: 900, fill: PAL.straw, align: 'left', letterSpacing: 1.5 });
    ny += 28;
    for (let i = 0; i < def.tips.length; i++) {
      Draw.text('•  ' + def.tips[i], tx, ny, {
        size: 17, weight: 600, fill: 'rgba(255,232,201,0.75)', align: 'left', maxWidth: dw - 10
      });
      ny += 30;
    }

    // DPS summary
    const dps = towerDps(this.selTower, 3);
    if (dps > 0) {
      Draw.roundRect(tx, py + ph - 104, dw, 70, 14);
      ctx.fillStyle = 'rgba(255,200,90,0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,200,90,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      Draw.text('Fully upgraded output', tx + 24, py + ph - 80, { size: 15, weight: 700, fill: 'rgba(255,232,201,0.6)', align: 'left' });
      Draw.text(Math.round(dps) + ' DPS', tx + 24, py + ph - 54, { size: 28, weight: 900, fill: PAL.gold, align: 'left' });
      Draw.text('before Bell Boar buffs and armour', tx + dw - 24, py + ph - 62, {
        size: 13, weight: 600, fill: 'rgba(255,232,201,0.4)', align: 'right'
      });
    }
  },

  drawEnemies(ctx, px, py, pw, ph) {
    const listW = 720;
    const listX = px + 24, listY = py + 24;
    const cols = 2;
    const itemW = 336, itemH = 84;
    for (let i = 0; i < ENEMY_ORDER.length; i++) {
      const type = ENEMY_ORDER[i];
      const def = ENEMIES[type];
      const c = i % cols, row = Math.floor(i / cols);
      const r = { x: listX + c * (itemW + 14), y: listY + row * (itemH + 8), w: itemW, h: itemH };
      const active = this.selEnemy === type;
      const st = UI.tapTarget('codex:e:' + type, r.x, r.y, r.w, r.h, () => { this.selEnemy = type; });
      Draw.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = active ? 'rgba(226,88,78,0.16)' : (st.hover ? 'rgba(255,246,233,0.07)' : 'rgba(255,246,233,0.02)');
      ctx.fill();
      ctx.strokeStyle = active ? PAL.danger : 'rgba(255,232,201,0.1)';
      ctx.lineWidth = active ? 2.5 : 1.4;
      ctx.stroke();
      Art.enemyIcon(ctx, type, r.x + 40, r.y + r.h / 2, 26);
      Draw.text(def.name, r.x + 76, r.y + 28, {
        size: 17, weight: 900, fill: PAL.cream, align: 'left', maxWidth: itemW - 90
      });
      Draw.text(def.role + (def.boss ? ' · BOSS' : ''), r.x + 76, r.y + 54, {
        size: 12, weight: 700, fill: def.boss ? PAL.danger : 'rgba(255,232,201,0.5)', align: 'left'
      });
    }

    const def = ENEMIES[this.selEnemy];
    const dx = px + listW + 70, dw = pw - listW - 100;
    let dy = py + 40;
    Art.enemyIcon(ctx, this.selEnemy, dx + 54, dy + 50, 48);
    Draw.text(def.name, dx + 120, dy + 30, {
      size: 34, weight: 900, fill: PAL.cream, align: 'left', maxWidth: dw - 130
    });
    Draw.text(def.role.toUpperCase() + (def.tags.length ? '  ·  ' + def.tags.join(', ').toUpperCase() : ''), dx + 120, dy + 66, {
      size: 13, weight: 800, fill: PAL.danger, align: 'left', letterSpacing: 1
    });
    dy += 120;
    Draw.text(def.desc, dx, dy, {
      size: 18, weight: 600, fill: 'rgba(255,232,201,0.78)', align: 'left', maxWidth: dw, lineHeight: 26
    });
    dy += 70;

    const stats = [
      ['Health', String(def.hp)],
      ['Speed', String(def.speed)],
      ['Armour', String(def.armor)],
      ['Bounty', def.gold + 'g'],
      ['Gate damage', String(def.leak)]
    ];
    for (let i = 0; i < stats.length; i++) {
      Draw.text(stats[i][0], dx, dy + i * 32, { size: 16, weight: 700, fill: 'rgba(255,232,201,0.55)', align: 'left' });
      Draw.text(stats[i][1], dx + 220, dy + i * 32, { size: 18, weight: 900, fill: PAL.cream, align: 'left' });
    }
    dy += stats.length * 32 + 12;

    Draw.roundRect(dx, dy, dw, 86, 14);
    ctx.fillStyle = 'rgba(155,224,126,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(155,224,126,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    Draw.text('COUNTER', dx + 20, dy + 26, { size: 12, weight: 900, fill: PAL.heal, align: 'left', letterSpacing: 1.5 });
    Draw.text(def.counter, dx + 20, dy + 54, {
      size: 16, weight: 600, fill: 'rgba(255,232,201,0.8)', align: 'left', maxWidth: dw - 40
    });

    if (def.boss) {
      Draw.text('BOSS — reduced stun duration, large health pool.', dx, dy + 120, {
        size: 14, weight: 800, fill: PAL.danger, align: 'left'
      });
    }
    if (def.air) {
      Draw.text('FLYING — Mud Mortars cannot hit it.', dx, dy + 148, {
        size: 14, weight: 800, fill: PAL.frost, align: 'left'
      });
    }
  }
};

const CreditsScene = {
  enter() {
    this.t = 0;
    Audio.startMusic('title', { intensity: 0.15 });
    UI.focusId = null;
  },
  update(dt) {
    this.t += dt;
    if (Input.actionPressed('back') || Input.mouse.pressed && !UI.hot) Game.setScene('title');
  },
  draw(ctx) {
    UI.begin();
    const g = ctx.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, '#2B3A4A');
    g.addColorStop(0.5, '#4A4552');
    g.addColorStop(1, '#241E25');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 1080);

    // Marching pigs
    for (let i = 0; i < 4; i++) {
      const x = ((this.t * 40 + i * 260) % 2300) - 200;
      const y = 1010 + Math.sin(i * 2) * 8;
      Art.pig(ctx, x, y, {
        scale: 0.9, body: PAL.pork, accent: PAL.straw, tier: 1, breathe: 1,
        lookX: 0.5, blink: Math.sin(this.t * 2 + i) > 0.97
      });
    }

    const w = 900, h = 640, x = (1920 - w) / 2, y = 150;
    Draw.panel(x, y, w, h, { fill: '#2C2029', strokeColor: PAL.cream, lw: 3, r: 26 });
    Draw.text('HOGWALL', 960, y + 78, { size: 58, weight: 900, fill: PAL.gold, outline: 10, letterSpacing: 4 });
    Draw.text('HOLD THE HOLLOW', 960, y + 122, { size: 17, weight: 900, fill: PAL.cream, letterSpacing: 5 });

    const lines = [
      ['Design & code', 'Buffy, for Aiden'],
      ['Art', 'Every pig, thorn and truffle drawn with canvas paths'],
      ['Sound', 'Synthesized live with the Web Audio API'],
      ['Engine', 'Custom fixed-timestep loop, pooled entities, no libraries'],
      ['Built with', 'Freebuff'],
      ['Special thanks', 'To pigs everywhere, and to the hedge that lost']
    ];
    let ly = y + 190;
    for (let i = 0; i < lines.length; i++) {
      Draw.text(lines[i][0].toUpperCase(), 960, ly, {
        size: 12, weight: 900, fill: 'rgba(255,232,201,0.4)', align: 'center', letterSpacing: 1.5
      });
      Draw.text(lines[i][1], 960, ly + 24, {
        size: 19, weight: 700, fill: PAL.cream, align: 'center', maxWidth: w - 120
      });
      ly += 66;
    }
    Draw.text('No image files. No audio files. No excuses.', 960, y + h - 78, {
      size: 15, weight: 600, fill: 'rgba(255,232,201,0.4)'
    });
    UI.button({
      id: 'credits:back', x: 960 - 120, y: y + h - 58, w: 240, h: 50,
      label: 'BACK', variant: 'ghost', size: 19,
      onClick: () => Game.setScene('title')
    });
    UI.end();
  }
};
