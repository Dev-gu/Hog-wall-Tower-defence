/* HOGWALL — Playwright QA harness (development only, not part of the game).
   Usage: node qa-tools/playtest.js [baseUrl] [outDir]
   Requires playwright-core and an installed Chrome/Edge. */

const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://127.0.0.1:8731/index.html';
const OUT = process.argv[3] || path.join(__dirname, '..', 'qa');
const results = { errors: [], console: [], failedRequests: [], steps: [], screenshots: [] };

function log(step, extra) {
  results.steps.push({ step, at: new Date().toISOString(), ...(extra || {}) });
  console.log('•', step, extra ? JSON.stringify(extra) : '');
}

async function shot(page, name) {
  const file = path.join(OUT, name + '.jpg');
  await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
  results.screenshots.push(file);
  log('screenshot', { file: name });
}

async function toScreen(page, x, y) {
  const v = await page.evaluate(() => ({ s: View.scale, ox: View.ox, oy: View.oy }));
  return { x: x * v.s + v.ox, y: y * v.s + v.oy };
}

async function clickLogical(page, x, y, opts) {
  const p = await toScreen(page, x, y);
  await page.mouse.click(p.x, p.y, opts);
  await page.waitForTimeout(120);
}

async function moveLogical(page, x, y) {
  const p = await toScreen(page, x, y);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(120);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=1'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') results.console.push({ type: m.type(), text: m.text() });
  });
  page.on('pageerror', (e) => { results.errors.push(String(e && e.stack || e)); console.log('PAGEERROR', e); });
  page.on('requestfailed', (r) => results.failedRequests.push(r.url() + ' ' + (r.failure() && r.failure().errorText)));

  try {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForTimeout(1400);
    log('title loaded', await page.evaluate(() => ({ scene: Game.sceneName, fps: Math.round(Game.fps), err: Game.lastError })));
    await shot(page, '01-title');

    // Hover a menu button for hover styling
    await moveLogical(page, 335, 414);
    await shot(page, '02-title-hover');

    // Campaign
    await clickLogical(page, 335, 414);
    await page.waitForTimeout(700);
    await shot(page, '03-levelselect');
    log('level select', await page.evaluate(() => ({ scene: Game.sceneName, levels: Levels.length, unlocked: Levels.map(l => Game.levelUnlocked(l.id)) })));

    // Difficulty boar
    await clickLogical(page, 1210, 69);
    await page.waitForTimeout(200);
    await shot(page, '04-levelselect-difficulty');
    // back to hogmarshal
    await clickLogical(page, 1110, 69);

    // Enter level 1
    await clickLogical(page, 560, 268);
    await page.waitForTimeout(900);
    await shot(page, '05-briefing');
    log('briefing', await page.evaluate(() => ({ scene: Game.sceneName, level: Game.scene && Game.scene.level && Game.scene.level.name })));

    // Dismiss briefing via its button
    await clickLogical(page, 960, 798);
    await page.waitForTimeout(500);
    await shot(page, '06-play-empty');

    // Click a platform to open the radial build menu
    const plat = await page.evaluate(() => Game.scene.level.platforms.map(p => ({ x: p.x, y: p.y })));
    const p0 = plat[0];
    await clickLogical(page, p0.x, p0.y);
    await page.waitForTimeout(300);
    await shot(page, '07-radial');
    log('radial open', await page.evaluate(() => (Game.scene.radial || []).length));

    // Build a Sling Snout from the first slot of the build menu
    const slot0 = await page.evaluate(() => Game.scene.radial && Game.scene.radial[0] ? { x: Game.scene.radial[0].x, y: Game.scene.radial[0].y } : null);
    if (slot0) await clickLogical(page, slot0.x, slot0.y);
    await page.waitForTimeout(500);
    await shot(page, '08-built');

    // Hover the side panel upgrade button
    await moveLogical(page, 1700, 760);
    await page.waitForTimeout(200);

    // Build a second tower on another platform
    const p1 = plat[Math.min(3, plat.length - 1)];
    await clickLogical(page, p1.x, p1.y);
    await page.waitForTimeout(250);
    await shot(page, '09-radial-second');
    const slot2 = await page.evaluate(() => Game.scene.radial && Game.scene.radial[2] ? { x: Game.scene.radial[2].x, y: Game.scene.radial[2].y } : null);
    if (slot2) await clickLogical(page, slot2.x, slot2.y);
    await page.waitForTimeout(400);
    await shot(page, '09-two-towers');

    // Call the wave
    await page.keyboard.press('Space');
    await page.waitForTimeout(6000);
    await shot(page, '10-combat');
    log('combat state', await page.evaluate(() => {
      const m = Game.scene.match;
      return { wave: m.waveIndex, state: m.state, enemies: m.enemies.length, gold: Math.round(m.gold), hearts: m.hearts, towers: m.towers.length, fps: Math.round(Game.fps) };
    }));

    await page.waitForTimeout(6000);
    await shot(page, '11-combat-later');

    // Speed toggle
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(1500);
    await shot(page, '12-speed');
    await page.keyboard.press('KeyF');

    // Pause overlay
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    await shot(page, '13-pause');

    // Settings from pause
    await clickLogical(page, 960, 488);
    await page.waitForTimeout(400);
    await shot(page, '14-settings-ingame');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    // Open a tower panel and try upgrading
    await clickLogical(page, p0.x, p0.y);
    await page.waitForTimeout(300);
    await shot(page, '15-tower-panel');
    const built = await page.evaluate(() => Game.scene.match.towers.map(t => ({ x: t.x, y: t.y, type: t.type, level: t.level })));
    console.log('towers', JSON.stringify(built));
    await page.evaluate(() => { Game.scene.match.gold += 500; });
    await clickLogical(page, 1700, 758);
    await page.waitForTimeout(400);
    await shot(page, '16-tower-upgraded');

    // Tooltip on an enemy (move over the lane)
    const enemy = await page.evaluate(() => {
      const e = Game.scene.match.enemies.find(e => e.active);
      return e ? { x: e.x, y: e.y } : null;
    });
    if (enemy) {
      await moveLogical(page, enemy.x, enemy.y);
      await shot(page, '17-enemy-tooltip');
    }

    // Victory overlay
    await page.evaluate(() => {
      const m = Game.scene.match;
      m.enemies.length = 0;
      m.spawnQueue.length = 0;
      m.spawnIdx = 0;
      m.waveIndex = m.level.waves.length - 1;
      m.stats.wavesCleared = m.level.waves.length;
      m.finish(true);
      m.stars = 3;
    });
    await page.waitForTimeout(2200);
    await shot(page, '26-victory');

    // Defeat overlay
    await page.evaluate(() => {
      Game.setScene('play', { levelId: 'l2' }, true);
    });
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      const m = Game.scene.match;
      Game.scene.briefing = false;
      m.hearts = 0;
      m.finish(false);
    });
    await page.waitForTimeout(2200);
    await shot(page, '27-defeat');

    // Back to level select, then codex
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.evaluate(() => Game.setScene('levels'));
    await page.waitForTimeout(700);
    await clickLogical(page, 1770, 82);
    await page.waitForTimeout(700);
    await shot(page, '18-title-again');
    await clickLogical(page, 335, 560);
    await page.waitForTimeout(700);
    await shot(page, '19-codex-towers');
    await clickLogical(page, 320, 194);
    await page.waitForTimeout(400);
    await shot(page, '20-codex-enemies');

    // Settings from title
    await page.evaluate(() => Game.setScene('settings'));
    await page.waitForTimeout(700);
    await shot(page, '21-settings');
    await page.evaluate(() => Game.setScene('credits'));
    await page.waitForTimeout(700);
    await shot(page, '22-credits');

    // Autoplay a full level for deep gameplay and error checking
    await page.goto(BASE.replace('index.html', '') + 'index.html?autotest=1&level=l3', { waitUntil: 'load' });
    await page.waitForTimeout(1000);
    await page.evaluate(() => { Game.scene.briefing = false; Game.scene.match.speed = 2; });
    await page.waitForTimeout(10000);
    await shot(page, '23-autotest');
    await page.waitForTimeout(15000);
    await shot(page, '24-autotest-late');
    log('autotest', await page.evaluate(() => ({
      scene: Game.sceneName,
      wave: Game.scene.match.waveIndex,
      enemies: Game.scene.match.enemies.length,
      towers: Game.scene.match.towers.length,
      gold: Math.round(Game.scene.match.gold),
      hearts: Game.scene.match.hearts,
      fps: Math.round(Game.fps),
      qa: window.__qa ? { errors: window.__qa.errors.length, results: window.__qa.results } : null
    })));

    // Responsive checks
    for (const vp of [[1280, 720], [1024, 768], [900, 1600]]) {
      await page.setViewportSize({ width: vp[0], height: vp[1] });
      await page.waitForTimeout(500);
      await shot(page, '25-size-' + vp[0] + 'x' + vp[1]);
    }
  } catch (e) {
    results.errors.push('SCRIPT: ' + (e && e.stack || e));
    console.error('SCRIPT ERROR', e);
  }

  try {
    results.runtime = await page.evaluate(() => ({
      fps: Math.round(Game.fps),
      frameMs: Math.round(Game.frameMs * 10) / 10,
      lastError: Game.lastError,
      qaErrors: window.__qa ? window.__qa.errors : []
    }));
  } catch (e) { /* page may be broken */ }

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(results, null, 2));
  console.log('\n=== errors ===');
  console.log(results.errors.length ? results.errors.join('\n') : 'none');
  console.log('\n=== console warnings/errors ===');
  console.log(results.console.length ? JSON.stringify(results.console.slice(0, 20), null, 2) : 'none');
  console.log('\n=== failed requests ===');
  console.log(results.failedRequests.length ? results.failedRequests.join('\n') : 'none');
  console.log('\nReport written to', path.join(OUT, 'report.json'));
})();
