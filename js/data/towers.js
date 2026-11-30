'use strict';
/* HOGWALL — tower definitions. Six pigs, four tiers each, all numbers here.
   Tier 0 is the base build; tiers 1-3 are upgrades with their own costs. */

const TOWER_ORDER = ['sling', 'mortar', 'frost', 'ballista', 'hotsauce', 'bell'];

const TOWERS = {
  sling: {
    id: 'sling',
    name: 'Sling Snout',
    role: 'Single target',
    color: PAL.pork,
    accent: PAL.cream,
    attack: 'projectile',
    projectile: 'pellet',
    sfx: 'sling',
    air: true,
    hotkey: '1',
    blurb: 'A pig, a slingshot, and a truly unreasonable number of pebbles.',
    tips: [
      'Cheap and quick. Your bread-and-butter early tower.',
      'Tier 4 looses two pebbles per shot.',
      'Great behind a Frost Trough where targets linger.'
    ],
    tiers: [
      { name: 'Sling Snout', cost: 70, dmg: 12, rate: 1.05, range: 175, speed: 660 },
      { name: 'Sling Sergeant', cost: 90, dmg: 19, rate: 1.15, range: 185, speed: 700 },
      { name: 'Sling Sharpshooter', cost: 160, dmg: 31, rate: 1.30, range: 198, speed: 760 },
      { name: 'Truffle Deadeye', cost: 260, dmg: 46, rate: 1.45, range: 212, speed: 820, shots: 2 }
    ]
  },

  mortar: {
    id: 'mortar',
    name: 'Mud Mortar',
    role: 'Splash — ground only',
    color: PAL.mud,
    accent: PAL.straw,
    attack: 'projectile',
    projectile: 'mud',
    sfx: 'mortar',
    air: false,
    hotkey: '2',
    blurb: 'Lobs a heavy ball of bog at anything with legs. Cannot hit flyers.',
    tips: [
      'Splash damage rewards tight packs and corners.',
      'CANNOT hit flying enemies — cover air lanes separately.',
      'Tier 3 leaves a puddle that slows everything crossing it.'
    ],
    tiers: [
      { name: 'Mud Mortar', cost: 120, dmg: 26, rate: 0.52, range: 225, speed: 400, splash: 58 },
      { name: 'Mud Slinger', cost: 140, dmg: 40, rate: 0.58, range: 236, speed: 420, splash: 64 },
      { name: 'Bog Bombardier', cost: 210, dmg: 62, rate: 0.64, range: 248, speed: 450, splash: 74, mud: 30, mudDur: 1.6 },
      { name: 'Quagmire Cannon', cost: 320, dmg: 96, rate: 0.70, range: 262, speed: 480, splash: 88, mud: 40, mudDur: 2.2 }
    ]
  },

  frost: {
    id: 'frost',
    name: 'Frost Trough',
    role: 'Control',
    color: PAL.frost,
    accent: '#E9FBFF',
    attack: 'pulse',
    sfx: 'frost',
    air: true,
    hotkey: '3',
    blurb: 'A trough of slush and one extremely chilly hog. Chills everything nearby.',
    tips: [
      'Pulses hit every enemy in range and slow them.',
      'Tier 4 has a 12% chance to freeze solid for 1 second.',
      'Place it just before your damage towers, not after.'
    ],
    tiers: [
      { name: 'Frost Trough', cost: 100, dmg: 7, rate: 0.85, range: 155, slow: 0.35, slowDur: 1.6 },
      { name: 'Chilly Chop', cost: 110, dmg: 11, rate: 0.92, range: 166, slow: 0.42, slowDur: 1.8 },
      { name: 'Icebox Boss', cost: 160, dmg: 18, rate: 1.00, range: 178, slow: 0.50, slowDur: 2.0 },
      { name: 'Glacier Grandhog', cost: 250, dmg: 26, rate: 1.10, range: 192, slow: 0.58, slowDur: 2.2, freeze: 0.12 }
    ]
  },

  ballista: {
    id: 'ballista',
    name: 'Acorn Ballista',
    role: 'Sniper — pierces armour',
    color: PAL.straw,
    accent: PAL.mud,
    attack: 'projectile',
    projectile: 'bolt',
    sfx: 'bolt',
    air: true,
    hotkey: '4',
    blurb: 'A crossbow big enough to launch an oak. Ignores armour entirely.',
    tips: [
      'Ignores armour — the answer to Bramble Knights and bosses.',
      'Longest range in the garrison, slowest rate of fire.',
      'Pair with a Bell Boar to fix its slow reload.'
    ],
    tiers: [
      { name: 'Acorn Ballista', cost: 160, dmg: 62, rate: 0.40, range: 310, speed: 980, pierce: true },
      { name: 'Nutcracker', cost: 190, dmg: 100, rate: 0.44, range: 325, speed: 1040, pierce: true },
      { name: 'Oakhurler', cost: 280, dmg: 155, rate: 0.48, range: 345, speed: 1100, pierce: true },
      { name: 'Truffle Lance', cost: 420, dmg: 240, rate: 0.52, range: 370, speed: 1180, pierce: true }
    ]
  },

  hotsauce: {
    id: 'hotsauce',
    name: 'Hot Sauce Hog',
    role: 'Close burn damage',
    color: PAL.flame,
    accent: PAL.danger,
    attack: 'stream',
    sfx: 'flame',
    air: true,
    hotkey: '5',
    blurb: 'Fermented pepper sauce, applied at close range with great enthusiasm.',
    tips: [
      'Sprays a cone of sauce that burns everything it touches.',
      'Burn ignores armour — excellent against heavy waves.',
      'Very short range. Put it in the tightest corner you can find.',
      'Ember Sprites are immune to burn.'
    ],
    tiers: [
      { name: 'Hot Sauce Hog', cost: 140, dmg: 7, tick: 0.2, rate: 1, range: 132, arc: 52, burn: 6, burnDur: 3.0 },
      { name: 'Pepper Private', cost: 160, dmg: 11, tick: 0.2, rate: 1, range: 140, arc: 56, burn: 8, burnDur: 3.2 },
      { name: 'Chili Captain', cost: 230, dmg: 16, tick: 0.2, rate: 1, range: 148, arc: 60, burn: 11, burnDur: 3.4 },
      { name: 'Inferno Sow', cost: 340, dmg: 23, tick: 0.2, rate: 1, range: 160, arc: 66, burn: 16, burnDur: 3.8 }
    ]
  },

  bell: {
    id: 'bell',
    name: 'Bell Boar',
    role: 'Support aura',
    color: PAL.straw,
    accent: PAL.pork,
    attack: 'aura',
    sfx: 'bell',
    air: false,
    hotkey: '6',
    blurb: 'Rings the war bell. Every pig within earshot works a little harder.',
    tips: [
      'Does no damage itself — it makes neighbouring towers stronger.',
      'Aura buffs stack from different Bell Boars, but not from the same one twice.',
      'Tier 4 grants nearby towers a 12% critical chance.',
      'Place it where it touches as many damage towers as possible.'
    ],
    tiers: [
      { name: 'Bell Boar', cost: 130, dmg: 0, rate: 0, range: 200, rateBuff: 0.18, dmgBuff: 0.12 },
      { name: 'Bell Ringer', cost: 140, dmg: 0, rate: 0, range: 216, rateBuff: 0.24, dmgBuff: 0.16 },
      { name: 'War Drummer', cost: 200, dmg: 0, rate: 0, range: 232, rateBuff: 0.30, dmgBuff: 0.20, rangeBuff: 0.08 },
      { name: 'Thunder Marshal', cost: 300, dmg: 0, rate: 0, range: 252, rateBuff: 0.36, dmgBuff: 0.24, rangeBuff: 0.12, crit: 0.12 }
    ]
  }
};

function towerStats(type, level) {
  const def = TOWERS[type];
  return def.tiers[Util.clamp(level, 0, def.tiers.length - 1)];
}

/** Damage per second shown in tooltips (ignores armour). */
function towerDps(type, level) {
  const s = towerStats(type, level);
  const def = TOWERS[type];
  if (def.attack === 'aura') return 0;
  if (def.attack === 'stream') return s.dmg / s.tick + s.burn * 0.55;
  return s.dmg * s.rate * (s.shots || 1);
}

function towerTotalInvested(type, level) {
  let total = 0;
  for (let i = 0; i <= level; i++) total += TOWERS[type].tiers[i].cost;
  return total;
}
