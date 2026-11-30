const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [], failed = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  page.on('requestfailed', r => failed.push(r.url()));
  await page.goto('https://dev-gu.github.io/Hog-wall-Tower-defence/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const state = await page.evaluate(() => ({ scene: Game.sceneName, booted: Game.booted, scripts: document.scripts.length }));
  await page.screenshot({ path: 'qa/37-pages-title.jpg', type: 'jpeg', quality: 88 });
  await page.evaluate(() => Game.setScene('levels'));
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'qa/38-pages-levels.jpg', type: 'jpeg', quality: 88 });
  console.log(JSON.stringify({ ...state, errors, failed }));
  await browser.close();
})();
