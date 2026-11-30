# HOGWALL — Hold the Hollow

> A sticker-art tower defence game about a garrison of very serious pigs defending the last
> truffle hollow in the world from the Bramblekin.

Twelve hand-built campaign levels across three regions, six pig towers with four tiers each,
sixteen Bramblekin (including three bosses), two commander abilities, three difficulties and
an endless mode. Every pixel and every sound is generated in code: no images, no audio files,
no libraries.

---

## Play it

**Play online: <https://dev-gu.github.io/Hog-wall-Tower-defence/>**

Or **double-click `index.html`**. That is the whole installation.

- Works offline from `file://` in current Chrome, Edge, Firefox and Safari.
- No build step, no package install, no network requests.
- Saves progress in `localStorage` (`hogwall.save.v1`); if storage is blocked the game still
  runs, it just will not remember you.

Optional local server (only needed for the QA harness):

```bash
python -m http.server 8000
# then open http://127.0.0.1:8000/index.html
```

Designed for a desktop mouse and keyboard at 16:9. The stage letterboxes to any window size
and scales for high-DPI screens.

---

## Controls

| Input | Action |
|---|---|
| **Mouse** | Everything: build, select, upgrade, sell, menus |
| **1 – 6** | Pick a tower from the dock |
| **Click a mound** | Build the picked tower (or the radial menu opens) |
| **Click a tower** | Open its panel: tier, stats, targeting, upgrade, sell |
| **Right-click / Esc** | Cancel build, aiming, selection |
| **Space** | Start the next wave / call it early for bonus gold |
| **Q** | War Squeal — stun and damage in a circle |
| **E** | Mud Slide — damage and heavy slow on a lane |
| **F** | Toggle 1× / 2× game speed |
| **Esc / P** | Pause |
| **F3** | Debug overlay (frame time, entity counts, seed) |
| **WASD / arrows, Enter** | Menu and settings navigation |
| **Gamepad** | D-pad/stick to move focus, A confirm, B back, Start pause |

Every key except the fixed UI keys can be rebound in **Settings → Controls**.

---

## The campaign

| Region | Levels | Gate |
|---|---|---|
| **Truffle Hollow** — home. Mud. Pigs. | First Snort, Muddy Fork, Orchard Gate, Bramblewood Edge | open |
| **The Mudflats** — wet, wide and full of teeth | Sinking Paths, Bridge of Sticks, Thorn Marsh, Warlord's Toll | 8 stars |
| **Bramblewood** — where the thorns come from | Rootways, The Great Hedge, Cinder Glade, Heart of Bramble | 17 stars |
| **Endless Bramble** | procedural waves, one map, best score saved | 10 stars |

- **Stars:** 3 for a clean run, 2 for 60 %+ gate health, 1 for surviving.
- **Difficulties:** Piglet (enemies −15 % HP, +12 % gold), Hogmarshal (baseline),
  Boar (+18 % HP, −8 % gold, +15 % leak damage). Stars count on all three.
- **Early calls** pay the remaining countdown as gold, so pushing tempo is a real choice.
- Levels introduce one idea at a time: two lanes, then air, then armour, healers, splitters,
  and finally the three bosses.

### Towers

| Tower | Cost | Role |
|---|---|---|
| **Sling Snout** | 70 | Cheap single-target pellet |
| **Mud Mortar** | 120 | Lobbed splash; ground only; later leaves slowing mud |
| **Frost Trough** | 100 | Short-range slow field; tier 4 can freeze |
| **Acorn Ballista** | 160 | Long-range sniper that ignores armour |
| **Hot Sauce Hog** | 140 | Close-range burn that ignores armour |
| **Bell Boar** | 130 | Support aura: fire rate, damage, later range and crits |

Each has three upgrades (four tiers), a targeting mode (First / Strong / Close), and a sell
refund of 70 %. Upgrading never stops a tower firing.

### Bramblekin

Thirteen regular types — sprout imps, fleas, hounds, spore moths (healers), wasp drones
(air), boulder brutes, bramble knights (armour), pod mothers (splitters), mistlings (phase),
ember sprites (burn-immune), frost wisps (slow-resistant), gold snails (treasure) and root
hulks (mini-boss) — plus **Warlord Thornjaw**, the **Bramble Titan** and **The Great
Bramble**. Bosses get a dedicated health bar, summon or stomp attacks, and a telegraphed
warning ring before a stomp lands.

### Abilities

- **War Squeal (Q)** — 120 damage and a 1.3 s stun in a radius, 45 s cooldown.
- **Mud Slide (E)** — 90 damage and a 45 % slow for 4 s, 28 s cooldown.

Both aim with a live radius preview; right-click or Esc cancels the aim and refunds nothing
because nothing was spent.

---

## Quality of life

- Incoming-wave panel with enemy icons, counts, threat chips and air/armour warnings.
- Exact tooltips for towers, enemies and every stat; hover an enemy to read its health,
  armour, speed, bounty and traits.
- Range ring, muzzle arcs, tier pips and aura rings on the map.
- Wave progress, early-call bonus preview, boss bar, leak flashes.
- Contextual first-time hints, all dismissable, plus a full codex.
- Victory/defeat cards with stars, kills, leaks, gold and time; next level in one click.
- Autosave after every level and settings change; corrupt saves are discarded safely.
- Auto-pause when the tab loses focus; keys are cleared so nothing sticks.

## Accessibility

- **Colourblind mode:** shape badges above enemies for air, armour, heal, boss and fast;
  effects are also labelled with text and icons, not colour alone.
- UI scale 85 – 130 %, damage-number toggle, screen-shake toggle, reduce-effects mode.
- Separate master / music / SFX volume, mute, fullscreen.
- Every action is reachable by keyboard focus and gamepad; pause on focus loss.

---

## Under the hood

- Fixed 1920×1080 logical stage, letterboxed, DPR-aware, live resize.
- Fixed 60 Hz simulation with interpolated rendering, clamped frame gaps, 1×/2× speed.
- Seeded PRNG split into gameplay and visual streams; runs are reproducible.
- Pooled enemies, projectiles and particles with O(1) free lists, plus pooled damage
  numbers; cached static terrain and shadow sprites; no per-frame enemy or depth-sort
  allocation in the hot path.
- **Swarm rendering:** above 150 live Bramblekin, normal enemies switch to baked animation
  frames (one `drawImage` each) while bosses and the Root Hulk mini-boss keep full vector
  detail; health bars and status shapes simplify, and particle bursts scale down. In the
  same headless harness at 800 enemies, the swarm path measures **~2.2–2.6 ms median world
  draw** (~6–7 ms mean) versus **~14–15 ms median / ~33–46 ms mean** with full vector art;
  live cadence is **~5.6 ms/frame**. All 156 normal-enemy frames are prewarmed once on first
  level entry (~4–5 ms headless), so the first dense frame costs ~2.5 ms instead of building
  canvases mid-wave. Gameplay, hitboxes, damage and targeting are unchanged.
- **Low-end safety:** the backing store is capped at 3840×2160 and 3840 px per dimension
  (about 33 MB). A 4K-CSS surface at DPR 2 (8K physical) used to ask for 7680×4320 (132 MB).
  Only three level terrains are
  cached (~25 MB instead of ~100 MB), swarm art is one sheet per enemy type (12 canvases
  rather than 156, each at most 1440×240), a sheet that cannot be allocated falls back to
  vector art, and a fatal render error shows a reload card instead of freezing.
- Versioned save with validation, migration and an in-memory fallback.
- Web Audio synthesis: pitch-jittered SFX through a compressed bus, plus a procedural
  two-layer score that starts on the first interaction.

### Files

```
index.html            load order and page shell
style.css             letterboxed stage
js/core/util.js       math, easing, PRNG, colour, text
js/core/view.js       scaling, DPR, pointer transform
js/core/input.js      keyboard, mouse, gamepad, rebinding
js/core/draw.js       sticker-art primitives
js/core/audio.js      SFX synth, music, mix
js/core/ui.js         immediate-mode widgets, tooltips, focus
js/data/palette.js    26 named colours
js/data/towers.js     six towers × four tiers
js/data/enemies.js    sixteen Bramblekin
js/data/levels.js     twelve levels + endless, lanes, platforms, waves
js/game/art.js        all code-drawn art
js/game/particles.js  pooled particles and numbers
js/game/projectile.js pooled projectiles
js/game/enemy.js      movement, statuses, abilities
js/game/tower.js      targeting, firing, upgrades, auras
js/game/match.js      waves, economy, abilities, win/lose
js/scenes/*.js        title, level select, play, menus
js/dev/autotest.js    bot and QA hooks (?autotest=1, ?sim=1)
js/main.js            boot, loop, save, scenes
```

### Adding content

Towers, enemies and levels are plain data objects. A new tower is an entry in
`js/data/towers.js` with `cost`, `range`, `rate`, `damage`, a `fire` kind and four `tiers`;
a new enemy is an entry in `js/data/enemies.js` with stats and optional `heal`, `split`,
`summon`, `stomp` or `enrage` blocks plus an art function in `js/game/art.js`; a new level is
an entry in `js/data/levels.js` with `lanes`, `platforms` (or `platformCount`), `waves`,
`gold`, `hearts` and scenery. `PLAN.md` has the architecture and `DESIGN.md` has the exact
numbers.

---

## QA tooling

The game itself has zero dependencies. The optional harness in `qa-tools/` uses
`playwright-core` with your installed Chrome to drive the real page, capture console errors
and save screenshots into `qa/`.

```bash
cd qa-tools && npm install        # once
node qa-tools/playtest.js         # flows + 4 window sizes + screenshots
node qa-tools/stateqa.js          # save, settings, pause, unlock, endless, reset
node qa-tools/balance.js hogmarshal  # bot plays all 12 levels
node qa-tools/final-look.js       # title, level select, colourblind
node qa-tools/boss-look.js        # boss bar + stomp telegraph
node qa-tools/file-check.js       # boots index.html over file:// and checks for errors
node qa-tools/perf.js             # stress: spawn, sim and draw at 100/400/800 enemies
node qa-tools/swarm-frames.js     # live rAF cadence at 400/800 enemies
node qa-tools/pool-check.js       # pooling, stale-target, layout and scene-reset checks
node qa-tools/pages-check.js      # live GitHub Pages boot check
```

The page also self-tests without the harness:

- `index.html?autotest=1` — the bot plays the current level and logs the result.
- `index.html?sim=1` — fast headless simulation of a whole level.

See `QA_REPORT.md` for what was tested and what was not.

---

## Known limitations

- **Audio was never heard by the QA process.** It is synthesized and mixed conservatively,
  but the final judge has to be your ears. Volumes are in Settings.
- **Desktop-first.** Pointer events make taps work, but the layout, tooltips and hotkeys are
  tuned for a mouse and keyboard at 16:9; there is no mobile-specific HUD.
- **Boar is genuinely hard.** The reference bot clears 11 of 12 levels on Boar (it loses
  *Warlord's Toll*); a human who uses targeting and abilities can clear it, but it is the
  difficulty spike by design.
- **Endless uses one map.** Waves, bosses and scaling are procedural; the terrain is not.
- **Performance figures** in `QA_REPORT.md` are from headless Chrome with software
  rendering, not a real GPU. Real hardware is faster.
- Progress is per-browser and per-profile; there is no cloud save or leaderboard.
- `qa/` and `qa-tools/` are development artefacts and are not needed to play.

---

## Credits

Design, code and art: built as a single self-contained project with Freebuff. Type is the
system UI stack; sound is Web Audio oscillators and noise. Inspired by the fixed-build-spot
tower defence tradition (Kingdom Rush's radial build menu and clearly authored mounds,
Defender's Quest's exact stat readouts, Bloons TD's readable lane pressure). No third-party
art, audio, fonts or code are included.
