'use strict';
/* HOGWALL — level data: lanes, waves, build platforms, endless mode.
   Grid: 28 x 13 tiles of 64px starting at (40,150). */

const MAP = { x: 40, y: 150, tile: 64, cols: 28, rows: 13 };

function tileCenter(col, row) {
  return { x: MAP.x + col * MAP.tile + MAP.tile / 2, y: MAP.y + row * MAP.tile + MAP.tile / 2 };
}

function buildLane(points, air) {
  return {
    points: points,
    air: !!air,
    world: points.map((p) => tileCenter(p[0], p[1]))
  };
}

/** Group shorthand: [type, count, gap?, delay?] */
function makeWaves(defs, levelIndex) {
  return defs.map(function (d, i) {
    const groups = d.g.map(function (g) {
      return {
        type: g[0], count: g[1],
        gap: g[2] == null ? 0.7 : g[2],
        delay: g[3] || 0
      };
    });
    const hasBoss = groups.some(function (g) { return ENEMIES[g.type].boss || ENEMIES[g.type].miniBoss; });
    return {
      index: i,
      groups: groups,
      hpMul: 1 + 0.075 * levelIndex + 0.085 * i,
      bossHpMul: 1 + 0.04 * levelIndex + 0.05 * i,
      bonus: 18 + 5 * i + (hasBoss ? 40 : 0),
      boss: !!d.boss || hasBoss,
      note: d.note || ''
    };
  });
}

/**
 * Platforms are grown along the authored lanes so every road has cover on both
 * sides. Positions are snapped to tiles and validated against the lanes.
 */
function makePlatforms(level, count, seed) {
  const rng = Util.mulberry32(seed);
  const lanes = level.lanes;
  const segs = [];
  for (let l = 0; l < lanes.length; l++) {
    const w = lanes[l].world;
    for (let i = 0; i < w.length - 1; i++) segs.push([w[i].x, w[i].y, w[i + 1].x, w[i + 1].y]);
  }
  const airSegs = [];
  for (let l = 0; l < level.airLanes.length; l++) {
    const w = level.airLanes[l].world;
    for (let i = 0; i < w.length - 1; i++) airSegs.push([w[i].x, w[i].y, w[i + 1].x, w[i + 1].y]);
  }
  const fortress = level.lanes[0].world[level.lanes[0].world.length - 1];
  const baseLane = lanes[0].world;
  const totalLen = laneLength(baseLane);
  const used = Object.create(null);
  const candidates = [];

  // Build every plausible mound beside the road, then choose one per stretch.
  const samples = Math.max(48, count * 10);
  for (let i = 0; i < samples; i++) {
    const along = (i + 0.5) / samples;
    const target = pointAlong(baseLane, totalLen * along);
    const dir = directionAlong(baseLane, totalLen * along);
    const nx = -dir.y, ny = dir.x;
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? 1 : -1;
      for (let oi = 0; oi < 5; oi++) {
        const off = (80 + oi * 22) * side;
        const wx = target.x + nx * off;
        const wy = target.y + ny * off;
        let col = Math.round((wx - 72) / MAP.tile);
        let row = Math.round((wy - 182) / MAP.tile);
        col = Util.clamp(col, 0, MAP.cols - 1);
        row = Util.clamp(row, 0, MAP.rows - 1);
        // Never leave a mound half off the board or under the bottom dock.
        if (col < 1 || col > MAP.cols - 2) continue;
        if (row > MAP.rows - 2) continue;
        const key = col + ':' + row;
        if (used[key]) continue;
        const c = tileCenter(col, row);
        let ok = true;
        for (let k = 0; k < segs.length && ok; k++) {
          if (Util.pointSegDist(c.x, c.y, segs[k][0], segs[k][1], segs[k][2], segs[k][3]) < 76) ok = false;
        }
        for (let k = 0; k < airSegs.length && ok; k++) {
          if (Util.pointSegDist(c.x, c.y, airSegs[k][0], airSegs[k][1], airSegs[k][2], airSegs[k][3]) < 46) ok = false;
        }
        if (Util.dist(c.x, c.y, fortress.x, fortress.y) < 104) ok = false;
        for (let k = 0; k < lanes.length && ok; k++) {
          const sp = lanes[k].world[0];
          if (Util.dist(c.x, c.y, sp.x, sp.y) < 96) ok = false;
        }
        if (!ok) continue;
        used[key] = true;
        candidates.push({ x: c.x, y: c.y, col: col, row: row, along: along, side: side });
      }
    }
  }

  // One mound per stretch of road, alternating sides where possible.
  const chosen = [];
  const binCount = count;
  for (let b = 0; b < binCount; b++) {
    const lo = b / binCount, hi = (b + 1) / binCount;
    const pool = candidates.filter((c) => c.along >= lo && c.along < hi);
    if (!pool.length) continue;
    const preferSide = (b % 2 === 0) ? 1 : -1;
    let pick = null;
    for (let pass = 0; pass < 3 && !pick; pass++) {
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (pass < 2 && c.side !== preferSide && pool.length > 2) continue;
        let ok = true;
        for (let k = 0; k < chosen.length; k++) {
          if (Util.dist(c.x, c.y, chosen[k].x, chosen[k].y) < (pass === 2 ? 88 : 104)) { ok = false; break; }
        }
        if (ok) { pick = c; break; }
      }
    }
    if (!pick && pool.length) {
      // Last resort: take the candidate furthest from everything chosen.
      let bestD = -1;
      for (let i = 0; i < pool.length; i++) {
        let d = Infinity;
        for (let k = 0; k < chosen.length; k++) d = Math.min(d, Util.dist(pool[i].x, pool[i].y, chosen[k].x, chosen[k].y));
        if (d > bestD) { bestD = d; pick = pool[i]; }
      }
    }
    if (pick) chosen.push(pick);
  }
  // Sort by road progress so ids read left-to-right along the lane.
  chosen.sort((a, b) => a.along - b.along);
  return chosen.map((c, i) => ({ x: c.x, y: c.y, col: c.col, row: c.row, id: i, tower: null }));
}

function laneLength(world) {
  let n = 0;
  for (let i = 1; i < world.length; i++) n += Util.dist(world[i - 1].x, world[i - 1].y, world[i].x, world[i].y);
  return n;
}

function pointAlong(world, dist) {
  let remaining = Math.max(0, dist);
  for (let i = 1; i < world.length; i++) {
    const a = world[i - 1], b = world[i];
    const seg = Util.dist(a.x, a.y, b.x, b.y);
    if (remaining <= seg || i === world.length - 1) {
      const t = seg === 0 ? 0 : Util.clamp01(remaining / seg);
      return { x: Util.lerp(a.x, b.x, t), y: Util.lerp(a.y, b.y, t) };
    }
    remaining -= seg;
  }
  return world[world.length - 1];
}

function directionAlong(world, dist) {
  let remaining = Math.max(0, dist);
  for (let i = 1; i < world.length; i++) {
    const a = world[i - 1], b = world[i];
    const seg = Util.dist(a.x, a.y, b.x, b.y);
    if (remaining <= seg || i === world.length - 1) {
      const dx = (b.x - a.x) / (seg || 1), dy = (b.y - a.y) / (seg || 1);
      return { x: dx, y: dy };
    }
    remaining -= seg;
  }
  return { x: 1, y: 0 };
}

/* ------------------------------------------------------------------ */
/* Level definitions                                                   */
/* ------------------------------------------------------------------ */

const LEVEL_DEFS = [
  {
    id: 'l1', name: 'First Snort', region: 0, theme: 0,
    blurb: 'A quiet road, a hungry hedge, and one very teachable moment.',
    intro: 'Bramblekin scouts are testing the west road. Show them the wall.',
    gold: 320, hearts: 25, autoWave: 20, platformCount: 14, tutorial: true,
    lanes: [[[0, 6], [6, 6], [6, 2], [13, 2], [13, 9], [20, 9], [20, 5], [27, 5]]],
    airLanes: [[[0, 1], [10, 3], [20, 4], [27, 5]]],
    waves: [
      { g: [['sprout', 8, 0.85]] },
      { g: [['sprout', 10, 0.75]] },
      { g: [['sprout', 8, 0.7], ['flea', 4, 0.5, 2]] },
      { g: [['sprout', 10, 0.65], ['hound', 3, 0.9, 3]] },
      { g: [['flea', 8, 0.45], ['sprout', 8, 0.7, 1]] },
      { g: [['hound', 6, 0.7]] },
      { g: [['brute', 2, 2.4], ['sprout', 10, 0.6, 1.5]] },
      { g: [['brute', 4, 2.0], ['hound', 6, 0.7, 1]], boss: true, note: 'Hold the wall!' }
    ]
  },
  {
    id: 'l2', name: 'Muddy Fork', region: 0, theme: 0,
    blurb: 'Two roads, one gate. The classic pig problem.',
    intro: 'They are coming down both sides of the orchard. Split your pigs or lose the middle.',
    gold: 360, hearts: 20, autoWave: 16, platformCount: 17,
    lanes: [
      [[0, 2], [9, 2], [9, 7], [15, 7], [15, 11], [21, 11], [21, 4], [27, 4]],
      [[0, 10], [6, 10], [6, 7], [15, 7], [15, 11], [21, 11], [21, 4], [27, 4]]
    ],
    airLanes: [[[0, 12], [11, 9], [20, 8], [27, 4]]],
    waves: [
      { g: [['sprout', 10, 0.8]] },
      { g: [['flea', 6, 0.45], ['sprout', 6, 0.7, 1.5]] },
      { g: [['hound', 6, 0.7]] },
      { g: [['sprout', 12, 0.55], ['hound', 4, 0.8, 2]] },
      { g: [['brute', 2, 2.2], ['flea', 8, 0.4, 2]] },
      { g: [['hound', 8, 0.6], ['sprout', 8, 0.6, 2]] },
      { g: [['brute', 3, 2.0], ['hound', 6, 0.7, 1.5]] },
      { g: [['moth', 2, 2.5], ['sprout', 14, 0.5, 1]] },
      { g: [['brute', 4, 1.8], ['flea', 12, 0.35, 1]] },
      { g: [['brute', 5, 1.6], ['hound', 10, 0.55, 1], ['moth', 2, 2.0, 4]], boss: true }
    ]
  },
  {
    id: 'l3', name: 'Orchard Gate', region: 0, theme: 0,
    blurb: 'The Bramblekin learned to fly. Rude.',
    intro: 'Thorn-winged drones are crossing the orchard above the road. Mud Mortars cannot reach them.',
    gold: 380, hearts: 20, autoWave: 16, platformCount: 17,
    lanes: [[[0, 11], [6, 11], [6, 4], [12, 4], [12, 9], [18, 9], [18, 2], [24, 2], [24, 7], [27, 7]]],
    airLanes: [[[0, 1], [8, 3], [16, 4], [24, 2], [27, 7]]],
    waves: [
      { g: [['sprout', 10, 0.8]] },
      { g: [['hound', 8, 0.65]] },
      { g: [['wasp', 5, 1.0], ['sprout', 8, 0.6, 2]], note: 'Air lane open!' },
      { g: [['wasp', 8, 0.8], ['flea', 8, 0.4, 2]] },
      { g: [['brute', 3, 2.2], ['wasp', 5, 0.9, 2]] },
      { g: [['moth', 2, 2.5], ['wasp', 6, 0.8, 1], ['hound', 6, 0.7, 3]] },
      { g: [['wasp', 10, 0.65], ['sprout', 12, 0.5, 1]] },
      { g: [['brute', 4, 2.0], ['wasp', 8, 0.7, 1]] },
      { g: [['moth', 3, 2.0], ['wasp', 10, 0.6, 1], ['hound', 10, 0.55, 2]] },
      { g: [['brute', 5, 1.8], ['wasp', 12, 0.55, 1], ['moth', 2, 2.0, 3]], boss: true }
    ]
  },
  {
    id: 'l4', name: 'Bramblewood Edge', region: 0, theme: 0,
    blurb: 'The trees start here. So do the big ones.',
    intro: 'Something heavy is coming up the old cart track. Build wide, build deep.',
    gold: 420, hearts: 20, autoWave: 16, platformCount: 18,
    lanes: [[[0, 4], [4, 4], [4, 10], [10, 10], [10, 3], [16, 3], [16, 8], [22, 8], [22, 2], [27, 2]]],
    airLanes: [[[0, 12], [7, 10], [15, 7], [22, 5], [27, 2]]],
    waves: [
      { g: [['sprout', 12, 0.75]] },
      { g: [['hound', 8, 0.65]] },
      { g: [['wasp', 6, 0.9], ['sprout', 10, 0.55, 2]] },
      { g: [['brute', 3, 2.0], ['flea', 10, 0.35, 2]] },
      { g: [['knight', 2, 2.4], ['hound', 8, 0.6, 1.5]], note: 'Armoured!' },
      { g: [['moth', 2, 2.4], ['wasp', 8, 0.75, 1]] },
      { g: [['knight', 4, 2.0], ['sprout', 14, 0.45, 1]] },
      { g: [['brute', 5, 1.8], ['wasp', 8, 0.7, 1.5]] },
      { g: [['knight', 5, 1.8], ['moth', 3, 2.0, 2]] },
      { g: [['brute', 6, 1.6], ['wasp', 10, 0.6, 1], ['flea', 12, 0.3, 2]] },
      { g: [['hulk', 1, 1], ['knight', 4, 1.8, 1], ['hound', 8, 0.6, 2]], boss: true, note: 'Root Hulk!' },
      { g: [['hulk', 2, 3.5], ['brute', 6, 1.6, 1], ['wasp', 10, 0.6, 2]], boss: true }
    ]
  },
  {
    id: 'l5', name: 'Sinking Paths', region: 1, theme: 1,
    blurb: 'The road is a suggestion. The mud is not.',
    intro: 'The river has swallowed the low road. Long path, long fight — use the length.',
    gold: 460, hearts: 20, autoWave: 16, platformCount: 19,
    lanes: [[[0, 8], [5, 8], [5, 3], [9, 3], [9, 10], [14, 10], [14, 5], [19, 5], [19, 11], [24, 11], [24, 6], [27, 6]]],
    airLanes: [[[0, 0], [9, 4], [18, 7], [27, 6]]],
    waves: [
      { g: [['sprout', 12, 0.7]] },
      { g: [['flea', 10, 0.35]] },
      { g: [['hound', 10, 0.6]] },
      { g: [['knight', 3, 2.2], ['sprout', 10, 0.55, 1]] },
      { g: [['wasp', 8, 0.8], ['flea', 10, 0.35, 2]] },
      { g: [['brute', 4, 2.0], ['moth', 2, 2.4, 1]] },
      { g: [['knight', 5, 1.9], ['hound', 8, 0.6, 1]] },
      { g: [['wasp', 10, 0.65], ['brute', 4, 1.9, 1]] },
      { g: [['pod', 3, 2.4], ['flea', 12, 0.3, 1]] },
      { g: [['knight', 6, 1.8], ['moth', 3, 2.0, 2]] },
      { g: [['hulk', 2, 4.0], ['brute', 6, 1.6, 2], ['wasp', 10, 0.6, 1]], boss: true }
    ]
  },
  {
    id: 'l6', name: 'Bridge of Sticks', region: 1, theme: 1,
    blurb: 'Two bridges. Both of them are on fire, metaphorically.',
    intro: 'They are flanking across both crossings. One pig cannot watch both ends.',
    gold: 480, hearts: 20, autoWave: 16, platformCount: 18,
    lanes: [
      [[0, 1], [13, 1], [13, 6], [20, 6], [20, 11], [26, 11], [26, 6], [27, 6]],
      [[0, 11], [7, 11], [7, 6], [13, 6], [20, 6], [20, 11], [26, 11], [26, 6], [27, 6]]
    ],
    airLanes: [[[0, 6], [9, 3], [19, 9], [27, 6]]],
    waves: [
      { g: [['sprout', 14, 0.65]] },
      { g: [['flea', 12, 0.32]] },
      { g: [['hound', 10, 0.55]] },
      { g: [['wasp', 8, 0.8], ['sprout', 10, 0.5, 2]] },
      { g: [['brute', 4, 1.9]] },
      { g: [['knight', 4, 2.0], ['hound', 10, 0.55, 1]] },
      { g: [['pod', 4, 2.2], ['wasp', 8, 0.7, 2]] },
      { g: [['moth', 3, 2.2], ['brute', 5, 1.8, 1]] },
      { g: [['knight', 6, 1.8], ['flea', 14, 0.28, 1]] },
      { g: [['wasp', 12, 0.55], ['brute', 6, 1.7, 1]] },
      { g: [['pod', 5, 2.0], ['knight', 6, 1.8, 2], ['moth', 3, 2.0, 1]] },
      { g: [['hulk', 2, 4.5], ['brute', 8, 1.5, 2], ['wasp', 14, 0.5, 1]], boss: true }
    ]
  },
  {
    id: 'l7', name: 'Thorn Marsh', region: 1, theme: 1,
    blurb: 'The healers arrived. The armour came with them.',
    intro: 'Spore Moths are patching up the front line. Kill them before they kill your patience.',
    gold: 500, hearts: 20, autoWave: 15, platformCount: 19,
    lanes: [[[0, 5], [3, 5], [3, 9], [8, 9], [8, 3], [13, 3], [13, 9], [18, 9], [18, 4], [23, 4], [23, 8], [27, 8]]],
    airLanes: [[[0, 12], [8, 8], [17, 5], [27, 8]]],
    waves: [
      { g: [['sprout', 14, 0.65]] },
      { g: [['hound', 10, 0.55]] },
      { g: [['wasp', 8, 0.75], ['flea', 10, 0.3, 2]] },
      { g: [['knight', 4, 2.0], ['moth', 2, 2.6, 1]], note: 'Moths heal — kill them first.' },
      { g: [['pod', 4, 2.2], ['sprout', 12, 0.45, 2]] },
      { g: [['brute', 5, 1.8], ['wasp', 8, 0.7, 1]] },
      { g: [['moth', 4, 2.0], ['knight', 6, 1.8, 1]] },
      { g: [['mistling', 4, 1.6], ['hound', 10, 0.55, 1]] },
      { g: [['wasp', 12, 0.55], ['brute', 6, 1.7, 1]] },
      { g: [['pod', 6, 1.9], ['moth', 4, 2.0, 1], ['knight', 6, 1.8, 3]] },
      { g: [['brute', 8, 1.5], ['mistling', 5, 1.5, 2]] },
      { g: [['hulk', 3, 4.0], ['knight', 8, 1.6, 2], ['moth', 4, 2.0, 1]], boss: true }
    ]
  },
  {
    id: 'l8', name: "Warlord's Toll", region: 1, theme: 1,
    blurb: 'He wants the hollow. He brought hounds.',
    intro: 'Warlord Thornjaw is walking the toll road himself. Everything else is just an escort.',
    gold: 530, hearts: 20, autoWave: 15, platformCount: 20,
    lanes: [[[0, 2], [5, 2], [5, 7], [11, 7], [11, 2], [17, 2], [17, 11], [22, 11], [22, 6], [27, 6]]],
    airLanes: [[[0, 10], [9, 8], [18, 9], [27, 6]]],
    waves: [
      { g: [['sprout', 14, 0.6]] },
      { g: [['flea', 12, 0.3]] },
      { g: [['hound', 12, 0.5], ['wasp', 6, 0.8, 2]] },
      { g: [['knight', 4, 2.0], ['moth', 2, 2.4, 1]] },
      { g: [['brute', 6, 1.7]] },
      { g: [['pod', 5, 2.0], ['wasp', 10, 0.6, 1]] },
      { g: [['mistling', 5, 1.5], ['hound', 12, 0.5, 1]] },
      { g: [['knight', 7, 1.7], ['moth', 4, 2.0, 1]] },
      { g: [['brute', 8, 1.5], ['wasp', 12, 0.55, 1]] },
      { g: [['pod', 6, 1.8], ['mistling', 6, 1.4, 2]] },
      { g: [['knight', 9, 1.5], ['moth', 5, 1.8, 2]] },
      { g: [['thornjaw', 1, 1], ['hound', 10, 0.5, 2]], boss: true, note: 'Warlord Thornjaw!' },
      { g: [['thornjaw', 1, 1], ['brute', 8, 1.5, 2], ['wasp', 12, 0.55, 1]], boss: true }
    ]
  },
  {
    id: 'l9', name: 'Rootways', region: 2, theme: 2,
    blurb: 'The road is a root. The root is awake.',
    intro: 'Mistlings flicker in and out of the world down here. Keep firing.',
    gold: 550, hearts: 20, autoWave: 15, platformCount: 19,
    lanes: [[[0, 9], [4, 9], [4, 3], [9, 3], [9, 8], [14, 8], [14, 2], [19, 2], [19, 10], [24, 10], [24, 5], [27, 5]]],
    airLanes: [[[0, 1], [7, 5], [17, 8], [27, 5]]],
    waves: [
      { g: [['sprout', 16, 0.55]] },
      { g: [['hound', 12, 0.5]] },
      { g: [['wasp', 10, 0.65], ['flea', 12, 0.28, 1]] },
      { g: [['knight', 5, 1.9], ['mistling', 4, 1.5, 1]], note: 'Mistlings phase out — keep firing.' },
      { g: [['brute', 6, 1.7], ['moth', 2, 2.2, 1]] },
      { g: [['pod', 6, 1.9], ['mistling', 6, 1.4, 1]] },
      { g: [['ember', 6, 1.4], ['knight', 6, 1.8, 1]], note: 'Ember Sprites ignore burn.' },
      { g: [['wasp', 14, 0.5], ['brute', 6, 1.6, 1]] },
      { g: [['wisp', 6, 1.4], ['mistling', 8, 1.3, 1]], note: 'Frost Wisps resist slows.' },
      { g: [['pod', 8, 1.7], ['moth', 4, 1.9, 1]] },
      { g: [['knight', 10, 1.4], ['ember', 8, 1.3, 1]] },
      { g: [['hulk', 3, 4.0], ['mistling', 10, 1.2, 2], ['wasp', 12, 0.5, 1]], boss: true }
    ]
  },
  {
    id: 'l10', name: 'The Great Hedge', region: 2, theme: 2,
    blurb: 'A wall of thorn, walking. All of it.',
    intro: 'This is the hedge that ate the forest. Hold the gap and it cannot pass.',
    gold: 570, hearts: 20, autoWave: 15, platformCount: 20,
    lanes: [[[0, 6], [4, 6], [4, 11], [9, 11], [9, 1], [14, 1], [14, 9], [19, 9], [19, 3], [24, 3], [24, 7], [27, 7]]],
    airLanes: [[[0, 0], [10, 5], [20, 8], [27, 7]]],
    waves: [
      { g: [['sprout', 16, 0.5]] },
      { g: [['hound', 14, 0.45]] },
      { g: [['knight', 5, 1.9], ['wasp', 10, 0.6, 1]] },
      { g: [['brute', 7, 1.6], ['flea', 14, 0.25, 1]] },
      { g: [['moth', 4, 1.9], ['pod', 6, 1.8, 1]] },
      { g: [['ember', 8, 1.3], ['wisp', 8, 1.3, 1]] },
      { g: [['knight', 9, 1.5], ['wasp', 14, 0.5, 1]] },
      { g: [['pod', 8, 1.6], ['moth', 5, 1.8, 1]] },
      { g: [['brute', 10, 1.4], ['mistling', 8, 1.3, 1]] },
      { g: [['knight', 11, 1.4], ['ember', 10, 1.2, 1]] },
      { g: [['hulk', 3, 4.0], ['pod', 10, 1.5, 2], ['wasp', 16, 0.45, 1]], boss: true },
      { g: [['brute', 12, 1.3], ['moth', 6, 1.7, 1]] },
      { g: [['hulk', 4, 3.5], ['knight', 12, 1.3, 2], ['wasp', 16, 0.45, 1]], boss: true }
    ]
  },
  {
    id: 'l11', name: 'Cinder Glade', region: 2, theme: 2,
    blurb: 'Fire on one side, frost on the other. Pigs in the middle.',
    intro: 'Ember Sprites and Frost Wisps are marching together. Your best towers cannot do everything.',
    gold: 650, hearts: 20, autoWave: 15, platformCount: 20,
    lanes: [[[0, 2], [7, 2], [7, 10], [13, 10], [13, 3], [19, 3], [19, 10], [24, 10], [24, 5], [27, 5]]],
    airLanes: [[[0, 12], [8, 9], [18, 7], [27, 5]]],
    waves: [
      { g: [['sprout', 16, 0.5]] },
      { g: [['flea', 14, 0.25], ['wasp', 8, 0.6, 1]] },
      { g: [['hound', 14, 0.45]] },
      { g: [['knight', 6, 1.8], ['moth', 3, 2.0, 1]] },
      { g: [['ember', 10, 1.2], ['sprout', 14, 0.4, 1]] },
      { g: [['wisp', 10, 1.2], ['hound', 12, 0.5, 1]] },
      { g: [['brute', 8, 1.5], ['wasp', 12, 0.5, 1]] },
      { g: [['pod', 8, 1.6], ['moth', 4, 1.9, 1]] },
      { g: [['knight', 10, 1.4], ['ember', 12, 1.1, 1]] },
      { g: [['wisp', 12, 1.1], ['mistling', 10, 1.2, 1]] },
      { g: [['brute', 12, 1.3], ['moth', 6, 1.7, 1]] },
      { g: [['hulk', 3, 3.5], ['knight', 10, 1.3, 2], ['wasp', 12, 0.45, 1]], boss: true },
      { g: [['hulk', 3, 3.5], ['ember', 12, 1.0, 2], ['wisp', 12, 1.0, 3]], boss: true }
    ]
  },
  {
    id: 'l12', name: 'Heart of Bramble', region: 2, theme: 2,
    blurb: 'One last road. One last wall. Everything the forest has.',
    intro: 'The Great Bramble is awake, and it is walking to your gate. This is the hollow. Hold it.',
    gold: 640, hearts: 20, autoWave: 15, platformCount: 21,
    lanes: [[[0, 6], [3, 6], [3, 2], [7, 2], [7, 10], [11, 10], [11, 3], [15, 3], [15, 10], [19, 10], [19, 2], [23, 2], [23, 8], [27, 8]]],
    airLanes: [[[0, 12], [7, 8], [16, 5], [27, 8]]],
    waves: [
      { g: [['sprout', 18, 0.45]] },
      { g: [['hound', 16, 0.4], ['wasp', 8, 0.6, 1]] },
      { g: [['knight', 6, 1.8], ['flea', 16, 0.22, 1]] },
      { g: [['brute', 8, 1.5], ['moth', 3, 2.0, 1]] },
      { g: [['pod', 8, 1.6], ['wasp', 14, 0.45, 1]] },
      { g: [['ember', 10, 1.2], ['wisp', 10, 1.2, 1]] },
      { g: [['knight', 12, 1.3], ['mistling', 8, 1.2, 1]] },
      { g: [['brute', 12, 1.3], ['moth', 5, 1.8, 1]] },
      { g: [['titan', 1, 1], ['hound', 12, 0.5, 2]], boss: true, note: 'Bramble Titan!' },
      { g: [['pod', 10, 1.4], ['wasp', 18, 0.4, 1]] },
      { g: [['knight', 14, 1.2], ['ember', 12, 1.1, 1]] },
      { g: [['hulk', 4, 3.5], ['brute', 12, 1.3, 2], ['moth', 6, 1.7, 1]], boss: true },
      { g: [['titan', 2, 6.0], ['wisp', 14, 1.0, 2], ['wasp', 18, 0.4, 1]], boss: true },
      { g: [['hulk', 5, 3.0], ['knight', 16, 1.1, 2], ['ember', 14, 1.0, 1]], boss: true },
      { g: [['greatbramble', 1, 1], ['titan', 1, 8], ['knight', 10, 1.2, 2]], boss: true, note: 'THE GREAT BRAMBLE' }
    ]
  }
];

/* Endless mode: one long winding map, waves generated forever. */
const ENDLESS_DEF = {
  id: 'endless', name: 'Endless Bramble', region: 2, theme: 1,
  blurb: 'No last wave. Only how long the wall stands.',
  intro: 'The hedge does not stop. See how many waves the hollow can take.',
  gold: 560, hearts: 20, autoWave: 12, platformCount: 20, endless: true,
  lanes: [[[0, 6], [7, 6], [7, 10], [14, 10], [14, 3], [21, 3], [21, 9], [26, 9], [26, 5], [27, 5]]],
  airLanes: [[[0, 0], [9, 4], [18, 6], [27, 5]]],
  waves: []
};

function prepareLevel(def) {
  const level = {
    id: def.id,
    name: def.name,
    region: def.region,
    theme: def.theme,
    blurb: def.blurb,
    intro: def.intro,
    gold: def.gold,
    hearts: def.hearts,
    autoWave: def.autoWave,
    tutorial: !!def.tutorial,
    endless: !!def.endless,
    lanes: def.lanes.map(function (p) { return buildLane(p, false); }),
    airLanes: def.airLanes.map(function (p) { return buildLane(p, true); }),
    waves: makeWaves(def.waves, LEVEL_DEFS.indexOf(def)),
    platformCount: def.platformCount
  };
  level.themeDef = THEMES[level.theme];
  level.regionDef = REGIONS[level.region];
  level.platforms = makePlatforms(level, def.platformCount, Util.hashString(def.id));
  level.spawns = level.lanes.map(function (l) { return l.world[0]; });
  level.airSpawns = level.airLanes.map(function (l) { return l.world[0]; });
  level.fortress = level.lanes[0].world[level.lanes[0].world.length - 1];
  level.pathLength = laneLength(level.lanes[0].world);
  level.difficultyLabel = def.id === 'l1' ? 'Gentle' : 'Normal';
  return level;
}

const Levels = LEVEL_DEFS.map(prepareLevel);
const EndlessLevel = prepareLevel(ENDLESS_DEF);

const LEVEL_ORDER = Levels.map(function (l) { return l.id; });

/** Campaign gating: clear the previous level, plus a star gate per region. */
const REGION_STAR_GATES = [0, 8, 17];

function levelById(id) {
  if (id === 'endless') return EndlessLevel;
  for (let i = 0; i < Levels.length; i++) if (Levels[i].id === id) return Levels[i];
  return EndlessLevel;
}

function levelIndexById(id) {
  for (let i = 0; i < Levels.length; i++) if (Levels[i].id === id) return i;
  return -1;
}
