'use strict';
/* HOGWALL — autoplay bot and QA hooks.
   Open index.html?autotest=1 (visible bot) or ?sim=1 (headless-ish fast run).
   Public hooks live on window.__qa for automated playtesting. */

const AutoTest = {
  enabled: false,
  sim: false,
  speed: 1,
  started: false,
  levelId: 'l1',
  difficulty: 'hogmarshal',
  log: [],
  waveTimer: 0,
  lastWave: -1,
  towerPlanIndex: 0,
  finished: false,

  boot() {
    const params = new URLSearchParams(window.location.search);
    this.sim = params.get('sim') === '1';
    this.enabled = params.get('autotest') === '1' || this.sim;
    if (!this.enabled) return;
    if (params.get('level')) this.levelId = params.get('level');
    if (params.get('difficulty')) this.difficulty = params.get('difficulty');
    window.__qa = {
      errors: [],
      results: [],
      ready: false,
      log: (m) => this.log.push(m)
    };
    this.startRun();
  },

  startRun() {
    Game.setScene('play', { levelId: this.levelId, difficulty: this.difficulty, seed: 12345 }, true);
    const play = Game.scene;
    if (!play || play === undefined) return;
    play.briefing = false;
    play.match.speed = this.sim ? 3 : this.speed;
    window.__qa.match = play.match;
    window.__qa.level = this.levelId;
    window.__qa.ready = true;
    this.log.push('start ' + this.levelId + ' ' + this.difficulty);
  },

  /** Called by PlayScene each frame when enabled. */
  tick(play) {
    if (!play || !play.match) return;
    const m = play.match;
    if (m.finished) {
      if (!this.finished) {
        this.finished = true;
        const summary = {
          level: this.levelId,
          difficulty: this.difficulty,
          won: m.won,
          waves: m.waveIndex + 1,
          stars: m.stars,
          kills: m.stats.kills,
          leaks: m.stats.leaks,
          gold: Math.round(m.gold),
          hearts: m.hearts,
          time: Math.round(m.time),
          towers: m.towers.length,
          score: m.score
        };
        this.log.push('RESULT ' + JSON.stringify(summary));
        if (window.__qa) window.__qa.results.push(summary);
        // Prepare for a second run when simulating the whole campaign.
        if (this.sim) {
          const idx = levelIndexById(this.levelId);
          if (idx >= 0 && idx < Levels.length - 1) {
            this.levelId = Levels[idx + 1].id;
            this.finished = false;
            this.towerPlanIndex = 0;
            this.lastWave = -1;
            setTimeout(() => this.startRun(), 250);
          } else {
            this.log.push('CAMPAIGN COMPLETE');
            if (window.__qa) window.__qa.complete = true;
          }
        }
      }
      return;
    }
    if (play.briefing) { play.briefing = false; return; }
    if (play.paused) play.paused = false;

    // Buy and upgrade towers with a simple greedy plan.
    const gold = m.gold;
    const want = this.pickTowerType(m);
    if (want) {
      const spot = this.pickSpot(play, want);
      if (spot && gold >= TOWERS[want].tiers[0].cost) m.build(spot, want);
    } else if (m.towers.length >= 6) {
      const up = this.pickUpgrade(m);
      if (up && (gold > 150 || m.towers.length >= 12)) m.upgrade(up);
    }

    // Use both abilities whenever a real cluster is on the road.
    if (m.state === 'wave') {
      const target = this.bestCluster(m);
      if (target) {
        if (m.abilities.squeal.cd <= 0) m.useAbility('squeal', target.x, target.y);
        if (m.abilities.slide.cd <= 0) m.useAbility('slide', target.x, target.y);
      }
    }

    // Build first, then call the next wave as soon as nothing useful is affordable.
    if (m.state === 'build' && !m.waitingForFirstTower) {
      this.waveTimer += 1 / 60;
      const early = Math.min(60, Math.round(m.countdown) * 6);
      const stillBuying = want && gold >= TOWERS[want].tiers[0].cost;
      if ((!stillBuying && this.waveTimer > 1.0) || early >= 40) {
        this.waveTimer = 0;
        m.startWave(true);
      }
    }
  },

  pickTowerType(m) {
    const counts = {};
    for (let i = 0; i < m.towers.length; i++) counts[m.towers[i].type] = (counts[m.towers[i].type] || 0) + 1;
    // A rounded army: cheap early coverage, then air answers, control and support.
    const quota = { sling: 3, frost: 2, ballista: 4, mortar: 2, hotsauce: 2, bell: 1 };
    const order = ['sling', 'frost', 'ballista', 'mortar', 'hotsauce', 'bell'];
    for (let i = 0; i < order.length; i++) {
      const t = order[i];
      if ((counts[t] || 0) < quota[t] && m.gold >= TOWERS[t].tiers[0].cost) return t;
    }
    return null;
  },

  pickSpot(play, type) {
    const m = play.match;
    const def = TOWERS[type];
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < play.level.platforms.length; i++) {
      const p = play.level.platforms[i];
      if (p.tower) continue;
      // Prefer spots that cover the most road.
      let cover = 0;
      for (let l = 0; l < play.level.lanes.length; l++) {
        const w = play.level.lanes[l].world;
        for (let s = 1; s < w.length; s++) {
          for (let k = 0; k <= 6; k++) {
            const x = Util.lerp(w[s - 1].x, w[s].x, k / 6);
            const y = Util.lerp(w[s - 1].y, w[s].y, k / 6);
            if (Util.dist(p.x, p.y, x, y) <= def.tiers[0].range) cover++;
          }
        }
      }
      // Air-capable towers also value the flight path, or flyers slip past.
      if (def.air) {
        for (let l = 0; l < play.level.airLanes.length; l++) {
          const w = play.level.airLanes[l].world;
          for (let s = 1; s < w.length; s++) {
            for (let k = 0; k <= 6; k++) {
              const x = Util.lerp(w[s - 1].x, w[s].x, k / 6);
              const y = Util.lerp(w[s - 1].y, w[s].y, k / 6);
              if (Util.dist(p.x, p.y, x, y) <= def.tiers[0].range) cover += 1.5;
            }
          }
        }
      }
      const score = cover + (type === 'frost' || type === 'bell' ? 0 : 0);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  },

  pickUpgrade(m) {
    let best = null, lowest = Infinity;
    for (let i = 0; i < m.towers.length; i++) {
      const t = m.towers[i];
      if (!t.canUpgrade()) continue;
      const cost = t.upgradeCost();
      if (cost <= m.gold && cost < lowest) { lowest = cost; best = t; }
    }
    return best;
  },

  bestCluster(m) {
    let best = null, bestN = 0;
    for (let i = 0; i < m.enemies.length; i++) {
      const e = m.enemies[i];
      if (!e.active) continue;
      let n = 0;
      for (let j = 0; j < m.enemies.length; j++) {
        const o = m.enemies[j];
        if (o.active && Util.dist(e.x, e.y, o.x, o.y) < 130) n++;
      }
      if (n > bestN) { bestN = n; best = e; }
    }
    return bestN >= 2 ? best : null;
  }
};

window.AutoTest = AutoTest;

/* Hook the bot into the play scene without touching game logic elsewhere. */
(function () {
  if (typeof PlayScene === 'undefined') return;
  const baseUpdate = PlayScene.update;
  PlayScene.update = function (dt) {
    baseUpdate.call(this, dt);
    if (AutoTest.enabled && !this.showSettings) {
      if (this.briefing) this.briefing = false;
      AutoTest.tick(this);
      if (Game.sceneName === 'play' && this.match) window.__qa.match = this.match;
    }
  };
})();
