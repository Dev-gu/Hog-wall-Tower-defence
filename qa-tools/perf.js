/* HOGWALL — enemy-spawn performance benchmark (development only).
   Usage: node qa-tools/perf.js [baseUrl]
   Measures spawn, simulation and world-render cost at several enemy counts,
   in a clean scene and in a heavy status/particle scene. Reports p50/p95. */

const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:8731/index.html';
const COUNTS = [100, 400, 800];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=1'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e && e.stack || e)));

  await page.goto(BASE + '?autotest=1&level=l12&difficulty=hogmarshal', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 15000 });
  await page.waitForTimeout(400);

  const out = [];
  // Measure the one-off sprite build cost on a cold cache; the game runs this
  // during first level entry, so no dense frame pays for it.
  const prewarm = await page.evaluate(() => {
    Art._enemySprites = Object.create(null);
    const t0 = performance.now();
    const frames = Art.prewarmEnemySprites(ENEMIES);
    return { ms: +(performance.now() - t0).toFixed(1), frames };
  });
  console.log('PREWARM ' + JSON.stringify(prewarm));
  for (const count of COUNTS) {
    const r = await page.evaluate(async ({ count }) => {
      const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const stat = (times) => {
        const s = times.slice().sort((a, b) => a - b);
        const pick = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
        return { p50: +pick(0.5).toFixed(2), p95: +pick(0.95).toFixed(2), min: +s[0].toFixed(2) };
      };
      AutoTest.enabled = false;
      const play = Game.scene;
      play.briefing = false;
      play.paused = true;
      const m = play.match;
      m.finished = false;
      m.state = 'build';
      m.waitingForFirstTower = true;
      m.countdown = 999;
      m.currentWave = null;
      m.announcement = null;
      m.spawnQueue = [];
      m.spawnIdx = 0;
      m.enemies.length = 0;
      m.enemyPool.length = 0;
      m.towers.length = 0;
      m.fx.length = 0;
      m.puddles.length = 0;
      for (let i = 0; i < play.level.platforms.length; i++) play.level.platforms[i].tower = null;
      Particles.clear();
      Projectiles.clear();
      m.hearts = 99999;
      m.maxHearts = 99999;

      const lanes = play.level.lanes;
      const types = ['sprout', 'flea', 'hound', 'brute', 'knight', 'wasp', 'pod', 'mistling'];
      const spawnBatch = () => {
        for (let i = 0; i < count; i++) {
          const lane = lanes[i % lanes.length];
          const e = m.spawnEnemy(types[i % types.length], lane, (i / count) * lane.length * 0.85);
          if (e) {
            e.maxHp = 1e9;
            e.hp = 1e9;
            e.speed = 0;
          }
        }
      };
      const recycleAll = () => {
        for (let i = 0; i < m.enemies.length; i++) m.enemies[i].active = false;
        m.simulate(1 / 60);
      };

      // Spawn throughput with recycling (the steady-state path).
      spawnBatch();
      recycleAll();
      const tSpawn = performance.now();
      for (let rep = 0; rep < 8; rep++) { spawnBatch(); recycleAll(); }
      const spawnUs = ((performance.now() - tSpawn) / (8 * count)) * 1000;

      // Clean scene: stationary enemies, no towers, no FX.
      spawnBatch();
      spawnBatch(); // extra warm-up for JIT
      while (m.enemies.length > count) m.enemies.pop();
      for (let i = 0; i < m.enemies.length; i++) { m.enemies[i].hp = 1e9; m.enemies[i].speed = 0; }
      // The scene reads this render tier; set it explicitly for the benchmark.
      m.swarm = m.enemies.length > SWARM_THRESHOLD;
      Particles.lod = m.swarm ? 0.45 : 1;
      await pause(40);
      const tFirst = performance.now();
      play.drawWorld(View.ctx);
      const firstDraw = performance.now() - tFirst;
      for (let i = 1; i < 24; i++) play.drawWorld(View.ctx);
      const countBefore = m.enemies.length;
      const drawTimes = [];
      for (let i = 0; i < 40; i++) {
        const t0 = performance.now();
        play.drawWorld(View.ctx);
        drawTimes.push(performance.now() - t0);
      }
      const frameTimes = [];
      for (let i = 0; i < 20; i++) { View.begin(); Game.draw(); }
      for (let i = 0; i < 30; i++) {
        const t0 = performance.now();
        View.begin();
        Game.draw();
        frameTimes.push(performance.now() - t0);
      }
      let t0 = performance.now();
      for (let i = 0; i < 90; i++) m.simulate(1 / 60);
      const simMs = (performance.now() - t0) / 90;
      const drawStats = stat(drawTimes);
      const frameStats = stat(frameTimes);
      // Reproducible before/after: force full vector enemy art on this same
      // machine, then restore the swarm renderer.
      const swarmDraw = Art.enemySwarm;
      Art.enemySwarm = function (ctx, def, x, y, o) {
        Art.enemy(ctx, def, x, y, {
          t: o.t, scale: 1, phase: o.phase,
          blink: Math.sin(o.t * 2.4 + o.phase) > 0.975,
          rushing: def.tags.indexOf('fast') >= 0, alpha: 1
        });
      };
      for (let i = 0; i < 4; i++) play.drawWorld(View.ctx);
      const vectorTimes = [];
      const vectorFrames = count > 200 ? 12 : 24;
      for (let i = 0; i < vectorFrames; i++) {
        const tv = performance.now();
        play.drawWorld(View.ctx);
        vectorTimes.push(performance.now() - tv);
      }
      Art.enemySwarm = swarmDraw;
      await pause(30);
      const vectorStats = stat(vectorTimes);
      const clean = {
        draw: drawStats.p50,
        drawMean: drawTimes.reduce((a, b) => a + b, 0) / drawTimes.length,
        drawMin: drawStats.min,
        drawP95: drawStats.p95,
        frame: frameStats.p50,
        frameP95: frameStats.p95,
        vector: vectorStats.p50,
        vectorMean: vectorTimes.reduce((a, b) => a + b, 0) / vectorTimes.length
      };

      // Heavy scene: every enemy slowed, burning and stunned, plus saturated
      // particles and a full projectile pool. This is the worst-case frame.
      for (let i = 0; i < m.enemies.length; i++) {
        const e = m.enemies[i];
        // A third of the swarm is damaged and mid-hit-flash, so health bars and
        // hurt effects are part of the worst-case measurement.
        if (i % 3 === 0) { e.hp = e.maxHp * 0.55; e.hitFlash = 0.05; }
        else e.hp = 1e9;
        e.applySlow(0.6, 99, m);
        e.applyBurn(4, 99, m, null);
        e.applyStun(99, m);
      }
      Particles.clear();
      Particles.lod = 1;
      for (let i = 0; i < 3; i++) {
        Particles.burst(420 + i * 180, 360 + i * 160, {
          count: 240, color: [PAL.gold, PAL.cream, PAL.porkLight], speed: 420, size: 5, life: 9, grav: 120
        });
      }
      for (let i = 0; i < 240; i++) {
        const target = m.enemies[i % m.enemies.length];
        Projectiles.fire({
          kind: i % 3 === 0 ? 'mud' : (i % 3 === 1 ? 'bolt' : 'pellet'),
          x: target.x - 60, y: target.y - 40, target: target,
          speed: 1, damage: 1, life: 30
        });
      }
      // Match the real swarm setting: glows off, full particle count still drawn.
      Particles.lod = 0.45;
      for (let i = 0; i < 14; i++) play.drawWorld(View.ctx);
      const fxTimes = [];
      for (let i = 0; i < 30; i++) {
        const f0 = performance.now();
        play.drawWorld(View.ctx);
        fxTimes.push(performance.now() - f0);
      }
      t0 = performance.now();
      for (let i = 0; i < 60; i++) m.simulate(1 / 60);
      const fxSimMs = (performance.now() - t0) / 60;
      const fxStats = stat(fxTimes);
      const fx = {
        draw: fxStats.p50,
        drawMean: fxTimes.reduce((a, b) => a + b, 0) / fxTimes.length,
        drawMin: fxStats.min,
        drawP95: fxStats.p95,
        sim: fxSimMs,
        particles: Particles.items.filter((p) => p.active).length,
        projectiles: Projectiles.pool.filter((p) => p.active).length
      };

      return {
        count: m.enemies.length,
        countBefore: countBefore,
        spawnUs: +spawnUs.toFixed(2),
        simMs: +simMs.toFixed(3),
        clean: {
          draw: clean.draw,
          first: +firstDraw.toFixed(2),
          mean: +clean.drawMean.toFixed(2),
          drawMin: clean.drawMin,
          drawP95: clean.drawP95,
          frame: clean.frame,
          frameP95: clean.frameP95,
          vector: clean.vector,
          vectorMean: +clean.vectorMean.toFixed(2)
        },
        fx: {
          draw: fx.draw,
          mean: +fx.drawMean.toFixed(2),
          drawMin: fx.drawMin,
          drawP95: fx.drawP95,
          sim: +fx.sim.toFixed(3),
          particles: fx.particles,
          projectiles: fx.projectiles
        }
      };
    }, { count });
    out.push(r);
    console.log(JSON.stringify(r));
  }

  await browser.close();
  if (errors.length) {
    console.error('PAGE ERRORS:', errors);
    process.exit(1);
  }
  console.log('PERF ' + JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
