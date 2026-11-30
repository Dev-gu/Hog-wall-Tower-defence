'use strict';
/* HOGWALL — input: held keys, edge triggers, pointer, gamepad, rebinding. */

const Input = {
  keys: Object.create(null),
  pressedQueue: [],
  pressedSet: Object.create(null),
  releasedSet: Object.create(null),
  pendingPressed: false,
  pendingReleased: false,
  pendingRight: false,
  pendingWheel: 0,
  mouse: {
    x: 0, y: 0, down: false, pressed: false, released: false,
    rightPressed: false, wheel: 0, inside: false, moved: false
  },
  gamepad: { connected: false, axes: [0, 0], buttons: [], prev: [], edges: [] },
  rebindingAction: null,
  rebindCallback: null,
  binds: {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    confirm: ['Enter', 'NumpadEnter'],
    back: ['Escape'],
    pause: ['Escape', 'KeyP'],
    wave: ['Space'],
    speed: ['KeyF'],
    ability1: ['KeyQ'],
    ability2: ['KeyE'],
    restart: ['KeyR'],
    debug: ['F3'],
    slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'],
    slot4: ['Digit4'], slot5: ['Digit5'], slot6: ['Digit6']
  },
  bindLabels: {
    up: 'Move up', down: 'Move down', left: 'Focus left', right: 'Focus right',
    confirm: 'Confirm', pause: 'Pause', wave: 'Start / call wave',
    speed: 'Toggle speed', ability1: 'War Squeal', ability2: 'Mud Slide',
    restart: 'Restart level', debug: 'Debug overlay'
  },
  _canvas: null,

  init(canvas) {
    this._canvas = canvas;

    window.addEventListener('keydown', (e) => {
      // Let the browser keep its own shortcuts.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.rebindingAction) {
        e.preventDefault();
        const action = this.rebindingAction;
        this.rebindingAction = null;
        if (e.code !== 'Escape') {
          this.binds[action] = [e.code];
          if (this.rebindCallback) this.rebindCallback(action, e.code);
        } else if (this.rebindCallback) {
          this.rebindCallback(action, null);
        }
        return;
      }
      if (this._isGameKey(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedQueue.push(e.code);
      this.keys[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    const blur = () => {
      // Held keys must never stick when focus is lost.
      this.keys = Object.create(null);
      this.pressedQueue.length = 0;
      this.mouse.down = false;
      this.mouse.pressed = false;
      this.mouse.released = false;
      this.mouse.pendingPressed = false;
      if (typeof Game !== 'undefined' && Game.onBlur) Game.onBlur();
      if (typeof Audio !== 'undefined') Audio.suspend();
    };
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) blur();
      else if (typeof Audio !== 'undefined') Audio.resume();
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = View.pointFromEvent(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.inside = View.inside(p.x, p.y);
      this.mouse.moved = true;
    });

    canvas.addEventListener('pointerdown', (e) => {
      Audio.unlock();
      const p = View.pointFromEvent(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.inside = View.inside(p.x, p.y);
      if (e.button === 2) {
        this.pendingRight = true;
        return;
      }
      if (e.button !== 0) return;
      this.mouse.down = true;
      this.pendingPressed = true;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      if (e.button === 2) return;
      const p = View.pointFromEvent(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (this.mouse.down) this.pendingReleased = true;
      this.mouse.down = false;
    });

    canvas.addEventListener('pointercancel', () => {
      if (this.mouse.down) this.pendingReleased = true;
      this.mouse.down = false;
    });

    canvas.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
      if (this.mouse.down) this.pendingReleased = true;
      this.mouse.down = false;
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.pendingWheel += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 40 + 0.4);
    }, { passive: false });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  _isGameKey(code) {
    if (code === 'Space' || code === 'Tab') return true;
    if (code.indexOf('Arrow') === 0) return true;
    if (code === 'F3') return true;
    return false;
  },

  /** Called once at the start of each rendered frame. */
  beginFrame() {
    this.mouse.pressed = this.pendingPressed;
    this.mouse.released = this.pendingReleased;
    this.mouse.rightPressed = this.pendingRight;
    this.mouse.wheel = this.pendingWheel;
    this.pendingPressed = false;
    this.pendingReleased = false;
    this.pendingRight = false;
    this.pendingWheel = 0;
    this.mouse.moved = false;

    this.pressedSet = Object.create(null);
    for (let i = 0; i < this.pressedQueue.length; i++) this.pressedSet[this.pressedQueue[i]] = true;
    this.pressedQueue.length = 0;

    this._pollGamepad();
  },

  endFrame() {
    this.pressedSet = Object.create(null);
    this.releasedSet = Object.create(null);
    this.mouse.pressed = false;
    this.mouse.released = false;
    this.mouse.rightPressed = false;
    this.mouse.wheel = 0;
  },

  _pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    const gp = this.gamepad;
    if (!pad) { gp.connected = false; gp.axes = [0, 0]; gp.buttons = []; gp.edges = []; return; }
    gp.connected = true;
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    const dead = 0.22;
    gp.axes = [Math.abs(ax) > dead ? ax : 0, Math.abs(ay) > dead ? ay : 0];
    const btn = pad.buttons.map((b) => (typeof b === 'object' ? b.pressed : b > 0.5));
    gp.edges = btn.map((v, i) => v && !gp.prev[i]);
    gp.prev = btn;
    gp.buttons = btn;
  },

  /** Virtual action helpers include the gamepad. */
  actionDown(action) {
    const codes = this.binds[action];
    if (codes) for (let i = 0; i < codes.length; i++) if (this.keys[codes[i]]) return true;
    const gp = this.gamepad;
    if (gp.connected) {
      if (action === 'left' && (gp.buttons[14] || gp.axes[0] < -0.55)) return true;
      if (action === 'right' && (gp.buttons[15] || gp.axes[0] > 0.55)) return true;
      if (action === 'up' && (gp.buttons[12] || gp.axes[1] < -0.55)) return true;
      if (action === 'down' && (gp.buttons[13] || gp.axes[1] > 0.55)) return true;
      if (action === 'confirm' && gp.buttons[0]) return true;
      if (action === 'back' && gp.buttons[1]) return true;
      if (action === 'pause' && (gp.buttons[9] || gp.buttons[1])) return true;
    }
    return false;
  },

  actionPressed(action) {
    const codes = this.binds[action];
    if (codes) for (let i = 0; i < codes.length; i++) if (this.pressedSet[codes[i]]) return true;
    const gp = this.gamepad;
    if (gp.connected) {
      if (action === 'left' && gp.edges[14]) return true;
      if (action === 'right' && gp.edges[15]) return true;
      if (action === 'up' && gp.edges[12]) return true;
      if (action === 'down' && gp.edges[13]) return true;
      if (action === 'confirm' && gp.edges[0]) return true;
      if (action === 'back' && gp.edges[1]) return true;
      if (action === 'pause' && gp.edges[9]) return true;
    }
    return false;
  },

  keyPressed(code) { return !!this.pressedSet[code]; },
  keyDown(code) { return !!this.keys[code]; },

  /** Human-readable key label for the settings screen. */
  codeLabel(code) {
    if (!code) return '—';
    const map = {
      Space: 'SPACE', Escape: 'ESC', Enter: 'ENTER', Tab: 'TAB', ArrowUp: '↑', ArrowDown: '↓',
      ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'LSHIFT', ShiftRight: 'RSHIFT',
      ControlLeft: 'LCTRL', ControlRight: 'RCTRL', Backspace: 'BACKSPACE', F3: 'F3'
    };
    if (map[code]) return map[code];
    if (code.indexOf('Digit') === 0) return code.slice(5);
    if (code.indexOf('Key') === 0) return code.slice(3);
    return code.toUpperCase();
  },

  startRebind(action, cb) { this.rebindingAction = action; this.rebindCallback = cb || null; }
};
