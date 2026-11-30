'use strict';
/* HOGWALL — the Bramblekin. All enemy numbers live here.
   HP is the wave-1 base; spawning multiplies by the wave's hpMul. */

const ENEMIES = {
  sprout: {
    name: 'Sprout Imp', hp: 30, speed: 58, armor: 0, gold: 5, leak: 1, radius: 15,
    color: '#7C5B96', accent: '#B6D19A', eye: '#FFE8C9', shape: 'sprout',
    role: 'Filler', tags: ['swarm'],
    desc: 'A hissing weed with ambitions. Walks in packs and dies in leaves.',
    counter: 'Anything. This is the tutorial in enemy form.'
  },
  flea: {
    name: 'Vine Flea', hp: 22, speed: 104, armor: 0, gold: 4, leak: 1, radius: 12,
    color: '#8A6AA6', accent: '#D6F5C6', eye: '#FFF6E9', shape: 'flea',
    role: 'Rusher', tags: ['fast'],
    desc: 'All legs and no patience. Sprints down the lane before your pigs can aim.',
    counter: 'Splash and slows. Single-target towers waste shots on these.'
  },
  hound: {
    name: 'Thorn Hound', hp: 58, speed: 74, armor: 0, gold: 7, leak: 1, radius: 17,
    color: '#6E4E8A', accent: '#E2584E', eye: '#FFE8C9', shape: 'hound',
    role: 'Line unit', tags: [],
    desc: 'A bramble-grown quadruped with a mouth full of splinters.',
    counter: 'Steady damage. Frost Troughs turn them into easy targets.'
  },
  moth: {
    name: 'Spore Moth', hp: 95, speed: 52, armor: 0, gold: 16, leak: 2, radius: 18,
    color: '#9BE07E', accent: '#FFF6E9', eye: '#241A20', shape: 'moth',
    role: 'Healer', tags: ['support', 'priority'],
    heal: { amount: 11, radius: 130, interval: 0.85 },
    desc: 'Drifts over the lane leaking green spores that knit Bramblekin back together.',
    counter: 'Kill it FIRST. Snipers and long-range towers can reach it early.'
  },
  wasp: {
    name: 'Wasp Drone', hp: 42, speed: 96, armor: 0, gold: 8, leak: 1, radius: 14,
    color: '#C79A3E', accent: '#3E2A52', eye: '#241A20', shape: 'wasp', air: true,
    role: 'Flyer', tags: ['air'],
    desc: 'A thorn-winged drone that ignores the road entirely.',
    counter: 'Needs anti-air. Mud Mortars cannot touch it.'
  },
  brute: {
    name: 'Boulder Brute', hp: 250, speed: 40, armor: 6, gold: 22, leak: 3, radius: 24,
    color: '#5E6E52', accent: '#8FA97A', eye: '#FFC85A', shape: 'brute',
    role: 'Tank', tags: ['armoured'],
    desc: 'A walking boulder with a bad attitude and moss in its joints.',
    counter: 'Armour blunts pebbles. Use Ballistas, burn, or massed fire.'
  },
  knight: {
    name: 'Bramble Knight', hp: 185, speed: 48, armor: 14, gold: 20, leak: 2, radius: 20,
    color: '#4E3A66', accent: '#A98BC4', eye: '#FF8A4C', shape: 'knight',
    role: 'Armoured', tags: ['armoured'],
    desc: 'Thorn plate, thorn shield, thorn opinions. Slow and very hard to chip.',
    counter: 'Armour 14. Acorn Ballista and Hot Sauce ignore it.'
  },
  pod: {
    name: 'Pod Mother', hp: 160, speed: 50, armor: 0, gold: 18, leak: 2, radius: 22,
    color: '#7FA85C', accent: '#F49C9E', eye: '#FFF6E9', shape: 'pod',
    role: 'Splitter', tags: ['split'],
    split: { type: 'flea', count: 3 },
    desc: 'A seed pod that waddles. When it bursts, three Vine Fleas burst with it.',
    counter: 'Kill it far from the gate, then clean up the fleas with splash.'
  },
  mistling: {
    name: 'Mistling', hp: 75, speed: 112, armor: 0, gold: 12, leak: 1, radius: 16,
    color: '#A8B7D6', accent: '#E9FBFF', eye: '#241A20', shape: 'mistling',
    role: 'Evasive', tags: ['phase', 'fast'],
    phase: { off: 0.8, cycle: 3.2 },
    desc: 'Half here, half somewhere else. Flickers out of existence mid-stride.',
    counter: 'Towers keep firing — the damage still lands when it returns. Slows help.'
  },
  ember: {
    name: 'Ember Sprite', hp: 65, speed: 78, armor: 2, gold: 12, leak: 1, radius: 15,
    color: '#FF8A4C', accent: '#FFE8C9', eye: '#241A20', shape: 'ember', immuneBurn: true,
    role: 'Fireproof', tags: ['fireproof'],
    desc: 'A floating ember with tiny angry arms. Laughs at hot sauce.',
    counter: 'Burn does nothing. Use pebbles, bolts or frost.'
  },
  wisp: {
    name: 'Frost Wisp', hp: 85, speed: 66, armor: 0, gold: 12, leak: 1, radius: 16,
    color: '#9FE4F2', accent: '#E9FBFF', eye: '#3B2A34', shape: 'wisp', slowResist: 0.5,
    role: 'Coldproof', tags: ['coldproof'],
    desc: 'A knot of cold air. Slows slide off it like water off a pig.',
    counter: 'Slows last half as long. Raw damage still works fine.'
  },
  snail: {
    name: 'Gold Snail', hp: 130, speed: 26, armor: 0, gold: 45, leak: 1, radius: 18,
    color: '#FFC85A', accent: '#D9942A', eye: '#241A20', shape: 'snail',
    role: 'Treasure', tags: ['treasure'],
    desc: 'Slow, shiny, and absolutely loaded. The pigs would very much like that shell.',
    counter: 'Free money if you can spare the damage before it reaches the gate.'
  },
  hulk: {
    name: 'Root Hulk', hp: 520, speed: 32, armor: 8, gold: 40, leak: 5, radius: 30,
    color: '#4F7745', accent: '#C79A3E', eye: '#FFC85A', shape: 'hulk', miniBoss: true,
    enrage: { at: 0.5, speed: 1.35 },
    role: 'Mini boss', tags: ['boss'],
    desc: 'A bundle of roots shaped like a fist. It gets faster when it gets angrier.',
    counter: 'Armour 8. Chain slows and stacked Ballistas bring it down.'
  },
  thornjaw: {
    name: 'Warlord Thornjaw', hp: 900, speed: 34, armor: 12, gold: 120, leak: 8, radius: 34,
    color: '#5B3A78', accent: '#E2584E', eye: '#FFC85A', shape: 'thornjaw', boss: true,
    summon: { type: 'hound', count: 2, interval: 6.5 },
    role: 'Boss', tags: ['boss', 'armoured'],
    desc: 'The thing that taught the thorns to march. Splits the ground and calls hounds.',
    counter: 'Summons hounds. Keep splash near the gate and burn through its armour.'
  },
  titan: {
    name: 'Bramble Titan', hp: 1200, speed: 28, armor: 16, gold: 150, leak: 8, radius: 38,
    color: '#3E2A52', accent: '#9BE07E', eye: '#FF8A4C', shape: 'titan', boss: true,
    stomp: { interval: 7, radius: 180, stun: 0.9 },
    role: 'Boss', tags: ['boss', 'armoured'],
    desc: 'A hill that decided to walk. Every footfall rattles the pigs\' teeth.',
    counter: 'Stuns nearby towers. Spread your defence so one stomp cannot silence it all.'
  },
  greatbramble: {
    name: 'The Great Bramble', hp: 1900, speed: 24, armor: 18, gold: 250, leak: 10, radius: 44,
    color: '#3E2A52', accent: '#E2584E', eye: '#FFC85A', shape: 'greatbramble', boss: true,
    summon: { type: 'sprout', count: 4, interval: 5.5 },
    stomp: { interval: 9, radius: 200, stun: 1.0 },
    regen: 0.012,
    role: 'Final boss', tags: ['boss', 'armoured'],
    desc: 'The root of the whole mess. It has been growing under the hollow for a hundred years.',
    counter: 'Armour 18, regeneration, summons, stomps. Everything you have, all at once.'
  }
};

const ENEMY_ORDER = [
  'sprout', 'flea', 'hound', 'moth', 'wasp', 'brute', 'knight', 'pod',
  'mistling', 'ember', 'wisp', 'snail', 'hulk', 'thornjaw', 'titan', 'greatbramble'
];

function enemyHp(enemy, wave) {
  const mul = enemy.boss ? wave.bossHpMul : wave.hpMul;
  return Math.round(enemy.hp * mul);
}
