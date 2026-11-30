/* HOGWALL — pooling/layout regression checks (development only).
   Usage: node qa-tools/pool-check.js [baseUrl] */
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:8731/index.html';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-device-scale-factor=1'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e && e.stack || e)));
  await page.goto(BASE + '?autotest=1&level=l12', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__qa && window.__qa.ready);
  await page.waitForTimeout(300);

  const result = await page.evaluate(() => {
    AutoTest.enabled = false;
    const play = Game.scene;
    const m = play.match;
    play.briefing = false;
    play.paused = true;
    m.finished = false; m.state = 'build'; m.waitingForFirstTower = true;
    m.countdown = 999; m.currentWave = null; m.announcement = null;
    m.spawnQueue = []; m.spawnIdx = 0;
    m.enemies.length = 0; m.enemyPool.length = 0; m.towers.length = 0;
    m.fx.length = 0; m.puddles.length = 0;
    for (const p of play.level.platforms) p.tower = null;
    Particles.clear(); Projectiles.clear();
    m.gold = 9999;
    const failures = [];
    const check = (name, ok, detail) => { if (!ok) failures.push(name + (detail ? ': ' + detail : '')); };
    const lane = play.level.lanes[0];

    // 1. Enemy reuse resets every status and keeps the new definition.
    const a = m.spawnEnemy('brute', lane, lane.length * 0.3);
    a.applySlow(0.5, 9, m);
    a.applyBurn(10, 9, m, null);
    a.applyStun(9, m);
    a.enraged = true;
    a.hp = 0;
    m.killEnemy(a);
    m.simulate(1 / 60); // compacts and recycles
    check('enemy pooled', m.enemies.length === 0 && m.enemyPool.length === 1, 'pool=' + m.enemyPool.length);
    const b = m.spawnEnemy('flea', lane, lane.length * 0.4);
    check('reused object', b === a);
    check('type reset', b.type === 'flea' && b.def === ENEMIES.flea);
    check('status reset', b.slowUntil === 0 && b.burnUntil === 0 && b.stunUntil === 0 && b.enraged === false,
      JSON.stringify({ slow: b.slowUntil, burn: b.burnUntil, stun: b.stunUntil, enraged: b.enraged }));
    check('position reset', b.x > 0 && b.y > 0 && b.active === true);

    // 2. A projectile that processed before a lethal shot must drop its target
    //    before the victim is reset to 0,0.
    Particles.clear(); Projectiles.clear();
    m.enemies.length = 0; m.enemyPool.length = 0;
    const victim = m.spawnEnemy('sprout', lane, lane.length * 0.2);
    victim.hp = 1; victim.maxHp = 1;
    const slowShot = Projectiles.fire({
      kind: 'mud', x: victim.x - 30, y: victim.y, target: victim,
      speed: 40, damage: 1, splash: 40, life: 10
    });
    const killer = Projectiles.fire({
      kind: 'pellet', x: victim.x - 10, y: victim.y, target: victim,
      speed: 5000, damage: 10, life: 10
    });
    check('projectiles fired', !!slowShot && !!killer, String(!!slowShot) + '/' + String(!!killer));
    const lastTx = slowShot ? slowShot.tx : 0;
    const lastTy = slowShot ? slowShot.ty : 0;
    m.simulate(1 / 60); // killer impacts; compaction recycles victim
    check('victim dead', victim.active === false);
    check('early projectile target dropped', slowShot && slowShot.target === null,
      slowShot && slowShot.target ? 'still targeting' : '');
    m.simulate(1 / 60);
    check('aim point not reset', slowShot && !(slowShot.tx === 0 && slowShot.ty === 0),
      slowShot ? JSON.stringify({ tx: Math.round(slowShot.tx), ty: Math.round(slowShot.ty), lastTx: Math.round(lastTx), lastTy: Math.round(lastTy) }) : 'no shot');

    // 3. Building on the selected platform must add the side-panel hitbox.
    const p = play.level.platforms.find((q) => !q.tower);
    m.selectedPlatform = p;
    play.computeLayout();
    const before = play.uiRects.length;
    m.build(p, 'sling');
    play.computeLayout();
    const after = play.uiRects.length;
    const sideHit = play.pointOverUI(play.L.side.x + 40, play.L.side.y + 40);
    check('side panel hitbox after build', after === 4 && sideHit, 'before=' + before + ' after=' + after + ' sideHit=' + sideHit);
    m.selectedPlatform = null;

    // 4. Free lists stay unique and full after churn.
    Particles.clear(); Projectiles.clear();
    m.enemies.length = 0; m.enemyPool.length = 0;
    for (let i = 0; i < 200; i++) m.spawnEnemy('sprout', lane, (i / 200) * lane.length * 0.8);
    for (const e of m.enemies) e.active = false;
    m.simulate(1 / 60);
    for (let i = 0; i < 200; i++) m.spawnEnemy('sprout', lane, (i / 200) * lane.length * 0.8);
    check('enemy churn', m.enemies.length === 200, 'count=' + m.enemies.length);
    for (let i = 0; i < 260; i++) Projectiles.fire({ x: 0, y: 0, tx: 1, ty: 1, damage: 1, life: 10 });
    check('projectiles exhausted', Projectiles.free.length === 0, 'free=' + Projectiles.free.length);
    Projectiles.clear();
    check('projectile free unique', Projectiles.free.length === 260 && new Set(Projectiles.free).size === 260,
      'free=' + Projectiles.free.length + ' unique=' + new Set(Projectiles.free).size);
    Particles.clear();
    for (let i = 0; i < 720; i++) Particles.spawn('dot', 0, 0, { life: 10 });
    check('particles exhausted', Particles.free.length === 0, 'free=' + Particles.free.length);
    Particles.clear();
    check('particle free unique', Particles.free.length === 720 && new Set(Particles.free).size === 720,
      'free=' + Particles.free.length + ' unique=' + new Set(Particles.free).size);

    // 5. Re-entering play (same scene object) must rebuild the HUD hitboxes.
    Game.setScene('title', {}, true);
    Game.setScene('play', { levelId: 'l2' }, true);
    const play2 = Game.scene;
    play2.paused = true;
    check('second entry layout', play2.uiRects.length === 3 && play2.pointOverUI(300, 30),
      'rects=' + play2.uiRects.length + ' overTop=' + play2.pointOverUI(300, 30));

    // 6. Switching matches must clear the previous match's active projectiles.
    const m2 = play2.match;
    const lane2 = play2.level.lanes[0];
    const e2 = m2.spawnEnemy('sprout', lane2, lane2.length * 0.3);
    const sceneShot = Projectiles.fire({
      kind: 'mud', x: e2.x - 20, y: e2.y, target: e2, speed: 30, damage: 1, splash: 30, life: 10
    });
    check('scene shot active', !!sceneShot && sceneShot.active === true);
    Game.setScene('play', { levelId: 'l3' }, true);
    check('projectiles cleared on scene change', Projectiles.free.length === 260,
      'free=' + Projectiles.free.length);

    // 7. Offscreen-context failure must degrade to vector art and procedural
    //    ground, not freeze or show the fatal card.
    const nativeGet = HTMLCanvasElement.prototype.getContext;
    Game.setScene('title', {}, true);
    HTMLCanvasElement.prototype.getContext = function (type, opts) {
      if (this.id === 'stage') return nativeGet.call(this, type, opts);
      return null;
    };
    Art._enemySprites = Object.create(null);
    Art._enemySheetFailed = Object.create(null);
    Art.swarmPrewarmed = false;
    Draw.clearCache();
    Draw._shadowSprite = null;
    Draw._shadowFailed = false;
    let fallbackError = null;
    try {
      Game.setScene('play', { levelId: 'l2' }, true);
      const p2 = Game.scene;
      p2.briefing = false; p2.paused = true;
      const m3 = p2.match;
      const lane2 = p2.level.lanes[0];
      m3.enemies.length = 0;
      for (let i = 0; i < 200; i++) m3.spawnEnemy('sprout', lane2, (i / 200) * lane2.length * 0.8);
      m3.swarm = true;
      View.begin();
      p2.drawWorld(View.ctx);
    } catch (e) {
      fallbackError = e;
    }
    HTMLCanvasElement.prototype.getContext = nativeGet;
    check('offscreen fallback', !Game.fatal && !fallbackError && Game.scene.match.enemies.length === 200,
      fallbackError ? fallbackError.message : ('fatal=' + Game.fatal + ' terrain=' + !!Game.scene.terrain));

    // 8. A thrown getContext must also degrade, not reach the fatal card.
    Game.setScene('title', {}, true);
    HTMLCanvasElement.prototype.getContext = function (type, opts) {
      if (this.id === 'stage') return nativeGet.call(this, type, opts);
      throw new Error('simulated canvas context failure');
    };
    Art._enemySprites = Object.create(null);
    Art._enemySheetFailed = Object.create(null);
    Art.swarmPrewarmed = false;
    Draw.clearCache();
    Draw._shadowSprite = null;
    Draw._shadowFailed = false;
    let throwError = null;
    try {
      Game.setScene('play', { levelId: 'l3' }, true);
      const p3 = Game.scene;
      p3.briefing = false; p3.paused = true;
      const m4 = p3.match;
      const lane3 = p3.level.lanes[0];
      m4.enemies.length = 0;
      for (let i = 0; i < 200; i++) m4.spawnEnemy('sprout', lane3, (i / 200) * lane3.length * 0.8);
      m4.swarm = true;
      View.begin();
      p3.drawWorld(View.ctx);
    } catch (e) {
      throwError = e;
    }
    HTMLCanvasElement.prototype.getContext = nativeGet;
    const throwCount = Game.scene && Game.scene.match ? Game.scene.match.enemies.length : -1;
    check('thrown offscreen fallback', !Game.fatal && !throwError && throwCount === 200 && !document.getElementById('fatal-msg'),
      throwError ? throwError.message : ('fatal=' + Game.fatal + ' count=' + throwCount + ' card=' + !!document.getElementById('fatal-msg')));

    return { failures, errors: Game.lastError ? [Game.lastError] : [] };
  });

  // The backing store must stay under the 4096 texture limit even for wide
  // or short-wide windows where the area cap alone would allow it.
  const sizes = [[5120, 1440], [7680, 1080], [3440, 1440]];
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    const cap = await page.evaluate(() => {
      View.resize();
      return { w: View.canvas.width, h: View.canvas.height, max: View.MAX_CANVAS_DIM };
    });
    if (cap.w > cap.max || cap.h > cap.max) {
      result.failures.push('canvas dimension cap ' + w + 'x' + h + ': ' + JSON.stringify(cap));
    }
  }

  await browser.close();
  const pageErrors = errors.concat(result.errors.map((e) => e.message || String(e)));
  if (result.failures.length || pageErrors.length) {
    console.error(JSON.stringify({ failures: result.failures, pageErrors }, null, 2));
    process.exit(1);
  }
  console.log('POOL_CHECK_OK');
})().catch((e) => { console.error(e); process.exit(1); });
