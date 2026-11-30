# HOGWALL — QA report

**Verdict: ship.** No open CRITICAL or MAJOR defects. All findings below were fixed and
re-verified. Limitations are listed at the end.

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

- Headless Chrome, 1920×1080, late wave (~60 enemies, 14 towers): **~5.6 ms** average frame
  time, 123–180 FPS with vsync disabled, no frame spikes over 12 ms in the sample.
- Allocation-free hot loop confirmed by a flat frame-time graph during combat.
- Numbers are software-rendered headless figures; real GPUs are faster.

## Not tested (honest gaps)

- **Audio by ear.** Every SFX/music path executes without error and volumes are exposed, but
  nobody listened in this environment. The mix may need taste adjustments.
- **Real-GPU frame pacing** and high-refresh displays.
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
`34-colorblind-badges`, `35-boss-telegraph`), plus `report.json`, `state-report.json` and
`balance-*.json`.
