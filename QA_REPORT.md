# HOGWALL — QA report

**Verdict: ship.** No open CRITICAL or MAJOR defects. All findings below were fixed and
re-verified, including cross-scene resets, the cold-start/mini-boss findings, and the
low-end memory/crash hardening. Limitations are listed at the end.

## Method

| Area | How |
|---|---|
| Static | `node --check` on all 22 JS files; grep for `TODO`/`FIXME`/`debugger`/`console.log`; load-order audit of `index.html` |
| Browser | Playwright 1.65 driving installed Chrome, page errors and console captured on every run |
| Sizes | 1920×1080, 1280×720, 1024×768, 900×1600 (portrait letterbox) |
| Flows | Title → level select → level 1 briefing → build → wave → pause → settings → codex → victory → next level; defeat; endless; reset |
| State | `qa-tools/stateqa.js`: corrupt save, settings persistence, blur auto-pause, right-click cancel, unlock chain, endless score save, progress reset |
| Balance | `qa-tools/balance.js`: bot plays all 12 levels on all three difficulties |
| Performance | Headless Chrome, 1920×1080, late waves, frame-time overlay and 10 s sample |
| Constraints | 4K-CSS/DPR-2 surface, software rendering with a 64 MB GPU-memory flag, and 6× CPU throttling |

## Issues found and fixed

| # | Severity | Issue | Fix |
|---|---|---|---|
| 1 | CRITICAL | `ctx.circle()` calls (non-existent API) crashed tower and art rendering in nine places | Replaced with `ctx.arc`; added a custom blob path for the final boss |
| 2 | CRITICAL | `Art.blob` was called with the wrong signature for wasp drones, throwing on the first air wave | Corrected the call and guarded the helper |
| 3 | CRITICAL | Autotest never booted: the URL check ran after `AutoTest` was already defined | Fixed the boot guard; `?autotest=1` and `?sim=1` both work |
| 4 | MAJOR | Generated build mounds landed on lanes, screen edges and blocked chokepoints | Rewrote `makePlatforms`: lane-adjacent bins, edge rejection, minimum spacing; counts now 14–21 |
| 5 | MAJOR | Radial build menu ran off-screen at edge platforms | Ring is clamped to the stage; edge platforms switch to a vertical six-icon column |
| 6 | MAJOR | Colourblind players had no way to read air/armour/heal/boss | Added optional shape badges above enemies and updated the setting tooltip |
| 7 | MAJOR | Boss stomp damaged and stunned towers with no warning | Added a 0.9 s dashed danger ring, fill pulse and “!” marker; verified with a spawned Titan |
| 8 | MAJOR | Level 11 was unwinnable for the reference bot after wave tuning | Starting gold 600→650, final hulk packs 4→3; bot now clears it |
| 9 | MINOR | Wave preview overflowed and hid the countdown | Redesigned: header strip, two-column enemy list, threat chips, progress bar |
| 10 | MINOR | Dock card names clipped at 115 % UI scale | Smaller maximum name size, hotkey moved to the corner; tested at 115 % |
| 11 | MINOR | Tooltip drew under the dock / off the top bar | Clamped to the play area |
| 12 | MINOR | Victory/defeat cards showed hints and tooltips behind them | Suppressed while paused, briefing, settings or finished |
| 13 | MINOR | Placing a tower kept it armed, so the next click built again | Build type clears after placement; Esc always pauses when nothing is armed |
| 14 | MINOR | Region copy on level select was low contrast over scenery | Added a scrim and dropped scenery alpha to 0.08 |
| 15 | MINOR | Stars were a cramped shoulder badge, partly outside the disc | Now a centred row of filled stars above each cleared node |
| 16 | MINOR | Tree canopy highlight read as a pale balloon | Smaller, offset highlight |
| 17 | POLISH | Title logo band read as a pole through the pigs' ears | Removed the band, added an inner gold shield trim and six marching pigs |
| 18 | POLISH | Empty star slots added noise to every locked node | Only earned stars are drawn |
| 19 | POLISH | Bosses were the same visual size as brutes | Boss art scaled 1.45×; badges and warning markers offset to match |
| 20 | POLISH | Target-mode buttons and settings rows had uneven widths/spacing | Fixed widths and spacing |
| 21 | MAJOR | Enemy pooling could leave `hoverEnemy` pointing at a recycled object whose `def` was cleared, crashing the tooltip draw | Guarded the hover reference and verified the full Playwright flow is error-free |
| 22 | MAJOR | The cached layout outlived the scene: re-entering play left `uiRects` empty until a platform was selected, so top-bar hover and click-through were wrong | Invalidated the cache in `PlayScene.enter`; `pool-check` now asserts a second entry rebuilds three HUD hitboxes |
| 23 | MAJOR | Active projectiles survived a level change and could splash the next match | `Match` now clears the projectile pool on construction; `pool-check` switches levels with a live shot and asserts the pool is full |
| 24 | MINOR | The first dense frame built 120 px sprite canvases mid-render (13.6 / 19.5 / 22.4 ms cold at 151 / 400 / 800) | Prewarm all 156 normal frames on first level entry (~8 ms); first 800-enemy frame now ~2.5 ms; `perf.js` reports prewarm cost |
| 25 | MINOR | The Root Hulk mini-boss used swarm sprites while presented as boss-class | Excluded `miniBoss` from LOD; bosses and the mini-boss keep full vector detail |
| 26 | MAJOR | A 4K-CSS/DPR-2 surface (8K physical) allocated a 7680×4320 canvas (132 MB), and 12 terrain canvases plus 156 sprite canvases could exhaust low-end graphics memory | Capped the backing store at 3840×2160 and 3840 per dimension, limited terrain to 3 LRU entries, and packed each enemy type into one sheet (12 canvases); verified under software rendering with a 64 MB GPU-memory flag |
| 27 | MINOR | Any render exception stopped the animation loop and left a frozen screen; audio-node failure could abort a frame | `Game.frame` now catches exceptions and shows a reload card; sprite sheets and terrain fall back on null or thrown offscreen contexts; audio failures disable audio instead of throwing |

## Balance results (reference bot, 14-tower plan, abilities used)

| Difficulty | Levels cleared | Average stars | Notes |
|---|---|---|---|
| Piglet | 12 / 12 | 3.00 | Comfortable |
| Hogmarshal | 12 / 12 | 2.75 | Intended curve; losses are leaks, not defeats |
| Boar | 11 / 12 | 2.00 | Bot loses *Warlord's Toll* (l8); the acknowledged spike |

The bot is deliberately simple: it builds a fixed plan, upgrades when it can and fires
abilities on cooldown. A human who reads wave composition, retargets towers and calls waves
early has more headroom, so these numbers are a floor, not a ceiling.

## State and edge-case results

- Corrupt save (`hogwall.save.v1` replaced with garbage): recovered to a fresh profile, no
  exception, no stuck scene.
- Settings survive reload; volumes, scale, colourblind and damage numbers all persist.
- Window blur auto-pauses and clears held keys; returning does not resume by itself.
- Right-click cancels build, ability aim and selection.
- Unlock chain: stars gate regions (8 / 17), endless unlocks at 10; Next Level advances.
- Endless saves best score (verified 2,110) and survives reload.
- Reset progress requires a second confirmation and clears stars, best score and settings
  only when confirmed.
- Win and defeat on the same tick resolve to victory exactly once; the result card cannot
  double-fire.
- Resize and DPR changes keep pointer coordinates aligned at all four tested sizes.

## Performance

- Headless Chrome, 1920×1080, normal late wave (~60 enemies, 14 towers): **~5.6 ms**
  average frame time, 123–180 FPS with vsync disabled, no frame spikes over 12 ms.
- **Swarm stress pass:** 800 simultaneous enemies, mixed types, stationary for repeatable
  measurement. Same harness, same run: **~2.2–2.6 ms median world draw** (~6–7 ms mean) in
  swarm mode versus **~14–15 ms median / ~33–46 ms mean** with full vector art forced.
- **Cold start:** first level entry prewarms all 156 normal-enemy frames in **~3–5 ms** in the
  headless harness; the first 800-enemy frame then measures **~2–3 ms**. Before prewarming,
  the first dense frame cost 13.6 / 19.5 / 22.4 ms at 151 / 400 / 800 enemies.
- Live rAF sample of 290 frames at 400 and 800 enemies: **5.6 ms** cadence; maximum 5.7 ms
  at 400 and 11 ms at 800 (one startup outlier). Tight-loop draw samples occasionally pause
  ~100 ms in headless Chrome; the live cadence is the representative figure.
- Saturated worst case (800 enemies, a third damaged and mid hit-flash, all slowed/burning/
  stunned, 720 particles, 240 projectiles): **~5–6 ms median** world draw; means of 13–17 ms
  vary with headless flush timing.
- **Low-end safety:** the high-DPI backing store is capped at 3840×2160 and 3840 px per
  dimension (33 MB instead of 132 MB for a 4K-CSS/DPR-2 surface), terrain holds 3 levels in an
  LRU (25 MB instead of 100 MB), and swarm art uses 12 sheets instead of 156 canvases (each at
  most 1440×240). Stress run with software rendering, a 64 MB GPU-memory flag and 6× CPU
  throttle: 12 level loads, 800 enemies, **no page crash and no errors**. Viewport regression
  checks cover 5120×1440, 7680×1080 and 3440×1440 backing-store caps.
  The old `ctx.filter` hit-flash path was removed after it produced an 820 ms stall at 100
  hit-flashed vector enemies.
- Spawn throughput improved to ~0.3–0.5 µs/enemy with recycled objects; no per-frame enemy
  or depth-sort allocation. Tests: `qa-tools/perf.js`, `qa-tools/swarm-frames.js`,
  `qa-tools/pool-check.js`.
- Stress harness: `node qa-tools/perf.js` (medians and p95 at 100/400/800 enemies, clean and
  saturated FX) and `node qa-tools/swarm-frames.js` (live cadence). Both are development-only
  and use the installed Chrome.
- Numbers are software-rendered headless figures; real GPUs are faster.

## Not tested (honest gaps)

- **Audio by ear.** Every SFX/music path executes without error and volumes are exposed, but
  nobody listened in this environment. The mix may need taste adjustments.
- **Real-GPU frame pacing** and high-refresh displays. Memory and GPU limits were simulated
  with browser flags and a software renderer, not tested on physical low-end hardware.
- **Touch-only devices** — taps work in Chromium emulation, but the layout is desktop-first
  and was not tuned for thumbs.
- **Long endless runs** beyond wave ~35 (simulated, not played to exhaustion).
- **Cross-browser** beyond Chromium; the code uses standard Canvas 2D and Web Audio, but
  Firefox/Safari were not driven by the harness.
- **Localisation** — English only.

## Artefacts

`qa/` contains the screenshots referenced above (`01-title`, `03-levelselect`,
`06-play-empty`, `07-radial`, `08-built`, `10-combat`, `13-pause`, `14-settings-ingame`,
`15-tower-panel`, `19/20-codex`, `21-settings`, `26-victory`, `27-defeat`,
`29-ui-scale-115-colourblind`, `31-endless`, `32-late-game`, `33-levelselect-stars`,
`34-colorblind-badges`, `35-boss-telegraph`, `39-swarm-360`, `40-swarm-close`), plus
`report.json`, `state-report.json` and `balance-*.json`.

Pooling regression checks: `node qa-tools/pool-check.js` covers recycled status reset,
stale projectile targets, the side-panel hitbox after building, re-entry HUD rebuilding,
level-change projectile clearing, forced offscreen-context failure (null and thrown:
vector art plus procedural ground, no fatal card), and free-list uniqueness.
