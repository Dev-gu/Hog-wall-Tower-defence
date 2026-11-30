# HOGWALL — Design Document

> **HOGWALL — Hold the Hollow.**
> A sticker-art tower defence game about a garrison of very serious pigs defending the
> last truffle hollow in the world from the Bramblekin.

- **Genre:** fixed-path tower defence, wave survival, light meta progression
- **Session length:** 12–18 minutes per level; 4–6 hours for the campaign; endless forever
- **Core verb:** *place and tune* — read the lane, choose a pig, choose where it stands
- **Twist:** towers are **pigs with jobs**, not turrets. Every tower is a character with a
  name, a face and a role; upgrades give them new gear you can see at a glance. Control
  and support matter as much as damage, and the two commander abilities let you save a
  bad wave by hand.

---

## 1. Pitch and fantasy

The Bramblekin — thorn-headed things that grow instead of hatch — are swallowing the
woods. The pigs of Truffle Hollow have one wall, one bell, and a great deal of attitude.
You are the Hogmarshal. Put the right pig on the right mound and hold the line.

Tone: warm, rustic, funny, never grim. Pigs are stout, brave and slightly vain. The
Bramblekin are crooked, hissing and organic. Deaths pop into leaves and splinters, not
blood.

---

## 2. Core loop

**First 10 seconds (level 1):** the map is quiet, the road is clearly drawn from a
glowing thorn portal to the pig fortress, six stone mounds glow softly. A hint says
*"Pick a pig, click a mound."* One click and a Sling Snout is standing there, blinking,
slingshot ready, range ring pulsing. The player presses **START WAVE** and the first
sprouts come shambling down the road. A pellet *thwacks*, the sprout pops into leaves and
a coin pops out. That is the loop, understood in one wave.

**One wave:** read the incoming wave card (icons + counts + modifiers) → spend gold →
place / upgrade / re-target → call the wave → watch the line hold or break → collect
bounty → adapt. 25–60 seconds.

**One level:** 8–15 waves with 2–3 escalation beats (flying, armour, healers, a boss).
Between waves an auto-countdown starts; calling early pays bonus gold. Win by clearing
all waves; lose when the fortress gate reaches 0 hearts.

**One session:** 1–3 levels, stars earned, next region unlocked, codex entries read.

---

## 3. Mechanics — exact rules

### 3.1 Map, lanes, platforms
- Logical canvas 1920x1080. Map grid: 28 columns x 13 rows of 64 px tiles at (40, 150).
- Each level defines one or more **lanes** as tile waypoints. Enemies walk the polyline
  (sampled every 8 px) at their speed; position is looked up by distance travelled, so
  slows/stuns are exact and frame-rate independent.
- **Flying lanes** are separate straight-ish routes drawn as dashed sky paths. Flying
  enemies ignore ground lanes and are only hit by towers that can target air.
- **Build platforms** are fixed mounds placed near lanes. Clicking a mound with a tower
  selected in the dock builds it. Platform count 14–21 per level.
- Enemies that reach the end deal their `leak` value to fortress hearts.

### 3.2 Economy
- Start gold per level: 320–650 (endless: 560).
- Kill bounty: 4–60 by type (see enemy table); **Gold Snail** pays 45.
- Wave clear bonus: `18 + 5 x waveIndex` (index from 0).
- **Early call bonus:** remaining auto-countdown x 6 gold (max 60), granted on call.
- Sell refunds **70%** of everything spent on that tower (rounded down).
- Interest: none (keeps economy legible).

### 3.3 Waves
- A wave is a list of groups `{type, count, gap, delay, hpMul, speedMul}`.
- Spawner queues each group; a wave completes when all groups are exhausted and no
  enemies remain alive.
- Between waves: auto-countdown 14 s (level 1: 20 s). Calling early is always allowed.
- Wave clear grants gold and a short breather; boss waves grant a bigger bonus.
- **HP scaling:** each wave carries an explicit `hpMul` authored per level (roughly
  `1 + 0.11 * wave` with bumps), so difficulty is tuned, not emergent.

### 3.4 Towers
All towers have 4 tiers (base + 3 upgrades). Upgrade cost ~= 70–95% of previous total.
Upgrading keeps the tower firing (no downtime) but plays a build animation.

| Tower | Role | Cost | Dmg | Rate/s | Range | Notes |
|---|---|---|---|---|---|---|
| **Sling Snout** | single target, cheap | 70 | 12 | 1.05 | 175 | Physical pellet, fast projectile |
| **Mud Mortar** | splash, ground only | 120 | 26 (r 58) | 0.52 | 225 | Cannot target air; L3 leaves slowing mud |
| **Frost Trough** | control | 100 | 7 (r 62) | 0.85 | 155 | 35% slow for 1.6 s, L4 12% freeze chance |
| **Acorn Ballista** | sniper, armour pierce | 160 | 62 | 0.40 | 310 | Ignores armour; slow heavy bolt |
| **Hot Sauce Hog** | close burn DPS | 140 | 7 / 0.2 s | continuous | 130 | Applies Burn (ignores armour) |
| **Bell Boar** | support aura | 130 | — | — | 200 | +18% fire rate, +12% damage to towers in aura; L4 +12% range |

Tier stat growth: damage x1.55–1.75 per tier, range +8–12%, rate +10–18%. Support aura
grows +6% per tier on rate and +4% on damage.

Targeting modes per tower: **First** (furthest along lane, default), **Strong** (highest
current HP), **Close** (nearest to tower). Toggle in the tower panel.

### 3.5 Damage and status
- `physical` damage: reduced by flat armour (`max(1, dmg - armour)`).
- `pierce` damage (Ballista bolt, Burn ticks): ignores armour.
- **Burn:** damage over time, stacks refresh, 4 s, 6 dmg/s base (tower-scaled), armour
  ignoring; Ember Sprites are immune.
- **Slow:** multiplier on speed; strongest applies, refreshed; Frost Wisps take 50%.
- **Stun:** speed 0, cannot act; bosses have 40% stun resistance duration.
- **Mark** (Bell L4 crit): towers in aura get 12% chance for x1.8 damage.
- Bosses: `boss: true` — bigger health bar at top, immune to instant-kill effects,
  reduced stun duration.

### 3.6 Commander abilities
- **War Squeal** (key Q or button): shockwave from the fortress, 1.3 s stun in radius
  260 around the click point, 120 damage. Cooldown 45 s.
- **Mud Slide** (key E or button): click the lane; 90 damage + 45% slow for 4 s in radius
  130. Cooldown 28 s.
- Both show a range/telegraph preview while aiming; right-click/Esc cancels. Cooldowns
  persist through pause, tick in real match time.

### 3.7 Win, lose, stars
- Fortress hearts: 20 (level 1: 25). Leaks subtract `leak` (1–8).
- Victory when the last wave is cleared. Defeat when hearts reach 0.
- Stars: 3 = no leaks, 2 = hearts >= 60%, 1 = survived. Stars unlock later levels
  (each level needs the previous level cleared; region gates need total stars).
- Difficulty: **Piglet** (enemies -15% HP, +12% gold, -15% leak), **Hogmarshal** (baseline),
  **Boar** (+18% HP, -8% gold, +15% leak damage). Stars count on all difficulties;
  Boar shows a badge.

### 3.8 Endless mode
Procedural waves from a 12-enemy pool, HP multiplier `1.10^wave`, escalating boss every
10 waves, starting gold 520, one map. Score = waves survived x 100 + kills x 5. Best
score saved. Wave 20+ introduces mixed air/armour waves. No win condition.

---

## 4. Content

### 4.1 Towers (6 x 4 tiers = 24 states)

1. **Sling Snout** — "Pebble? Pebble." Cheap, fast, single target. Tiers: *Sling Snout →
   Sling Sergeant → Sling Sharpshooter → Truffle Deadeye* (tier 4 fires a twin pellet).
2. **Mud Mortar** — lobbed mud, splash. *Mud Mortar → Mud Slinger → Bog Bombardier →
   Quagmire Cannon* (tier 3+ leaves a slowing puddle).
3. **Frost Trough** — a trough of slush that pulses cold. *Frost Trough → Chilly Chop →
   Icebox Boss → Glacier Grandhog* (tier 4 freeze chance).
4. **Acorn Ballista** — armour-piercing sniper. *Acorn Ballista → Nutcracker →
   Oakhurler → Truffle Lance*.
5. **Hot Sauce Hog** — short-range pepper spray + burn. *Hot Sauce Hog → Pepper Private →
   Chili Captain → Inferno Sow*.
6. **Bell Boar** — support aura, no attack. *Bell Boar → Bell Ringer → War Drummer →
   Thunder Marshal* (crit aura at tier 4).

### 4.2 Bramblekin (13 regular + 3 bosses)

| Name | Role | HP | Speed | Armour | Gold | Leak | Ability |
|---|---|---|---|---|---|---|---|
| Sprout Imp | filler | 30 | 58 | 0 | 5 | 1 | — |
| Vine Flea | rusher | 22 | 104 | 0 | 4 | 1 | — |
| Thorn Hound | line unit | 58 | 74 | 0 | 7 | 1 | — |
| Spore Moth | healer | 95 | 52 | 0 | 16 | 2 | Heals 10/s in r 130 |
| Wasp Drone | flying | 42 | 96 | 0 | 8 | 1 | Air lane |
| Boulder Brute | tank | 250 | 40 | 6 | 22 | 3 | — |
| Bramble Knight | armoured | 185 | 48 | 14 | 20 | 2 | — |
| Pod Mother | splitter | 160 | 50 | 0 | 18 | 2 | Splits into 3 Vine Fleas |
| Mistling | evasive | 75 | 112 | 0 | 12 | 1 | Phases untargetable 0.8 s / 3 s |
| Ember Sprite | fireproof | 65 | 78 | 2 | 12 | 1 | Burn immune |
| Frost Wisp | coldproof | 85 | 66 | 0 | 12 | 1 | Slow resist 50% |
| Gold Snail | treasure | 130 | 26 | 0 | 45 | 1 | Slow, no threat |
| Root Hulk | mini boss | 520 | 32 | 8 | 40 | 5 | Roar slows towers 2 s |
| **Warlord Thornjaw** | boss | 900 | 34 | 12 | 120 | 8 | Summons Thorn Hounds |
| **Bramble Titan** | boss | 1200 | 28 | 16 | 150 | 8 | Stomp stuns towers in r 180 |
| **The Great Bramble** | final boss | 1900 | 24 | 18 | 250 | 10 | Summons, stomps, regeneration |

### 4.3 Levels (12 + endless)

Region 1 — **Truffle Hollow**: 1 First Snort (8 waves, tutorial), 2 Muddy Fork
(10, two spawns), 3 Orchard Gate (10, first flying), 4 Bramblewood Edge (12, Root Hulk).
Region 2 — **The Mudflats**: 5 Sinking Paths (11), 6 Bridge of Sticks (12, two lanes),
7 Thorn Marsh (12, healers + armour), 8 Warlord's Toll (13, Thornjaw).
Region 3 — **Bramblewood**: 9 Rootways (12, mistlings), 10 Great Hedge (13, mixed),
11 Cinder Glade (13, ember/frost), 12 Heart of Bramble (15, final boss).

Region gates: Region 2 needs 8 stars, Region 3 needs 17 stars, endless needs 10 stars.

---

## 5. Palette (26 named colours)

| Name | Hex | Use |
|---|---|---|
| ink | `#241A20` | outlines, text shadow |
| inkSoft | `#3B2A34` | secondary outlines |
| paper | `#FFF6E9` | panels, text |
| cream | `#FFE8C9` | highlights, banners |
| straw | `#E8C46A` | roofs, docks, gold trim |
| strawDark | `#C79A3E` | straw shading |
| pork | `#F49C9E` | pig skin |
| porkLight | `#FFC9C1` | pig highlight |
| porkDeep | `#DE7B84` | pig shadow |
| snout | `#C8656F` | snout shading |
| mud | `#8E5B3C` | paths, wood |
| mudDark | `#5E3B28` | path edge, shadow |
| grass | `#7FA85C` | meadow |
| grassDark | `#4F7745` | meadow shadow |
| sage | `#B6D19A` | grass highlight |
| stone | `#C2CBD1` | platforms, fortress wall |
| stoneDark | `#8A969F` | stone shadow |
| thorn | `#6E4E8A` | Bramblekin body |
| thornDark | `#3E2A52` | Bramblekin shadow / portal |
| danger | `#E2584E` | danger signals, hearts |
| gold | `#FFC85A` | coins, stars, gold numbers |
| goldDark | `#D9942A` | gold shading |
| frost | `#9FE4F2` | frost effects |
| flame | `#FF8A4C` | burn / hot sauce |
| heal | `#9BE07E` | healer aura |
| sky | `#BCE2EE` | backdrop |

Backgrounds stay low-contrast and desaturated; towers/enemies keep the darkest outlines
and the brightest accents. Danger always combines `danger` red **and** a triangular or
spiked silhouette.

---

## 6. Sound direction

- **Music:** rustic pig-garrison march. Plucked triangle bass, soft square lead on a
  pentatonic scale, brushed-noise percussion, occasional snort-like pitch bend. Menu
  variants are sparse; in-match adds a bass pulse and a second voice as waves escalate.
  Tempo 92 BPM menu, 104 BPM match. Low default volume.
- **SFX:** wooden, organic, slightly comic — slingshot *thwip*, mortar *blorp*, frost
  *tink*, ballista *thunk*, hot sauce sizzle loop, bell chime, coin ping, pig squeal,
  build *thump*, upgrade fanfare, leak alarm, wave horn, victory oink-chord, defeat
  low grunt. Pitch jitter ±6% per play, voice-limited per type.

---

## 7. UI screens

1. **Title** — animated logo (shield + snout), marching pig silhouettes, buttons:
   Campaign, Endless, Codex, Settings, Credits.
2. **Level select** — 3 region bands, 12 nodes with stars and locks, star total,
   difficulty selector, back.
3. **Play** — top bar (level, wave x/y, hearts, gold, speed, pause), bottom dock
   (6 tower cards with hotkeys 1–6, two abilities, START WAVE / call early), right
   selected-tower panel (name, tier pips, DPS/range/rate, upgrade + sell + targeting),
   wave preview card, hints, tooltips, boss health bar.
4. **Pause overlay** — resume, restart, settings, quit, controls list.
5. **Victory / Defeat** — stars, stats (leaks, kills, gold earned, time), next/retry/quit.
6. **Settings** — volumes, shake, reduce effects, colourblind, damage numbers, UI scale,
   key rebinding, fullscreen, reset progress (2-step confirm).
7. **Codex** — towers tab / Bramblekin tab, scrollable cards with full stats and lore.
8. **Credits** — made-by, thanks, tech note.

Controls: mouse for everything; 1–6 pick tower; Space start/call wave; Q/E abilities;
F speed toggle; Esc/P pause; F3 debug; arrow/WASD navigate menus; Enter confirm;
gamepad d-pad/stick + A/B/Start.

---

## 8. Balance formulas

- Tower DPS ≈ `dmg * rate * (1 + auraBonus)`; effective vs armour `max(1,dmg-armour)`.
- Enemy effective HP = `hp * waveHpMul * difficultyMul`.
- Wave threat ≈ `sum(hp * count) / 60` (seconds of one Sling Snout DPS at tier 1 = 12.6).
- Gold income per level ≈ `sum(bounties) + waveBonuses`; target so the player can afford
  ~8–11 tower upgrades across a level.
- Armour appears at wave 4+, air at wave 3+, healers at wave 6+, bosses at the last wave.
- Anti-air: everything except Mud Mortar; anti-armour: Ballista, Burn, Bell crit.

---

## 9. File structure

See `PLAN.md` architecture. Load order in `index.html`:

```
util → view → input → draw → audio → ui → palette → towers → enemies → levels →
art → particles → projectile → enemy → tower → match → title → levelselect → play →
menus → autotest → main
```

---

## 10. Build milestones

As listed in `PLAN.md` (M1–M14). Each milestone ships working, verified code.

---

## 11. Reference research

Before locking the interface, four TD interfaces and several design write-ups were compared.
The findings that changed HOGWALL:

- **Fixed build spots beat free placement for clarity.** Kingdom Rush's blank mounds make the
  decision “which role”, not “which pixel”; its build menu grows outward from the selected
  spot, so the choice appears where the player is looking. HOGWALL uses authored mounds and a
  radial menu anchored to the platform, switching to a clamped column near screen edges.
  ([UI analysis](https://joshbauer94.wordpress.com/2014/11/08/user-interface-analysis-of-tower-defence-games),
  [Kingdom Rush review](https://emilym.space/thumbelina-hurts-mobile-ui-blog/2018/6/26/kingdom-rush-a-tower-defense-trilogy-with-ui-design-approaching-perfection-and-entertainment-worth-missing-bedtime-for))
- **Give exact numbers on demand.** Defender's Quest argues that every unit should offer a
  full stat readout and that wave blocks should say what is coming and why it matters. Every
  HOGWALL tower and enemy has a hover tooltip with health, armour, speed, bounty and traits;
  the wave panel lists icons, counts and threat chips.
  ([Defender's Quest](https://www.gamedeveloper.com/design/optimizing-tower-defense-for-focus-and-thinking---defender-s-quest))
- **Readability is the hidden difficulty dial.** Lanes need one consistent identity, build
  spots should teach their defensive idea, and the failure point must be visible. HOGWALL's
  road is a single warm material with direction chevrons, platforms sit in lane “bins” at
  bends and straights, and leaks flash the gate.
  ([TowerWard](https://towerward.com/blog/what-makes-a-tower-defense-game-readable),
  [Fireproof Studio](https://fireproof.studio/blog/tower-defense-map-readability/))
- **Quality-of-life features are core design, not extras:** range display, upgrade bonuses,
  incoming-wave panel, target priorities, status indicators. All are present.
  ([Siege of Centauri](https://www.stardock.com/games/siegeofcentauri/article/495008/siege-of-centauri-dev-journal-what-makes-a-good-tower-defense-game))
- **Let the player set tempo.** Kingdom Rush pays the remaining countdown for an early call;
  HOGWALL pays 6 gold per remaining second (cap 60).

What was deliberately rejected: free-form maze building (fights the hand-drawn maps), heroes
(scope), and permanent meta-upgrades (would undercut the difficulty settings).
