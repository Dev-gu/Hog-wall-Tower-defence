'use strict';
/* HOGWALL — one cohesive palette for the entire game. */

const PAL = {
  ink: '#241A20',
  inkSoft: '#3B2A34',
  paper: '#FFF6E9',
  cream: '#FFE8C9',
  straw: '#E8C46A',
  strawDark: '#C79A3E',
  pork: '#F49C9E',
  porkLight: '#FFC9C1',
  porkDeep: '#DE7B84',
  snout: '#C8656F',
  mud: '#8E5B3C',
  mudDark: '#5E3B28',
  grass: '#7FA85C',
  grassDark: '#4F7745',
  sage: '#B6D19A',
  stone: '#C2CBD1',
  stoneDark: '#8A969F',
  thorn: '#6E4E8A',
  thornDark: '#3E2A52',
  danger: '#E2584E',
  gold: '#FFC85A',
  goldDark: '#D9942A',
  frost: '#9FE4F2',
  flame: '#FF8A4C',
  heal: '#9BE07E',
  sky: '#BCE2EE'
};

/* Region looks. Backgrounds stay calm and low contrast so the lanes, pigs and
   Bramblekin always read first. */
const THEMES = [
  {
    id: 'meadow',
    sky: '#BCE2EE',
    skyLow: '#DDF0E4',
    ground: '#93BA6E',
    groundDark: '#74A059',
    groundLight: '#A9CC80',
    path: '#D3B183',
    pathDark: '#B08C60',
    pathEdge: '#8E7048',
    decorTint: '#5E8C4C',
    prop: 'meadow',
    cloud: '#FFFFFF',
    vignette: '#4F7745',
    accent: '#B6D19A',
    fog: 'rgba(255,246,233,0.10)'
  },
  {
    id: 'marsh',
    sky: '#F5C9A6',
    skyLow: '#F7DFB8',
    ground: '#9BB070',
    groundDark: '#7B9055',
    groundLight: '#B3C486',
    path: '#A98A66',
    pathDark: '#8A6E4E',
    pathEdge: '#6E573D',
    decorTint: '#68815B',
    prop: 'marsh',
    cloud: '#FFF1DC',
    vignette: '#6E573D',
    accent: '#C9D9A6',
    fog: 'rgba(255,203,160,0.12)'
  },
  {
    id: 'bramble',
    sky: '#41527A',
    skyLow: '#6D6A8C',
    ground: '#5F7C58',
    groundDark: '#48603F',
    groundLight: '#748F63',
    path: '#7E6A55',
    pathDark: '#655241',
    pathEdge: '#493B2F',
    decorTint: '#3E3A56',
    prop: 'bramble',
    cloud: '#8E93B8',
    vignette: '#241A2E',
    accent: '#8A7AA8',
    fog: 'rgba(110,78,138,0.14)'
  }
];

const REGIONS = [
  {
    name: 'Truffle Hollow',
    tagline: 'Home. Mud. Pigs.',
    blurb: 'The last truffle hollow in the world. Warm grass, familiar walls, and a very rude forest on the horizon.',
    theme: 0
  },
  {
    name: 'The Mudflats',
    tagline: 'Wet, wide and full of teeth.',
    blurb: 'The Bramblekin have choked the river. Every road here is mud, and every mound of it is worth holding.',
    theme: 1
  },
  {
    name: 'Bramblewood',
    tagline: 'Where the thorns come from.',
    blurb: 'Twilight under the canopy. The roots go all the way down, and something enormous is walking up them.',
    theme: 2
  }
];
