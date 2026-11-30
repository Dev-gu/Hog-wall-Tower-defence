/* HOGWALL — live frame cadence in a dense swarm (development only). */
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:8731/index.html';
const COUNTS = [400, 800];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=1'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  await page.goto(BASE + '?autotest=1&level=l12', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__qa && window.__qa.ready);
  await page.waitForTimeout(300);

  for (const count of COUNTS) {
    await page.evaluate(({ count }) => {
      AutoTest.enabled = false;
      const play = Game.scene;
      const m = play.match;
      play.briefing = false;
      play.paused = false;
      m.finished = false; m.state = 'build'; m.waitingForFirstTower = true;
      m.countdown = 999; m.currentWave = null; m.announcement = null;
      m.spawnQueue = []; m.spawnIdx = 0;
      m.enemies.length = 0; m.enemyPool.length = 0; m.towers.length = 0;
      m.fx.length = 0; m.puddles.length = 0;
      for (const p of play.level.platforms) p.tower = null;
      Particles.clear(); Projectiles.clear();
      const lanes = play.level.lanes;
      const types = ['sprout', 'flea', 'hound', 'brute', 'knight', 'wasp', 'pod', 'mistling'];
      for (let i = 0; i < count; i++) {
        const lane = lanes[i % lanes.length];
        const e = m.spawnEnemy(types[i % types.length], lane, (i / count) * lane.length * 0.85);
        e.maxHp = 1e9; e.hp = 1e9; e.speed = 0;
      }
      window.__deltas = [];
      let last = performance.now();
      const sample = (t) => {
        window.__deltas.push(t - last);
        last = t;
        if (window.__deltas.length < 300) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }, { count });
    await page.waitForFunction(() => window.__deltas && window.__deltas.length >= 300, null, { timeout: 20000 });
    const cadence = await page.evaluate(() => {
      const d = window.__deltas.slice(10);
      const s = d.slice().sort((a, b) => a - b);
      const pick = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
      return {
        frames: d.length,
        mean: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2),
        p50: +pick(0.5).toFixed(2),
        p90: +pick(0.9).toFixed(2),
        p99: +pick(0.99).toFixed(2),
        max: +s[s.length - 1].toFixed(2),
        fps: Math.round(Game.fps)
      };
    });
    console.log(count, JSON.stringify(cadence));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
