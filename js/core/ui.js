'use strict';
/* HOGWALL — immediate-mode canvas UI. Widgets are redrawn each frame and are
   driven by pointer/keyboard/gamepad state. */

const UI = {
  hot: null,
  active: null,
  focusables: [],
  focusId: null,
  lastHot: null,
  tooltip: null,
  tooltipTitle: null,
  pointerSeen: false,
  navMoved: false,
  mouseX: 0,
  mouseY: 0,
  modal: 0,

  begin() {
    this.hot = null;
    this.focusables.length = 0;
    this.tooltip = null;
    this.tooltipTitle = null;
    this.mouseX = Input.mouse.x;
    this.mouseY = Input.mouse.y;
    if (Input.mouse.moved || Input.mouse.pressed) {
      this.pointerSeen = true;
      this.focusId = null;
    }
    if (Input.mouse.released) {
      // Released outside any widget clears drags.
      if (this.active && this.active.indexOf('slider:') === 0) {
        this.active = null;
      }
    }
  },

  hit(x, y, w, h) {
    const m = Input.mouse;
    return m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  },

  isHover(x, y, w, h) { return this.hit(x, y, w, h); },

  setTooltip(title, lines) {
    this.tooltipTitle = title;
    this.tooltip = lines;
  },

  /** Shared button chrome. Returns true when clicked (mouse) or activated. */
  button(o) {
    const ctx = Draw.ctx;
    const id = o.id || ('btn:' + o.label);
    const w = o.w, h = o.h, x = o.x, y = o.y;
    const disabled = !!o.disabled;
    const hover = !disabled && this.hit(x, y, w, h) && this.modal === 0;
    if (hover) {
      this.hot = id;
      if (this.lastHot !== id) {
        this.lastHot = id;
        Audio.play('hover');
      }
    }
    if (hover && Input.mouse.pressed) this.active = id;
    let clicked = false;
    if (this.active === id && Input.mouse.released) {
      if (hover) clicked = true;
      this.active = null;
    }
    const pressed = this.active === id && Input.mouse.down && hover;
    const focused = this.focusId === id;

    if (!disabled) {
      this.focusables.push({ id: id, x: x, y: y, w: w, h: h, onActivate: o.onClick, label: o.label });
    }
    this.drawButtonSurface(o, hover, pressed, focused, disabled);

    if (clicked && !disabled) {
      if (o.sfx !== false) Audio.play(o.sfx || 'click');
      if (o.onClick) o.onClick();
    }
    if (hover && o.tooltip) {
      this.setTooltip(o.tooltipTitle || o.label, o.tooltip);
    }
    if (o.hotkey && o.showHotkey !== false) {
      const label = o.hotkey;
      const bw = Draw.measure(label, 18, 900) + 16;
      this._hotkeyChip(x + w - bw - 10, y + 10, bw, 24, label, disabled);
    }
    return clicked;
  },

  drawButtonSurface(o, hover, pressed, focused, disabled) {
    const ctx = Draw.ctx;
    const variant = o.variant || 'paper';
    let fill, text, rim;
    if (variant === 'primary') { fill = '#FFC85A'; text = INK; rim = '#FFF0C0'; }
    else if (variant === 'danger') { fill = '#E2584E'; text = '#FFF6E9'; rim = '#FF9C93'; }
    else if (variant === 'ghost') { fill = 'rgba(36,26,32,0.55)'; text = '#FFF6E9'; rim = 'rgba(255,255,255,0.20)'; }
    else if (variant === 'dark') { fill = '#3B2A34'; text = '#FFF6E9'; rim = 'rgba(255,255,255,0.16)'; }
    else if (variant === 'green') { fill = '#9BE07E'; text = INK; rim = '#D6F5C6'; }
    else if (variant === 'wood') { fill = '#8E5B3C'; text = '#FFF6E9'; rim = '#B98455'; }
    else { fill = '#FFF6E9'; text = INK; rim = 'rgba(255,255,255,0.7)'; }

    if (disabled) { fill = Util.mix(fill, '#7A6A72', 0.55); text = 'rgba(255,246,233,0.55)'; rim = 'rgba(255,255,255,0.15)'; }

    const r = o.r == null ? Math.min(20, o.h / 2.2) : o.r;
    const lift = pressed ? 4 : (hover ? -2 : 0);
    const ctxY = o.y + lift;
    ctx.save();
    // Base / lip for a chunky arcade feel.
    Draw.roundRect(o.x, ctxY + 6, o.w, o.h, r);
    ctx.fillStyle = Util.shade(fill, -0.28);
    ctx.fill();
    if (!pressed) {
      ctx.shadowColor = 'rgba(36,26,32,0.28)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
    }
    Draw.roundRect(o.x, ctxY, o.w, o.h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();

    Draw.roundRect(o.x + 5, ctxY + 5, o.w - 10, o.h - 10, Math.max(2, r - 5));
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    Draw.roundRect(o.x, ctxY, o.w, o.h, r);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (hover && !disabled) {
      Draw.roundRect(o.x - 2, ctxY - 2, o.w + 4, o.h + 4, r + 2);
      ctx.strokeStyle = 'rgba(255,232,201,0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (focused) {
      Draw.roundRect(o.x - 6, ctxY - 6, o.w + 12, o.h + 12, r + 6);
      ctx.setLineDash([9, 7]);
      ctx.strokeStyle = '#FFC85A';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const iconSize = o.iconSize || Math.min(o.h * 0.52, 34);
    let labelX = o.x + o.w / 2;
    if (o.icon) {
      o.icon(ctx, o.x + 20 + iconSize * 0.5, ctxY + o.h / 2, iconSize * 0.5);
      labelX = o.x + 20 + iconSize + (o.w - 20 - iconSize - 20) / 2;
    }
    const size = o.size || Util.clamp(Math.round(o.h * 0.36), 18, 40);
    if (o.label) {
      const light = variant === 'primary' || variant === 'green' || variant === 'paper';
      Draw.text(o.label, labelX, ctxY + o.h / 2 + (o.labelOffsetY || 0), {
        size: size, weight: 900, fill: text, outline: disabled || light ? 0 : 5,
        outlineColor: INK, letterSpacing: 0.4
      });
    }
    if (o.sub) {
      Draw.text(o.sub, labelX, ctxY + o.h - 16, {
        size: Math.max(13, size * 0.42), weight: 700, fill: text, alpha: 0.8
      });
    }
  },

  _hotkeyChip(x, y, w, h, label, dim) {
    const ctx = Draw.ctx;
    Draw.roundRect(x, y, w, h, 7);
    ctx.fillStyle = dim ? 'rgba(36,26,32,0.18)' : 'rgba(36,26,32,0.72)';
    ctx.fill();
    Draw.text(label, x + w / 2, y + h / 2, { size: 15, weight: 900, fill: '#FFE8C9', alpha: dim ? 0.5 : 0.95 });
  },

  iconButton(o) {
    return this.button(Object.assign({}, o, { label: '', iconSize: o.iconSize || o.h * 0.5 }));
  },

  /** Bare interaction surface for custom-drawn widgets (cards, ability buttons).
      Registers keyboard focus and returns visual state. */
  tapTarget(id, x, y, w, h, onActivate) {
    const hover = this.hit(x, y, w, h) && this.modal === 0;
    if (hover) {
      this.hot = id;
      if (this.lastHot !== id) { this.lastHot = id; Audio.play('hover'); }
    }
    if (hover && Input.mouse.pressed) this.active = id;
    let clicked = false;
    if (this.active === id && Input.mouse.released) {
      if (hover) clicked = true;
      this.active = null;
    }
    this.focusables.push({ id: id, x: x, y: y, w: w, h: h, onActivate: onActivate });
    if (clicked && onActivate) { Audio.play('click'); onActivate(); }
    return {
      hover: hover,
      pressed: this.active === id && Input.mouse.down && hover,
      focused: this.focusId === id
    };
  },

  focusRing(x, y, w, h, r) {
    const ctx = Draw.ctx;
    Draw.roundRect(x, y, w, h, r);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#FFC85A';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  },

  /** Wraps a tooltip block. lines: strings or {label,value} rows. */
  tooltip(title, lines) { this.setTooltip(title, lines); },

  toggle(o) {
    const id = o.id || ('toggle:' + o.label);
    const hover = this.hit(o.x, o.y, o.w, o.h) && this.modal === 0;
    if (hover) {
      this.hot = id;
      if (this.lastHot !== id) { this.lastHot = id; Audio.play('hover'); }
    }
    let clicked = false;
    if (hover && Input.mouse.pressed) clicked = true;
    const focused = this.focusId === id;
    this.focusables.push({ id: id, x: o.x, y: o.y, w: o.w, h: o.h, onActivate: () => { o.onChange(!o.value); } });

    const ctx = Draw.ctx;
    const on = !!o.value;
    const knobR = o.h / 2 - 5;
    Draw.roundRect(o.x, o.y, o.w, o.h, o.h / 2);
    ctx.fillStyle = on ? '#9BE07E' : 'rgba(36,26,32,0.35)';
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    const kx = on ? o.x + o.w - o.h / 2 : o.x + o.h / 2;
    Draw.circle(kx, o.y + o.h / 2, knobR);
    ctx.fillStyle = '#FFF6E9'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    if (focused) {
      Draw.roundRect(o.x - 5, o.y - 5, o.w + 10, o.h + 10, o.h / 2 + 5);
      ctx.setLineDash([7, 6]); ctx.strokeStyle = '#FFC85A'; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
    }
    if (clicked) {
      Audio.play('click');
      o.onChange(!o.value);
    }
    if (hover && o.tooltip) this.setTooltip(o.tooltipTitle || o.label, o.tooltip);
    return clicked;
  },

  slider(o) {
    const id = o.id || ('slider:' + o.label);
    const ctx = Draw.ctx;
    const trackY = o.y + o.h / 2;
    const knobX0 = o.x + 14, knobX1 = o.x + o.w - 14;
    const t = Util.clamp01((o.value - o.min) / (o.max - o.min));
    let knobX = Util.lerp(knobX0, knobX1, t);
    const hover = this.hit(o.x, o.y - 8, o.w, o.h + 16) && this.modal === 0;
    if (hover) this.hot = id;
    if (hover && Input.mouse.pressed) this.active = id;
    let changed = false;
    if (this.active === id) {
      const nt = Util.clamp01((Input.mouse.x - knobX0) / (knobX1 - knobX0));
      const nv = o.min + (o.max - o.min) * nt;
      const stepped = Math.round(nv / (o.step || 0.01)) * (o.step || 0.01);
      if (Math.abs(stepped - o.value) > 0.0001) { o.value = Util.clamp(stepped, o.min, o.max); changed = true; }
      knobX = Util.lerp(knobX0, knobX1, Util.clamp01((o.value - o.min) / (o.max - o.min)));
      if (Input.mouse.released) this.active = null;
    }
    // focused keyboard adjust
    const focused = this.focusId === id;
    if (focused) {
      if (Input.actionPressed('left')) { o.value = Util.clamp(o.value - (o.step || 0.01) * 4, o.min, o.max); changed = true; }
      if (Input.actionPressed('right')) { o.value = Util.clamp(o.value + (o.step || 0.01) * 4, o.min, o.max); changed = true; }
    }
    Draw.roundRect(knobX0 - 4, trackY - 8, knobX1 - knobX0 + 8, 16, 8);
    ctx.fillStyle = 'rgba(36,26,32,0.20)'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    Draw.roundRect(knobX0 - 4, trackY - 8, Math.max(0, knobX - knobX0 + 4), 16, 8);
    ctx.fillStyle = '#FFC85A'; ctx.fill();

    Draw.shadowEllipse(knobX, trackY + 5, 18, 9, 0.6);
    Draw.circle(knobX, trackY, 16);
    ctx.fillStyle = hover || this.active === id ? '#FFF6E9' : '#FFE8C9'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    if (focused) {
      Draw.circle(knobX, trackY, 22);
      ctx.setLineDash([6, 5]); ctx.strokeStyle = '#FFC85A'; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
    }

    if (o.label) {
      Draw.text(o.label, o.x, o.y - 14, { size: 22, weight: 800, fill: '#FFE8C9', align: 'left', outline: 5 });
    }
    const valText = o.format ? o.format(o.value) : Math.round(o.value * 100) + '%';
    Draw.text(valText, o.x + o.w, o.y - 14, { size: 22, weight: 900, fill: '#FFC85A', align: 'right', outline: 5 });
    if (changed && o.onChange) o.onChange(o.value);
    return changed;
  },

  /** Draws a heading strip. */
  header(text, x, y, w, o) {
    o = o || {};
    Draw.text(text, x + w / 2, y, {
      size: o.size || 30, weight: 900, fill: o.fill || '#FFF6E9', outline: 7,
      letterSpacing: 1.2
    });
  },

  badge(x, y, text, fill, textFill, size) {
    const ctx = Draw.ctx;
    const fs = size || 18;
    const w = Draw.measure(text, fs, 900) + 22;
    const h = fs + 14;
    Draw.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = fill || '#FFC85A';
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    Draw.text(text, x + w / 2, y + h / 2, { size: fs, weight: 900, fill: textFill || INK });
    return w;
  },

  progress(x, y, w, h, t, fill, back) {
    const ctx = Draw.ctx;
    Draw.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = back || 'rgba(36,26,32,0.35)';
    ctx.fill();
    if (t > 0.001) {
      const iw = Math.max(h, w * Util.clamp01(t));
      Draw.roundRect(x, y, iw, h, h / 2);
      ctx.fillStyle = fill || '#FFC85A';
      ctx.fill();
      Draw.roundRect(x + 3, y + 3, iw - 6, Math.max(2, h * 0.3), h * 0.15);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
    }
    Draw.roundRect(x, y, w, h, h / 2);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  },

  /* Keyboard / gamepad focus navigation. Call at the end of a scene's draw. */
  end() {
    if (this.focusables.length) {
      const nav = Input.actionPressed('down') || Input.actionPressed('up') ||
        Input.actionPressed('left') || Input.actionPressed('right');
      if (nav) {
        this.pointerSeen = false;
        let idx = -1;
        for (let i = 0; i < this.focusables.length; i++) if (this.focusables[i].id === this.focusId) { idx = i; break; }
        if (idx < 0) idx = 0;
        else {
          const dir = (Input.actionPressed('down') || Input.actionPressed('right')) ? 1 : -1;
          idx = (idx + dir + this.focusables.length) % this.focusables.length;
        }
        this.focusId = this.focusables[idx].id;
        Audio.play('hover');
      }
      if (this.focusId) {
        let f = null;
        for (let i = 0; i < this.focusables.length; i++) if (this.focusables[i].id === this.focusId) { f = this.focusables[i]; break; }
        if (f && Input.actionPressed('confirm') && f.onActivate) {
          Audio.play('click');
          f.onActivate();
        }
      }
    }

    if (this.tooltip) this.drawTooltip();
    // Keep the tooltip alive for custom widgets, but avoid stale tips next frame.
    this.lastHot = this.hot;
    this.hadTooltip = !!this.tooltip;
    this.modal = 0;
  },

  drawTooltip() {
    const ctx = Draw.ctx;
    const lines = this.tooltip;
    const title = this.tooltipTitle || '';
    const width = 380;
    ctx.save();
    ctx.font = '700 21px ' + FONT_STACK;
    let bodyLines = [];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (typeof l === 'string') {
        bodyLines = bodyLines.concat(Util.wrap(ctx, l, width - 36));
      } else if (l && l.label != null) {
        bodyLines.push(l);
      }
    }
    let h = 26;
    if (title) h += 34;
    h += bodyLines.length * 24 + 20;
    const w = width;
    let x = Input.mouse.x + 24;
    let y = Input.mouse.y + 18;
    if (x + w > 1900) x = Input.mouse.x - w - 24;
    if (x < 16) x = 16;
    // Keep clear of the top bar and the bottom dock.
    if (y + h > 972) y = Math.max(86, 972 - h);
    if (y < 86) y = 86;
    ctx.restore();

    Draw.panel(x, y, w, h, { fill: '#2E2029', strokeColor: '#FFE8C9', lw: 3, r: 18 });
    let ty = y + 24;
    if (title) {
      Draw.text(title, x + 18, ty + 6, { size: 24, weight: 900, fill: '#FFC85A', align: 'left' });
      ty += 36;
      ctx.strokeStyle = 'rgba(255,232,201,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 18, ty - 8); ctx.lineTo(x + w - 18, ty - 8); ctx.stroke();
    }
    for (let i = 0; i < bodyLines.length; i++) {
      const l = bodyLines[i];
      if (typeof l === 'string') {
        Draw.text(l, x + 18, ty + 9, { size: 20, weight: 600, fill: '#F4E4D6', align: 'left' });
      } else {
        Draw.text(l.label, x + 18, ty + 9, { size: 20, weight: 700, fill: 'rgba(255,232,201,0.75)', align: 'left' });
        Draw.text(l.value, x + w - 18, ty + 9, { size: 20, weight: 900, fill: l.color || '#FFF6E9', align: 'right' });
      }
      ty += 24;
    }
  }
};
