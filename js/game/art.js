'use strict';
/* HOGWALL — all art is drawn with canvas paths. Sticker style: flat fills,
   thick warm-black outlines, soft ground shadows, small glossy highlights. */

const Art = {
  /* ================= shared helpers ================= */
  path(ctx, build) { ctx.beginPath(); build(ctx); },

  shape(ctx, build, fill, lw, stroke) {
    ctx.beginPath();
    build(ctx);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.strokeStyle = stroke || PAL.ink; ctx.lineWidth = lw; ctx.stroke(); }
  },

  shine(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.globalAlpha *= (alpha == null ? 0.5 : alpha);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.62, -0.6, 0, TAU);
    ctx.fillStyle = '#FFF6E9';
    ctx.fill();
    ctx.restore();
  },

  thorn(ctx, x, y, len, width, angle, color, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -width / 2);
    ctx.quadraticCurveTo(len * 0.55, -width * 0.15, len, 0);
    ctx.quadraticCurveTo(len * 0.55, width * 0.15, 0, width / 2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (lw !== 0) { ctx.strokeStyle = PAL.ink; ctx.lineWidth = lw || 2.5; ctx.stroke(); }
    ctx.restore();
  },

  eye(ctx, x, y, r, pupil, lookX, lookY, blink) {
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y + r * 0.55, x + r, y);
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = Math.max(2, r * 0.45);
      ctx.lineCap = 'round';
      ctx.stroke();
      return;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = '#FFF6E9';
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = Math.max(1.8, r * 0.3);
    ctx.stroke();
    const px = x + (lookX || 0) * r * 0.34;
    const py = y + (lookY || 0) * r * 0.34;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.52, 0, TAU);
    ctx.fillStyle = pupil || PAL.ink;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px - r * 0.18, py - r * 0.22, r * 0.17, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
  },

  /* ================= terrain ================= */
  terrain(level) {
    const key = 'terrain:' + level.id;
    return Draw.cached(key, 1920, 1080, (g) => {
      const th = level.themeDef;
      const rng = Util.mulberry32(Util.hashString(level.id + 'ground'));
      // Base field
      const grad = g.createLinearGradient(0, 0, 0, 1080);
      grad.addColorStop(0, th.groundDark);
      grad.addColorStop(0.28, th.ground);
      grad.addColorStop(1, th.groundDark);
      g.fillStyle = grad;
      g.fillRect(0, 0, 1920, 1080);

      // Large soft meadow patches
      for (let i = 0; i < 34; i++) {
        const x = rng() * 1920, y = 120 + rng() * 960;
        const rx = 90 + rng() * 230, ry = 60 + rng() * 150;
        g.save();
        g.globalAlpha = 0.16 + rng() * 0.1;
        g.fillStyle = i % 3 === 0 ? th.groundLight : th.groundDark;
        g.beginPath();
        g.ellipse(x, y, rx, ry, rng() * 3, 0, TAU);
        g.fill();
        g.restore();
      }

      // Thickets and framing scrub at the edges
      g.save();
      g.globalAlpha = 0.5;
      for (let i = 0; i < 60; i++) {
        const edge = Math.floor(rng() * 4);
        let x, y;
        if (edge === 0) { x = rng() * 1920; y = 96 + rng() * 46; }
        else if (edge === 1) { x = rng() * 1920; y = 990 + rng() * 60; }
        else if (edge === 2) { x = rng() * 34; y = 140 + rng() * 880; }
        else { x = 1886 + rng() * 34; y = 140 + rng() * 880; }
        g.fillStyle = i % 2 ? th.groundDark : th.decorTint;
        g.beginPath();
        g.ellipse(x, y, 30 + rng() * 46, 20 + rng() * 30, rng() * 3, 0, TAU);
        g.fill();
      }
      g.restore();

      // Lanes
      for (let l = 0; l < level.lanes.length; l++) {
        const w = level.lanes[l].world;
        Art.drawRoad(g, w, th);
      }

      // Static micro-detail: grass tufts, pebbles, flowers
      for (let i = 0; i < 260; i++) {
        const x = 30 + rng() * 1860;
        const y = 120 + rng() * 930;
        if (Art.nearAnyLane(level, x, y, 56)) continue;
        const kind = rng();
        if (kind < 0.56) {
          g.strokeStyle = Util.rgba(th.groundDark, 0.6);
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(x, y); g.quadraticCurveTo(x + 3, y - 7, x + (rng() * 8 - 4), y - 13);
          g.moveTo(x + 4, y); g.quadraticCurveTo(x + 8, y - 6, x + 11, y - 10);
          g.stroke();
        } else if (kind < 0.82) {
          g.fillStyle = Util.rgba('#FFF6E9', 0.5);
          g.beginPath(); g.arc(x, y, 2.2 + rng() * 1.6, 0, TAU); g.fill();
          g.fillStyle = rng() < 0.5 ? 'rgba(255,200,90,0.85)' : 'rgba(255,255,255,0.9)';
          g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill();
        } else {
          g.fillStyle = Util.rgba(th.pathDark, 0.55);
          g.beginPath(); g.ellipse(x, y, 4 + rng() * 5, 3 + rng() * 3, rng() * 3, 0, TAU); g.fill();
        }
      }

      // Soft edge lighting so the board feels lit from above
      const vg = g.createRadialGradient(960, 560, 380, 960, 560, 1180);
      vg.addColorStop(0, 'rgba(255,246,233,0.06)');
      vg.addColorStop(0.62, 'rgba(255,246,233,0)');
      vg.addColorStop(1, Util.rgba(th.vignette, 0.5));
      g.fillStyle = vg;
      g.fillRect(0, 0, 1920, 1080);
    });
  },

  /** Last-resort ground if an offscreen terrain canvas cannot be allocated. */
  drawFallbackGround(ctx, level) {
    const th = level.themeDef;
    ctx.fillStyle = th.ground;
    ctx.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < level.lanes.length; i++) {
      Art.drawRoad(ctx, level.lanes[i].world, th);
    }
  },

  drawRoad(g, world, th) {
    const pathFn = (c) => {
      c.beginPath();
      c.moveTo(world[0].x, world[0].y);
      for (let i = 1; i < world.length; i++) c.lineTo(world[i].x, world[i].y);
    };
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // Embankment
    pathFn(g);
    g.strokeStyle = Util.rgba(th.pathEdge, 0.95);
    g.lineWidth = 96;
    g.stroke();
    // Road body
    pathFn(g);
    g.strokeStyle = th.pathDark;
    g.lineWidth = 84;
    g.stroke();
    // Top surface, raised slightly to fake depth
    g.save();
    g.translate(0, -3);
    pathFn(g);
    g.strokeStyle = th.path;
    g.lineWidth = 74;
    g.stroke();
    // Worn centre
    pathFn(g);
    g.strokeStyle = Util.rgba('#FFF6E9', 0.10);
    g.lineWidth = 34;
    g.stroke();
    g.restore();
    // Ruts
    g.save();
    g.globalAlpha = 0.22;
    for (let i = 1; i < world.length; i++) {
      const a = world[i - 1], b = world[i];
      const len = Util.dist(a.x, a.y, b.x, b.y);
      const nx = (b.y - a.y) / (len || 1), ny = -(b.x - a.x) / (len || 1);
      for (let s = 0; s < 2; s++) {
        const off = (s === 0 ? -17 : 17);
        g.strokeStyle = th.pathEdge;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(a.x + nx * off, a.y + ny * off - 3);
        g.lineTo(b.x + nx * off, b.y + ny * off - 3);
        g.stroke();
      }
    }
    g.restore();
    // Direction chevrons for readability
    let travelled = 0;
    const step = 180;
    for (let i = 1; i < world.length; i++) {
      const a = world[i - 1], b = world[i];
      const len = Util.dist(a.x, a.y, b.x, b.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      let d = 0;
      while (d < len) {
        const px = a.x + (b.x - a.x) * (d / len);
        const py = a.y + (b.y - a.y) * (d / len);
        g.save();
        g.translate(px, py);
        g.rotate(ang);
        g.globalAlpha = 0.16;
        g.strokeStyle = '#241A20';
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-8, -12); g.lineTo(4, 0); g.lineTo(-8, 12);
        g.stroke();
        g.restore();
        d += step;
      }
      travelled += len;
    }
    g.restore();
  },

  nearAnyLane(level, x, y, limit) {
    for (let l = 0; l < level.lanes.length; l++) {
      const w = level.lanes[l].world;
      for (let i = 1; i < w.length; i++) {
        if (Util.pointSegDist(x, y, w[i - 1].x, w[i - 1].y, w[i].x, w[i].y) < limit) return true;
      }
    }
    for (let l = 0; l < level.airLanes.length; l++) {
      const w = level.airLanes[l].world;
      for (let i = 1; i < w.length; i++) {
        if (Util.pointSegDist(x, y, w[i - 1].x, w[i - 1].y, w[i].x, w[i].y) < limit * 0.6) return true;
      }
    }
    return false;
  },

  airLanes(ctx, level, t) {
    ctx.save();
    ctx.setLineDash([16, 18]);
    ctx.lineDashOffset = -t * 30;
    ctx.strokeStyle = 'rgba(255,246,233,0.24)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let l = 0; l < level.airLanes.length; l++) {
      const w = level.airLanes[l].world;
      ctx.beginPath();
      ctx.moveTo(w[0].x, w[0].y);
      for (let i = 1; i < w.length; i++) ctx.lineTo(w[i].x, w[i].y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // little feathers/leaf markers
    for (let l = 0; l < level.airLanes.length; l++) {
      const w = level.airLanes[l].world;
      for (let i = 1; i < w.length; i++) {
        const mx = (w[i - 1].x + w[i].x) / 2;
        const my = (w[i - 1].y + w[i].y) / 2;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.sin(t * 1.4 + i) * 0.3);
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5, -0.5, 0, TAU);
        ctx.fillStyle = '#FFF6E9';
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  },

  /* ================= props ================= */
  scatter(level) {
    const rng = Util.mulberry32(Util.hashString(level.id + 'scatter'));
    const kinds = level.themeDef.prop === 'marsh'
      ? ['reed', 'cattail', 'deadTree', 'rock', 'stump', 'bush', 'puddle']
      : level.themeDef.prop === 'bramble'
        ? ['thornTree', 'vineArch', 'mushroom', 'rock', 'stump', 'bush', 'thornBush']
        : ['tree', 'tree', 'bush', 'rock', 'stump', 'fence', 'flowerBush', 'mushroom', 'flowerBush'];
    const out = [];
    const target = 46;
    let guard = 0;
    while (out.length < target && guard++ < 900) {
      const x = 60 + rng() * 1800;
      const y = 150 + rng() * 820;
      if (Art.nearAnyLane(level, x, y, 84)) continue;
      let bad = false;
      for (let i = 0; i < level.platforms.length && !bad; i++) {
        if (Util.dist(x, y, level.platforms[i].x, level.platforms[i].y) < 88) bad = true;
      }
      if (Util.dist(x, y, level.fortress.x, level.fortress.y) < 150) bad = true;
      for (let i = 0; i < level.spawns.length && !bad; i++) {
        if (Util.dist(x, y, level.spawns[i].x, level.spawns[i].y) < 120) bad = true;
      }
      for (let i = 0; i < out.length && !bad; i++) {
        if (Util.dist(x, y, out[i].x, out[i].y) < 96) bad = true;
      }
      if (bad) continue;
      out.push({
        kind: kinds[Math.floor(rng() * kinds.length)],
        x: x, y: y,
        scale: 0.72 + rng() * 0.7,
        flip: rng() < 0.5 ? -1 : 1,
        seed: rng() * 100,
        behind: y < 560
      });
    }
    out.sort((a, b) => a.y - b.y);
    return out;
  },

  prop(ctx, kind, x, y, scale, flip, seed, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * flip, scale);
    const sway = Math.sin(t * 0.9 + seed) * 0.03;
    switch (kind) {
      case 'tree': {
        Draw.shadowEllipse(0, 4, 44, 15, 0.7);
        ctx.fillStyle = PAL.mudDark;
        ctx.beginPath();
        ctx.moveTo(-7, 2); ctx.lineTo(7, 2); ctx.lineTo(5, -46); ctx.lineTo(-5, -46); ctx.closePath();
        ctx.fill(); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 4; ctx.stroke();
        ctx.save();
        ctx.rotate(sway);
        Art.shape(ctx, (c) => c.arc(0, -76, 42, 0, TAU), PAL.grassDark, 4.5);
        Art.shape(ctx, (c) => c.arc(-16, -88, 30, 0, TAU), PAL.grass, 4);
        Art.shape(ctx, (c) => c.arc(20, -82, 26, 0, TAU), PAL.grass, 4);
        Art.shape(ctx, (c) => c.arc(4, -96, 15, 0, TAU), PAL.sage, 3);
        Art.shine(ctx, -12, -98, 10, 0.32);
        ctx.restore();
        break;
      }
      case 'thornTree': {
        Draw.shadowEllipse(0, 4, 40, 14, 0.7);
        ctx.save();
        ctx.rotate(sway);
        ctx.strokeStyle = PAL.thornDark;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.quadraticCurveTo(-6, -36, 4, -74);
        ctx.stroke();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.quadraticCurveTo(-6, -36, 4, -74);
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const a = -2.4 + i * 0.55;
          Art.thorn(ctx, 4, -48 - i * 7, 26, 11, a + 0.4, PAL.thorn, 3);
        }
        Art.shape(ctx, (c) => c.ellipse(2, -84, 30, 24, 0, 0, TAU), PAL.thorn, 4.5);
        Art.shape(ctx, (c) => c.ellipse(-8, -88, 16, 13, 0, 0, TAU), PAL.thornDark, 0);
        Art.eye(ctx, -6, -86, 5, PAL.gold, 0, 0, false);
        Art.eye(ctx, 12, -86, 5, PAL.gold, 0, 0, false);
        ctx.restore();
        break;
      }
      case 'bush': {
        Draw.shadowEllipse(0, 2, 34, 12, 0.55);
        Art.shape(ctx, (c) => c.arc(-14, -14, 20, 0, TAU), PAL.grass, 4);
        Art.shape(ctx, (c) => c.arc(12, -18, 24, 0, TAU), PAL.grassDark, 4);
        Art.shape(ctx, (c) => c.arc(0, -28, 22, 0, TAU), PAL.sage, 4);
        Art.shine(ctx, -6, -36, 9, 0.3);
        break;
      }
      case 'thornBush': {
        Draw.shadowEllipse(0, 2, 32, 12, 0.55);
        Art.shape(ctx, (c) => c.arc(0, -18, 24, 0, TAU), PAL.thorn, 4);
        for (let i = 0; i < 6; i++) {
          Art.thorn(ctx, 0, -20, 26, 8, (i / 6) * TAU, PAL.thornDark, 2.5);
        }
        Art.eye(ctx, -6, -20, 4, PAL.gold, 0, 0, false);
        Art.eye(ctx, 8, -20, 4, PAL.gold, 0, 0, false);
        break;
      }
      case 'rock': {
        Draw.shadowEllipse(0, 2, 30, 11, 0.6);
        Art.shape(ctx, (c) => {
          c.moveTo(-24, 0); c.lineTo(-16, -22); c.lineTo(2, -30);
          c.lineTo(20, -18); c.lineTo(24, 0); c.closePath();
        }, PAL.stoneDark, 4.5);
        Art.shape(ctx, (c) => {
          c.moveTo(-16, -22); c.lineTo(2, -30); c.lineTo(8, -16); c.closePath();
        }, PAL.stone, 3);
        break;
      }
      case 'stump': {
        Draw.shadowEllipse(0, 3, 26, 10, 0.55);
        Art.shape(ctx, (c) => { c.moveTo(-20, 0); c.lineTo(-16, -26); c.lineTo(16, -26); c.lineTo(20, 0); c.closePath(); }, PAL.mud, 4.5);
        Art.shape(ctx, (c) => c.ellipse(0, -26, 16, 7, 0, 0, TAU), PAL.mudDark, 3.5);
        break;
      }
      case 'fence': {
        for (let i = 0; i < 3; i++) {
          Art.shape(ctx, (c) => c.roundRect(-40 + i * 30, -34, 9, 34, 4), PAL.mud, 3.5);
        }
        Art.shape(ctx, (c) => c.roundRect(-44, -26, 92, 7, 3), PAL.mud, 3);
        break;
      }
      case 'flowerBush': {
        Draw.shadowEllipse(0, 2, 30, 10, 0.5);
        Art.shape(ctx, (c) => c.arc(0, -14, 20, 0, TAU), PAL.grassDark, 4);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.4;
          const fx = Math.cos(a) * 15, fy = -18 + Math.sin(a) * 9;
          Art.shape(ctx, (c) => c.arc(fx, fy, 4.5, 0, TAU), i % 2 ? '#FFE8C9' : '#F49C9E', 2);
        }
        break;
      }
      case 'reed': {
        ctx.strokeStyle = PAL.grassDark;
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 6 - 9, 0);
          ctx.quadraticCurveTo(i * 6 - 9 + Math.sin(t + i + seed) * 5, -26, i * 6 - 9 + Math.sin(t * 0.9 + i) * 9, -48 - i * 5);
          ctx.stroke();
        }
        break;
      }
      case 'cattail': {
        for (let i = 0; i < 3; i++) {
          const bx = i * 13 - 13;
          ctx.strokeStyle = PAL.grassDark;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          ctx.quadraticCurveTo(bx + Math.sin(t + i) * 6, -30, bx + Math.sin(t + i) * 10, -52);
          ctx.stroke();
          Art.shape(ctx, (c) => c.ellipse(bx + Math.sin(t + i) * 10, -54, 5, 12, 0.2, 0, TAU), PAL.mudDark, 2.5);
        }
        break;
      }
      case 'deadTree': {
        Draw.shadowEllipse(0, 3, 30, 11, 0.6);
        ctx.strokeStyle = PAL.mudDark;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-4, -46); ctx.stroke();
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-4, -40); ctx.lineTo(-26, -62);
        ctx.moveTo(-3, -34); ctx.lineTo(20, -54);
        ctx.stroke();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-4, -46); ctx.moveTo(-4, -40); ctx.lineTo(-26, -62);
        ctx.moveTo(-3, -34); ctx.lineTo(20, -54); ctx.stroke();
        break;
      }
      case 'puddle': {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#8FA9A4';
        ctx.beginPath();
        ctx.ellipse(0, 0, 40, 16, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#FFF6E9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-6 + Math.sin(t + seed) * 3, -2, 18, 6, 0, 0, TAU);
        ctx.stroke();
        break;
      }
      case 'mushroom': {
        Art.shape(ctx, (c) => c.roundRect(-5, -14, 10, 16, 4), PAL.cream, 3);
        Art.shape(ctx, (c) => c.arc(0, -16, 15, Math.PI, TAU), '#B6A0D6', 3.5);
        Art.shape(ctx, (c) => c.arc(-6, -20, 3, 0, TAU), '#FFF6E9', 0);
        Art.shape(ctx, (c) => c.arc(6, -18, 2, 0, TAU), '#FFF6E9', 0);
        break;
      }
      case 'vineArch': {
        ctx.strokeStyle = PAL.thorn;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(-38, 0);
        ctx.quadraticCurveTo(-10, -70, 34, 0);
        ctx.stroke();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-38, 0);
        ctx.quadraticCurveTo(-10, -70, 34, 0);
        ctx.stroke();
        for (let i = 0; i < 5; i++) Art.thorn(ctx, -26 + i * 14, -38 - Math.sin(i) * 16, 16, 7, -0.7 + i * 0.4, PAL.thornDark, 2);
        break;
      }
      default: break;
    }
    ctx.restore();
  },

  /* ================= platforms ================= */
  /* A build spot reads as a raised timber deck on a stone footing, so a pig
     standing on it never looks like a pig standing on bare grass. */
  platform(ctx, x, y, o) {
    o = o || {};
    const hot = o.hot, selected = o.selected, built = o.built;
    const pulse = o.t || 0;
    ctx.save();
    Draw.shadowEllipse(x, y + 18, 64, 21, 0.5);

    // Stone footing — two visible steps
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 54, 32, 0, 0, TAU);
    ctx.fillStyle = PAL.stoneDark;
    ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 50, 29, 0, 0, TAU);
    ctx.fillStyle = PAL.stone;
    ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3.5; ctx.stroke();

    // Timber deck
    ctx.beginPath();
    ctx.ellipse(x, y - 5, 44, 25, 0, 0, TAU);
    ctx.fillStyle = '#C79A62';
    ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 5, 44, 25, 0, 0, TAU);
    ctx.clip();
    ctx.strokeStyle = 'rgba(93,58,38,0.45)';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 18 - 10, y - 32);
      ctx.lineTo(x + i * 18 + 10, y + 21);
      ctx.stroke();
    }
    ctx.restore();
    // Deck highlight
    ctx.beginPath();
    ctx.ellipse(x, y - 10, 36, 17, 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.strokeStyle = 'rgba(255,246,233,0.28)';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Mossy tufts on the rim
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.ellipse(x + s * 37, y + 3, 10, 4.5, s * 0.2, 0, TAU);
      ctx.fillStyle = PAL.grassDark;
      ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
    }

    if (!built) {
      const glow = 0.55 + Math.sin(pulse * 2.2) * 0.15;
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.ellipse(x, y - 5, 34, 19, 0, 0, TAU);
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -pulse * 18;
      ctx.stroke();
      ctx.restore();
      // Cream coin with a bold plus — the universal "build here" mark
      ctx.beginPath();
      ctx.arc(x, y - 7, 14, 0, TAU);
      ctx.fillStyle = '#FFF6E9';
      ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = PAL.mudDark;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y - 7);
      ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 0);
      ctx.stroke();
    } else {
      // Little iron rivets mark a used spot
      ctx.fillStyle = 'rgba(36,26,32,0.45)';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 39, y - 5 + Math.sin(a) * 22, 2.4, 0, TAU);
        ctx.fill();
      }
    }

    if (hot) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.ellipse(x, y - 5, 56, 34, 0, 0, TAU);
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }
    if (selected) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y - 5, 60, 37, 0, 0, TAU);
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 4;
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -pulse * 26;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.restore();
  },

  /* ================= fortress ================= */
  fortress(ctx, x, y, o) {
    o = o || {};
    const hp = o.hp == null ? 1 : o.hp;
    const t = o.t || 0;
    const hurt = o.hurt || 0;
    ctx.save();
    Draw.shadowEllipse(x, y + 26, 92, 30, 0.8);
    // Palisade
    for (let i = -3; i <= 3; i++) {
      const px = x + i * 22;
      const hh = 74 - Math.abs(i) * 6;
      Art.shape(ctx, (c) => {
        c.moveTo(px - 10, y + 26);
        c.lineTo(px - 10, y + 26 - hh);
        c.lineTo(px, y + 20 - hh);
        c.lineTo(px + 10, y + 26 - hh);
        c.lineTo(px + 10, y + 26);
        c.closePath();
      }, i % 2 === 0 ? PAL.mud : PAL.mudDark, 3.5);
    }
    // Gatehouse
    Art.shape(ctx, (c) => c.roundRect(x - 44, y - 34, 88, 62, 12), PAL.stone, 5);
    Art.shape(ctx, (c) => c.roundRect(x - 36, y - 26, 72, 46, 9), PAL.stoneDark, 3);
    // Door
    Art.shape(ctx, (c) => {
      c.moveTo(x - 20, y + 30);
      c.lineTo(x - 20, y - 4);
      c.quadraticCurveTo(x, y - 20, x + 20, y - 4);
      c.lineTo(x + 20, y + 30);
      c.closePath();
    }, PAL.mud, 4);
    ctx.strokeStyle = PAL.mudDark;
    ctx.lineWidth = 3;
    for (let i = -12; i <= 12; i += 12) {
      ctx.beginPath(); ctx.moveTo(x + i, y - 8); ctx.lineTo(x + i, y + 30); ctx.stroke();
    }
    // Snout emblem on the door
    Art.shape(ctx, (c) => c.ellipse(x, y + 12, 14, 10, 0, 0, TAU), PAL.pork, 3);
    Art.shape(ctx, (c) => c.ellipse(x, y + 12, 6, 4, 0, 0, TAU), PAL.porkDeep, 0);
    ctx.fillStyle = PAL.ink;
    ctx.beginPath(); ctx.arc(x - 3, y + 12, 1.6, 0, TAU); ctx.arc(x + 3, y + 12, 1.6, 0, TAU); ctx.fill();
    // Roof
    Art.shape(ctx, (c) => {
      c.moveTo(x - 58, y - 34);
      c.quadraticCurveTo(x, y - 82, x + 58, y - 34);
      c.quadraticCurveTo(x, y - 56, x - 58, y - 34);
      c.closePath();
    }, PAL.straw, 5);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = PAL.strawDark;
    ctx.lineWidth = 2;
    for (let i = -40; i <= 40; i += 13) {
      ctx.beginPath(); ctx.moveTo(x + i, y - 38); ctx.lineTo(x + i * 0.55, y - 58); ctx.stroke();
    }
    ctx.restore();
    // Banners
    for (let s = -1; s <= 1; s += 2) {
      const bx = x + s * 48;
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, y - 40); ctx.lineTo(bx, y - 88); ctx.stroke();
      const flap = Math.sin(t * 3 + s) * 4;
      Art.shape(ctx, (c) => {
        c.moveTo(bx, y - 88);
        c.lineTo(bx + s * 30, y - 84 + flap);
        c.lineTo(bx + s * 26, y - 62 + flap);
        c.lineTo(bx, y - 66);
        c.closePath();
      }, s < 0 ? PAL.danger : PAL.pork, 3);
      Art.shape(ctx, (c) => c.arc(bx + s * 15, y - 75 + flap * 0.6, 5, 0, TAU), PAL.cream, 2);
    }
    // Damage smoke + cracks when damaged
    if (hp < 0.65) {
      ctx.save();
      ctx.globalAlpha = 0.4 + Math.sin(t * 2) * 0.08;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 26, y - 26); ctx.lineTo(x + 18, y - 8); ctx.lineTo(x + 26, y + 6);
      ctx.stroke();
      ctx.restore();
    }
    if (hp < 0.35) {
      for (let i = 0; i < 3; i++) {
        const sy = y - 70 - ((t * 22 + i * 26) % 60);
        ctx.save();
        ctx.globalAlpha = 0.28 - i * 0.06;
        ctx.fillStyle = '#3B2A34';
        ctx.beginPath();
        ctx.arc(x - 26 + Math.sin(t + i) * 12, sy, 9 + i * 3, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    if (hurt > 0) {
      ctx.save();
      ctx.globalAlpha = hurt * 0.55;
      ctx.fillStyle = PAL.danger;
      ctx.beginPath(); ctx.arc(x, y - 10, 74, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  },

  portal(ctx, x, y, t, air) {
    ctx.save();
    Draw.shadowEllipse(x, y + 26, 38, 14, 0.6);
    const pulse = 1 + Math.sin(t * 3) * 0.06;
    // Thorn arch
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.18 + (i / 6) * Math.PI * 0.64;
      const px = x + Math.cos(a) * 42;
      const py = y + 22 - Math.sin(a) * 60;
      Art.thorn(ctx, px, py, 20, 9, a - Math.PI / 2 + 0.3, PAL.thornDark, 3);
    }
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 44, 46, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 44, 46, 0, Math.PI, TAU);
    ctx.stroke();
    // Swirl
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const a0 = t * (i % 2 ? -1.6 : 1.9) + i * 2.1;
      for (let s = 0; s <= 22; s++) {
        const a = a0 + s * 0.22;
        const r = 4 + s * 1.5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r * 1.04;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = i === 1 ? 'rgba(255,232,201,0.55)' : 'rgba(110,78,138,0.9)';
      ctx.lineWidth = 5 - i;
      ctx.stroke();
    }
    ctx.restore();
    // Dark mouth
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 24, 0, 0, TAU);
    ctx.fillStyle = 'rgba(30,18,38,0.72)';
    ctx.fill();
    if (air) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([6, 7]);
      ctx.strokeStyle = '#FFF6E9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 30, 32, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },

  /* ================= pigs ================= */
  /**
   * A chunky sticker pig. Origin is at the belly centre.
   * o: {scale, body, accent, ink, blink, lookX, lookY, gear, tier, breathe, alpha}
   */
  pig(ctx, x, y, o) {
    o = o || {};
    const s = o.scale == null ? 1 : o.scale;
    const body = o.body || PAL.pork;
    const light = Util.shade(body, 0.22);
    const dark = Util.shade(body, -0.16);
    const accent = o.accent || PAL.cream;
    const breathe = o.breathe == null ? 1 : o.breathe;
    const blink = !!o.blink;
    const lookX = o.lookX || 0, lookY = o.lookY || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * (o.flip || 1), s * breathe);

    // Ears
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.translate(side * 19, -20);
      ctx.rotate(side * 0.25);
      Art.shape(ctx, (c) => {
        c.moveTo(-8, 4);
        c.quadraticCurveTo(-2, -16, 12, -12);
        c.quadraticCurveTo(8, 2, 6, 6);
        c.closePath();
      }, dark, 3.5);
      Art.shape(ctx, (c) => {
        c.moveTo(-3, 2);
        c.quadraticCurveTo(0, -8, 7, -7);
        c.quadraticCurveTo(4, 0, 3, 3);
        c.closePath();
      }, PAL.porkDeep, 0);
      ctx.restore();
    }

    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 25, 0, 0, TAU);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 4;
    ctx.stroke();
    // Belly light
    ctx.beginPath();
    ctx.ellipse(0, 8, 17, 13, 0, 0, TAU);
    ctx.fillStyle = light;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    // Top shine
    Art.shine(ctx, -9, -13, 9, 0.45);

    // Snout
    ctx.beginPath();
    ctx.ellipse(0, 9, 13, 9.5, 0, 0, TAU);
    ctx.fillStyle = PAL.porkDeep;
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(36,26,32,0.75)';
    ctx.beginPath(); ctx.ellipse(-4.5, 9.5, 2.2, 3, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.5, 9.5, 2.2, 3, 0, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-9, 6, 3.5, 2.2, -0.4, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();

    // Eyes
    Art.eye(ctx, -10, -5, 5.6, PAL.ink, lookX, lookY, blink);
    Art.eye(ctx, 10, -5, 5.6, PAL.ink, lookX, lookY, blink);
    // Cheeks
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = PAL.danger;
    ctx.beginPath(); ctx.ellipse(-18, 4, 5, 3.4, 0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18, 4, 5, 3.4, -0.2, 0, TAU); ctx.fill();
    ctx.restore();

    // Tier gear: scarf, helmet, laurel
    const tier = o.tier || 0;
    if (tier >= 1) {
      Art.shape(ctx, (c) => {
        c.moveTo(-24, -2);
        c.quadraticCurveTo(0, 8, 24, -2);
        c.lineTo(24, 4);
        c.quadraticCurveTo(0, 14, -24, 4);
        c.closePath();
      }, accent, 3);
      Art.shape(ctx, (c) => c.roundRect(20, -1, 10, 12, 3), Util.shade(accent, -0.12), 2.5);
    }
    if (tier >= 2) {
      Art.shape(ctx, (c) => {
        c.moveTo(-22, -20);
        c.quadraticCurveTo(-18, -38, 0, -38);
        c.quadraticCurveTo(18, -38, 22, -20);
        c.quadraticCurveTo(0, -26, -22, -20);
        c.closePath();
      }, PAL.stone, 3.5);
      ctx.fillStyle = PAL.stoneDark;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.arc(i * 11, -30, 1.8, 0, TAU); ctx.fill();
      }
    }
    if (tier >= 3) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i / 5) * Math.PI;
        const lx = Math.cos(a) * 24, ly = -26 + Math.sin(a) * 12;
        Art.shape(ctx, (c) => c.ellipse(lx, ly, 5, 3, a, 0, TAU), PAL.gold, 2);
      }
    }

    // Hooves
    for (let side = -1; side <= 1; side += 2) {
      Art.shape(ctx, (c) => c.roundRect(side * 12 - 6, 19, 12, 9, 4), PAL.porkDeep, 3);
    }
    ctx.restore();
  },

  /* ================= towers ================= */
  tower(ctx, tower, t, o) {
    o = o || {};
    const def = TOWERS[tower.type];
    const stats = towerStats(tower.type, tower.level);
    const x = tower.x, y = tower.y;
    const bob = Math.sin(t * 2 + tower.phase) * 1.2;
    const blink = tower.isBlinking(t);
    const breathe = 1 + Math.sin(t * 2.4 + tower.phase) * 0.018;
    const aim = tower.aim;
    const tier = tower.level;

    ctx.save();
    // Aura first (support towers)
    if (tower.type === 'bell' && o.showAura !== false) {
      const r = tower.range;
      ctx.save();
      const g = ctx.createRadialGradient(x, y - 8, r * 0.1, x, y - 8, r);
      g.addColorStop(0, 'rgba(255,200,90,0.16)');
      g.addColorStop(0.7, 'rgba(255,200,90,0.06)');
      g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y - 8, r, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // Tower body
    Art.pig(ctx, x, y + bob, {
      scale: 1.16,
      body: def.id === 'frost' ? '#D8EEF5' : (def.id === 'hotsauce' ? '#F8B49B' : (def.id === 'mortar' ? '#D9B49A' : PAL.pork)),
      accent: def.accent,
      blink: blink,
      lookX: Math.cos(aim) * 0.6,
      lookY: Math.sin(aim) * 0.4,
      tier: tier,
      breathe: breathe
    });
    // Weapon
    Art.towerGear(ctx, tower.type, tier, x, y + bob, aim, t, tower, o);
    ctx.restore();
  },

  towerGear(ctx, type, tier, x, y, aim, t, tower, o) {
    ctx.save();
    ctx.translate(x, y - 2);
    switch (type) {
      case 'sling': {
        ctx.rotate(aim);
        const rec = tower.recoil || 0;
        ctx.translate(-rec * 6, 0);
        // Fork
        ctx.strokeStyle = PAL.mudDark;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(6, 8); ctx.lineTo(20, 8); ctx.lineTo(24, -4);
        ctx.moveTo(20, 8); ctx.lineTo(20, -6);
        ctx.stroke();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(6, 8); ctx.lineTo(20, 8); ctx.lineTo(24, -4);
        ctx.moveTo(20, 8); ctx.lineTo(20, -6);
        ctx.stroke();
        // Band
        ctx.strokeStyle = tier >= 3 ? PAL.gold : PAL.cream;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(24, -4);
        ctx.quadraticCurveTo(20 - rec * 8, 4, 20, -6);
        ctx.stroke();
        // Pellet
        ctx.beginPath();
        ctx.arc(20 - rec * 8, 3, 3.4, 0, TAU);
        ctx.fillStyle = PAL.stone;
        ctx.fill();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8; ctx.stroke();
        if (tier >= 3) {
          ctx.beginPath();
          ctx.arc(14 - rec * 8, 6, 2.4, 0, TAU);
          ctx.fillStyle = PAL.stone;
          ctx.fill();
          ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.6; ctx.stroke();
        }
        break;
      }
      case 'mortar': {
        ctx.rotate(aim);
        const rec = tower.recoil || 0;
        ctx.translate(-rec * 8, 0);
        // Support
        Art.shape(ctx, (c) => c.roundRect(0, 6, 26, 8, 4), PAL.mudDark, 3);
        // Barrel
        ctx.save();
        ctx.rotate(-0.16);
        Art.shape(ctx, (c) => c.roundRect(4, -12, 34, 20, 8), PAL.mudDark, 3.5);
        Art.shape(ctx, (c) => c.roundRect(8, -9, 24, 6, 3), PAL.mud, 0);
        Art.shape(ctx, (c) => c.roundRect(34, -14, 9, 24, 4), tier >= 2 ? PAL.straw : PAL.mud, 3);
        ctx.restore();
        // Mud ball
        ctx.beginPath();
        ctx.arc(12 - rec * 4, 10, 7, 0, TAU);
        ctx.fillStyle = PAL.mud;
        ctx.fill();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5; ctx.stroke();
        break;
      }
      case 'frost': {
        // Trough in front
        Art.shape(ctx, (c) => c.roundRect(-20, 8, 44, 18, 7), PAL.stoneDark, 3.5);
        Art.shape(ctx, (c) => c.roundRect(-16, 10, 36, 8, 4), PAL.frost, 0);
        ctx.save();
        ctx.globalAlpha = 0.8;
        for (let i = 0; i < 4; i++) {
          const ix = -12 + i * 9;
          const ih = 6 + Math.sin(t * 3 + i) * 3;
          Art.shape(ctx, (c) => {
            c.moveTo(ix - 3, 10); c.lineTo(ix, 10 - ih); c.lineTo(ix + 3, 10); c.closePath();
          }, '#E9FBFF', 1.4);
        }
        ctx.restore();
        // Frost breath
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(t * 4) * 0.1;
        ctx.fillStyle = PAL.frost;
        ctx.beginPath();
        ctx.ellipse(22, 2, 14, 9, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'ballista': {
        ctx.rotate(aim);
        const rec = tower.recoil || 0;
        ctx.translate(-rec * 10, 0);
        // Stock
        Art.shape(ctx, (c) => c.roundRect(-14, -6, 52, 12, 5), PAL.mud, 3.5);
        // Bow arms
        ctx.strokeStyle = PAL.strawDark;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(22, -6); ctx.quadraticCurveTo(34, -24, 44, -22);
        ctx.moveTo(22, 6); ctx.quadraticCurveTo(34, 24, 44, 22);
        ctx.stroke();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(22, -6); ctx.quadraticCurveTo(34, -24, 44, -22);
        ctx.moveTo(22, 6); ctx.quadraticCurveTo(34, 24, 44, 22);
        ctx.stroke();
        // String
        ctx.strokeStyle = PAL.cream;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(44, -22); ctx.quadraticCurveTo(30 - rec * 8, 0, 44, 22);
        ctx.stroke();
        // Bolt
        ctx.fillStyle = tier >= 3 ? PAL.gold : PAL.straw;
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(8, -3); ctx.lineTo(38, -3); ctx.lineTo(46, 0); ctx.lineTo(38, 3); ctx.lineTo(8, 3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      }
      case 'hotsauce': {
        ctx.rotate(aim);
        // Bottle
        Art.shape(ctx, (c) => c.roundRect(2, -4, 20, 20, 6), '#E2584E', 3.5);
        Art.shape(ctx, (c) => c.roundRect(9, -14, 7, 12, 3), PAL.cream, 3);
        Art.shape(ctx, (c) => c.roundRect(21, -6, 12, 9, 3), PAL.stoneDark, 3);
        ctx.fillStyle = '#FFF6E9';
        ctx.beginPath(); ctx.arc(8, 6, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = PAL.danger;
        ctx.beginPath(); ctx.arc(8, 6, 2.4, 0, TAU); ctx.fill();
        // Flame jet
        if (tower.firing) {
          ctx.save();
          ctx.globalAlpha = 0.85;
          for (let i = 0; i < 3; i++) {
            const fw = 26 + i * 12 + Math.sin(t * 22 + i) * 6;
            ctx.beginPath();
            ctx.moveTo(32, -6 + i * 3);
            ctx.quadraticCurveTo(32 + fw * 0.6, -12 + i * 5, 32 + fw, -2 + i * 5);
            ctx.quadraticCurveTo(32 + fw * 0.6, 4 + i * 5, 32, 2 + i * 3);
            ctx.closePath();
            ctx.fillStyle = i === 0 ? '#FFF6E9' : (i === 1 ? PAL.gold : PAL.flame);
            ctx.fill();
          }
          ctx.restore();
        }
        break;
      }
      case 'bell': {
        // Frame
        ctx.strokeStyle = PAL.mudDark;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-24, 6); ctx.lineTo(-18, -46);
        ctx.moveTo(24, 6); ctx.lineTo(18, -46);
        ctx.moveTo(-20, -46); ctx.lineTo(20, -46);
        ctx.stroke();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        // Bell
        const swing = Math.sin(t * 1.6) * 0.08;
        ctx.save();
        ctx.translate(0, -46);
        ctx.rotate(swing);
        Art.shape(ctx, (c) => {
          c.moveTo(-16, 22);
          c.quadraticCurveTo(-16, -12, 0, -16);
          c.quadraticCurveTo(16, -12, 16, 22);
          c.closePath();
        }, tier >= 3 ? PAL.gold : PAL.straw, 3.5);
        Art.shape(ctx, (c) => c.ellipse(0, 22, 17, 5, 0, 0, TAU), Util.shade(tier >= 3 ? PAL.gold : PAL.straw, -0.2), 3);
        ctx.fillStyle = PAL.mudDark;
        ctx.beginPath(); ctx.arc(0, 27, 4, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      }
      default: break;
    }
    ctx.restore();
  },

  /** Small portrait used in the dock and codex. */
  towerIcon(ctx, type, x, y, r, t) {
    const def = TOWERS[type];
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = Util.rgba(def.color, 0.24);
    ctx.fill();
    ctx.strokeStyle = Util.rgba(PAL.ink, 0.5);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    Art.pig(ctx, 0, r * 0.16, {
      scale: r / 40,
      body: type === 'frost' ? '#D8EEF5' : (type === 'hotsauce' ? '#F8B49B' : (type === 'mortar' ? '#D9B49A' : PAL.pork)),
      accent: def.accent,
      tier: 1,
      breathe: 1,
      lookX: 0.2
    });
    // Tiny role glyph
    ctx.save();
    ctx.translate(r * 0.52, -r * 0.52);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU);
    ctx.fillStyle = def.color; ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PAL.ink;
    if (type === 'sling') { ctx.beginPath(); ctx.arc(0, 0, r * 0.11, 0, TAU); ctx.fill(); }
    else if (type === 'mortar') { ctx.beginPath(); ctx.arc(0, r * 0.04, r * 0.15, 0, TAU); ctx.fill(); }
    else if (type === 'frost') {
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, 0); ctx.lineTo(r * 0.16, 0);
        ctx.rotate(TAU / 3);
        ctx.stroke();
      }
    } else if (type === 'ballista') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, -r * 0.12); ctx.lineTo(r * 0.18, 0); ctx.lineTo(-r * 0.16, r * 0.12);
      ctx.closePath(); ctx.fill();
    } else if (type === 'hotsauce') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.14);
      ctx.quadraticCurveTo(-r * 0.02, -r * 0.16, r * 0.14, 0);
      ctx.quadraticCurveTo(0, r * 0.18, -r * 0.1, r * 0.14);
      ctx.fill();
    } else {
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.13, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  },

  /* ================= enemies ================= */
  /** Baked animation frames for dense waves, one horizontal sheet per type.
      Normal Bramblekin only — bosses and the Root Hulk mini-boss keep full
      vector detail. One canvas per type avoids the browser's canvas-context
      limit that 156 tiny canvases can hit on low-end GPUs. */
  _enemySprites: Object.create(null),
  _enemySheetFailed: Object.create(null),
  _enemySpriteSize: 120,
  swarmPrewarmed: false,

  _enemySheet(def, key) {
    const existing = this._enemySprites[key];
    if (existing) return existing;
    if (this._enemySheetFailed[key]) return null;
    const fps = def.air ? 24 : 12;
    const size = this._enemySpriteSize;
    // Keep each sheet inside a 2048-pixel texture: 12 columns, two rows for
    // 24-frame air enemies. This avoids very wide canvases on old GPUs.
    const cols = Math.min(12, fps);
    const rows = Math.ceil(fps / cols);
    const c = document.createElement('canvas');
    c.width = size * cols;
    c.height = size * rows;
    let g = null;
    try { g = c.getContext('2d'); } catch (e) { g = null; }
    if (!g) { this._enemySheetFailed[key] = true; return null; }
    for (let i = 0; i < fps; i++) {
      const cx = (i % cols) * size;
      const cy = Math.floor(i / cols) * size;
      g.save();
      g.beginPath();
      g.rect(cx, cy, size, size);
      g.clip();
      g.translate(cx + size / 2, cy + size / 2);
      Art.enemy(g, def, 0, 0, {
        t: i / fps, scale: 1, phase: 0,
        rushing: def.tags.indexOf('fast') >= 0
      });
      g.restore();
    }
    const sheet = { canvas: c, frames: fps, cols: cols };
    this._enemySprites[key] = sheet;
    return sheet;
  },

  enemySwarm(ctx, def, x, y, o) {
    const fps = def.air ? 24 : 12;
    let idx = Math.floor((o.t || 0) * fps + (o.phase || 0) * 2.5) % fps;
    if (idx < 0) idx += fps;
    const key = o.type || def.shape;
    const sheet = this._enemySheet(def, key);
    if (!sheet) { Art.enemy(ctx, def, x, y, o); return; }
    const size = this._enemySpriteSize;
    const sx = (idx % sheet.cols) * size;
    const sy = Math.floor(idx / sheet.cols) * size;
    ctx.drawImage(sheet.canvas, sx, sy, size, size, x - size / 2, y - size / 2, size, size);
  },

  /** Build every normal enemy sheet offscreen once, so the first dense wave
      never constructs canvases in the middle of a render frame. */
  prewarmEnemySprites(defs) {
    const table = defs || ENEMIES;
    const keys = Object.keys(table);
    let built = 0;
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k];
      const def = table[key];
      if (!def || def.boss || def.miniBoss || this._enemySprites[key]) continue;
      const sheet = this._enemySheet(def, key);
      if (sheet) built += sheet.frames;
    }
    return built;
  },

  enemy(ctx, def, x, y, o) {
    o = o || {};
    const t = o.t || 0;
    const scale = o.scale || 1;
    const phase = o.phase || 0;
    ctx.save();
    ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
    ctx.translate(x, y);
    const bob = Math.sin(t * 6 + phase) * (def.air ? 5 : 2);
    ctx.translate(0, bob);
    if (o.hurt) {
      // hit flash is drawn on the silhouette by the caller overlay
    }
    const fn = Art['enemy_' + def.shape];
    if (fn) fn(ctx, t, scale, o);
    else Art.enemy_sprout(ctx, t, scale, o);
    ctx.restore();
  },

  enemyEyes(ctx, spread, y, r, color, blink, look, angry) {
    if (angry) {
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = Math.max(2, r * 0.4);
      ctx.beginPath();
      ctx.moveTo(-spread - r * 0.9, y - r * 1.3);
      ctx.lineTo(-spread + r * 0.7, y - r * 0.6);
      ctx.moveTo(spread + r * 0.9, y - r * 1.3);
      ctx.lineTo(spread - r * 0.7, y - r * 0.6);
      ctx.stroke();
    }
    Art.eye(ctx, -spread, y, r, color || PAL.ink, look || 0, 0, blink);
    Art.eye(ctx, spread, y, r, color || PAL.ink, look || 0, 0, blink);
  },

  enemyLegs(ctx, t, count, spreadX, y, len, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const sx = -spreadX + (i / Math.max(1, count - 1)) * spreadX * 2;
      const sw = Math.sin(t * 9 + i * 1.7) * 4;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + sw, y + len);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(sx + sw, y + len, 3.5, 2.5, 0, 0, TAU);
      ctx.fill();
    }
  },

  enemy_sprout(ctx, t, s, o) {
    const def = ENEMIES.sprout;
    const blink = Math.sin(t * 2.1 + (o.phase || 0)) > 0.97;
    ctx.scale(s, s);
    Art.enemyLegs(ctx, t, 2, 7, 12, 9, PAL.thornDark);
    // Stem
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -12); ctx.quadraticCurveTo(3, -24, 0, -30);
    ctx.stroke();
    // Leaf
    Art.shape(ctx, (c) => c.ellipse(9, -28, 9, 5, -0.6 + Math.sin(t * 2) * 0.1, 0, TAU), PAL.grass, 2.5);
    Art.shape(ctx, (c) => c.ellipse(-8, -25, 7, 4, 0.5, 0, TAU), PAL.heal, 2.5);
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, 0, 16, 15, 0, 0, TAU), def.color, 3.5);
    Art.shape(ctx, (c) => c.ellipse(-4, 5, 8, 6, 0, 0, TAU), Util.shade(def.color, 0.12), 0);
    for (let i = 0; i < 4; i++) {
      Art.thorn(ctx, 0, 0, 17, 8, i * 1.6 + 0.4, PAL.thornDark, 2);
    }
    Art.enemyEyes(ctx, 6, -3, 4.4, PAL.ink, blink, 0.2, true);
    // Mouth
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, 7); ctx.lineTo(4, 7);
    ctx.stroke();
  },

  enemy_flea(ctx, t, s, o) {
    const def = ENEMIES.flea;
    const blink = Math.sin(t * 3 + (o.phase || 0)) > 0.94;
    ctx.scale(s, s);
    // Legs
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 2) {
      for (let j = 0; j < 2; j++) {
        const sw = Math.sin(t * 16 + j * 2 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(i * 6, 4 + j * 4);
        ctx.lineTo(i * 12 + sw, 16 + j * 3);
        ctx.stroke();
      }
    }
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, 0, 12, 14, 0, 0, TAU), def.color, 3);
    Art.shape(ctx, (c) => c.ellipse(0, 5, 7, 7, 0, 0, TAU), Util.shade(def.color, 0.15), 0);
    // Antennae
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, -12); ctx.quadraticCurveTo(-10, -22, -14, -18);
    ctx.moveTo(3, -12); ctx.quadraticCurveTo(10, -22, 14, -18);
    ctx.stroke();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.arc(-14, -18, 2, 0, TAU); ctx.arc(14, -18, 2, 0, TAU); ctx.fill();
    Art.enemyEyes(ctx, 5, -3, 4.6, PAL.ink, blink, 0.3, true);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 7, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    if (o.rushing) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = PAL.cream;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-18 - i * 6, -3 + i * 5); ctx.lineTo(-26 - i * 6, -3 + i * 5);
        ctx.stroke();
      }
      ctx.restore();
    }
  },

  enemy_hound(ctx, t, s, o) {
    const def = ENEMIES.hound;
    const blink = Math.sin(t * 2.3 + (o.phase || 0)) > 0.95;
    ctx.scale(s, s);
    // Legs
    Art.enemyLegs(ctx, t, 4, 13, 8, 12, PAL.thornDark);
    // Tail
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.quadraticCurveTo(-30, -10 + Math.sin(t * 8) * 4, -32, -22 + Math.sin(t * 8) * 3);
    ctx.stroke();
    // Body
    Art.shape(ctx, (c) => c.ellipse(2, -2, 22, 14, -0.08, 0, TAU), def.color, 3.5);
    // Spiky mane
    for (let i = 0; i < 4; i++) {
      Art.thorn(ctx, -4 + i * 7, -12, 12, 7, -1.9 + i * 0.16, PAL.thornDark, 2);
    }
    // Head
    Art.shape(ctx, (c) => c.ellipse(20, -6, 13, 11, 0.1, 0, TAU), Util.shade(def.color, 0.08), 3);
    Art.shape(ctx, (c) => c.ellipse(29, -1, 9, 6, 0.1, 0, TAU), Util.shade(def.color, 0.18), 2.5);
    ctx.fillStyle = PAL.ink;
    ctx.beginPath(); ctx.arc(35, -1, 2, 0, TAU); ctx.fill();
    // Teeth
    ctx.fillStyle = PAL.paper;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(26 + i * 4, 2); ctx.lineTo(28 + i * 4, 7); ctx.lineTo(30 + i * 4, 2);
      ctx.closePath(); ctx.fill();
    }
    Art.eye(ctx, 21, -10, 4, def.accent || PAL.danger, 0.4, 0, blink);
    // Ear
    Art.shape(ctx, (c) => { c.moveTo(14, -15); c.lineTo(18, -27); c.lineTo(24, -15); c.closePath(); }, def.color, 2.5);
  },

  enemy_moth(ctx, t, s, o) {
    const def = ENEMIES.moth;
    ctx.scale(s, s);
    const flap = Math.sin(t * 9) * 0.5;
    // Wings
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.rotate(side * flap * 0.35);
      ctx.globalAlpha = 0.82;
      Art.shape(ctx, (c) => {
        c.ellipse(side * 20, -10, 17, 24, side * 0.5, 0, TAU);
      }, '#E9F7DC', 3);
      ctx.globalAlpha = 1;
      Art.shape(ctx, (c) => c.ellipse(side * 24, -6, 8, 12, side * 0.5, 0, TAU), def.color, 0);
      ctx.restore();
    }
    // Fuzzy body
    Art.shape(ctx, (c) => c.ellipse(0, 2, 12, 17, 0, 0, TAU), def.color, 3.5);
    Art.shape(ctx, (c) => c.ellipse(0, 8, 9, 9, 0, 0, TAU), Util.shade(def.color, 0.18), 2);
    // Head
    Art.shape(ctx, (c) => c.arc(0, -16, 12, 0, TAU), Util.shade(def.color, 0.1), 3);
    // Fluff
    ctx.strokeStyle = Util.shade(def.color, 0.35);
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 3, -24); ctx.lineTo(-10 + i * 3 + Math.sin(t + i) * 2, -32);
      ctx.stroke();
    }
    Art.enemyEyes(ctx, 5, -17, 4.2, PAL.ink, false, 0, false);
    Art.shape(ctx, (c) => c.ellipse(0, -10, 4, 2.6, 0, 0, TAU), PAL.ink, 0);
    // Healer glow
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(t * 2) * 0.05;
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
    ctx.restore();
    // Spores
    for (let i = 0; i < 3; i++) {
      const a = t * 1.8 + i * 2.2;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 26, Math.sin(a * 1.3) * 20 - 6, 2.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },

  enemy_wasp(ctx, t, s, o) {
    const def = ENEMIES.wasp;
    ctx.scale(s, s);
    const flap = Math.sin(t * 30) * 0.65;
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.rotate(side * flap * 0.5);
      Art.shape(ctx, (c) => c.ellipse(side * 13, -14, 13, 6, side * -0.4, 0, TAU), '#FFF6E9', 2);
      ctx.restore();
    }
    // Stinger
    Art.thorn(ctx, -12, 2, 16, 7, Math.PI - 0.15, PAL.thornDark, 2.5);
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, 0, 15, 12, 0, 0, TAU), def.color, 3.5);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 3.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 15 - Math.abs(i) * 2, 12, 0, 0.4 + i * 0.5, 0.9 + i * 0.5);
      ctx.stroke();
    }
    ctx.restore();
    // Head
    Art.shape(ctx, (c) => c.arc(12, -4, 9, 0, TAU), Util.shade(def.color, 0.1), 3);
    Art.enemyEyes(ctx, 4, -5, 3.4, PAL.ink, false, 0.4, true);
    // Little legs
    ctx.strokeStyle = PAL.thornDark;
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 10); ctx.lineTo(i * 7, 16 + Math.sin(t * 12 + i) * 2);
      ctx.stroke();
    }
  },

  enemy_brute(ctx, t, s, o) {
    const def = ENEMIES.brute;
    const blink = Math.sin(t * 1.6 + (o.phase || 0)) > 0.96;
    ctx.scale(s, s);
    Art.enemyLegs(ctx, t, 2, 12, 18, 10, PAL.mudDark);
    // Arms
    for (let side = -1; side <= 1; side += 2) {
      Art.shape(ctx, (c) => c.ellipse(side * 25, 2, 11, 16, side * 0.25, 0, TAU), PAL.mudDark, 3.5);
      Art.shape(ctx, (c) => c.arc(side * 27, 16, 8, 0, TAU), PAL.stoneDark, 3);
    }
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, 0, 26, 25, 0, 0, TAU), def.color, 4);
    // Moss patches
    Art.shape(ctx, (c) => c.ellipse(-9, -8, 10, 6, 0.3, 0, TAU), def.accent, 0);
    Art.shape(ctx, (c) => c.ellipse(11, 8, 7, 5, -0.2, 0, TAU), def.accent, 0);
    // Rock facets
    ctx.strokeStyle = 'rgba(36,26,32,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-16, -10); ctx.lineTo(-6, -2); ctx.lineTo(-12, 8);
    ctx.moveTo(12, -14); ctx.lineTo(6, -4); ctx.lineTo(16, 2);
    ctx.stroke();
    // Face plate
    Art.shape(ctx, (c) => c.ellipse(0, -2, 16, 13, 0, 0, TAU), Util.shade(def.color, 0.16), 2.5);
    Art.enemyEyes(ctx, 6, -4, 4.4, def.eye, blink, 0.2, true);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, 7); ctx.lineTo(7, 7);
    ctx.stroke();
    // Tiny thorns
    for (let i = 0; i < 5; i++) {
      const a = -1.2 + i * 0.6;
      Art.thorn(ctx, Math.cos(a) * 22, Math.sin(a) * 20, 11, 6, a, PAL.thornDark, 2);
    }
  },

  enemy_knight(ctx, t, s, o) {
    const def = ENEMIES.knight;
    const blink = Math.sin(t * 2 + (o.phase || 0)) > 0.96;
    ctx.scale(s, s);
    Art.enemyLegs(ctx, t, 2, 9, 16, 10, PAL.thornDark);
    // Cape
    ctx.save();
    ctx.globalAlpha = 0.85;
    Art.shape(ctx, (c) => {
      c.moveTo(-12, -14);
      c.quadraticCurveTo(-26 + Math.sin(t * 3) * 4, 6, -16, 24);
      c.lineTo(0, 16);
      c.lineTo(0, -14);
      c.closePath();
    }, '#4E3A66', 3);
    ctx.restore();
    // Body armour
    Art.shape(ctx, (c) => c.roundRect(-15, -18, 30, 34, 11), def.color, 3.5);
    Art.shape(ctx, (c) => c.roundRect(-10, -12, 20, 22, 8), Util.shade(def.color, 0.14), 0);
    // Pauldrons with thorns
    for (let side = -1; side <= 1; side += 2) {
      Art.shape(ctx, (c) => c.ellipse(side * 18, -12, 10, 9, 0, 0, TAU), def.accent, 3);
      Art.thorn(ctx, side * 20, -20, 12, 6, side > 0 ? -0.7 : Math.PI + 0.7, PAL.thornDark, 2);
    }
    // Helmet
    Art.shape(ctx, (c) => {
      c.moveTo(-13, -18);
      c.quadraticCurveTo(0, -38, 13, -18);
      c.lineTo(11, -6);
      c.lineTo(-11, -6);
      c.closePath();
    }, PAL.stoneDark, 3.5);
    // Visor slit
    Art.shape(ctx, (c) => c.roundRect(-10, -16, 20, 5, 2.5), PAL.ink, 0);
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = def.eye;
    ctx.beginPath(); ctx.arc(-5, -13.5, 1.8, 0, TAU); ctx.arc(5, -13.5, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
    // Shield
    Art.shape(ctx, (c) => {
      c.moveTo(-26, -6);
      c.lineTo(-12, -10);
      c.lineTo(-12, 12);
      c.lineTo(-20, 18);
      c.lineTo(-28, 12);
      c.closePath();
    }, Util.shade(def.color, 0.2), 3);
    Art.shape(ctx, (c) => c.arc(-20, 3, 4, 0, TAU), PAL.thornDark, 0);
    // Blade
    ctx.strokeStyle = PAL.stone;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(16, 4); ctx.lineTo(28, -20);
    ctx.stroke();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, 4); ctx.lineTo(28, -20); ctx.stroke();
    // Idle shield bob
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
    ctx.restore();
    void blink;
  },

  enemy_pod(ctx, t, s, o) {
    const def = ENEMIES.pod;
    ctx.scale(s, s);
    Art.enemyLegs(ctx, t, 2, 8, 16, 8, PAL.grassDark);
    // Shell segments
    Art.shape(ctx, (c) => c.ellipse(0, 0, 22, 24, 0, 0, TAU), def.color, 3.5);
    ctx.strokeStyle = Util.shade(def.color, -0.22);
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 7, 0, 5, 21, 0, 0, TAU);
      ctx.stroke();
    }
    // Cracks glowing
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(t * 4) * 0.25;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-6, -16); ctx.lineTo(0, -4); ctx.lineTo(-5, 6); ctx.lineTo(4, 18);
    ctx.stroke();
    ctx.restore();
    // Face
    Art.enemyEyes(ctx, 7, -6, 4.2, PAL.ink, false, 0, true);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 6, 6, 4, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // Leaf crown
    Art.shape(ctx, (c) => c.ellipse(-8, -24, 10, 5, -0.7, 0, TAU), PAL.grass, 2.5);
    Art.shape(ctx, (c) => c.ellipse(8, -24, 10, 5, 0.7, 0, TAU), PAL.grass, 2.5);
  },

  enemy_mistling(ctx, t, s, o) {
    const def = ENEMIES.mistling;
    const flicker = 0.55 + Math.sin(t * 3.4 + (o.phase || 0)) * 0.35;
    ctx.scale(s, s);
    // Wispy tail
    ctx.save();
    ctx.globalAlpha = 0.5 * flicker;
    Art.shape(ctx, (c) => {
      c.moveTo(-12, 2);
      c.quadraticCurveTo(-20, 20, -2, 22);
      c.quadraticCurveTo(16, 20, 12, 0);
      c.closePath();
    }, def.color, 2.5);
    ctx.restore();
    // Body
    ctx.globalAlpha *= 0.9;
    Art.shape(ctx, (c) => c.ellipse(0, -4, 15, 17, 0, 0, TAU), def.color, 3);
    ctx.save();
    ctx.globalAlpha = 0.4 * flicker;
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.ellipse(0, -6, 11, 12, 0, 0, TAU); ctx.fill();
    ctx.restore();
    Art.enemyEyes(ctx, 5, -6, 4, PAL.ink, false, 0, false);
    // Phase motes
    for (let i = 0; i < 4; i++) {
      const a = t * 2.6 + i * 1.6;
      ctx.save();
      ctx.globalAlpha = 0.45 * flicker;
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 20, -6 + Math.sin(a * 1.4) * 16, 2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },

  enemy_ember(ctx, t, s, o) {
    const def = ENEMIES.ember;
    ctx.scale(s, s);
    // Flame
    const flick = Math.sin(t * 12) * 3;
    ctx.save();
    ctx.globalAlpha = 0.9;
    Art.shape(ctx, (c) => {
      c.moveTo(0, 18);
      c.bezierCurveTo(-16, 8, -13, -8, -2, -22 - flick);
      c.bezierCurveTo(2, -12, 12, -10, 12, 2);
      c.bezierCurveTo(12, 12, 8, 18, 0, 18);
      c.closePath();
    }, def.color, 3.5);
    Art.shape(ctx, (c) => {
      c.moveTo(0, 12);
      c.bezierCurveTo(-8, 4, -6, -6, 0, -12 - flick * 0.4);
      c.bezierCurveTo(6, -6, 8, 2, 0, 12);
      c.closePath();
    }, PAL.gold, 0);
    ctx.restore();
    // Arms
    ctx.strokeStyle = PAL.flame;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-10, 2); ctx.lineTo(-18, -2 + Math.sin(t * 10) * 3);
    ctx.moveTo(10, 2); ctx.lineTo(18, -2 + Math.cos(t * 10) * 3);
    ctx.stroke();
    // Face
    Art.enemyEyes(ctx, 5, -2, 3.6, PAL.ink, false, 0, true);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 5, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // Sparks
    for (let i = 0; i < 3; i++) {
      const sy = -20 - ((t * 30 + i * 18) % 34);
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = PAL.gold;
      ctx.beginPath();
      ctx.arc(Math.sin(t * 4 + i) * 8, sy, 1.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },

  enemy_wisp(ctx, t, s, o) {
    const def = ENEMIES.wisp;
    ctx.scale(s, s);
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.sin(t * 2.4) * 0.08;
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(0, -4, 26, 0, TAU); ctx.fill();
    ctx.restore();
    // Crystal body
    Art.shape(ctx, (c) => {
      c.moveTo(0, -24);
      c.lineTo(14, -8);
      c.lineTo(10, 14);
      c.lineTo(0, 22);
      c.lineTo(-10, 14);
      c.lineTo(-14, -8);
      c.closePath();
    }, def.color, 3.5);
    Art.shape(ctx, (c) => {
      c.moveTo(0, -24); c.lineTo(6, -8); c.lineTo(0, 20); c.lineTo(-6, -8); c.closePath();
    }, '#E9FBFF', 0);
    // Snowflake
    ctx.save();
    ctx.translate(0, -2);
    ctx.strokeStyle = PAL.paper;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
    }
    ctx.restore();
    Art.enemyEyes(ctx, 5, -6, 3.4, PAL.ink, false, 0, true);
    // Floating shards
    for (let i = 0; i < 3; i++) {
      const a = t * 2 + i * 2.1;
      ctx.save();
      ctx.translate(Math.cos(a) * 22, -4 + Math.sin(a * 1.4) * 18);
      ctx.rotate(a);
      Art.shape(ctx, (c) => { c.moveTo(-4, 0); c.lineTo(0, -5); c.lineTo(4, 0); c.lineTo(0, 5); c.closePath(); }, PAL.frost, 1.6);
      ctx.restore();
    }
  },

  enemy_snail(ctx, t, s, o) {
    const def = ENEMIES.snail;
    ctx.scale(s, s);
    // Slime trail
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#FFF6E9';
    ctx.beginPath(); ctx.ellipse(-10, 22, 26, 6, 0, 0, TAU); ctx.fill();
    ctx.restore();
    Art.enemyLegs(ctx, t, 2, 6, 16, 5, '#9BB070');
    // Body
    Art.shape(ctx, (c) => c.ellipse(2, 8, 20, 12, 0, 0, TAU), '#B6D19A', 3.5);
    // Head
    Art.shape(ctx, (c) => c.ellipse(20, 2, 9, 9, 0, 0, TAU), '#B6D19A', 3);
    // Eye stalks
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, -4); ctx.lineTo(20, -16);
    ctx.moveTo(26, -2); ctx.lineTo(28, -14);
    ctx.stroke();
    Art.eye(ctx, 20, -18, 3, PAL.ink, 0, 0, false);
    Art.eye(ctx, 28, -16, 3, PAL.ink, 0, 0, false);
    // Shell
    Art.shape(ctx, (c) => c.arc(-4, -2, 20, 0, TAU), def.accent, 4);
    Art.shape(ctx, (c) => c.arc(-4, -2, 14, 0, TAU), def.color, 2.5);
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 34; i++) {
      const a = i * 0.44;
      const r = 2 + i * 0.36;
      const px = -4 + Math.cos(a) * r, py = -2 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // Sparkle
    ctx.save();
    ctx.globalAlpha = 0.4 + Math.sin(t * 4) * 0.3;
    ctx.fillStyle = PAL.paper;
    ctx.beginPath(); ctx.arc(-10, -12, 3, 0, TAU); ctx.fill();
    ctx.restore();
  },

  enemy_hulk(ctx, t, s, o) {
    const def = ENEMIES.hulk;
    ctx.scale(s, s);
    // Legs
    Art.enemyLegs(ctx, t, 2, 16, 26, 12, PAL.mudDark);
    // Vines
    for (let i = 0; i < 5; i++) {
      const a = -2.6 + i * 0.55;
      ctx.strokeStyle = PAL.grassDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 22);
      ctx.quadraticCurveTo(Math.cos(a) * 46, Math.sin(a) * 38 - 10, Math.cos(a) * 56, Math.sin(a) * 30 - 16);
      ctx.stroke();
    }
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, 0, 36, 34, 0, 0, TAU), def.color, 4.5);
    Art.shape(ctx, (c) => c.ellipse(-8, 8, 22, 18, 0, 0, TAU), PAL.grassDark, 0);
    // Root arms
    for (let side = -1; side <= 1; side += 2) {
      Art.shape(ctx, (c) => {
        c.ellipse(side * 38, 2, 12, 26, side * 0.3, 0, TAU);
      }, PAL.mudDark, 4);
      Art.shape(ctx, (c) => c.arc(side * 42, 22, 12, 0, TAU), Util.shade(PAL.mudDark, 0.1), 3.5);
    }
    // Knot face
    Art.shape(ctx, (c) => c.ellipse(0, -6, 24, 18, 0, 0, TAU), PAL.mudDark, 3);
    Art.enemyEyes(ctx, 9, -8, 5.5, PAL.gold, false, 0.2, true);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, 6); ctx.quadraticCurveTo(0, 11, 9, 6);
    ctx.stroke();
    // Thorns on shoulders
    for (let i = 0; i < 4; i++) {
      Art.thorn(ctx, -24 + i * 16, -28, 14, 7, -1.6 + i * 0.2, PAL.thorn, 2.5);
    }
  },

  enemy_thornjaw(ctx, t, s, o) {
    const def = ENEMIES.thornjaw;
    ctx.scale(s, s);
    // Cape of brambles
    ctx.save();
    ctx.globalAlpha = 0.9;
    Art.shape(ctx, (c) => {
      c.moveTo(-26, -20);
      c.quadraticCurveTo(-52 + Math.sin(t * 2) * 6, 8, -34, 44);
      c.lineTo(0, 32);
      c.lineTo(0, -20);
      c.closePath();
    }, '#3E2A52', 4);
    for (let i = 0; i < 4; i++) Art.thorn(ctx, -30, 10 + i * 8, 18, 8, Math.PI + 0.4, PAL.thorn, 2);
    ctx.restore();
    // Legs
    Art.enemyLegs(ctx, t, 2, 16, 28, 12, PAL.thornDark);
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, -2, 30, 30, 0, 0, TAU), def.color, 4.5);
    // Chest plate
    Art.shape(ctx, (c) => c.ellipse(0, 2, 20, 18, 0, 0, TAU), Util.shade(def.color, 0.12), 0);
    // Head
    Art.shape(ctx, (c) => c.ellipse(0, -26, 25, 20, 0, 0, TAU), Util.shade(def.color, 0.1), 4);
    // Thorn crown
    for (let i = 0; i < 7; i++) {
      Art.thorn(ctx, Math.cos(-Math.PI + i * 0.52) * 22, -36 + Math.sin(i * 0.52) * 8, 16 + (i % 2) * 8, 7, -2.5 + i * 0.5, PAL.thorn, 2.5);
    }
    // Jaw
    Art.shape(ctx, (c) => {
      c.moveTo(-18, -16);
      c.quadraticCurveTo(0, -2, 18, -16);
      c.quadraticCurveTo(0, 4, -18, -16);
      c.closePath();
    }, '#3E2A52', 3);
    ctx.fillStyle = PAL.paper;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-15 + i * 6, -14);
      ctx.lineTo(-12 + i * 6, -6 - (i % 2) * 3);
      ctx.lineTo(-9 + i * 6, -14);
      ctx.closePath();
      ctx.fill();
    }
    Art.enemyEyes(ctx, 10, -30, 6.5, PAL.gold, false, 0, true);
    // Crown gem
    Art.shape(ctx, (c) => c.arc(0, -46, 5, 0, TAU), PAL.danger, 2.5);
    // Boss glow
    ctx.save();
    ctx.globalAlpha = 0.16 + Math.sin(t * 2.4) * 0.05;
    ctx.fillStyle = PAL.danger;
    ctx.beginPath(); ctx.arc(0, -10, 58, 0, TAU); ctx.fill();
    ctx.restore();
  },

  enemy_titan(ctx, t, s, o) {
    const def = ENEMIES.titan;
    ctx.scale(s, s);
    // Legs
    for (let side = -1; side <= 1; side += 2) {
      Art.shape(ctx, (c) => c.roundRect(side * 22 - 14, 18, 28, 22, 9), PAL.mudDark, 4);
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = PAL.accent;
      ctx.beginPath(); ctx.rect(side * 22 - 8, 28, 4, 8); ctx.fill();
      ctx.restore();
    }
    // Arms
    for (let side = -1; side <= 1; side += 2) {
      Art.shape(ctx, (c) => c.ellipse(side * 48, 2, 15, 30, side * 0.18, 0, TAU), PAL.mudDark, 4);
      Art.shape(ctx, (c) => c.arc(side * 52, 30, 14, 0, TAU), PAL.stoneDark, 4);
    }
    // Body
    Art.shape(ctx, (c) => c.ellipse(0, 0, 42, 42, 0, 0, TAU), def.color, 5);
    // Glowing cracks
    ctx.save();
    ctx.globalAlpha = 0.75 + Math.sin(t * 3) * 0.2;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -30); ctx.lineTo(-6, -6); ctx.lineTo(-18, 10); ctx.lineTo(-4, 30);
    ctx.moveTo(20, -24); ctx.lineTo(10, 0); ctx.lineTo(24, 16);
    ctx.stroke();
    ctx.restore();
    // Head
    Art.shape(ctx, (c) => c.ellipse(0, -30, 22, 16, 0, 0, TAU), PAL.stoneDark, 4);
    Art.enemyEyes(ctx, 9, -32, 5.5, PAL.flame, false, 0, true);
    // Moss
    Art.shape(ctx, (c) => c.ellipse(-24, 14, 14, 8, 0.4, 0, TAU), PAL.grass, 0);
    Art.shape(ctx, (c) => c.ellipse(18, 24, 10, 6, -0.2, 0, TAU), PAL.grass, 0);
    // Thorns
    for (let i = 0; i < 6; i++) {
      Art.thorn(ctx, Math.cos(-2.6 + i * 0.5) * 38, Math.sin(-2.6 + i * 0.5) * 38, 16, 8, -2.6 + i * 0.5, PAL.thorn, 2.5);
    }
  },

  enemy_greatbramble(ctx, t, s, o) {
    const def = ENEMIES.greatbramble;
    ctx.scale(s, s);
    const pulse = 1 + Math.sin(t * 2) * 0.035;
    // Root tendrils
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + Math.sin(t * 0.8 + i) * 0.1;
      ctx.strokeStyle = PAL.thornDark;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.quadraticCurveTo(Math.cos(a) * 68, Math.sin(a) * 58 + Math.sin(t * 1.4 + i) * 8, Math.cos(a) * 92, Math.sin(a) * 40 + 20);
      ctx.stroke();
      Art.thorn(ctx, Math.cos(a) * 62, Math.sin(a) * 50 + 6, 18, 9, a, PAL.thorn, 2.5);
    }
    ctx.save();
    ctx.scale(pulse, pulse);
    // Body — a slow organic wobble built from a closed polygon.
    Art.shape(ctx, (c) => {
      c.beginPath();
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const w = 1 + Math.sin(a * 6 + t * 2.2) * 0.055;
        const px = Math.cos(a) * 46 * w;
        const py = Math.sin(a) * 44 * w;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    }, def.color, 5);
    // Inner heart glow
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(t * 2.4) * 0.18;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    g.addColorStop(0, def.accent);
    g.addColorStop(1, 'rgba(226,88,78,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
    ctx.restore();
    // Thorn crown
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      Art.thorn(ctx, Math.cos(a) * 40, Math.sin(a) * 38, 22, 10, a, PAL.thorn, 2.5);
    }
    // Giant eye
    Art.shape(ctx, (c) => c.ellipse(0, -4, 24, 19, 0, 0, TAU), '#FFF6E9', 3.5);
    const look = Math.sin(t * 0.9) * 0.4;
    ctx.save();
    ctx.translate(look * 10, 0);
    Art.shape(ctx, (c) => c.arc(0, -2, 11, 0, TAU), PAL.danger, 2.5);
    Art.shape(ctx, (c) => c.arc(0, -2, 5, 0, TAU), PAL.ink, 0);
    ctx.fillStyle = '#FFF6E9';
    ctx.beginPath(); ctx.arc(-3, -6, 3, 0, TAU); ctx.fill();
    ctx.restore();
    // Mouth
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-18, 22); ctx.quadraticCurveTo(0, 30, 18, 22);
    ctx.stroke();
    ctx.fillStyle = PAL.paper;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 7 - 3, 24); ctx.lineTo(i * 7, 30); ctx.lineTo(i * 7 + 3, 24);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Floating spores
    for (let i = 0; i < 6; i++) {
      const a = t * 1.2 + i * 1.05;
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = PAL.heal;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (56 + Math.sin(t + i) * 8), Math.sin(a * 0.8) * 50, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },

  /** Little enemy portraits for wave previews and the codex. */
  enemyIcon(ctx, id, x, y, size) {
    const def = ENEMIES[id];
    let scale = size / (def.radius * 2.6);
    if (def.boss) scale = size / (def.radius * 2.9);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.62, 0, TAU);
    ctx.fillStyle = 'rgba(36,26,32,0.28)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,233,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, size * 0.6, 0, TAU); ctx.clip();
    Art.enemy(ctx, def, 0, size * 0.13, { t: 0.6, scale: scale, phase: 0, alpha: 1 });
    ctx.restore();
  }
};
