'use strict';
/* HOGWALL — boot, save data, scene manager, main loop, debug overlay. */

const SAVE_KEY = 'hogwall.save.v1';
const SAVE_VERSION = 1;

function defaultSettings() {
  return {
    master: 0.75,
    music: 0.3,
    sfx: 0.72,
    shake: true,
    reduceFX: false,
    colorblind: false,
    damageNumbers: true,
    uiScale: 1,
    difficulty: 'hogmarshal'
  };
}

function defaultSave() {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    progress: {},
    endlessBest: 0,
    seenHints: false,
    runs: 0
  };
}

const Game = {
  scene: null,
  sceneName: '',
  scenes: {},
  time: 0,
  fps: 60,
  frameMs: 16,
  trauma: 0,
  hitStop: 0,
  save: null,
  settings: null,
  fade: null,
  pendingScene: null,
  debug: false,
  booted: false,
  fatal: false,
  _fatalShown: false,
  lastError: null,
  _fpsAcc: 0,
  _fpsFrames: 0,
  _lastTime: 0,
  _debugError: null,

  boot() {
    if (this.booted) return;
    this.booted = true;
    const canvas = document.getElementById('stage');
    if (!View.init(canvas)) {
      this.showFatal(new Error('Could not create a 2D graphics context.'));
      return;
    }
    Draw.setContext(View.ctx);
    Input.init(canvas);
    Particles.init();
    Projectiles.init();
    this.load();

    this.scenes = {
      title: TitleScene,
      levels: LevelSelectScene,
      play: PlayScene,
      codex: CodexScene,
      settings: SettingsScene,
      credits: CreditsScene
    };

    window.addEventListener('error', (e) => {
      this.lastError = { message: e.message, source: e.filename, line: e.lineno };
      if (window.__qa) window.__qa.errors.push(this.lastError);
      this._debugError = e.message;
    });
    window.addEventListener('unhandledrejection', (e) => {
      this.lastError = { message: String(e.reason) };
      if (window.__qa) window.__qa.errors.push(this.lastError);
      this._debugError = String(e.reason);
    });

    try { this.setScene('title', {}, true); }
    catch (e) { this.showFatal(e); return; }
    Audio.setVolumes(this.settings);
    const boot = document.getElementById('boot-msg');
    if (boot) boot.classList.add('hidden');
    setTimeout(() => { if (boot && boot.parentNode) boot.classList.remove(); }, 600);
    this._lastTime = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  },

  /* ---------------------------- save data ---------------------------- */
  load() {
    let raw = null;
    try { raw = window.localStorage.getItem(SAVE_KEY); } catch (e) { raw = null; }
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
    if (!data || typeof data !== 'object' || data.version !== SAVE_VERSION) data = defaultSave();
    if (!data.settings || typeof data.settings !== 'object') data.settings = defaultSettings();
    const def = defaultSettings();
    for (const k in def) {
      if (data.settings[k] == null || typeof data.settings[k] !== typeof def[k]) data.settings[k] = def[k];
    }
    data.settings.master = Util.clamp01(data.settings.master);
    data.settings.music = Util.clamp01(data.settings.music);
    data.settings.sfx = Util.clamp01(data.settings.sfx);
    if (['piglet', 'hogmarshal', 'boar'].indexOf(data.settings.difficulty) < 0) data.settings.difficulty = 'hogmarshal';
    if ([0.9, 1, 1.15].indexOf(Number(data.settings.uiScale)) < 0) data.settings.uiScale = 1;
    if (!data.progress || typeof data.progress !== 'object') data.progress = {};
    for (const id in data.progress) {
      const p = data.progress[id];
      if (!p || typeof p !== 'object') { delete data.progress[id]; continue; }
      p.stars = Util.clamp(Math.round(p.stars) || 0, 0, 3);
      p.best = Math.max(0, Math.round(p.best) || 0);
      p.cleared = !!p.cleared;
    }
    data.endlessBest = Math.max(0, Math.round(data.endlessBest) || 0);
    this.save = data;
    this.settings = data.settings;
  },

  saveGame() {
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { /* storage unavailable */ }
  },

  resetProgress() {
    this.save.progress = {};
    this.save.endlessBest = 0;
    this.save.seenHints = false;
    this.saveGame();
  },

  totalStars() {
    let n = 0;
    for (const id in this.save.progress) n += this.save.progress[id].stars || 0;
    return n;
  },

  levelProgress(id) {
    return this.save.progress[id] || { stars: 0, best: 0, cleared: false };
  },

  levelUnlocked(id) {
    if (id === 'endless') return this.totalStars() >= 10;
    const idx = levelIndexById(id);
    if (idx < 0) return false;
    if (idx === 0) return true;
    const prev = Levels[idx - 1];
    if (!this.levelProgress(prev.id).cleared) return false;
    const region = Levels[idx].region;
    return this.totalStars() >= REGION_STAR_GATES[region];
  },

  regionUnlocked(region) {
    return this.totalStars() >= REGION_STAR_GATES[region];
  },

  recordMatch(match) {
    this.save.runs = (this.save.runs || 0) + 1;
    if (match.level.endless) {
      if (match.score > this.save.endlessBest) this.save.endlessBest = match.score;
    } else if (match.won) {
      const prev = this.levelProgress(match.level.id);
      this.save.progress[match.level.id] = {
        stars: Math.max(prev.stars, match.stars),
        best: Math.max(prev.best, match.score),
        cleared: true,
        difficulty: match.diffKey
      };
    }
    this.saveGame();
  },

  /* ---------------------------- scene mgmt ---------------------------- */
  setScene(name, opts, instant) {
    if (instant) { this.activateScene(name, opts); return; }
    if (this.fade) return;
    this.pendingScene = { name: name, opts: opts || {} };
    this.fade = { phase: 'out', t: 0, dur: 0.2 };
    Audio.play('back');
  },

  activateScene(name, opts) {
    const next = this.scenes[name];
    if (!next) return;
    try {
      if (this.scene && this.scene.exit) this.scene.exit();
      this.scene = next;
      this.sceneName = name;
      this.pendingScene = null;
      if (next.enter) next.enter(opts || {});
    } catch (e) {
      this.showFatal(e);
      return;
    }
    document.body.classList.toggle('in-game', name === 'play');
    if (View.canvas) View.canvas.className = name === 'play' ? 'playing' : '';
  },

  update(dt) {
    this.time += dt;
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 1.7);
    if (this.hitStop > 0) this.hitStop = Math.max(0, this.hitStop - dt);
    if (this.fade) {
      this.fade.t += dt;
      if (this.fade.phase === 'out' && this.fade.t >= this.fade.dur) {
        const p = this.pendingScene;
        if (p) this.activateScene(p.name, p.opts);
        this.fade = { phase: 'in', t: 0, dur: 0.26 };
      } else if (this.fade.phase === 'in' && this.fade.t >= this.fade.dur) {
        this.fade = null;
      }
    }
    if (this.scene && this.scene.update) this.scene.update(dt);
    Audio.update(dt);
  },

  draw() {
    View.begin();
    const ctx = View.ctx;
    if (this.scene && this.scene.draw) this.scene.draw(ctx);
    if (this.fade) {
      let a = 0;
      if (this.fade.phase === 'out') a = Util.clamp01(this.fade.t / this.fade.dur);
      else a = 1 - Util.clamp01(this.fade.t / this.fade.dur);
      ctx.fillStyle = Util.rgba('#1B1318', a);
      ctx.fillRect(0, 0, 1920, 1080);
    }
    if (this.debug) this.drawDebug(ctx);
    this.syncCursor();
  },

  syncCursor() {
    if (!View.canvas) return;
    let cursor = 'default';
    if (this.sceneName === 'play' && this.scene && this.scene.wantsCrosshair && this.scene.wantsCrosshair()) cursor = 'crosshair';
    else if (UI.hot) cursor = 'pointer';
    if (View.canvas.style.cursor !== cursor) View.canvas.style.cursor = cursor;
  },

  frame(now) {
    if (this.fatal) return;
    try {
      const dtRaw = (now - this._lastTime) / 1000;
      this._lastTime = now;
      const dt = Math.min(0.1, Math.max(0, dtRaw));
      this.frameMs = Util.lerp(this.frameMs, dtRaw * 1000, 0.08);
      this._fpsAcc += dtRaw;
      this._fpsFrames++;
      if (this._fpsAcc >= 0.4) {
        this.fps = this._fpsFrames / this._fpsAcc;
        this._fpsAcc = 0;
        this._fpsFrames = 0;
      }
      Input.beginFrame();
      if (Input.keyPressed('F3')) this.debug = !this.debug;
      this.update(dt);
      this.draw();
      Input.endFrame();
    } catch (e) {
      this.showFatal(e);
      return;
    }
    requestAnimationFrame((t) => this.frame(t));
  },

  /* ---------------------------- helpers ---------------------------- */
  addShake(a) {
    if (this.settings && (!this.settings.shake || this.settings.reduceFX)) return;
    this.trauma = Math.min(1, this.trauma + a);
  },

  addHitStop(t) {
    if (this.settings && this.settings.reduceFX) return;
    this.hitStop = Math.max(this.hitStop, t);
  },

  _shakeOffset: { x: 0, y: 0 },

  shakeOffset() {
    const out = this._shakeOffset;
    if (this.trauma <= 0) { out.x = 0; out.y = 0; return out; }
    const amt = this.trauma * this.trauma * 26;
    out.x = (Math.sin(this.time * 71.3) + Math.sin(this.time * 39.7)) * 0.5 * amt;
    out.y = (Math.cos(this.time * 61.1) + Math.sin(this.time * 47.3)) * 0.5 * amt;
    return out;
  },

  reduceFX() {
    return !!(this.settings && this.settings.reduceFX);
  },

  onBlur() {
    if (this.scene && this.scene.onBlur) this.scene.onBlur();
  },

  showFatal(err) {
    this.fatal = true;
    const message = (err && (err.message || String(err))) || 'Unknown error';
    this.lastError = { message: message };
    if (window.__qa && window.__qa.errors) window.__qa.errors.push(this.lastError);
    if (this._fatalShown || typeof document === 'undefined') return;
    this._fatalShown = true;
    const layer = document.createElement('div');
    layer.id = 'fatal-msg';
    layer.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:32px;background:#171015;color:#FFF6E9;text-align:center;font:600 17px/1.5 system-ui,sans-serif';
    const box = document.createElement('div');
    box.style.cssText = 'max-width:680px';
    const title = document.createElement('h1');
    title.textContent = 'The hollow went dark';
    title.style.cssText = 'margin:0 0 12px;font-size:34px;color:#FFC85A';
    const text = document.createElement('p');
    text.textContent = 'HOGWALL hit a rendering error. Reload to try again. If it keeps happening, lower your display scale or close other tabs.';
    text.style.cssText = 'margin:0 0 18px;opacity:.82;font-weight:500';
    const canvasInfo = (typeof View !== 'undefined' && View.canvas)
      ? '\nCanvas ' + View.canvas.width + '×' + View.canvas.height + ' · DPR ' + View.dpr.toFixed(2)
      : '';
    const detail = document.createElement('pre');
    detail.textContent = message.slice(0, 300) + canvasInfo;
    detail.style.cssText = 'margin:0 0 20px;padding:12px;border-radius:8px;background:#241A20;color:#F49C9E;white-space:pre-wrap;font:12px/1.5 monospace';
    const button = document.createElement('button');
    button.textContent = 'RELOAD';
    button.style.cssText = 'padding:12px 24px;border:0;border-radius:9px;background:#FFC85A;color:#241A20;font:800 16px system-ui,sans-serif;cursor:pointer';
    button.onclick = function () { window.location.reload(); };
    box.appendChild(title); box.appendChild(text); box.appendChild(detail); box.appendChild(button);
    layer.appendChild(box);
    document.body.appendChild(layer);
  },

  drawDebug(ctx) {
    const lines = [
      'FPS ' + this.fps.toFixed(0) + '  frame ' + this.frameMs.toFixed(1) + 'ms',
      'scene ' + this.sceneName,
      'enemies ' + (this.scene && this.scene.match ? this.scene.match.enemies.length : 0) +
        '  projectiles ' + Projectiles.pool.filter((p) => p.active).length +
        '  particles ' + Particles.items.filter((p) => p.active).length,
      'trauma ' + this.trauma.toFixed(2) + '  hitstop ' + this.hitStop.toFixed(2)
    ];
    ctx.save();
    ctx.fillStyle = 'rgba(20,14,18,0.78)';
    ctx.fillRect(12, 12, 430, 24 + lines.length * 20);
    ctx.font = '600 15px monospace';
    ctx.fillStyle = '#9BE07E';
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], 24, 36 + i * 20);
    if (this._debugError) {
      ctx.fillStyle = '#E2584E';
      ctx.fillText('ERR ' + this._debugError.slice(0, 60), 24, 36 + lines.length * 20 + 4);
    }
    ctx.restore();
  }
};

window.Game = Game;

window.addEventListener('load', () => {
  Game.boot();
  if (typeof AutoTest !== 'undefined') AutoTest.boot();
});

/* First user gesture unlocks Web Audio. */
window.addEventListener('pointerdown', function unlock() { Audio.unlock(); }, { once: true });
window.addEventListener('keydown', function unlockKeys() { Audio.unlock(); }, { once: true });
