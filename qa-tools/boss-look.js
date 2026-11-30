const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => console.log('ERR', String(e).slice(0, 250)));
  await page.goto('http://127.0.0.1:8731/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    Game.setScene('play', { levelId: 'l12', difficulty: 'hogmarshal' }, true);
    const p = Game.scene; p.briefing = false; const m = p.match;
    m.gold = 5000;
    const types = ['sling','frost','ballista','mortar','hotsauce','bell'];
    for (let i = 0; i < 10; i++) m.build(p.level.platforms[i], types[i % types.length]);
    m.startWave(true);
  });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const m = Game.scene.match;
    const lane = m.level.lanes[0];
    const e = m.spawnAt('titan', lane, 900);
    e.stompTimer = 0.35;
    return { x: e.x, y: e.y, radius: e.radius, boss: e.boss, stomp: !!e.def.stomp, hp: e.maxHp };
  });
  console.log('boss', JSON.stringify(info));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'qa/35-boss-telegraph.jpg', type: 'jpeg', quality: 88 });
  await browser.close();
})();
