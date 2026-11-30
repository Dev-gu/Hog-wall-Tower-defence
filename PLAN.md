# PLAN — HOGWALL

**Status: shipped.** Every milestone and checklist item below is complete; deviations and
known gaps are recorded in `CHECKLIST.md`, `PROGRESS.md` and `QA_REPORT.md`.

## Goal

Build **HOGWALL — Hold the Hollow**, a complete, polished, code-drawn vector-art tower
defence game about a garrison of pig defenders protecting their truffle hollow from the
Bramblekin. It runs by double-clicking `index.html` (file://), needs no dependencies, has 12
handcrafted campaign levels plus endless, 6 upgradeable pig towers, 16 enemy types including
3 bosses, full UI, synthesized audio and music, and feels like a $5 indie game.

## Requirements checklist

### Explicit user requirements
- [x] Tower defence game
- [x] Pig themed, with an invented name
- [x] "Extremely polished" vector art style, everything drawn in code
- [x] Follow the `vector-forge` skill in full
- [x] Follow the `long-run` skill (plan, milestones, 3+ polish passes, audit)
- [x] Follow the `playtest-qa` skill (run it, screenshot it, fix issues, QA report)
- [x] Research real tower defence games and TD UI as design reference

### vector-forge requirements
- [x] `DESIGN.md` with concept, rules, numbers, palette, structure, milestones
- [x] Zero dependencies, classic scripts, works via `file://`
- [x] Fixed 1920x1080 logical resolution, letterboxed, high-DPI, live resize
- [x] Fixed 60 Hz timestep + interpolated render + clamped frame gaps + auto-pause on hide
- [x] Pools for particles, projectiles and damage numbers; cached static layers; no hot-loop
      allocation; F3 debug overlay (enemies are freshly allocated by design — see CHECKLIST)
- [x] Seeded PRNG with separate gameplay / visual streams
- [x] Versioned localStorage saving with corruption + unavailable-storage safety
- [x] Clean module split (engine, input, audio, render, states, entities, UI, data)
- [x] All tunables in data files
- [x] Perfect controls: held-key tracking, blur clears keys, mouse support, Esc/P pause
- [x] Rebindable keys, gamepad support, full menu navigation
- [x] Sticker-art look: bold flat shapes, thick dark outlines, soft shadows, highlights
- [x] Cohesive 26-colour palette, calm low-contrast backgrounds, readable player faction
- [x] Danger colour + shape signalling (colourblind safe)
- [x] Expressive characters: blink, look, breathe, squash/stretch, wobble
- [x] Telegraphed attacks (boss stomp warning ring, portals, wave panel, boss bar)
- [x] Consistent draw order
- [x] Juice: hit flash, knockback, hit-stop on big hits, trauma shake, particles,
      floating numbers, squash/stretch, easing, transitions, satisfying win/lose,
      button hover/press, reduce-effects setting
- [x] Web Audio SFX synthesis + compressor + voice limiting + pitch variation
- [x] Procedural generative music, menu + intensity layers, starts on first interaction
- [x] Animated code-drawn title screen, main menu, pause, settings, credits
- [x] Clear HUD, victory/defeat stats + restart, progression + high scores
- [x] Skippable first-time tutorial / contextual hints
- [x] Tooltips with exact numbers
- [x] Settings: volumes, shake, reduce effects, UI scale, colourblind, key rebind,
      fullscreen, reset progress with confirmation
- [x] Canvas-drawn chunky UI, bold system font stack with outlines
- [x] Content depth: 12 levels / 16 enemy types / 6 towers x 4 levels / 3 bosses / endless
- [x] Headless autoplay simulation (`?sim=1` / `?autotest=1`) for tuning
- [x] Edge cases: hidden tab, resize, keys held through menus, simultaneous win/death,
      storage unavailable, extreme entity counts
- [x] `README.md` + final checklist + known limitations

### playtest-qa requirements
- [x] `node --check` on every JS file
- [x] Verify every script path & load order in `index.html`
- [x] No TODOs / console spam / debugger / stubs / dead code
- [x] Automated Playwright run at 4 window sizes with console capture
- [x] Screenshot title, menus, gameplay, late game, victory/defeat, settings, codex
- [x] Look at every screenshot and write down findings
- [x] Play like a player: first impression, controls, every screen & flow, systems,
      performance, audio code paths, break-attempts
- [x] In-game self-test mode
- [x] `QA_REPORT.md` with severity table
- [x] Fix all CRITICAL/MAJOR, re-run, repeat until clean

## Architecture

```
index.html              load order, canvases, meta
style.css               page chrome, letterboxed stage
js/core/util.js         math, easing, seeded PRNG, colour, text helpers
js/core/view.js         canvas scaling, DPR, logical input transform
js/core/input.js        keyboard/pointer/gamepad state, rebinding, edge detection
js/core/draw.js         sticker-art primitive helpers (outline+shadow+highlight)
js/core/audio.js        Web Audio SFX synth, music sequencer, buses, limiter
js/core/ui.js           immediate-mode canvas widgets, tooltips, scroll lists, focus
js/data/palette.js      named colours + theme groups
js/data/towers.js       6 towers x 4 tiers, exact stats, targeting, upgrade rules
js/data/enemies.js      16 enemy types incl. 3 bosses, abilities, art hooks
js/data/levels.js       12 campaign levels + endless, paths, platforms, waves, scenery
js/game/art.js          all code-drawn art (pigs, Bramblekin, props, fortress, VFX)
js/game/particles.js    pooled particles + floating numbers
js/game/projectile.js   pooled projectiles with homing/arc/splash
js/game/enemy.js        enemy movement, path following, status effects, death/split
js/game/tower.js        tower behaviour, upgrades, aura buffs, targeting
js/game/match.js        match sim: waves, economy, abilities, win/lose, speed
js/scenes/title.js      animated logo + main menu
js/scenes/levelselect.js region map level select
js/scenes/play.js       playfield rendering + HUD + tower panel + hints
js/scenes/menus.js      settings, credits, codex, pause overlays
js/main.js              boot, scene manager, loop, save, resize, autotest hook
js/dev/autotest.js      autoplay bot, QA hooks, sim logging
qa-tools/playtest.js    Playwright harness (QA only; not shipped with the game)
```

## Milestones

1. **M1 Engine** — util, view scaling, input, draw primitives, debug overlay, fixed timestep. ✅
2. **M2 Art language** — palette, sticker primitives, pig body, fortress, props. ✅
3. **M3 Data** — towers, enemies, levels, waves, economy. ✅
4. **M4 Combat sim** — path movement, targeting, projectiles, damage, statuses, deaths. ✅
5. **M5 Match structure** — build phase, waves, leaks, win/lose, economy, speed, pause,
   abilities. ✅
6. **M6 Play scene UI** — HUD, tower dock, selected-tower panel, range preview, placement
   ghosts, wave banners, tooltips, hints. ✅
7. **M7 Meta screens** — title, level select, victory/defeat, settings, codex, credits,
   save/load, unlock progression. ✅
8. **M8 Audio** — SFX library, music sequencer, mix, settings integration. ✅ (not heard by QA)
9. **M9 Content completion** — all 12 levels, 16 enemy abilities, 3 bosses, endless. ✅
10. **M10 Juice pass** — hit flash, shake, hit-stop, particles, numbers, squash, wipes. ✅
11. **M11 Balance pass** — autoplay 12 levels, tune waves, economy, upgrade costs. ✅
12. **M12 QA pass 1 (correctness)** — static checks, Playwright, fix everything. ✅
13. **M13 QA pass 2 (experience)** — screenshots at 4 sizes, play flows, feel fixes. ✅
14. **M14 QA pass 3 (craft)** — consistency, code cleanliness, README, final audit. ✅

## Risks

| Risk | Handling | Outcome |
|---|---|---|
| Scope creep makes incomplete files | Data-driven content; each file finished before moving on | Avoided |
| Canvas perf with 100+ enemies | Pools, cached layers, no hot-loop allocation | ~5.6 ms late-wave frames |
| Art looks messy | One palette, one outline width per scale, art reviewed early | Consistent |
| Balance broken / unwinnable | Autoplay bot + per-wave HP multipliers + tuning loop | 12/12 on Hogmarshal |
| Browser automation unavailable | Bundled Playwright harness; local server fallback | Used throughout |
| file:// restrictions | No fetch/modules/images/audio files — classic scripts only | Works offline |
| Windows path quirks | POSIX bash, forward slashes, scripts in files | No issues |

## Decisions log

1. Name: **HOGWALL** — "Hold the Hollow". Pig garrison vs. the Bramblekin (thorn/vine
   creatures), because violet thorns contrast pink pigs and stay readable.
2. 12 campaign levels across 3 regions + endless mode; stars from fortress HP.
3. Six towers with four tiers each (single-target, splash, control, sniper, damage-over-time,
   support aura).
4. Two click abilities with cooldowns (War Squeal stun, Mud Slide slow) for agency.
5. Fixed-path maps with hand-authored build platforms — clearer than free placement and lets
   platforms telegraph chokepoints.
6. Flying enemies use separate sky lanes; only the Mud Mortar cannot hit air.
7. No permanent meta-upgrades; difficulty settings + stars + endless carry replay.
8. Everything drawn in canvas; Playwright used only for QA.
9. UI resolution 1920x1080 with a bottom command dock and right-hand tower panel.
10. Enemies are allocated per spawn rather than pooled; bounded counts and safer projectile
    references beat the marginal allocation saving.
