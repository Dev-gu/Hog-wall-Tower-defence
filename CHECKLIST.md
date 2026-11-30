# HOGWALL — Final checklist

Legend: **[x]** done and verified · **[~]** done with a deliberate, documented deviation ·
**[ ]** not done (with reason).

## The brief

- [x] Tower defence game — fixed-path lanes, waves, economy, leaks, upgrades, endless.
- [x] Pig themed, invented name — **HOGWALL — Hold the Hollow**, pig garrison vs. Bramblekin.
- [x] Extremely polished vector art, everything drawn in code — no images, no fonts, no audio files.
- [x] `vector-forge` followed in full — see the requirement table below.
- [x] `long-run` followed — `PLAN.md`, `DESIGN.md`, 14 milestones, repeated polish passes,
      documented audit and known limitations.
- [x] `playtest-qa` followed — real browser runs, screenshots, `QA_REPORT.md`, all
      CRITICAL/MAJOR issues fixed, self-test modes.
- [x] Researched real TD games and TD UI before locking the interface (fixed build mounds and
      radial build menu from Kingdom Rush, exact stat readouts from Defender's Quest, wave
      preview and readable lane pressure from Bloons TD / Defense Grid; see `DESIGN.md §11`).

## vector-forge requirements

| Requirement | Status | Where / note |
|---|---|---|
| `DESIGN.md` with concept, rules, numbers, palette, structure, milestones | [x] | `DESIGN.md` |
| Zero dependencies, classic scripts, works from `file://` | [x] | 22 scripts, no imports/fetch/images |
| Fixed 1920×1080 logical resolution, letterboxed, high-DPI, live resize | [x] | `js/core/view.js` |
| Fixed 60 Hz timestep, interpolated render, clamped gaps, auto-pause on hide | [x] | `js/main.js`, `js/game/match.js` |
| Pools for particles / projectiles / damage numbers | [x] | `particles.js`, `projectile.js` |
| Pool for enemies | [~] | Enemies are allocated per spawn (≤ ~60 alive) so projectiles never hold a stale pooled reference; particles/projectiles are pooled. |
| Spatial grid + culling | [~] | Not used: 14 towers × ≤60 enemies on cooldown is cheaper than a grid, and the whole map is on screen. Towers cache their target between shots. |
| Cached offscreen canvases | [x] | Static terrain/scenery layers cached per level (`Draw.cache`). |
| No hot-loop allocation | [x] | Reused vectors/options objects; verified with the frame-time overlay. |
| F3 debug overlay | [x] | Frame ms, FPS, entities, wave, seed. |
| Seeded PRNG, separate gameplay / visual streams | [x] | `Util.rng` seeds `visual` and `sim` streams. |
| Versioned localStorage with corruption + unavailable-storage safety | [x] | `hogwall.save.v1`, validation, try/catch fallback; tested with a corrupted save. |
| Clean module split | [x] | core / data / game / scenes / dev |
| All tunables in data files | [x] | Towers, enemies, levels, palette |
| Perfect controls: held keys, blur clears keys, mouse, Esc/P | [x] | `input.js`; blur clears all state and pauses |
| Rebindable keys, gamepad, full menu navigation | [x] | Settings → Controls; d-pad + A/B/Start; focus ring on every menu |
| Sticker-art look: bold flats, thick dark outlines, soft shadows, highlights | [x] | `draw.js` primitives, `art.js` |
| Cohesive palette, calm backgrounds, readable player faction | [x] | 26 named colours; warm pigs vs. violet thorns |
| Danger colour **and** shape signalling (colourblind safe) | [x] | Red + spiked silhouettes; optional shape badges; tested |
| Expressive characters: blink, look, breathe, squash, wobble | [x] | Pigs blink/breathe/look at the pointer; enemies bob and squash |
| Telegraphed attacks | [x] | Boss stomp warning ring + “!”, spawn portals, wave panel, boss bar |
| Consistent draw order | [x] | ground → lanes → platforms → towers → enemies → telegraphs → projectiles → FX → UI |
| Juice: hit flash, knockback, hit-stop, shake, particles, numbers, easing, transitions, win/lose, button states, reduce-effects | [x] | `match.js`, `play.js`, `ui.js`; reduce-effects removes shake and heavy particles |
| Web Audio SFX + compressor + voice limiting + pitch variation | [x] | `audio.js` |
| Procedural music, menu + intensity layers, starts on first interaction | [x] | Two-layer sequencer, 92/104 BPM |
| Animated title, menu, pause, settings, credits | [x] | `title.js`, `menus.js` |
| Clear HUD, victory/defeat stats + restart, progression + scores | [x] | Top bar, dock, result cards, stars, endless best |
| Skippable tutorial / contextual hints | [x] | Six hints, each dismissable, plus codex |
| Tooltips with exact numbers | [x] | Tower, enemy, wave, stat and setting tooltips |
| Settings: volumes, shake, effects, UI scale, colourblind, rebind, fullscreen, reset with confirmation | [x] | Two-step reset |
| Chunky canvas UI, bold system font with outlines | [x] | `draw.js` text helpers |
| 12 levels / 16 enemies / 6 towers × 4 tiers / 3 bosses / endless | [x] | `levels.js`, `enemies.js`, `towers.js` |
| Headless autoplay (`?sim=1` / `?autotest=1`) | [x] | `js/dev/autotest.js`; also `qa-tools/balance.js` |
| Edge cases: hidden tab, resize, held keys, simultaneous win/death, no storage, extreme counts | [x] | Win is checked before defeat on the same tick; resize/ blur/ storage tested |
| `README.md` + checklist + known limitations | [x] | This file, `README.md`, `QA_REPORT.md` |

## playtest-qa requirements

- [x] `node --check` on every JS file — 22/22 clean.
- [x] Every script path and load order verified in `index.html`.
- [x] No TODOs, `FIXME`, `debugger`, `console.log`, stubs or placeholder art.
- [x] Playwright runs at 1920×1080, 1280×720, 1024×768 and 900×1600 with console capture.
- [x] Screenshots of title, level select, gameplay, radial menu, combat, late game, pause,
      settings, codex, tower panel, victory, defeat, endless, 115 % UI scale, colourblind.
- [x] Every screenshot reviewed; findings written down and fixed (`QA_REPORT.md`).
- [x] Played like a player: first ten seconds, build/upgrade/sell, target modes, abilities,
      early calls, pause, restart, next level, all menus, break attempts.
- [x] In-game self-test (`?autotest=1`, `?sim=1`) works.
- [x] `QA_REPORT.md` with severity table.
- [x] All CRITICAL/MAJOR fixed and re-run; no open critical/major issues.

## Deliberate deviations

1. **Enemies are not pooled** (see table). Bounded, simple, and safer for projectile targets.
2. **No spatial grid or culling** — entity counts and the fixed camera do not justify them.
3. **Touch is functional but not designed** — this is a desktop-first game.
4. **Audio is unheard by QA** — code paths verified, mix conservatively set.
5. **`scripts/playtest.js` lives in `qa-tools/`** — the harness was built where it is used;
   the game runtime has no dependencies.
