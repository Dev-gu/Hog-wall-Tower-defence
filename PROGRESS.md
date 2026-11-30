# HOGWALL — Progress

**Status: complete.** Campaign, endless, meta screens, audio, accessibility and QA are done.
No stubs, no TODOs, no placeholder art. Remaining work is optional polish, listed at the end.

## Milestones

| # | Milestone | Status | Evidence |
|---|---|---|---|
| M1 | Engine — util, view, input, draw, loop | Done | Crisp at 4 sizes, F3 overlay, fixed 60 Hz |
| M2 | Art language — palette, stickers, pig, fortress, props | Done | Title, map and codex render consistently |
| M3 | Data — towers, enemies, levels, waves | Done | 6×4 towers, 16 enemies, 12 levels + endless |
| M4 | Combat sim — movement, targeting, projectiles, statuses | Done | `?sim=1`, balance runs |
| M5 | Match structure — waves, economy, leaks, win/lose, abilities | Done | Full victory and defeat flows |
| M6 | Play UI — HUD, dock, panel, range, banners, hints | Done | Screenshots 06–15 |
| M7 | Meta — title, level select, results, settings, codex, credits, save | Done | Screenshots 01–03, 19–27 |
| M8 | Audio — SFX, music, mix, settings | Done (unheard) | Paths execute clean; see QA gap |
| M9 | Content — all levels, abilities, bosses, endless | Done | 12/12 bot clears on Hogmarshal |
| M10 | Juice — flash, shake, hit-stop, particles, transitions | Done | Combat and result screens |
| M11 | Balance — bot passes, tuning | Done | 2.75★ average on Hogmarshal |
| M12 | QA pass 1 — correctness | Done | 3 critical + 5 major fixed |
| M13 | QA pass 2 — experience | Done | Full screenshot review, UI fixes |
| M14 | QA pass 3 — craft | Done | Docs, dead-code sweep, final look |
| M15 | Performance — swarm spawns | Done | 800 enemies at 2.2–2.6 ms median; 3–5 ms prewarm; `qa-tools/perf.js` |
| M16 | Low-end crash hardening | Done | 4K + 3840px dimension caps, 3-terrain LRU, 12 sheets, vector/fatal fallbacks |

## Work log

1. **Research and design.** Compared fixed-path TD interfaces; locked the pitch, palette,
   economy and content tables in `DESIGN.md` before writing code.
2. **Engine and art language.** Built scaling, input, primitives and the pig body first so
   every later screen could reuse one visual language.
3. **Content and simulation.** Towers, Bramblekin, lanes, waves, projectiles, statuses,
   bosses, economy, stars and endless.
4. **UI.** Title, level select, HUD, radial build menu, dock, tower panel, wave preview,
   pause, settings, codex, credits, result cards.
5. **QA pass 1 (correctness).** Found and fixed three crashes (`ctx.circle`, wasp blob,
   autotest boot), platform placement, radial menu overflow and boss telegraphs.
6. **QA pass 2 (experience).** Screenshot review at four sizes; fixed wave preview, text
   overflow at 115 %, tooltip clamping, overlay bleed, star display, title logo and region
   contrast.
7. **QA pass 3 (craft).** Balance passes with a stronger bot, level 11 tuning, colourblind
   badges, boss scale and telegraph, dead-binding removal, documentation.
8. **Final look.** Re-shot title, level select, combat, colourblind and boss scenes and
   inspected each one before sign-off.
9. **Performance pass (swarm spawns).** Profiled 800-enemy frames: 33 ms of vector path work
   and 6 ms of per-enemy shadow gradients. Added swarm-mode baked enemy frames, a shared
   shadow sprite, O(1) enemy/projectile/particle pools, allocation-free depth sorting,
   simplified dense-wave status bars, batched pellet drawing and squared-distance queries.
      Result: ~2.2–2.6 ms median world draw at 800 enemies, 5.6 ms live frame cadence, 3–5 ms
   one-time sprite prewarm. Fixed pooled-tooltip, stale-projectile, side-panel-hitbox,
   cross-scene HUD/projectile reset and shard-rotation regressions found by the audits,
   and replaced the `ctx.filter` hit flash with an additive overlay.

   Low-end follow-up: capped the backing store at 3840×2160 and 3840 px per dimension,
   made terrain a 3-entry LRU,
   packed each enemy type into one sprite sheet, added vector fallback for failed sheets,
   disabled audio gracefully on node errors, and added a reload card for fatal render
   exceptions. Verified with software rendering, a 64 MB GPU-memory flag and 6× CPU
   throttle: 12 level loads and 800 enemies, no crash.

## Numbers

- 22 JavaScript files, ~9,850 lines, plus `index.html` and `style.css`.
- 12 campaign levels (8–15 waves each) + endless; 24 tower tiers; 16 enemies; 3 bosses.
- 26-colour palette; every asset drawn at runtime.
- Save key `hogwall.save.v1`; best endless score and stars persist.
- Headless frame time ~5.6 ms in late waves at 1920×1080.

## Known gaps

- Audio has not been judged by ear.
- Boar difficulty spikes at level 8 (*Warlord's Toll*).
- Endless reuses one map.
- Mobile/touch is functional but not designed.

## Optional next steps

- A second endless map and a daily seed.
- Per-tower kill counters and a post-level “most valuable pig” stat.
- A colourblind palette swap in addition to shape badges.
- A proper audio pass with headphones and a limiter meter.
