/* HOGWALL — campaign balance audit. Runs the in-game bot synchronously at
   high speed for every level and difficulty, reporting win rate and leaks.
   Usage: node qa-tools/balance.js [difficulty] */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const DIFF = process.argv[2] || 'hogmarshal';
const OUT = path.join(__dirname, '..', 'qa');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto('http://127.0.0.1:8731/index.html?autotest=1&level=l1', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  const results = [];
  const only = process.argv[3] ? String(process.argv[3]).split(',').map((s) => s.trim().replace(/^l/, '')) : null;
  for (let i = 1; i <= 12; i++) {
    if (only && !only.includes(String(i))) continue;
    const id = 'l' + i;
    const r = await page.evaluate(async ({ id, diff }) => {
      AutoTest.sim = false;
      AutoTest.enabled = false;
      AutoTest.finished = false;
      AutoTest.towerPlanIndex = 0;
      AutoTest.lastWave = -1;
      AutoTest.waveTimer = 0;
      Game.setScene('play', { levelId: id, difficulty: diff, seed: 12345 }, true);
      const play = Game.scene;
      play.briefing = false;
      const m = play.match;
      AutoTest.levelId = id;
      AutoTest.difficulty = diff;
      const step = 1 / 60;
      let guard = 0;
      const cap = 60 * 60 * 25; // 25 simulated minutes
      while (!m.finished && guard < cap) {
        m.update(step);
        if (!m.finished) AutoTest.tick(play);
        guard++;
      }
      return {
        level: id,
        name: play.level.name,
        won: !!m.won,
        finished: !!m.finished,
        waves: m.waveIndex + 1,
        waveCount: play.level.waves.length,
        stars: m.stars,
        hearts: m.hearts,
        maxHearts: m.maxHearts,
        leaks: m.stats.leaks,
        kills: m.stats.kills,
        towers: m.towers.length,
        gold: Math.round(m.gold),
        time: Math.round(m.time),
        simSeconds: Math.round(guard / 60)
      };
    }, { id, diff: DIFF }).catch((e) => ({ level: id, error: String(e).slice(0, 300) }));
    results.push(r);
    console.log(id, JSON.stringify(r));
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'balance-' + DIFF + '.json'), JSON.stringify({ difficulty: DIFF, results, errors }, null, 2));
  const wins = results.filter((r) => r.won).length;
  const avgStars = results.reduce((a, r) => a + (r.stars || 0), 0) / results.length;
  console.log('\nSUMMARY', DIFF, 'wins', wins + '/12', 'avgStars', avgStars.toFixed(2));
  console.log('errors', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
