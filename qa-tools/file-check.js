const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await p.goto('file:///C:/Users/Aiden/Desktop/Tower%20defence/index.html', { waitUntil: 'load' });
  await p.waitForTimeout(1400);
  const st = await p.evaluate(() => ({ scene: Game.scene && Game.scene.constructor.name, keys: Object.keys(Game) }));
  await p.screenshot({ path: 'qa/36-file-title.jpg', type: 'jpeg', quality: 88 });
  console.log(JSON.stringify({ ...st, errs }));
  await b.close();
})();
