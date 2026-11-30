const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => console.log('ERR', String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:8731/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    Game.save.progress = {
      l1: { stars: 3, best: 1200, cleared: true, difficulty: 'hogmarshal' },
      l2: { stars: 2, best: 980, cleared: true, difficulty: 'hogmarshal' },
      l3: { stars: 1, best: 700, cleared: true, difficulty: 'hogmarshal' }
    };
    Game.saveGame();
    Game.setScene('levels', {}, true);
    Game.settings.colorblind = true;
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'qa/33-levelselect-stars.jpg', type: 'jpeg', quality: 88 });
  await page.evaluate(() => { Game.setScene('play', { levelId: 'l3' }, true); });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const p = Game.scene; p.briefing = false; const m = p.match;
    m.gold = 2000;
    const types = ['sling','frost','ballista','mortar','hotsauce','bell'];
    for (let i = 0; i < 8; i++) m.build(p.level.platforms[i], types[i % types.length]);
    m.startWave(true);
  });
  await page.waitForTimeout(9000);
  const e = await page.evaluate(() => {
    const en = Game.scene.match.enemies.find(x => x.active);
    return en ? { x: en.x, y: en.y, type: en.def.id } : null;
  });
  if (e) await page.mouse.move(e.x, e.y);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'qa/34-colorblind-badges.jpg', type: 'jpeg', quality: 88 });
  await browser.close();
})();
