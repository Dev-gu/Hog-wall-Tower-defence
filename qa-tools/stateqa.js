/* HOGWALL — state & robustness QA: corrupt saves, settings persistence,
   progress/unlock, reset, endless, blur pause, right-click cancel, perf. */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'qa');
const BASE = 'http://127.0.0.1:8731/index.html';
const results = {};
const errors = [];

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 86 });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=1'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });

  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  // 1. Corrupt save recovery
  await page.evaluate(() => localStorage.setItem('hogwall.save.v1', '{not valid json'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(900);
  results.corruptSave = await page.evaluate(() => ({
    scene: Game.sceneName,
    master: Game.settings.master,
    stars: Game.totalStars(),
    error: Game.lastError
  }));
  await shot(page, '28-corrupt-save');

  // 2. Settings persistence across reload
  await page.evaluate(() => {
    Game.settings.uiScale = 1.15;
    Game.settings.colorblind = true;
    Game.settings.reduceFX = true;
    Game.settings.damageNumbers = false;
    Game.settings.master = 0.2;
    Game.saveGame();
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(900);
  results.settingsPersist = await page.evaluate(() => ({
    uiScale: Game.settings.uiScale,
    colorblind: Game.settings.colorblind,
    reduceFX: Game.settings.reduceFX,
    damageNumbers: Game.settings.damageNumbers,
    master: Game.settings.master
  }));

  // 3. UI scale + colourblind in a live level
  await page.evaluate(() => { Game.setScene('play', { levelId: 'l6' }, true); });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const play = Game.scene;
    play.briefing = false;
    const m = play.match;
    m.gold = 3000;
    // Build a full defence quickly, then spawn a wave.
    const types = ['sling', 'frost', 'ballista', 'mortar', 'hotsauce', 'bell'];
    for (let i = 0; i < play.level.platforms.length && i < 10; i++) {
      m.build(play.level.platforms[i], types[i % types.length]);
    }
    m.startWave(true);
  });
  await page.waitForTimeout(4500);
  results.uiScale = await page.evaluate(() => Game.settings.uiScale);
  await shot(page, '29-ui-scale-115-colourblind');

  // 4. Blur auto-pause
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(400);
  results.blurPaused = await page.evaluate(() => Game.scene.paused);
  await page.evaluate(() => { Game.scene.paused = false; });

  // 5. Right-click cancels an armed tower
  await page.evaluate(() => { Game.scene.buildType = 'sling'; });
  await page.mouse.click(700, 600, { button: 'right' });
  await page.waitForTimeout(300);
  results.rightClickClears = await page.evaluate(() => Game.scene.buildType === null);

  // 6. Progress + unlock + Next Level button
  await page.evaluate(() => {
    Game.setScene('play', { levelId: 'l1', difficulty: 'hogmarshal' }, true);
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const play = Game.scene;
    play.briefing = false;
    const m = play.match;
    m.waveIndex = m.level.waves.length - 1;
    m.stats.leaks = 0;
    m.hearts = m.maxHearts;
    m.finish(true);
  });
  await page.waitForTimeout(2300);
  results.progressSaved = await page.evaluate(() => ({
    l1: Game.levelProgress('l1'),
    l2Unlocked: Game.levelUnlocked('l2'),
    stars: Game.totalStars()
  }));
  await shot(page, '30-victory-progress');
  await page.mouse.click(734, 804);
  await page.waitForTimeout(900);
  results.nextLevel = await page.evaluate(() => ({ scene: Game.sceneName, level: Game.scene.level && Game.scene.level.id }));

  // 7. Endless mode + score save
  await page.evaluate(() => { Game.setScene('play', { levelId: 'endless', difficulty: 'hogmarshal' }, true); });
  await page.waitForTimeout(800);
  const endless = await page.evaluate(() => {
    AutoTest.sim = false;
    AutoTest.enabled = false;
    AutoTest.finished = false;
    AutoTest.waveTimer = 0;
    const play = Game.scene;
    play.briefing = false;
    const m = play.match;
    for (let i = 0; i < 60 * 60 * 4 && !m.finished; i++) {
      m.update(1 / 60);
      if (!m.finished) AutoTest.tick(play);
    }
    const before = { waves: m.waveIndex + 1, score: m.score, finished: m.finished, enemies: m.enemies.length, towers: m.towers.length };
    if (!m.finished) { m.finish(false); }
    return { before, best: Game.save.endlessBest, saved: JSON.parse(localStorage.getItem('hogwall.save.v1')).endlessBest };
  });
  results.endless = endless;
  await page.waitForTimeout(2200);
  await shot(page, '31-endless');

  // 8. Reset progress
  results.reset = await page.evaluate(() => {
    Game.resetProgress();
    return { stars: Game.totalStars(), l1: Game.levelProgress('l1'), best: Game.save.endlessBest };
  });

  // 9. Performance on a busy late-game board
  await page.evaluate(() => { Game.setScene('play', { levelId: 'l12', difficulty: 'hogmarshal' }, true); });
  await page.waitForTimeout(700);
  const perf = await page.evaluate(() => {
    AutoTest.sim = false;
    AutoTest.enabled = false;
    AutoTest.finished = false;
    const play = Game.scene;
    play.briefing = false;
    const m = play.match;
    for (let i = 0; i < 60 * 60 * 6 && m.waveIndex < 9 && !m.finished; i++) {
      m.update(1 / 60);
      if (!m.finished) AutoTest.tick(play);
    }
    return { wave: m.waveIndex + 1, towers: m.towers.length, enemies: m.enemies.length };
  });
  await page.waitForTimeout(2500);
  results.perf = await page.evaluate(() => ({
    fps: Math.round(Game.fps),
    frameMs: Math.round(Game.frameMs * 10) / 10,
    towers: Game.scene.match.towers.length,
    enemies: Game.scene.match.enemies.length,
    particles: Particles.pool ? Particles.pool.length : null
  }));
  results.perfState = perf;
  await shot(page, '32-late-game');

  results.errors = errors;
  fs.writeFileSync(path.join(OUT, 'state-report.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})();
