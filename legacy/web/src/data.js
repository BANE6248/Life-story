// ===================== LIFE STORY — DATA =====================
'use strict';
const WALL_H = 2.2;
const B = (x, y, z, sx, sy, sz, c) => ['b', x, y, z, sx, sy, sz, c];
const CY = (x, y, z, r, h, c) => ['c', x, y, z, r, h, c];
const SP = (x, y, z, r, c) => ['s', x, y, z, r, c];
const EM = (x, y, z, s, ch) => ['e', x, y, z, s, ch];
const DI = (x, y, z, r, c) => ['d', x, y, z, r, c];
function legs(x0, y0, x1, y1, h, c, t = 0.06) {
  return [B(x0, y0, 0, t, t, h, c), B(x1 - t, y0, 0, t, t, h, c), B(x0, y1 - t, 0, t, t, h, c), B(x1 - t, y1 - t, 0, t, t, h, c)];
}
const WOOD = '#a0703c', DWOOD = '#6b4423', LWOOD = '#d2a96f', WHITE = '#eeeeea', STEEL = '#bfc5cc', DARK = '#3a3f47', BLACK = '#222428', GLASS = '#9fd3ef';

// ---------- OBJECT CATALOG ----------
const CATS = [
  ['seating', '🪑', 'Seating'], ['surfaces', '🟫', 'Surfaces'], ['beds', '🛏️', 'Beds'], ['plumbing', '🚿', 'Plumbing'],
  ['appliances', '🍳', 'Kitchen'], ['electronics', '📺', 'Electronics'], ['lighting', '💡', 'Lighting'], ['decor', '🖼️', 'Decor'],
  ['fitness', '🏋️', 'Fitness'], ['hobbies', '🎨', 'Hobbies'], ['kids', '🧸', 'Kids'], ['pets', '🐾', 'Pets'],
  ['outdoor', '🌳', 'Outdoor'], ['storage', '🗄️', 'Storage'], ['vehicles', '🚗', 'Vehicles'], ['venue', '🏪', 'Venue']
];

const OBJ = {
  // ---- SEATING ----
  chair_dining: { name: 'Dining Chair', cat: 'seating', price: 90, w: 1, d: 1, use: 'on', seat: 1, comfort: 2,
    colors: [['#c8553d', DWOOD], ['#3d7ec8', '#333'], ['#e8e2d0', WOOD], ['#333', '#111'], ['#5e9e5e', LWOOD]],
    parts: [...legs(.27, .27, .73, .73, .45, 'C2'), B(.24, .24, .45, .52, .52, .07, 'C'), B(.24, .2, .52, .52, .07, .6, 'C2')], acts: ['sit'] },
  chair_arm: { name: 'Cozy Armchair', cat: 'seating', price: 350, w: 1, d: 1, use: 'on', seat: 1, comfort: 5,
    colors: [['#7a4b8c', '#5a3466'], ['#b8862e', '#8a5e18'], ['#4a7a5a', '#2f5a3e'], ['#8c8c8c', '#666']],
    parts: [B(.1, .14, 0, .8, .8, .42, 'C2'), B(.1, .08, .42, .8, .2, .55, 'C'), B(.06, .14, .42, .16, .8, .2, 'C'), B(.78, .14, .42, .16, .8, .2, 'C'), B(.22, .28, .42, .56, .6, .08, 'C')], acts: ['sit', 'nap'] },
  sofa: { name: 'Classic Sofa', cat: 'seating', price: 550, w: 2, d: 1, use: 'on', seat: 1, comfort: 5,
    slots: [{ x: .55, y: .55, on: 1 }, { x: 1.45, y: .55, on: 1 }],
    colors: [['#4a6fa5', '#34507a'], ['#a54a4a', '#7a3434'], ['#d8cfb8', '#aa9f88'], ['#555', '#333'], ['#5a8a5a', '#3a6a3a']],
    parts: [B(.06, .14, 0, 1.88, .8, .4, 'C2'), B(.06, .06, .4, 1.88, .22, .55, 'C'), B(.02, .14, .4, .16, .8, .24, 'C'), B(1.82, .14, .4, .16, .8, .24, 'C'), B(.2, .3, .4, .78, .6, .1, 'C'), B(1.02, .3, .4, .78, .6, .1, 'C')], acts: ['sit', 'nap'] },
  sofa_lux: { name: 'Sectional Lounge', cat: 'seating', price: 1600, w: 3, d: 1, use: 'on', seat: 1, comfort: 8,
    slots: [{ x: .55, y: .55, on: 1 }, { x: 1.5, y: .55, on: 1 }, { x: 2.45, y: .55, on: 1 }],
    colors: [['#2e2e38', '#1e1e26'], ['#e9e4d8', '#c9c2b0'], ['#6b2e3e', '#4a1e2a'], ['#2e5e6e', '#1e3e4e']],
    parts: [B(.04, .12, 0, 2.92, .82, .38, 'C2'), B(.04, .04, .38, 2.92, .24, .6, 'C'), B(.0, .12, .38, .18, .82, .26, 'C'), B(2.82, .12, .38, .18, .82, .26, 'C'), B(.2, .3, .38, .85, .62, .12, 'C'), B(1.08, .3, .38, .85, .62, .12, 'C'), B(1.96, .3, .38, .85, .62, .12, 'C'), B(.4, .12, .9, .3, .1, .2, '#e0b040'), B(2.3, .12, .9, .3, .1, .2, '#e0b040')], acts: ['sit', 'nap'] },
  stool_bar: { name: 'Bar Stool', cat: 'seating', price: 120, w: 1, d: 1, use: 'on', seat: 1, comfort: 1,
    colors: [['#c03030', STEEL], ['#222', STEEL], ['#e0b040', DARK]], parts: [CY(.5, .5, 0, .2, .04, 'C2'), B(.46, .46, 0, .08, .08, .7, 'C2'), CY(.5, .5, .7, .24, .08, 'C')], acts: ['sit'] },
  beanbag: { name: 'Bean Bag', cat: 'seating', price: 70, w: 1, d: 1, use: 'on', seat: 1, comfort: 3,
    colors: [['#e05a8a'], ['#40a0e0'], ['#f0c040'], ['#50c070']], parts: [SP(.5, .5, .2, .34, 'C')], acts: ['sit', 'nap'] },
  bench_park: { name: 'Park Bench', cat: 'seating', price: 260, w: 2, d: 1, use: 'on', seat: 1, comfort: 2, outdoor: 1,
    slots: [{ x: .6, y: .55, on: 1 }, { x: 1.4, y: .55, on: 1 }],
    colors: [[WOOD, '#333']], parts: [B(.1, .3, 0, .08, .5, .42, 'C2'), B(1.82, .3, 0, .08, .5, .42, 'C2'), B(.05, .25, .42, 1.9, .55, .06, 'C'), B(.05, .2, .48, 1.9, .06, .45, 'C')], acts: ['sit'] },

  // ---- SURFACES ----
  table_dining: { name: 'Dining Table', cat: 'surfaces', price: 320, w: 2, d: 1, surface: .75, use: 'front',
    colors: [[WOOD], [WHITE], [DWOOD], ['#333']], parts: [...legs(.1, .1, 1.9, .9, .72, 'C'), B(.04, .04, .72, 1.92, .92, .07, 'C')], acts: ['play_cards'] },
  table_small: { name: 'End Table', cat: 'surfaces', price: 80, w: 1, d: 1, surface: .55, use: 'front',
    colors: [[WOOD], [WHITE], [DWOOD]], parts: [...legs(.18, .18, .82, .82, .5, 'C'), B(.14, .14, .5, .72, .72, .06, 'C'), B(.2, .2, .2, .6, .6, .04, 'C')], acts: ['admire'] },
  table_coffee: { name: 'Coffee Table', cat: 'surfaces', price: 180, w: 2, d: 1, surface: .4, use: 'front',
    colors: [[DWOOD, GLASS], [WHITE, GLASS], ['#333', '#888']], parts: [...legs(.2, .2, 1.8, .8, .36, 'C'), B(.15, .15, .36, 1.7, .7, .05, 'C2')], acts: ['play_cards'] },
  desk: { name: 'Study Desk', cat: 'surfaces', price: 260, w: 2, d: 1, surface: .75, use: 'on', slots: [{ x: 1, y: .85, on: 1 }],
    colors: [[LWOOD, '#c8553d'], [WHITE, '#3d7ec8'], [DWOOD, '#333']],
    parts: [B(.1, .1, 0, .5, .7, .72, 'C'), B(1.4, .1, 0, .5, .7, .72, 'C'), B(.06, .06, .72, 1.88, .78, .06, 'C'), B(.75, .95, 0, .5, .4, .45, 'C2'), B(.75, 1.25, .45, .5, .08, .5, 'C2'), EM(.5, .35, .95, .3, '📚')], acts: ['homework', 'study_desk'] },
  counter: { name: 'Kitchen Counter', cat: 'surfaces', price: 160, w: 1, d: 1, surface: .9, use: 'front',
    colors: [[WHITE, '#555'], [DWOOD, '#e8e2d0'], ['#3a5a7a', WHITE], ['#333', '#bbb'], ['#8aaa7a', '#eee']],
    parts: [B(0, .05, 0, 1, .9, .85, 'C'), B(0, 0, .85, 1, 1, .07, 'C2'), B(.1, .96, .5, .8, .02, .02, STEEL)], acts: ['prep_food'] },
  counter_sink: { name: 'Kitchen Sink', cat: 'surfaces', price: 380, w: 1, d: 1, surface: 0, use: 'front',
    colors: [[WHITE, '#555'], [DWOOD, '#e8e2d0'], ['#333', '#bbb']],
    parts: [B(0, .05, 0, 1, .9, .85, 'C'), B(0, 0, .85, 1, 1, .07, 'C2'), B(.2, .2, .88, .6, .55, .05, '#8a9aa8'), B(.45, .12, .92, .1, .1, .3, STEEL), B(.45, .12, 1.18, .1, .25, .05, STEEL)], acts: ['wash_dishes', 'wash_hands', 'drink_water'] },

  // ---- BEDS ----
  bed_single: { name: 'Single Bed', cat: 'beds', price: 320, w: 1, d: 2, use: 'on', bed: 1, comfort: 5, energyMult: 1,
    slots: [{ x: .5, y: 1.05, on: 1, lie: 1 }],
    colors: [['#3d7ec8', DWOOD], ['#c84d6b', WHITE], ['#5e9e5e', WOOD], ['#777', '#333']],
    parts: [B(.05, .05, 0, .9, 1.9, .3, 'C2'), B(.05, 0, 0, .9, .1, .8, 'C2'), B(.1, .1, .3, .8, 1.8, .15, WHITE), B(.18, .15, .45, .64, .35, .1, '#fafafa'), B(.08, .6, .38, .84, 1.36, .1, 'C')], acts: ['sleep', 'nap', 'relax_bed', 'jump_bed'] },
  bed_double: { name: 'Double Bed', cat: 'beds', price: 800, w: 2, d: 2, use: 'on', bed: 2, comfort: 6, energyMult: 1.15,
    slots: [{ x: .55, y: 1.05, on: 1, lie: 1 }, { x: 1.45, y: 1.05, on: 1, lie: 1 }],
    colors: [['#c84d6b', DWOOD], ['#3d7ec8', WOOD], ['#e8e2d0', DWOOD], ['#6a4a8a', '#333'], ['#d8a040', WHITE]],
    parts: [B(.05, .05, 0, 1.9, 1.9, .3, 'C2'), B(.05, 0, 0, 1.9, .12, 1.0, 'C2'), B(.1, .1, .3, 1.8, 1.8, .15, WHITE), B(.2, .15, .45, .7, .32, .1, '#fafafa'), B(1.1, .15, .45, .7, .32, .1, '#fafafa'), B(.08, .6, .38, 1.84, 1.36, .1, 'C')], acts: ['sleep', 'nap', 'relax_bed', 'cuddle', 'woohoo', 'try_baby', 'jump_bed'] },
  bed_lux: { name: 'Royal Canopy Bed', cat: 'beds', price: 2600, w: 2, d: 2, use: 'on', bed: 2, comfort: 10, energyMult: 1.4,
    slots: [{ x: .55, y: 1.05, on: 1, lie: 1 }, { x: 1.45, y: 1.05, on: 1, lie: 1 }],
    colors: [['#8a1e2e', '#e0b040'], ['#1e3e6e', '#d0d0d0'], ['#f4f0e6', '#b08a50']],
    parts: [B(.05, .05, 0, 1.9, 1.9, .35, DWOOD), B(.05, 0, 0, 1.9, .12, 1.3, DWOOD), B(.1, .1, .35, 1.8, 1.8, .18, WHITE), B(.2, .15, .53, .7, .32, .12, '#fafafa'), B(1.1, .15, .53, .7, .32, .12, '#fafafa'), B(.08, .6, .45, 1.84, 1.36, .1, 'C'),
      B(.05, .05, 0, .08, .08, 2.1, 'C2'), B(1.87, .05, 0, .08, .08, 2.1, 'C2'), B(.05, 1.87, 0, .08, .08, 2.1, 'C2'), B(1.87, 1.87, 0, .08, .08, 2.1, 'C2'), B(.05, .05, 2.05, 1.9, 1.9, .06, 'C')], acts: ['sleep', 'nap', 'relax_bed', 'cuddle', 'woohoo', 'try_baby'] },
  crib: { name: 'Baby Crib', cat: 'kids', price: 280, w: 1, d: 1, use: 'front', crib: 1,
    colors: [[WHITE, '#f4b8c8'], [LWOOD, '#a8d0f0'], [WHITE, '#f0e080']],
    parts: [B(.1, .1, 0, .8, .8, .35, 'C'), B(.15, .15, .35, .7, .7, .08, 'C2'), B(.1, .1, .35, .05, .8, .45, 'C'), B(.85, .1, .35, .05, .8, .45, 'C'), B(.1, .1, .35, .8, .05, .45, 'C'), B(.1, .85, .35, .8, .05, .45, 'C')], acts: ['check_baby'] },
  bed_kid: { name: 'Race Car Bed', cat: 'kids', price: 450, w: 1, d: 2, use: 'on', bed: 1, comfort: 6, energyMult: 1.1, slots: [{ x: .5, y: 1.05, on: 1, lie: 1 }],
    colors: [['#d03030', '#222'], ['#3060d0', '#222'], ['#30a050', '#222']],
    parts: [B(.02, .05, 0, .96, 1.9, .4, 'C'), B(.0, .05, 0, .06, .3, .3, 'C2'), B(.94, .05, 0, .06, .3, .3, 'C2'), B(0, 1.55, 0, .06, .3, .3, 'C2'), B(.94, 1.55, 0, .06, .3, .3, 'C2'), B(.1, .12, .4, .8, 1.7, .1, WHITE), B(.18, .15, .5, .64, .3, .08, '#fff'), B(.08, .7, .45, .84, 1.2, .08, '#f0d040')], acts: ['sleep', 'nap', 'jump_bed'] },

  // ---- PLUMBING ----
  toilet: { name: 'Toilet', cat: 'plumbing', price: 300, w: 1, d: 1, use: 'on', slots: [{ x: .5, y: .55, on: 1 }], breakable: 1,
    colors: [[WHITE], ['#f0e0d0'], ['#222']], parts: [B(.3, .4, 0, .4, .45, .35, 'C'), CY(.5, .62, .35, .24, .06, 'C'), B(.22, .1, .3, .56, .25, .5, 'C')], acts: ['use_toilet', 'repair'] },
  shower: { name: 'Glass Shower', cat: 'plumbing', price: 650, w: 1, d: 1, use: 'on', slots: [{ x: .5, y: .5, on: 1 }], breakable: 1, solid: 1,
    colors: [[WHITE, GLASS], ['#333', '#a8c8d8']], parts: [B(0, 0, 0, 1, 1, .08, 'C'), B(0, 0, .08, .05, 1, 2.0, 'C2', .35), B(0, 0, .08, 1, .05, 2.0, 'C2'), B(.4, .08, 1.8, .2, .2, .05, STEEL)], acts: ['shower', 'repair'], glassy: 1 },
  bathtub: { name: 'Bathtub', cat: 'plumbing', price: 800, w: 2, d: 1, use: 'on', slots: [{ x: 1, y: .5, on: 1, lie: 1 }], breakable: 1,
    colors: [[WHITE, '#9fd3ef'], ['#f0e6d8', '#9fd3ef'], ['#333', '#9fd3ef']], parts: [B(.05, .05, 0, 1.9, .9, .55, 'C'), B(.15, .15, .45, 1.7, .7, .1, 'C2'), B(.08, .4, .55, .1, .1, .2, STEEL)], acts: ['bath', 'bubble_bath', 'repair'] },
  sink_bath: { name: 'Pedestal Sink', cat: 'plumbing', price: 220, w: 1, d: 1, use: 'front', breakable: 1,
    colors: [[WHITE], ['#f0e0d0']], parts: [B(.4, .3, 0, .2, .2, .75, 'C'), B(.2, .15, .75, .6, .55, .12, 'C'), B(.45, .15, .87, .1, .1, .15, STEEL)], acts: ['wash_hands', 'brush_teeth', 'repair'] },
  hottub: { name: 'Hot Tub', cat: 'plumbing', price: 4200, w: 2, d: 2, use: 'on', outdoor: 1,
    slots: [{ x: .5, y: .5, on: 1 }, { x: 1.5, y: .5, on: 1 }, { x: .5, y: 1.5, on: 1 }, { x: 1.5, y: 1.5, on: 1 }],
    colors: [[DWOOD, '#4ab0e0'], ['#ddd', '#4ab0e0']], parts: [B(0, 0, 0, 2, 2, .6, 'C'), B(.15, .15, .45, 1.7, 1.7, .12, 'C2')], acts: ['soak'] },

  // ---- APPLIANCES ----
  fridge: { name: 'Refrigerator', cat: 'appliances', price: 900, w: 1, d: 1, use: 'front', breakable: 1,
    colors: [[STEEL, '#888'], [WHITE, '#aaa'], ['#2a2a2a', '#555'], ['#d04040', '#eee']], parts: [B(.06, .1, 0, .88, .85, 1.95, 'C'), B(.06, .94, 1.15, .88, .02, .02, 'C2'), B(.8, .95, .5, .05, .03, .5, 'C2'), B(.8, .95, 1.3, .05, .03, .5, 'C2')], acts: ['cook', 'quick_meal', 'snack', 'repair'] },
  stove: { name: 'Stove', cat: 'appliances', price: 520, w: 1, d: 1, use: 'front', breakable: 1, fireRisk: 1,
    colors: [[STEEL, BLACK], [WHITE, BLACK], ['#2a2a2a', '#555']], parts: [B(0, .05, 0, 1, .9, .9, 'C'), B(0, .05, .9, 1, .9, .03, 'C2'), CY(.3, .3, .93, .13, .01, '#555'), CY(.7, .3, .93, .13, .01, '#555'), CY(.3, .7, .93, .13, .01, '#555'), CY(.7, .7, .93, .13, .01, '#555'), B(.1, .96, .15, .8, .02, .55, '#333')], acts: ['cook', 'repair'] },
  grill: { name: 'BBQ Grill', cat: 'appliances', price: 360, w: 1, d: 1, use: 'front', outdoor: 1,
    colors: [[BLACK, STEEL], ['#a02020', STEEL]], parts: [...legs(.2, .25, .8, .75, .6, 'C2'), B(.15, .2, .6, .7, .6, .3, 'C'), B(.15, .15, .9, .7, .1, .35, 'C')], acts: ['grill'] },
  coffee_maker: { name: 'Espresso Bar', cat: 'appliances', price: 280, w: 1, d: 1, use: 'front',
    colors: [[DWOOD, '#c03030'], [WHITE, '#333']], parts: [B(0, .05, 0, 1, .9, .85, 'C'), B(0, 0, .85, 1, 1, .07, '#ddd'), B(.25, .3, .92, .5, .4, .45, 'C2'), B(.4, .65, .95, .2, .1, .08, WHITE)], acts: ['make_coffee'] },
  trash: { name: 'Trash Can', cat: 'appliances', price: 50, w: 1, d: 1, use: 'front', smallObj: 1,
    colors: [[STEEL], ['#4a8a4a'], ['#333']], parts: [CY(.5, .5, 0, .22, .6, 'C'), CY(.5, .5, .6, .24, .05, '#888')], acts: ['empty_trash', 'dive_trash'] },
  vending: { name: 'Vending Machine', cat: 'appliances', price: 650, w: 1, d: 1, use: 'front',
    colors: [['#c02a2a', GLASS], ['#2a5ac0', GLASS]], parts: [B(.08, .15, 0, .84, .8, 1.9, 'C'), B(.15, .94, .7, .55, .02, 1.0, 'C2'), B(.72, .94, .9, .12, .02, .4, '#333')], acts: ['buy_snack'] },

  // ---- ELECTRONICS ----
  tv: { name: 'Flat TV + Stand', cat: 'electronics', price: 520, w: 1, d: 1, use: 'front', tv: 1, breakable: 1, approach: 2,
    colors: [[DWOOD, BLACK], [WHITE, BLACK], ['#333', BLACK]], parts: [B(.05, .2, 0, .9, .6, .45, 'C'), B(.05, .45, .5, .9, .05, .6, 'C2'), B(.45, .45, .45, .1, .05, .1, 'C2'), B(.09, .5, .54, .82, .01, .52, 'SCREEN')], acts: ['watch_tv', 'repair'] },
  tv_big: { name: 'Mega Home Theater', cat: 'electronics', price: 2200, w: 2, d: 1, use: 'front', tv: 2, breakable: 1, approach: 2,
    colors: [['#222', BLACK], [WHITE, BLACK]], parts: [B(.05, .25, 0, 1.9, .55, .4, 'C'), B(.05, .5, .45, 1.9, .06, 1.0, 'C2'), B(.1, .56, .5, 1.8, .01, .9, 'SCREEN'), B(-0.0, .3, 0, .2, .3, 1.1, '#333'), B(1.8, .3, 0, .2, .3, 1.1, '#333')], acts: ['watch_tv', 'repair'] },
  computer: { name: 'Computer Desk', cat: 'electronics', price: 1100, w: 2, d: 1, use: 'on', slots: [{ x: 1, y: .85, on: 1 }], breakable: 1, surface: 0,
    colors: [[LWOOD, '#333'], [WHITE, '#333'], ['#333', '#c03030']],
    parts: [B(.1, .1, 0, .5, .7, .72, 'C'), B(1.4, .1, 0, .5, .7, .72, 'C'), B(.06, .06, .72, 1.88, .78, .06, 'C'), B(.65, .2, .78, .7, .06, .45, BLACK), B(.69, .26, .82, .62, .01, .37, 'SCREEN'), B(.95, .15, .78, .1, .1, .1, BLACK), B(.75, .45, .78, .5, .15, .02, '#555'), B(1.6, .2, .78, .2, .4, .5, BLACK), B(.75, .95, 0, .5, .4, .45, 'C2'), B(.75, 1.25, .45, .5, .08, .55, 'C2')],
    acts: ['browse_web', 'play_pc', 'write_book', 'program', 'find_job', 'social_media', 'shop_online', 'homework', 'repair'] },
  stereo: { name: 'Stereo', cat: 'electronics', price: 320, w: 1, d: 1, use: 'front', stereo: 1, breakable: 1, approach: 2,
    colors: [[BLACK, '#e04040'], ['#ddd', '#3080e0']], parts: [B(.15, .3, 0, .25, .4, .9, 'C'), B(.6, .3, 0, .25, .4, .9, 'C'), B(.38, .35, .2, .24, .3, .3, 'C'), CY(.27, .72, .55, .08, .01, 'C2'), CY(.72, .72, .55, .08, .01, 'C2')], acts: ['listen_music', 'dance', 'repair'] },
  arcade: { name: 'Arcade Cabinet', cat: 'electronics', price: 950, w: 1, d: 1, use: 'front', breakable: 1,
    colors: [['#4020a0', '#ff40c0'], ['#a02020', '#ffe040'], ['#205020', '#40ff80']], parts: [B(.15, .15, 0, .7, .7, 1.8, 'C'), B(.2, .82, 1.05, .6, .02, .5, 'SCREEN'), B(.15, .85, .85, .7, .15, .08, '#222'), B(.15, .15, 1.75, .7, .75, .12, 'C2')], acts: ['play_arcade', 'repair'] },
  console: { name: 'Game Console', cat: 'electronics', price: 480, w: 1, d: 1, use: 'front', approach: 2,
    colors: [[BLACK, '#40c0ff'], [WHITE, '#40c0ff']], parts: [B(.1, .25, 0, .8, .5, .45, '#555'), B(.05, .45, .5, .9, .05, .55, BLACK), B(.09, .5, .54, .82, .01, .47, 'SCREEN'), B(.2, .3, .45, .3, .2, .06, 'C')], acts: ['play_console', 'repair'] },
  dj_booth: { name: 'DJ Booth', cat: 'electronics', price: 3200, w: 2, d: 1, use: 'front',
    colors: [['#222', '#ff40c0'], ['#222', '#40e0ff']], parts: [B(.05, .2, 0, 1.9, .7, 1.0, 'C'), B(.05, .2, .95, 1.9, .05, .05, 'C2'), CY(.5, .5, 1.0, .2, .03, '#444'), CY(1.5, .5, 1.0, .2, .03, '#444'), B(.85, .35, 1.0, .3, .3, .05, 'C2')], acts: ['dj', 'dance'] },

  // ---- LIGHTING ----
  lamp_floor: { name: 'Floor Lamp', cat: 'lighting', price: 140, w: 1, d: 1, use: 'front', light: 4, solid: 1, smallObj: 1,
    colors: [['#f8e8c0', BLACK], ['#fff', '#b08a50'], ['#f0c0c0', '#555']], parts: [CY(.5, .5, 0, .16, .03, 'C2'), B(.47, .47, 0, .06, .06, 1.5, 'C2'), CY(.5, .5, 1.45, .22, .35, 'C')], acts: ['toggle_light'] },
  lamp_table: { name: 'Table Lamp', cat: 'lighting', price: 120, w: 1, d: 1, use: 'front', light: 3, surface: .55,
    colors: [[WOOD, '#f8e8c0'], [WHITE, '#d0e8f0']], parts: [...legs(.18, .18, .82, .82, .5, 'C'), B(.14, .14, .5, .72, .72, .06, 'C'), CY(.5, .5, .56, .08, .3, '#888'), CY(.5, .5, .82, .18, .22, 'C2')], acts: ['toggle_light'] },
  lamp_post: { name: 'Garden Lamp Post', cat: 'lighting', price: 200, w: 1, d: 1, use: 'front', light: 5, outdoor: 1, smallObj: 1,
    colors: [[BLACK, '#fff6c0']], parts: [CY(.5, .5, 0, .12, .1, 'C'), B(.46, .46, 0, .08, .08, 2.0, 'C'), B(.36, .36, 1.95, .28, .28, .3, 'C2'), B(.34, .34, 2.25, .32, .32, .05, 'C')], acts: ['toggle_light'] },
  sconce: { name: 'Wall Sconce', cat: 'lighting', price: 90, w: 1, d: 1, use: 'front', light: 3, wall: 1, solid: 0,
    colors: [['#e0b040', '#fff6c0'], [STEEL, '#fff']], parts: [B(.4, .02, 1.35, .2, .08, .25, 'C'), CY(.5, .15, 1.5, .1, .15, 'C2')], acts: ['toggle_light'] },
  chandelier: { name: 'Neon Party Light', cat: 'lighting', price: 400, w: 1, d: 1, use: 'front', light: 5, party: 1, solid: 0, wall: 1,
    colors: [['#ff40c0', '#40e0ff'], ['#40ff80', '#ffe040']], parts: [B(.1, .02, 1.6, .8, .05, .08, 'C'), B(.1, .02, 1.75, .8, .05, .08, 'C2')], acts: ['toggle_light'] },

  // ---- DECOR ----
  plant_pot: { name: 'Potted Plant', cat: 'decor', price: 60, w: 1, d: 1, use: 'front', decor: 2, smallObj: 1,
    colors: [['#c86a3d'], ['#eee'], ['#333']], parts: [CY(.5, .5, 0, .2, .3, 'C'), EM(.5, .5, .3, .55, '🪴')], acts: ['water_plant', 'admire'] },
  plant_big: { name: 'Fiddle Leaf Fig', cat: 'decor', price: 180, w: 1, d: 1, use: 'front', decor: 4,
    colors: [['#eee'], ['#c86a3d']], parts: [CY(.5, .5, 0, .24, .4, 'C'), B(.47, .47, .4, .06, .06, .6, DWOOD), SP(.5, .5, 1.25, .38, '#3d8a3d'), SP(.38, .55, 1.0, .25, '#4aa04a'), SP(.6, .42, 1.5, .25, '#4aa04a')], acts: ['water_plant', 'admire'] },
  rug: { name: 'Area Rug', cat: 'decor', price: 220, w: 2, d: 2, use: 'front', decor: 3, solid: 0, flat: 1,
    colors: [['#a83a3a', '#e0b040'], ['#3a5aa8', '#e8e2d0'], ['#e8e2d0', '#8a6a40'], ['#3a8a6a', '#f0e0a0'], ['#6a3a8a', '#f0a0d0']], parts: [B(.1, .1, 0, 1.8, 1.8, .02, 'C'), B(.3, .3, .005, 1.4, 1.4, .02, 'C2'), B(.5, .5, .01, 1.0, 1.0, .02, 'C')], acts: ['admire'] },
  painting: { name: 'Framed Painting', cat: 'decor', price: 300, w: 1, d: 1, use: 'front', decor: 4, wall: 1, solid: 0, art: 1,
    colors: [['#b08a50'], ['#222'], ['#eee']], parts: [B(.12, .02, 1.0, .76, .05, .7, 'C'), B(.17, .07, 1.05, .66, .01, .6, 'ART')], acts: ['admire'] },
  poster: { name: 'Band Poster', cat: 'decor', price: 40, w: 1, d: 1, use: 'front', decor: 1, wall: 1, solid: 0,
    colors: [['#e04080'], ['#40a0e0'], ['#e0c040']], parts: [B(.2, .02, 1.0, .6, .02, .8, 'C'), EM(.5, .06, 1.35, .35, '🎸')], acts: ['admire'] },
  mirror_wall: { name: 'Wall Mirror', cat: 'decor', price: 150, w: 1, d: 1, use: 'front', decor: 2, wall: 1, solid: 0,
    colors: [['#b08a50', '#cfe8f5'], ['#222', '#cfe8f5']], parts: [B(.2, .02, .7, .6, .05, 1.1, 'C'), B(.25, .07, .75, .5, .01, 1.0, 'C2')], acts: ['practice_speech', 'admire_self', 'change_outfit', 'plan_outfit'] },
  clock_wall: { name: 'Wall Clock', cat: 'decor', price: 60, w: 1, d: 1, use: 'front', decor: 1, wall: 1, solid: 0,
    colors: [[WHITE, BLACK], ['#e0b040', DWOOD]], parts: [CY(.5, .05, 1.55, .2, .03, 'C2'), EM(.5, .08, 1.5, .35, '🕒')], acts: ['check_time'] },
  sculpture: { name: 'Modern Sculpture', cat: 'decor', price: 850, w: 1, d: 1, use: 'front', decor: 6,
    colors: [['#eee', '#c03030'], ['#333', '#e0b040']], parts: [B(.25, .25, 0, .5, .5, .7, 'C'), SP(.5, .5, 1.0, .22, 'C2'), B(.45, .45, .7, .1, .1, .5, 'C2')], acts: ['admire'] },
  aquarium: { name: 'Aquarium', cat: 'decor', price: 700, w: 1, d: 1, use: 'front', decor: 5, light: 2,
    colors: [[DWOOD, '#3aa0e0'], [BLACK, '#3ac0b0']], parts: [B(.05, .2, 0, .9, .6, .7, 'C'), B(.08, .23, .7, .84, .54, .55, 'C2'), EM(.5, .5, .95, .25, '🐠')], acts: ['watch_fish', 'feed_fish'] },
  fireplace: { name: 'Stone Fireplace', cat: 'decor', price: 1400, w: 2, d: 1, use: 'front', decor: 6, light: 4, fire: 1,
    colors: [['#9a8a7a', '#5a4a3a'], ['#a5503a', '#333']], parts: [B(0, .1, 0, 2, .8, 1.3, 'C'), B(.4, .85, .1, 1.2, .08, .7, BLACK), B(-.05, .05, 1.3, 2.1, .9, .1, 'C2'), B(.3, .15, 1.4, 1.4, .6, .8, 'C'), EM(1, .9, .3, .4, '🔥')], acts: ['warm_up', 'admire'] },
  bookshelf: { name: 'Bookshelf', cat: 'decor', price: 420, w: 1, d: 1, use: 'front', decor: 2,
    colors: [[WOOD], [WHITE], [DWOOD]], parts: [B(.05, .2, 0, .9, .6, 1.9, 'C'), B(.1, .76, .1, .8, .03, .4, '#c03030'), B(.1, .76, .6, .8, .03, .4, '#3060c0'), B(.1, .76, 1.1, .8, .03, .4, '#30a050'), B(.1, .76, 1.5, .8, .03, .3, '#e0a030')], acts: ['read_book', 'browse_books'] },
  vase_tall: { name: 'Tall Floor Vase', cat: 'decor', price: 110, w: 1, d: 1, use: 'front', decor: 2, smallObj: 1,
    colors: [['#3a6aa8'], ['#c8553d'], ['#e8e2d0']], parts: [CY(.5, .5, 0, .14, .2, 'C'), SP(.5, .5, .35, .2, 'C'), CY(.5, .5, .5, .08, .4, 'C'), EM(.5, .5, 1.0, .35, '💐')], acts: ['admire'] },
  urn: { name: 'Memorial Urn', cat: 'hidden', price: 0, w: 1, d: 1, use: 'front', decor: 1, smallObj: 1,
    colors: [['#7a7a8a']], parts: [CY(.5, .5, 0, .15, .1, '#555'), SP(.5, .5, .3, .18, 'C'), CY(.5, .5, .45, .08, .12, 'C')], acts: ['mourn'] },

  // ---- FITNESS ----
  treadmill: { name: 'Treadmill', cat: 'fitness', price: 1100, w: 1, d: 2, use: 'on', slots: [{ x: .5, y: 1.1, on: 1 }], breakable: 1,
    colors: [[DARK, '#555'], ['#c03030', '#333']], parts: [B(.1, .2, 0, .8, 1.7, .2, 'C'), B(.15, .3, .2, .7, 1.5, .02, '#222'), B(.1, .15, 0, .08, .1, 1.3, 'C2'), B(.82, .15, 0, .08, .1, 1.3, 'C2'), B(.1, .1, 1.25, .8, .25, .15, 'C')], acts: ['run_treadmill', 'repair'] },
  weights: { name: 'Weight Bench', cat: 'fitness', price: 650, w: 1, d: 2, use: 'on', slots: [{ x: .5, y: 1.1, on: 1, lie: 1 }],
    colors: [[DARK, '#c03030'], ['#333', '#3060c0']], parts: [B(.35, .3, 0, .3, 1.4, .45, 'C'), B(.3, .3, .45, .4, 1.4, .1, 'C2'), B(.1, .2, 0, .06, .06, 1.1, STEEL), B(.84, .2, 0, .06, .06, 1.1, STEEL), B(0, .2, 1.05, 1, .05, .05, STEEL), CY(.05, .22, .95, .12, .25, BLACK), CY(.95, .22, .95, .12, .25, BLACK)], acts: ['lift_weights'] },
  punching_bag: { name: 'Punching Bag', cat: 'fitness', price: 300, w: 1, d: 1, use: 'front',
    colors: [['#c03030', BLACK], [BLACK, '#e0b040']], parts: [CY(.5, .5, 0, .2, .05, '#333'), CY(.5, .5, .5, .2, 1.1, 'C'), B(.47, .47, 1.6, .06, .06, .5, 'C2')], acts: ['punch_bag'] },
  yoga_mat: { name: 'Yoga Mat', cat: 'fitness', price: 60, w: 1, d: 2, use: 'on', solid: 0, flat: 1, slots: [{ x: .5, y: 1, on: 1 }],
    colors: [['#9a5ac0'], ['#40b0a0'], ['#e08040']], parts: [B(.2, .1, 0, .6, 1.8, .03, 'C')], acts: ['yoga', 'meditate_mat'] },
  bike: { name: 'Exercise Bike', cat: 'fitness', price: 700, w: 1, d: 1, use: 'on', slots: [{ x: .5, y: .5, on: 1 }],
    colors: [[STEEL, '#3060c0'], ['#333', '#e04040']], parts: [B(.4, .1, 0, .2, .8, .1, 'C'), B(.45, .2, .1, .1, .1, .9, 'C'), B(.4, .15, .95, .2, .25, .06, 'C2'), B(.45, .7, .1, .1, .1, 1.1, 'C'), B(.3, .75, 1.15, .4, .06, .05, 'C')], acts: ['cycle'] },
  pullup: { name: 'Pull-Up Station', cat: 'fitness', price: 380, w: 1, d: 1, use: 'on', slots: [{ x: .5, y: .5, on: 1 }],
    colors: [[STEEL], [BLACK]], parts: [B(.05, .4, 0, .08, .2, 2.3, 'C'), B(.87, .4, 0, .08, .2, 2.3, 'C'), B(.05, .45, 2.2, .9, .08, .08, 'C')], acts: ['pullups'] },

  // ---- HOBBIES ----
  easel: { name: 'Artist Easel', cat: 'hobbies', price: 350, w: 1, d: 1, use: 'front',
    colors: [[WOOD, WHITE]], parts: [B(.2, .45, 0, .06, .06, 1.6, 'C'), B(.74, .45, 0, .06, .06, 1.6, 'C'), B(.47, .3, 0, .06, .06, 1.5, 'C'), B(.15, .5, .7, .7, .05, .06, 'C'), B(.18, .52, .76, .64, .03, .65, 'ART')], acts: ['paint'] },
  guitar: { name: 'Acoustic Guitar', cat: 'hobbies', price: 250, w: 1, d: 1, use: 'front', smallObj: 1,
    colors: [[WOOD, DWOOD], ['#c03030', BLACK]], parts: [B(.4, .4, 0, .2, .2, .08, BLACK), SP(.5, .5, .3, .2, 'C'), B(.46, .46, .4, .08, .05, .7, 'C2')], acts: ['play_guitar'] },
  piano: { name: 'Upright Piano', cat: 'hobbies', price: 1800, w: 2, d: 1, use: 'on', slots: [{ x: 1, y: .95, on: 1 }],
    colors: [[BLACK, WHITE], [DWOOD, WHITE]], parts: [B(.1, .1, 0, 1.8, .5, 1.3, 'C'), B(.1, .55, .7, 1.8, .25, .06, 'C'), B(.15, .58, .76, 1.7, .2, .02, 'C2'), B(.6, .9, 0, .8, .3, .45, 'C')], acts: ['play_piano'] },
  chess: { name: 'Chess Table', cat: 'hobbies', price: 450, w: 1, d: 1, use: 'front', slots: [{ ax: 0, ay: 1 }, { ax: 0, ay: -1 }],
    colors: [[DWOOD, WHITE], ['#333', '#ddd']], parts: [B(.4, .4, 0, .2, .2, .7, 'C'), B(.1, .1, .7, .8, .8, .06, 'C'), B(.2, .2, .76, .6, .6, .01, 'C2'), EM(.5, .5, .8, .2, '♟️')], acts: ['play_chess'] },
  telescope: { name: 'Telescope', cat: 'hobbies', price: 600, w: 1, d: 1, use: 'front', outdoor: 1,
    colors: [[WHITE, BLACK], ['#c0a040', BLACK]], parts: [B(.3, .45, 0, .04, .04, 1.1, 'C2'), B(.66, .45, 0, .04, .04, 1.1, 'C2'), B(.48, .2, 0, .04, .04, 1.1, 'C2'), B(.35, .3, 1.1, .3, .7, .25, 'C')], acts: ['stargaze'] },
  bar: { name: 'Home Bar', cat: 'hobbies', price: 1500, w: 2, d: 1, use: 'front', slots: [{ ax: 0, ay: -1, bartender: 1 }, { ax: 0, ay: 1 }, { ax: 1, ay: 1 }],
    colors: [[DWOOD, '#c03030'], ['#222', '#40c0e0'], [WHITE, '#e0b040']], parts: [B(0, .15, 0, 2, .7, 1.0, 'C'), B(-.02, .1, 1.0, 2.04, .85, .06, 'C2'), EM(.5, .4, 1.15, .25, '🍸'), EM(1.5, .4, 1.15, .25, '🍾')], acts: ['make_drink', 'order_drink'] },
  mic: { name: 'Mic Stand', cat: 'hobbies', price: 220, w: 1, d: 1, use: 'front', smallObj: 1,
    colors: [[BLACK, STEEL]], parts: [CY(.5, .5, 0, .15, .03, 'C'), B(.48, .48, 0, .04, .04, 1.5, 'C2'), SP(.5, .5, 1.55, .06, '#444')], acts: ['practice_comedy', 'sing'] },
  workbench: { name: 'Tinker Workbench', cat: 'hobbies', price: 900, w: 2, d: 1, use: 'front',
    colors: [[WOOD, '#c03030'], [DWOOD, '#3060c0']], parts: [...legs(.05, .1, 1.95, .9, .85, 'C'), B(0, .05, .85, 2, .9, .1, 'C'), B(.2, .2, .95, .4, .3, .2, 'C2'), EM(1.4, .5, 1.0, .3, '🔧')], acts: ['tinker', 'build_gadget'] },
  garden: { name: 'Garden Planter', cat: 'hobbies', price: 120, w: 1, d: 1, use: 'front', outdoor: 1, garden: 1,
    colors: [[WOOD, '#5a3a20']], parts: [B(.05, .05, 0, .9, .9, .3, 'C'), B(.1, .1, .25, .8, .8, .05, 'C2')], acts: ['plant_seed', 'water_garden', 'harvest'] },
  dance_floor: { name: 'Light-Up Dance Floor', cat: 'hobbies', price: 2400, w: 2, d: 2, use: 'on', solid: 0, flat: 1, light: 3,
    slots: [{ x: .5, y: .5, on: 1 }, { x: 1.5, y: .5, on: 1 }, { x: .5, y: 1.5, on: 1 }, { x: 1.5, y: 1.5, on: 1 }],
    colors: [['#ff40c0', '#40e0ff']], parts: [B(0, 0, 0, 1, 1, .04, 'C'), B(1, 0, 0, 1, 1, .04, 'C2'), B(0, 1, 0, 1, 1, .04, 'C2'), B(1, 1, 0, 1, 1, .04, 'C')], acts: ['dance_floor'] },
  pool_table: { name: 'Pool Table', cat: 'hobbies', price: 1200, w: 2, d: 1, use: 'front', slots: [{ ax: 0, ay: 1 }, { ax: 1, ay: -1 }],
    colors: [[DWOOD, '#2a8a4a'], [BLACK, '#2a4a9a']], parts: [...legs(.15, .15, 1.85, .85, .7, 'C'), B(0, 0, .7, 2, 1, .15, 'C'), B(.1, .1, .82, 1.8, .8, .04, 'C2')], acts: ['play_pool'] },
  hoop: { name: 'Basketball Hoop', cat: 'hobbies', price: 400, w: 1, d: 1, use: 'front', outdoor: 1, approach: 2,
    colors: [[WHITE, '#e06020']], parts: [B(.45, .1, 0, .1, .1, 2.6, '#555'), B(.1, .05, 2.3, .8, .08, .6, 'C'), CY(.5, .35, 2.4, .18, .02, 'C2')], acts: ['shoot_hoops'] },

  // ---- KIDS ----
  toy_box: { name: 'Toy Box', cat: 'kids', price: 90, w: 1, d: 1, use: 'front',
    colors: [['#e04040', '#f0d040'], ['#4080e0', '#f0f0f0']], parts: [B(.15, .2, 0, .7, .6, .45, 'C'), B(.12, .17, .45, .76, .66, .06, 'C2'), EM(.5, .5, .55, .3, '🧸')], acts: ['play_toys'] },
  dollhouse: { name: 'Dollhouse', cat: 'kids', price: 200, w: 1, d: 1, use: 'front',
    colors: [['#f4b8c8', WHITE], ['#a8d0f0', WHITE]], parts: [B(.15, .25, 0, .7, .5, .7, 'C'), B(.2, .7, .1, .25, .02, .25, 'C2'), B(.55, .7, .1, .25, .02, .25, 'C2'), B(.12, .22, .7, .76, .56, .1, '#c05050')], acts: ['play_dollhouse'] },
  swing: { name: 'Swing Set', cat: 'kids', price: 500, w: 2, d: 1, use: 'on', outdoor: 1, slots: [{ x: .6, y: .5, on: 1 }, { x: 1.4, y: .5, on: 1 }],
    colors: [['#c03030', '#f0d040'], ['#3060c0', '#40c060']], parts: [B(0, .1, 0, .08, .8, 1.9, 'C'), B(1.92, .1, 0, .08, .8, 1.9, 'C'), B(0, .45, 1.85, 2, .1, .1, 'C'), B(.45, .4, .45, .3, .2, .04, 'C2'), B(1.25, .4, .45, .3, .2, .04, 'C2'), B(.5, .47, .5, .02, .02, 1.35, '#888'), B(1.48, .47, .5, .02, .02, 1.35, '#888')], acts: ['swing'] },
  play_kitchen: { name: 'Play Kitchen', cat: 'kids', price: 160, w: 1, d: 1, use: 'front',
    colors: [['#f4b8c8', WHITE], ['#a8e0c0', WHITE]], parts: [B(.1, .25, 0, .8, .5, .6, 'C'), B(.1, .25, .6, .8, .5, .03, 'C2'), CY(.3, .5, .63, .1, .01, '#555'), CY(.7, .5, .63, .1, .01, '#555')], acts: ['play_pretend'] },

  // ---- PETS ----
  pet_bowl: { name: 'Pet Food Bowl', cat: 'pets', price: 40, w: 1, d: 1, use: 'front', solid: 0, flat: 1, petBowl: 1,
    colors: [['#e04040'], ['#4080e0']], parts: [CY(.5, .5, 0, .18, .08, 'C')], acts: ['fill_bowl'] },
  pet_bed: { name: 'Pet Bed', cat: 'pets', price: 120, w: 1, d: 1, use: 'front', solid: 0, flat: 1, petBed: 1,
    colors: [['#a06040', '#e8d8c0'], ['#4060a0', '#d0d8f0']], parts: [CY(.5, .5, 0, .38, .14, 'C'), CY(.5, .5, .05, .3, .1, 'C2')], acts: ['admire'] },
  litter_box: { name: 'Litter Box', cat: 'pets', price: 80, w: 1, d: 1, use: 'front', litter: 1,
    colors: [['#a8c8a0'], ['#c8b8e0']], parts: [B(.15, .2, 0, .7, .6, .25, 'C'), B(.2, .25, .2, .6, .5, .02, '#d8c8a0')], acts: ['clean_litter'] },
  scratch_post: { name: 'Cat Scratcher', cat: 'pets', price: 110, w: 1, d: 1, use: 'front', petToy: 'cat',
    colors: [['#c8a878', '#e8d8c0']], parts: [B(.2, .2, 0, .6, .6, .1, 'C2'), CY(.5, .5, .1, .12, 1.0, 'C'), B(.25, .25, 1.1, .5, .5, .08, 'C2')], acts: ['admire'] },
  dog_house: { name: 'Dog House', cat: 'pets', price: 300, w: 1, d: 1, use: 'front', outdoor: 1, petBed: 1, petToy: 'dog',
    colors: [['#c03030', '#eee'], [WOOD, '#333']], parts: [B(.1, .1, 0, .8, .8, .6, 'C'), B(.08, .08, .6, .84, .84, .15, 'C2'), B(.35, .89, 0, .3, .02, .4, BLACK)], acts: ['admire'] },

  // ---- OUTDOOR ----
  tree: { name: 'Oak Tree', cat: 'outdoor', price: 250, w: 1, d: 1, use: 'front', decor: 3, outdoor: 1,
    colors: [['#3d8a3d'], ['#5aa040'], ['#c06a30']], parts: [CY(.5, .5, 0, .12, 1.2, DWOOD), SP(.5, .5, 1.7, .62, 'C'), SP(.3, .6, 1.4, .4, 'C'), SP(.7, .35, 1.5, .4, 'C')], acts: ['admire', 'climb_tree'] },
  pine: { name: 'Pine Tree', cat: 'outdoor', price: 220, w: 1, d: 1, use: 'front', decor: 3, outdoor: 1,
    colors: [['#2a6a3a']], parts: [CY(.5, .5, 0, .1, .6, DWOOD), CY(.5, .5, .6, .45, .5, 'C'), CY(.5, .5, 1.1, .35, .5, 'C'), CY(.5, .5, 1.6, .22, .5, 'C')], acts: ['admire'] },
  bush: { name: 'Hedge Bush', cat: 'outdoor', price: 70, w: 1, d: 1, use: 'front', decor: 1, outdoor: 1,
    colors: [['#3d8a3d'], ['#5aa040']], parts: [SP(.5, .5, .35, .42, 'C')], acts: ['admire'] },
  flowers: { name: 'Flower Bed', cat: 'outdoor', price: 80, w: 1, d: 1, use: 'front', decor: 2, outdoor: 1, solid: 0, flat: 1,
    colors: [['#5a3a20']], parts: [B(.05, .05, 0, .9, .9, .08, 'C'), EM(.3, .3, .05, .3, '🌷'), EM(.7, .4, .05, .3, '🌼'), EM(.4, .75, .05, .3, '🌹')], acts: ['water_plant', 'admire'] },
  fence: { name: 'Picket Fence', cat: 'outdoor', price: 30, w: 1, d: 1, use: 'front', outdoor: 1, smallObj: 1,
    colors: [[WHITE], [WOOD], ['#333']], parts: [B(0, .45, .25, 1, .05, .08, 'C'), B(0, .45, .65, 1, .05, .08, 'C'), B(.05, .44, 0, .1, .07, .85, 'C'), B(.45, .44, 0, .1, .07, .85, 'C'), B(.85, .44, 0, .1, .07, .85, 'C')], acts: ['admire'] },
  picnic: { name: 'Picnic Table', cat: 'outdoor', price: 300, w: 2, d: 1, use: 'front', surface: .75, outdoor: 1,
    colors: [[WOOD], ['#c03030']], parts: [B(.1, .1, .72, 1.8, .8, .06, 'C'), B(.2, .45, 0, .08, .1, .72, 'C'), B(1.72, .45, 0, .08, .1, .72, 'C'), B(.1, -.15, .42, 1.8, .2, .05, 'C'), B(.1, .95, .42, 1.8, .2, .05, 'C')], acts: ['play_cards'] },
  mailbox: { name: 'Mailbox', cat: 'outdoor', price: 50, w: 1, d: 1, use: 'front', outdoor: 1, smallObj: 1, mailbox: 1,
    colors: [['#3060c0', '#c03030'], [BLACK, '#e0b040']], parts: [B(.46, .46, 0, .08, .08, 1.0, DWOOD), B(.3, .35, 1.0, .4, .3, .25, 'C'), B(.68, .4, 1.1, .02, .05, .25, 'C2')], acts: ['pay_bills', 'check_mail'] },
  statue: { name: 'Garden Gnome', cat: 'outdoor', price: 45, w: 1, d: 1, use: 'front', decor: 1, outdoor: 1, smallObj: 1,
    colors: [['#c03030']], parts: [EM(.5, .5, 0, .45, '🧙')], acts: ['admire', 'kick_gnome'] },

  // ---- STORAGE ----
  dresser: { name: 'Dresser', cat: 'storage', price: 300, w: 1, d: 1, use: 'front', wardrobe: 1,
    colors: [[WOOD, '#e0b040'], [WHITE, '#999'], [DWOOD, '#e0b040']], parts: [B(.05, .2, 0, .9, .6, 1.0, 'C'), B(.1, .79, .1, .8, .02, .25, 'C'), B(.1, .79, .4, .8, .02, .25, 'C'), B(.1, .79, .7, .8, .02, .25, 'C'), B(.45, .81, .2, .1, .02, .04, 'C2'), B(.45, .81, .5, .1, .02, .04, 'C2'), B(.45, .81, .8, .1, .02, .04, 'C2')], acts: ['change_outfit', 'plan_outfit'] },
  wardrobe: { name: 'Tall Wardrobe', cat: 'storage', price: 600, w: 1, d: 1, use: 'front', wardrobe: 1,
    colors: [[WOOD, '#e0b040'], [WHITE, '#999'], ['#333', '#ccc']], parts: [B(.05, .15, 0, .9, .7, 2.0, 'C'), B(.5, .84, .1, .01, .02, 1.8, '#333'), B(.4, .86, 1.0, .05, .02, .2, 'C2'), B(.55, .86, 1.0, .05, .02, .2, 'C2')], acts: ['change_outfit', 'plan_outfit'] },
  clothes_rack: { name: 'Clothing Rack', cat: 'venue', price: 700, w: 2, d: 1, use: 'front',
    colors: [[STEEL, '#c04070'], [STEEL, '#4070c0']], parts: [B(.1, .45, 0, .05, .1, 1.6, 'C'), B(1.85, .45, 0, .05, .1, 1.6, 'C'), B(.1, .47, 1.55, 1.8, .05, .05, 'C'), B(.25, .35, .7, .3, .3, .8, 'C2'), B(.65, .35, .7, .3, .3, .8, '#e0c040'), B(1.05, .35, .7, .3, .3, .8, '#40a070'), B(1.45, .35, .7, .3, .3, .8, '#333')], acts: ['browse_clothes'] },
  cash_register: { name: 'Shop Counter', cat: 'venue', price: 900, w: 2, d: 1, use: 'front',
    colors: [[WHITE, '#333'], [DWOOD, '#333']], parts: [B(0, .1, 0, 2, .8, 1.0, 'C'), B(0, .05, 1.0, 2, .9, .06, 'C2'), B(.3, .3, 1.06, .4, .35, .3, '#555')], acts: ['buy_food', 'buy_coffee'] },
  juice_bar: { name: 'Juice Bar', cat: 'venue', price: 2000, w: 2, d: 1, use: 'front',
    colors: [['#40b070', WHITE]], parts: [B(0, .1, 0, 2, .8, 1.0, 'C'), B(0, .05, 1.0, 2, .9, .06, 'C2'), EM(.5, .5, 1.1, .3, '🥤'), EM(1.4, .5, 1.1, .3, '🍌')], acts: ['buy_smoothie'] },
  book_return: { name: 'Library Kiosk', cat: 'venue', price: 600, w: 1, d: 1, use: 'front',
    colors: [['#3a5a7a', WHITE]], parts: [B(.1, .2, 0, .8, .6, 1.1, 'C'), B(.15, .78, .6, .7, .02, .4, 'C2')], acts: ['research_kiosk'] },
  locker: { name: 'Gym Lockers', cat: 'venue', price: 400, w: 1, d: 1, use: 'front', wardrobe: 1,
    colors: [['#4a6a8a', '#ccc']], parts: [B(.05, .2, 0, .9, .6, 1.9, 'C'), B(.48, .8, .1, .04, .02, 1.7, '#333')], acts: ['change_outfit'] },
  cake: { name: 'Birthday Cake Table', cat: 'kids', price: 150, w: 1, d: 1, use: 'front', cakeObj: 1,
    colors: [[WHITE, '#f4b8c8']], parts: [...legs(.18, .18, .82, .82, .6, '#ddd'), B(.14, .14, .6, .72, .72, .05, 'C'), CY(.5, .5, .65, .25, .2, 'C2'), EM(.5, .5, .85, .25, '🕯️')], acts: ['celebrate_bday', 'eat_cake'] },

  // ---- VEHICLES ----
  car_compact: { name: 'Pip Compact', cat: 'vehicles', price: 3200, w: 1, d: 2, use: 'front', car: { speed: 1, prestige: 0, fun: 3 }, approach: 1,
    colors: [['#e0c040'], ['#40a0e0'], ['#e05050'], ['#eee'], ['#50c070']], parts: carParts(1, 2, .55, .45) },
  car_sedan: { name: 'Cruze Sedan', cat: 'vehicles', price: 8500, w: 2, d: 3, use: 'front', car: { speed: 1.4, prestige: 1, fun: 4 },
    colors: [['#3a5a8a'], ['#a02a2a'], ['#ddd'], ['#222'], ['#888']], parts: carParts(2, 3, .6, .5) },
  car_suv: { name: 'Trailhawk SUV', cat: 'vehicles', price: 14500, w: 2, d: 3, use: 'front', car: { speed: 1.5, prestige: 2, fun: 5 },
    colors: [['#2a3a2a'], ['#eee'], ['#6a1a1a'], ['#1a2a4a']], parts: carParts(2, 3, .8, .65) },
  car_pickup: { name: 'Hauler Pickup', cat: 'vehicles', price: 11800, w: 2, d: 3, use: 'front', car: { speed: 1.4, prestige: 1, fun: 5 },
    colors: [['#a03a1a'], ['#2a4a7a'], ['#ddd'], ['#333']], parts: carParts(2, 3, .75, .6, 1) },
  car_sports: { name: 'Vortex GT Sports Car', cat: 'vehicles', price: 38000, w: 2, d: 3, use: 'front', car: { speed: 2, prestige: 4, fun: 9 },
    colors: [['#d02020'], ['#f0c020'], ['#1a1a1a'], ['#20a0e0'], ['#f0f0f0']], parts: carParts(2, 3, .42, .32) },
  car_lux: { name: 'Sovereign Luxury Saloon', cat: 'vehicles', price: 65000, w: 2, d: 3, use: 'front', car: { speed: 1.8, prestige: 6, fun: 7 },
    colors: [['#111'], ['#e8e8e8'], ['#4a1a2a'], ['#c0c0c8']], parts: carParts(2, 3, .62, .52) },
  motorbike: { name: 'Thunder Motorbike', cat: 'vehicles', price: 6000, w: 1, d: 2, use: 'front', car: { speed: 1.8, prestige: 2, fun: 8 },
    colors: [['#222'], ['#c02020'], ['#2050c0']], parts: [CY(.5, .35, 0, .22, .1, BLACK), CY(.5, 1.65, 0, .22, .1, BLACK), B(.4, .35, .25, .2, 1.3, .3, 'C'), B(.38, .7, .55, .24, .5, .15, '#333'), B(.3, .4, .7, .4, .06, .06, STEEL)] },
};
function carParts(w, d, bodyH, cabH, pickup) {
  const m = .1, p = [];
  const wr = Math.min(.22, w * .2);
  p.push(B(m, m + .3, 0, .14, .5, .3, BLACK), B(w - m - .14, m + .3, 0, .14, .5, .3, BLACK), B(m, d - m - .8, 0, .14, .5, .3, BLACK), B(w - m - .14, d - m - .8, 0, .14, .5, .3, BLACK));
  p.push(B(m, m, .18, w - 2 * m, d - 2 * m, bodyH, 'C'));
  if (pickup) {
    p.push(B(m + .05, m + .15, .18 + bodyH, w - 2 * m - .1, d * .45, cabH, 'C'), B(m + .1, m + .15 + d * .45 - .02, .18 + bodyH + .08, w - 2 * m - .2, .03, cabH - .15, GLASS));
  } else {
    const cy0 = d * .28, cl = d * .45;
    p.push(B(m + .05, cy0, .18 + bodyH, w - 2 * m - .1, cl, cabH, 'C'), B(m + .1, cy0 + cl - .01, .18 + bodyH + .06, w - 2 * m - .2, .03, cabH - .12, GLASS), B(w - m - .06, cy0 + .1, .18 + bodyH + .06, .02, cl - .2, cabH - .14, GLASS));
  }
  p.push(B(m + .1, d - m - .02, .25, .2, .03, .1, '#fff6c0'), B(w - m - .3, d - m - .02, .25, .2, .03, .1, '#fff6c0'));
  return p;
}

// food / mess objects (spawned dynamically)
const DYN = {
  plate: { name: 'Meal', w: 1, d: 1, solid: 0, food: 1, parts: [DI(.5, .5, 0, .2, '#fafafa')], acts: ['eat', 'put_away'] },
  dirty: { name: 'Dirty Dishes', w: 1, d: 1, solid: 0, parts: [DI(.5, .5, 0, .2, '#d8d0b8'), DI(.45, .5, .03, .14, '#b8a878')], acts: ['clean_dish'] },
  puddle: { name: 'Puddle', w: 1, d: 1, solid: 0, flat: 1, parts: [DI(.5, .5, .005, .35, '#9fd3ef')], acts: ['mop'] },
  pizza: { name: 'Pizza Box', w: 1, d: 1, solid: 0, food: 1, parts: [B(.25, .25, 0, .5, .5, .05, '#d8b070'), EM(.5, .5, .05, .3, '🍕')], acts: ['eat', 'put_away'] },
  gift: { name: 'Gift Box', w: 1, d: 1, solid: 0, parts: [B(.3, .3, 0, .4, .4, .35, '#e04080'), B(.48, .3, 0, .04, .4, .36, '#f0e040')], acts: ['open_gift'] },
};
DYN.plate.smallObj = DYN.dirty.smallObj = DYN.puddle.smallObj = DYN.pizza.smallObj = DYN.gift.smallObj = 1;
for (const k in DYN) { DYN[k].cat = 'hidden'; DYN[k].price = 0; DYN[k].use = 'front'; DYN[k].colors = [['#fff']]; OBJ[k] = DYN[k]; }
for (const k in OBJ) { const o = OBJ[k]; o.id = k; if (o.solid === undefined) o.solid = o.wall ? 0 : 1; }

// ---------- FLOORS & WALLS ----------
const FLOORS = [
  { id: 0, name: 'Grass', c: '#6aa84f', p: 'grass', price: 0 },
  { id: 1, name: 'Oak Planks', c: '#b5814c', p: 'planks', price: 8 },
  { id: 2, name: 'Walnut Planks', c: '#7a5030', p: 'planks', price: 10 },
  { id: 3, name: 'White Tile', c: '#e6e6e0', p: 'grid', price: 6 },
  { id: 4, name: 'Checker Tile', c: '#eeeeee', c2: '#333333', p: 'checker', price: 8 },
  { id: 5, name: 'Beige Carpet', c: '#d8c8a8', p: 'flat', price: 5 },
  { id: 6, name: 'Navy Carpet', c: '#3a4a6a', p: 'flat', price: 5 },
  { id: 7, name: 'Marble', c: '#ecebe8', p: 'marble', price: 15 },
  { id: 8, name: 'Concrete', c: '#a8a8a4', p: 'flat', price: 3 },
  { id: 9, name: 'Stone Path', c: '#a09888', p: 'stone', price: 4 },
  { id: 10, name: 'Blue Pool Tile', c: '#8ac8e8', p: 'grid', price: 6 },
  { id: 11, name: 'Rose Carpet', c: '#d89aa8', p: 'flat', price: 5 },
  { id: 12, name: 'Slate Tile', c: '#55606a', p: 'grid', price: 9 },
  { id: 13, name: 'Rubber Gym Floor', c: '#3a3a3e', p: 'flat', price: 6 },
  { id: 14, name: 'Sand', c: '#e0cc98', p: 'flat', price: 2 },
  { id: 15, name: 'Asphalt Driveway', c: '#55575a', p: 'flat', price: 3 },
  { id: 16, name: 'Club Black Gloss', c: '#1e1a26', p: 'grid', price: 10 },
  { id: 17, name: 'Mint Tile', c: '#b8e0cc', p: 'grid', price: 6 },
];
const WALLS = [null,
  { name: 'White Plaster', c: '#ebe6dc' }, { name: 'Warm Beige', c: '#dcc8a8' }, { name: 'Red Brick', c: '#a5503a', p: 'brick' },
  { name: 'Wood Panel', c: '#9a6a3c', p: 'panel' }, { name: 'Sky Blue', c: '#9cc4e4' }, { name: 'Sage Green', c: '#a8c4a0' },
  { name: 'Concrete', c: '#9a9a98' }, { name: 'Blush Pink', c: '#ecc0c8' }, { name: 'Midnight Slate', c: '#3e4652' },
  { name: 'Butter Yellow', c: '#f0dc98' }, { name: 'Fieldstone', c: '#8a8278', p: 'brick' }, { name: 'Lavender', c: '#c4b4dc' },
];
const WALL_PRICE = 20, DOOR_PRICE = 150, WINDOW_PRICE = 90;

// ---------- CAS DATA ----------
const SKIN = ['#fde0c8', '#f6d0b0', '#e8b890', '#d49a6a', '#b87a4e', '#8d5a36', '#6a4028', '#4a2c1c', '#c8e0a8', '#a8c8f0'];
const HAIRC = ['#1a1410', '#3a2618', '#6a4220', '#a0662e', '#d8b068', '#f0e0a8', '#e8e8e8', '#8a8a8a', '#b8302a', '#e05a90', '#4a70e0', '#40a070', '#8a40c0', '#f08030'];
const EYEC = ['#3a2a1a', '#6a4a2a', '#3a7ac0', '#4a9a5a', '#8a9aa8', '#a06a30', '#7a40a0'];
const HAIR = [
  { id: 'buzz', n: 'Buzz Cut' }, { id: 'short', n: 'Short Crop' }, { id: 'quiff', n: 'Quiff' }, { id: 'curly', n: 'Curly Top' }, { id: 'afro', n: 'Afro' },
  { id: 'mohawk', n: 'Mohawk' }, { id: 'bob', n: 'Bob' }, { id: 'long', n: 'Long & Straight' }, { id: 'wavy', n: 'Long Waves' }, { id: 'pony', n: 'Ponytail' },
  { id: 'bun', n: 'Top Bun' }, { id: 'pigtails', n: 'Pigtails' }, { id: 'braids', n: 'Box Braids' }, { id: 'slick', n: 'Slicked Back' }, { id: 'bald', n: 'Bald' }, { id: 'locs', n: 'Locs' },
];
const FACIAL = [{ id: 'none', n: 'None' }, { id: 'stubble', n: 'Stubble' }, { id: 'beard', n: 'Full Beard' }, { id: 'goatee', n: 'Goatee' }, { id: 'mustache', n: 'Mustache' }];
// clothing: top styles, bottoms, shoes, hats, glasses
const CLOTH = {
  top: [
    { id: 'tee', n: 'T-Shirt' }, { id: 'tank', n: 'Tank Top' }, { id: 'hoodie', n: 'Hoodie' }, { id: 'button', n: 'Button-Up' }, { id: 'sweater', n: 'Knit Sweater' },
    { id: 'blouse', n: 'Blouse' }, { id: 'crop', n: 'Crop Top' }, { id: 'suit', n: 'Suit Jacket' }, { id: 'dress', n: 'Dress (full)' }, { id: 'gown', n: 'Evening Gown (full)', prem: 400 },
    { id: 'sport', n: 'Sports Top' }, { id: 'pjs', n: 'Pajama Top' }, { id: 'jacket', n: 'Leather Jacket', prem: 250 }, { id: 'tux', n: 'Designer Tuxedo', prem: 600 },
    { id: 'swim', n: 'Swim Top' }, { id: 'jersey', n: 'Team Jersey', prem: 120 }, { id: 'coat', n: 'Long Coat', prem: 350 },
  ],
  bottom: [
    { id: 'jeans', n: 'Jeans' }, { id: 'slacks', n: 'Slacks' }, { id: 'shorts', n: 'Shorts' }, { id: 'skirt', n: 'Skirt' }, { id: 'mini', n: 'Mini Skirt' },
    { id: 'sweats', n: 'Sweatpants' }, { id: 'leggings', n: 'Leggings' }, { id: 'pjpants', n: 'Pajama Pants' }, { id: 'cargo', n: 'Cargo Pants', prem: 90 }, { id: 'trunks', n: 'Swim Trunks' },
  ],
  shoes: [{ id: 'sneakers', n: 'Sneakers' }, { id: 'boots', n: 'Boots' }, { id: 'heels', n: 'Heels' }, { id: 'dress', n: 'Dress Shoes' }, { id: 'sandals', n: 'Sandals' }, { id: 'slippers', n: 'Slippers' }, { id: 'none', n: 'Barefoot' }, { id: 'hightops', n: 'Designer High-Tops', prem: 220 }],
  hat: [{ id: 'none', n: 'None' }, { id: 'cap', n: 'Ball Cap' }, { id: 'beanie', n: 'Beanie' }, { id: 'fedora', n: 'Fedora' }, { id: 'crown', n: 'Party Crown', prem: 80 }, { id: 'cowboy', n: 'Cowboy Hat', prem: 150 }],
  glasses: [{ id: 'none', n: 'None' }, { id: 'round', n: 'Round Glasses' }, { id: 'square', n: 'Square Frames' }, { id: 'shades', n: 'Sunglasses' }],
};
const CLOTH_COLORS = ['#f4f4f0', '#222226', '#3a5a9a', '#9a2a2a', '#2a7a4a', '#e0b040', '#e070a0', '#7a4ab0', '#8a6a4a', '#5ab0d0', '#e07a30', '#888890', '#1a2a4a', '#c8b898', '#40c0a0', '#f0a0a0'];
const OUTFIT_CATS = [['everyday', '👕', 'Everyday'], ['formal', '🤵', 'Formal'], ['athletic', '🏃', 'Athletic'], ['sleep', '🌙', 'Sleep'], ['party', '🎉', 'Party'], ['swim', '🩱', 'Swimwear']];

// ---------- TRAITS ----------
const TRAITS = {
  active: { n: 'Active', i: '🏃', d: 'Faster Fitness, loves working out, gets Energized from exercise.', skill: { fitness: 1.5 }, pref: { fitness: 2.2 } },
  lazy: { n: 'Lazy', i: '🛋️', d: 'Energy drains faster, loves naps and TV, dislikes exercise.', decay: { energy: 1.2 }, pref: { nap: 2, tv: 1.6, fitness: .4 } },
  glutton: { n: 'Glutton', i: '🍔', d: 'Always hungry, gains weight easier, loves eating.', decay: { hunger: 1.35 }, fatGain: 1.4, pref: { eat: 1.6 } },
  neat: { n: 'Neat', i: '🧽', d: 'Loves cleaning, gets tense around messes.', pref: { clean: 2.5 } },
  slob: { n: 'Slob', i: '🗑️', d: 'Hygiene drops faster, never bothered by mess.', decay: { hygiene: 1.3 }, pref: { clean: .2 } },
  outgoing: { n: 'Outgoing', i: '🎉', d: 'Social need drops faster, loves being around people.', decay: { social: 1.4 }, social: .1, pref: { social: 1.6 } },
  loner: { n: 'Loner', i: '🚶', d: 'Social need decays slowly, prefers solo activities.', decay: { social: .5 }, social: -.1, pref: { social: .6 } },
  romantic: { n: 'Romantic', i: '💘', d: 'Romance interactions succeed more, loves love.', romance: .15, pref: { romance: 1.8 } },
  hotheaded: { n: 'Hot-Headed', i: '😤', d: 'Gets angry easily, mean interactions come naturally.', mean: .2, angerProne: 1 },
  cheerful: { n: 'Cheerful', i: '😄', d: 'Happier than most, Happy moodlets last longer.', moodBias: 'happy' },
  gloomy: { n: 'Gloomy', i: '🌧️', d: 'Prone to sadness, gets Inspired by sadness.', moodBias: 'sad' },
  creative: { n: 'Creative', i: '🎨', d: 'Faster Painting, Writing, Music; often Inspired.', skill: { painting: 1.4, writing: 1.4, music: 1.4 }, pref: { creative: 2 } },
  genius: { n: 'Genius', i: '🧠', d: 'Faster Logic, often Focused.', skill: { logic: 1.6, programming: 1.3 }, pref: { logic: 2 } },
  foodie: { n: 'Foodie', i: '🍝', d: 'Faster Cooking, loves good meals.', skill: { cooking: 1.5 }, pref: { cook: 2 } },
  music_lover: { n: 'Music Lover', i: '🎵', d: 'Faster Music skill, loves listening.', skill: { music: 1.5 }, pref: { music: 2 } },
  bookworm: { n: 'Bookworm', i: '📖', d: 'Loves reading, faster Writing.', skill: { writing: 1.3 }, pref: { read: 2.5 } },
  goofball: { n: 'Goofball', i: '🤪', d: 'Faster Comedy, often Playful, jokes land better.', skill: { comedy: 1.5 }, funny: .15, pref: { fun: 1.4 } },
  mean: { n: 'Mean', i: '😈', d: 'Enjoys being mean, friendly socials are harder.', mean: .25, social: -.05 },
  good: { n: 'Good', i: '😇', d: 'Kind and generous, friendly socials succeed more.', social: .12 },
  ambitious: { n: 'Ambitious', i: '📈', d: 'Work performance rises faster, wants promotions.', work: 1.3 },
  family: { n: 'Family-Oriented', i: '👨‍👩‍👧', d: 'Loves family time, bonds faster with family.', familyBond: 1.5 },
  cat_lover: { n: 'Cat Lover', i: '🐱', d: 'Happy around cats, bonds fast with them.', petBond: 'cat' },
  dog_lover: { n: 'Dog Lover', i: '🐶', d: 'Happy around dogs, bonds fast with them.', petBond: 'dog' },
  self_assured: { n: 'Self-Assured', i: '😎', d: 'Often Confident, faster Charisma.', skill: { charisma: 1.4 }, moodBias: 'confident' },
  materialistic: { n: 'Materialistic', i: '💎', d: 'Happy when buying new things, loves expensive stuff.', buyJoy: 1 },
  party_animal: { n: 'Party Animal', i: '🪩', d: 'Faster Dancing & Mixology, loves clubs.', skill: { dancing: 1.5, mixology: 1.4 }, pref: { party: 2.2 } },
  geek: { n: 'Geek', i: '🎮', d: 'Faster Video Gaming & Programming, loves games.', skill: { gaming: 1.6, programming: 1.3 }, pref: { games: 2.2 } },
  outdoorsy: { n: 'Outdoorsy', i: '🌲', d: 'Faster Gardening, happy outdoors.', skill: { gardening: 1.6 }, pref: { outdoor: 2 } },
};

// ---------- SKILLS ----------
const SKILLS = {
  cooking: { n: 'Cooking', i: '🍳' }, fitness: { n: 'Fitness', i: '💪' }, charisma: { n: 'Charisma', i: '🗣️' }, logic: { n: 'Logic', i: '🧠' },
  writing: { n: 'Writing', i: '✍️' }, painting: { n: 'Painting', i: '🎨' }, music: { n: 'Music', i: '🎸' }, handiness: { n: 'Handiness', i: '🔧' },
  gardening: { n: 'Gardening', i: '🌱' }, gaming: { n: 'Video Gaming', i: '🎮' }, comedy: { n: 'Comedy', i: '🎭' }, dancing: { n: 'Dancing', i: '💃' },
  mixology: { n: 'Mixology', i: '🍸' }, programming: { n: 'Programming', i: '💻' }, social_media: { n: 'Social Media', i: '📱' },
};
const SKILL_XP = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, 4000];

// ---------- EMOTIONS ----------
const EMO = {
  fine: { n: 'Fine', c: '#8fd0a0', i: '🙂' }, happy: { n: 'Happy', c: '#5ad05a', i: '😊' }, confident: { n: 'Confident', c: '#3a8ad8', i: '😎' },
  energized: { n: 'Energized', c: '#f08a2a', i: '⚡' }, flirty: { n: 'Flirty', c: '#f05aa0', i: '😘' }, focused: { n: 'Focused', c: '#9a6ad8', i: '🧐' },
  inspired: { n: 'Inspired', c: '#40c8c8', i: '💡' }, playful: { n: 'Playful', c: '#e0d040', i: '😜' }, sad: { n: 'Sad', c: '#5a7ab0', i: '😢' },
  angry: { n: 'Angry', c: '#d03030', i: '😠' }, tense: { n: 'Tense', c: '#c86a3a', i: '😬' }, embarrassed: { n: 'Embarrassed', c: '#e08aa0', i: '😳' },
  bored: { n: 'Bored', c: '#9a9a9a', i: '😑' }, uncomfortable: { n: 'Uncomfortable', c: '#a08a5a', i: '😣' }, dazed: { n: 'Dazed', c: '#b0a0d0', i: '😵' },
};

// ---------- CAREERS ----------
const WEEKDAYS = [1, 2, 3, 4, 5];
const CAREERS = {
  culinary: { n: 'Culinary', i: '👨‍🍳', start: 15, len: 7, days: [2, 3, 4, 5, 6], skills: ['cooking', 'mixology'], titles: ['Dishwasher', 'Line Cook', 'Prep Cook', 'Sous Chef', 'Chef', 'Head Chef', 'Executive Chef', 'Celebrity Chef', 'Culinary Star', 'Master Chef'], pay: [16, 22, 30, 40, 55, 75, 100, 135, 180, 240] },
  tech: { n: 'Tech Guru', i: '💻', start: 10, len: 7, days: WEEKDAYS, skills: ['programming', 'logic'], titles: ['Tech Support', 'Junior Dev', 'Developer', 'Senior Dev', 'Lead Engineer', 'Architect', 'Tech Lead', 'CTO', 'Startup Founder', 'Tech Mogul'], pay: [20, 28, 38, 50, 66, 88, 115, 150, 200, 280] },
  business: { n: 'Business', i: '💼', start: 9, len: 8, days: WEEKDAYS, skills: ['charisma', 'logic'], titles: ['Mailroom Clerk', 'Assistant', 'Junior Associate', 'Associate', 'Manager', 'Senior Manager', 'Director', 'VP', 'CEO', 'Business Tycoon'], pay: [18, 25, 34, 45, 60, 80, 105, 140, 190, 260] },
  athlete: { n: 'Athlete', i: '🏅', start: 8, len: 6, days: [1, 2, 3, 4, 6], skills: ['fitness', 'charisma'], titles: ['Benchwarmer', 'Rookie', 'Starter', 'Pro Player', 'All-Star', 'Team Captain', 'MVP', 'Champion', 'Hall of Famer', 'Living Legend'], pay: [15, 22, 32, 44, 60, 82, 110, 145, 195, 270] },
  entertainer: { n: 'Entertainer', i: '🎤', start: 17, len: 6, days: [3, 4, 5, 6, 0], skills: ['comedy', 'music'], titles: ['Street Performer', 'Open Mic Act', 'Opener', 'Club Comic', 'Touring Act', 'Headliner', 'TV Regular', 'Superstar', 'Icon', 'Entertainment Legend'], pay: [14, 20, 30, 42, 58, 80, 108, 145, 200, 290] },
  artist: { n: 'Painter', i: '🎨', start: 10, len: 6, days: [1, 2, 3, 4], skills: ['painting', 'charisma'], titles: ['Art Student', 'Sketch Artist', 'Muralist', 'Gallery Artist', 'Exhibited Painter', 'Renowned Artist', 'Visionary', 'Master Painter', 'Art Icon', 'Living Masterpiece'], pay: [14, 20, 28, 38, 52, 72, 98, 132, 178, 250] },
  doctor: { n: 'Doctor', i: '🩺', start: 8, len: 9, days: WEEKDAYS, skills: ['logic', 'handiness'], titles: ['Orderly', 'Med Student', 'Intern', 'Resident', 'GP', 'Specialist', 'Surgeon', 'Chief of Surgery', 'Medical Director', 'Medical Pioneer'], pay: [18, 26, 36, 50, 68, 92, 120, 160, 210, 300] },
  police: { n: 'Law Enforcement', i: '👮', start: 9, len: 8, days: WEEKDAYS, skills: ['fitness', 'logic'], titles: ['Cadet', 'Officer', 'Senior Officer', 'Detective', 'Sergeant', 'Lieutenant', 'Captain', 'Inspector', 'Deputy Chief', 'Police Chief'], pay: [17, 24, 33, 44, 58, 78, 102, 135, 180, 250] },
  writer: { n: 'Writer', i: '✍️', start: 9, len: 6, days: [1, 2, 3, 4, 5], skills: ['writing', 'charisma'], titles: ['Copy Editor', 'Blogger', 'Journalist', 'Columnist', 'Author', 'Bestselling Author', 'Acclaimed Novelist', 'Literary Star', 'Laureate', 'Literary Legend'], pay: [15, 21, 29, 40, 54, 74, 100, 134, 180, 250] },
  science: { n: 'Scientist', i: '🔬', start: 9, len: 8, days: WEEKDAYS, skills: ['logic', 'handiness'], titles: ['Lab Assistant', 'Technician', 'Researcher', 'Scientist', 'Senior Scientist', 'Lead Researcher', 'Professor', 'Head of Research', 'Nobel Nominee', 'Genius Scientist'], pay: [19, 27, 37, 50, 66, 88, 116, 152, 202, 280] },
  astronaut: { n: 'Astronaut', i: '🚀', start: 9, len: 8, days: WEEKDAYS, skills: ['fitness', 'logic'], titles: ['Space Cadet', 'Simulator Trainee', 'Flight Trainee', 'Mission Specialist', 'Pilot', 'Commander', 'Station Lead', 'Moon Walker', 'Galactic Hero', 'Space Legend'], pay: [18, 26, 36, 50, 68, 94, 125, 165, 220, 310] },
  gamer: { n: 'Pro Gamer', i: '🎮', start: 14, len: 6, days: [2, 3, 4, 5, 6], skills: ['gaming', 'social_media'], titles: ['Streamer', 'Amateur', 'Team Sub', 'Pro', 'Team Star', 'Captain', 'National Champ', 'World Finalist', 'World Champion', 'Esports Legend'], pay: [12, 18, 26, 37, 52, 74, 102, 140, 192, 270] },
  // teen part-time
  barista: { n: 'Barista (PT)', i: '☕', start: 16, len: 3, days: [2, 4, 6], teen: 1, skills: ['charisma'], titles: ['Barista', 'Senior Barista', 'Shift Lead'], pay: [11, 14, 18] },
  fastfood: { n: 'Fast Food (PT)', i: '🍔', start: 16, len: 3, days: [1, 3, 5], teen: 1, skills: ['cooking'], titles: ['Fry Cook', 'Cashier', 'Shift Lead'], pay: [10, 13, 17] },
  retail: { n: 'Retail (PT)', i: '🛍️', start: 15, len: 4, days: [6, 0], teen: 1, skills: ['charisma'], titles: ['Stock Clerk', 'Sales Associate', 'Key Holder'], pay: [11, 14, 18] },
};
const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ---------- ASPIRATIONS ----------
// each milestone = list of goals [label, fn(sim)->bool]
const ASP = {
  bodybuilder: { n: 'Bodybuilder', i: '💪', ms: [
    [['Reach Fitness 2', s => sk(s, 'fitness') >= 2], ['Work out 3 times', s => st(s, 'workout') >= 3]],
    [['Reach Fitness 5', s => sk(s, 'fitness') >= 5], ['Muscle level 60+', s => s.muscle >= 60]],
    [['Work out at a gym 5 times', s => st(s, 'gymWorkout') >= 5], ['Reach Fitness 8', s => sk(s, 'fitness') >= 8]],
    [['Reach Fitness 10', s => sk(s, 'fitness') >= 10], ['Muscle level 90+', s => s.muscle >= 90]]] },
  soulmate: { n: 'Soulmate', i: '💞', ms: [
    [['Flirt 5 times', s => st(s, 'flirt') >= 5], ['Have a first kiss', s => st(s, 'kiss') >= 1]],
    [['Become partners', s => !!partnerOf(s)], ['Go on a date', s => st(s, 'date') >= 1]],
    [['Get engaged', s => st(s, 'engaged') >= 1], ['Woohoo 3 times', s => st(s, 'woohoo') >= 3]],
    [['Get married', s => st(s, 'married') >= 1], ['Max romance with spouse', s => { const p = partnerOf(s); return p && rel(s.id, p.id).r >= 95; }]]] },
  mansion: { n: 'Mansion Baron', i: '🏰', ms: [
    [['Have §25,000', s => hh(s).funds >= 25000], ['Buy 10 new objects', s => st(s, 'bought') >= 10]],
    [['Home value §60,000', s => lotValue(s) >= 60000], ['Have §50,000', s => hh(s).funds >= 50000]],
    [['Own a car worth §30,000+', s => ownsCarWorth(s, 30000)], ['Home value §120,000', s => lotValue(s) >= 120000]],
    [['Have §250,000', s => hh(s).funds >= 250000], ['Home value §250,000', s => lotValue(s) >= 250000]]] },
  friend: { n: 'Friend of the World', i: '🤝', ms: [
    [['Have 2 friends', s => friendCount(s) >= 2], ['Reach Charisma 2', s => sk(s, 'charisma') >= 2]],
    [['Have 5 friends', s => friendCount(s) >= 5], ['Join a club', s => st(s, 'clubJoin') >= 1]],
    [['Have a best friend', s => st(s, 'bff') >= 1], ['Reach Charisma 6', s => sk(s, 'charisma') >= 6]],
    [['Have 10 friends', s => friendCount(s) >= 10], ['Reach Charisma 10', s => sk(s, 'charisma') >= 10]]] },
  chef: { n: 'Master Chef', i: '👩‍🍳', ms: [
    [['Cook 3 meals', s => st(s, 'cooked') >= 3], ['Reach Cooking 2', s => sk(s, 'cooking') >= 2]],
    [['Reach Cooking 5', s => sk(s, 'cooking') >= 5], ['Cook 3 excellent meals', s => st(s, 'excellentMeal') >= 3]],
    [['Grill 3 times', s => st(s, 'grilled') >= 3], ['Reach Cooking 8', s => sk(s, 'cooking') >= 8]],
    [['Reach Cooking 10', s => sk(s, 'cooking') >= 10], ['Cook 40 meals', s => st(s, 'cooked') >= 40]]] },
  painter: { n: 'Painter Extraordinaire', i: '🖼️', ms: [
    [['Paint 2 paintings', s => st(s, 'painted') >= 2], ['Reach Painting 2', s => sk(s, 'painting') >= 2]],
    [['Sell 3 paintings', s => st(s, 'soldArt') >= 3], ['Reach Painting 5', s => sk(s, 'painting') >= 5]],
    [['Paint a masterpiece', s => st(s, 'masterpiece') >= 1], ['Reach Painting 8', s => sk(s, 'painting') >= 8]],
    [['Reach Painting 10', s => sk(s, 'painting') >= 10], ['Earn §20,000 from art', s => st(s, 'artIncome') >= 20000]]] },
  whiz: { n: 'Computer Whiz', i: '🖥️', ms: [
    [['Play PC games 3 times', s => st(s, 'pcGame') >= 3], ['Reach Programming 2', s => sk(s, 'programming') >= 2]],
    [['Reach Gaming 4', s => sk(s, 'gaming') >= 4], ['Program 5 times', s => st(s, 'programmed') >= 5]],
    [['Reach Programming 7', s => sk(s, 'programming') >= 7], ['Reach Logic 5', s => sk(s, 'logic') >= 5]],
    [['Reach Programming 10', s => sk(s, 'programming') >= 10], ['Reach Gaming 10', s => sk(s, 'gaming') >= 10]]] },
  family: { n: 'Big Happy Family', i: '🏡', ms: [
    [['Have a partner', s => !!partnerOf(s)], ['Have 2 friends', s => friendCount(s) >= 2]],
    [['Have a child', s => childCount(s) >= 1], ['Get married', s => st(s, 'married') >= 1]],
    [['Have 2 children', s => childCount(s) >= 2], ['Household of 4+', s => hhMembers(s).length >= 4]],
    [['Have 3 children', s => childCount(s) >= 3], ['Max friendship with a child', s => G.sims.some(c => c.parents && c.parents.includes(s.id) && rel(s.id, c.id).f >= 90)]]] },
  party: { n: 'Party Animal', i: '🪩', ms: [
    [['Dance 3 times', s => st(s, 'danced') >= 3], ['Visit a nightclub', s => st(s, 'visit_club') >= 1]],
    [['Order 5 drinks', s => st(s, 'drinks') >= 5], ['Reach Dancing 4', s => sk(s, 'dancing') >= 4]],
    [['Reach Mixology 5', s => sk(s, 'mixology') >= 5], ['Have 6 friends', s => friendCount(s) >= 6]],
    [['Reach Dancing 10', s => sk(s, 'dancing') >= 10], ['DJ 5 times', s => st(s, 'dj') >= 5]]] },
  career: { n: 'Top of the Ladder', i: '📈', ms: [
    [['Get a job', s => !!s.job], ['Get promoted', s => st(s, 'promoted') >= 1]],
    [['Reach career level 4', s => s.job && s.job.lvl >= 3], ['Earn §10,000 at work', s => st(s, 'earned') >= 10000]],
    [['Reach career level 7', s => s.job && s.job.lvl >= 6], ['Earn §50,000 at work', s => st(s, 'earned') >= 50000]],
    [['Reach the top of a career', s => s.job && s.job.lvl >= 9], ['Earn §150,000 at work', s => st(s, 'earned') >= 150000]]] },
};
const REWARDS = [
  { id: 'steel_bladder', n: 'Steel Bladder', i: '🚽', cost: 1000, d: 'Bladder need decays 50% slower.', trait: 1 },
  { id: 'never_weary', n: 'Never Weary', i: '⚡', cost: 1500, d: 'Energy decays 40% slower.', trait: 1 },
  { id: 'iron_stomach', n: 'Hunger Be Gone', i: '🍽️', cost: 1000, d: 'Hunger decays 40% slower.', trait: 1 },
  { id: 'fast_learner', n: 'Fast Learner', i: '📚', cost: 2000, d: 'All skills grow 30% faster.', trait: 1 },
  { id: 'fit_to_t', n: 'Fit to a T', i: '🏋️', cost: 1500, d: 'Muscle builds faster and fat burns faster.', trait: 1 },
  { id: 'magnetic', n: 'Socially Magnetic', i: '🧲', cost: 1500, d: 'Social interactions succeed more.', trait: 1 },
  { id: 'potion_mood', n: 'Mood Booster Potion', i: '🧪', cost: 300, d: 'Instant Happy +4 moodlet for 8 hours.' },
  { id: 'potion_youth', n: 'Potion of Youth', i: '⏳', cost: 1500, d: 'Resets age to the start of this life stage.' },
  { id: 'potion_need', n: 'Refreshment Potion', i: '🥤', cost: 400, d: 'Instantly fills all needs.' },
  { id: 'potion_fit', n: 'Slim-Fast Elixir', i: '⚗️', cost: 600, d: 'Instantly drops body fat by 20.' },
];

// ---------- SOCIAL INTERACTIONS ----------
// f = friendship delta on success, r = romance delta, soc = social need gain, req(rel,a,b) gating
const SOCIAL = [
  { id: 'intro', c: 'friendly', n: 'Introduce Yourself', i: '👋', f: 6, soc: 10, req: (r) => !r.met },
  { id: 'chat', c: 'friendly', n: 'Chat', i: '💬', f: 4, soc: 14, skill: 'charisma' },
  { id: 'ask_day', c: 'friendly', n: 'Ask About Day', i: '☀️', f: 5, soc: 12 },
  { id: 'compliment', c: 'friendly', n: 'Compliment', i: '🌟', f: 6, soc: 10, skill: 'charisma', moodT: ['happy', 1, 120, 'Got a Compliment'] },
  { id: 'interests', c: 'friendly', n: 'Talk About Interests', i: '🎯', f: 7, soc: 14, req: r => r.f >= 10 },
  { id: 'highfive', c: 'friendly', n: 'High Five', i: '🙌', f: 5, soc: 8, req: r => r.f >= 15 },
  { id: 'hug', c: 'friendly', n: 'Friendly Hug', i: '🤗', f: 8, soc: 12, req: r => r.f >= 35 },
  { id: 'deep', c: 'friendly', n: 'Deep Conversation', i: '🫶', f: 10, soc: 18, req: r => r.f >= 45, skill: 'charisma' },
  { id: 'gift', c: 'friendly', n: 'Give Gift (§50)', i: '🎁', f: 12, soc: 10, cost: 50, req: r => r.f >= 10 },
  { id: 'bff', c: 'friendly', n: 'Ask to be Best Friends', i: '💛', f: 10, req: (r) => r.f >= 80 && !r.bff, big: 1, special: 'bff' },
  { id: 'console', c: 'friendly', n: 'Comfort', i: '🫂', f: 8, soc: 10, req: (r, a, b) => b.emotion === 'sad' || b.emotion === 'angry' || b.emotion === 'tense' },
  { id: 'joke', c: 'funny', n: 'Tell a Joke', i: '😂', f: 6, soc: 12, skill: 'comedy', funny: 1, moodT: ['playful', 1, 90, 'Good Laugh'] },
  { id: 'silly', c: 'funny', n: 'Do a Silly Dance', i: '🕺', f: 5, soc: 10, funny: 1, skill: 'dancing' },
  { id: 'prank', c: 'funny', n: 'Prank', i: '🎭', f: -4, soc: 8, funny: 1, req: r => r.f >= 20, moodA: ['playful', 2, 120, 'Pranked Someone'] },
  { id: 'impression', c: 'funny', n: 'Do an Impression', i: '🎙️', f: 7, soc: 12, skill: 'comedy', funny: 1, req: r => r.f >= 25 },
  { id: 'flirt', c: 'romance', n: 'Flirt', i: '😘', r: 6, f: 2, soc: 12, romance: 1, req: r => r.f >= 5, stat: 'flirt' },
  { id: 'compliment_looks', c: 'romance', n: 'Compliment Looks', i: '😍', r: 5, f: 2, soc: 10, romance: 1, req: r => r.f >= 0 },
  { id: 'hold_hands', c: 'romance', n: 'Hold Hands', i: '🤝', r: 6, soc: 10, romance: 1, req: r => r.r >= 20 },
  { id: 'romantic_hug', c: 'romance', n: 'Romantic Hug', i: '💑', r: 7, f: 3, soc: 12, romance: 1, req: r => r.r >= 25 },
  { id: 'kiss', c: 'romance', n: 'Kiss', i: '💋', r: 10, f: 3, soc: 14, romance: 1, req: r => r.r >= 32, stat: 'kiss', moodT: ['flirty', 2, 180, 'Kissed!'] },
  { id: 'makeout', c: 'romance', n: 'Make Out', i: '😚', r: 12, soc: 16, romance: 1, req: r => r.r >= 55, moodT: ['flirty', 2, 180, 'Steamy Make Out'] },
  { id: 'ask_partner', c: 'romance', n: 'Ask to be Partner', i: '💍', r: 8, romance: 1, big: 1, req: r => r.r >= 50 && !r.partner && !r.married, special: 'partner' },
  { id: 'propose', c: 'romance', n: 'Propose', i: '💎', r: 10, romance: 1, big: 1, req: r => (r.partner) && !r.engaged && !r.married && r.r >= 70, special: 'propose' },
  { id: 'marry', c: 'romance', n: 'Get Married (Elope)', i: '💒', r: 15, romance: 1, big: 1, req: r => r.engaged && !r.married, special: 'marry' },
  { id: 'breakup', c: 'romance', n: 'Break Up', i: '💔', r: -60, f: -30, req: r => (r.partner || r.engaged) && !r.married, special: 'breakup', always: 1 },
  { id: 'divorce', c: 'romance', n: 'Ask for Divorce', i: '📜', r: -60, f: -30, req: r => r.married, special: 'divorce', always: 1 },
  { id: 'insult', c: 'mean', n: 'Insult', i: '🤬', f: -10, soc: 6, mean: 1, moodT: ['angry', 2, 120, 'Insulted'] },
  { id: 'argue', c: 'mean', n: 'Argue', i: '🗯️', f: -8, soc: 6, mean: 1, moodT: ['angry', 1, 90, 'Heated Argument'], moodA: ['angry', 1, 60, 'Heated Argument'] },
  { id: 'mock', c: 'mean', n: 'Mock', i: '🙄', f: -7, soc: 5, mean: 1, moodT: ['embarrassed', 1, 90, 'Mocked'] },
  { id: 'fight', c: 'mean', n: 'Fight!', i: '🥊', f: -22, mean: 1, req: (r, a, b) => r.f < -20 && a.age !== 'child' && b.age !== 'child', special: 'fight' },
  { id: 'apologize', c: 'mean', n: 'Apologize', i: '🙏', f: 12, soc: 8, req: r => r.f < 0 },
  { id: 'ask_home', c: 'special', n: 'Invite to Move In', i: '🏠', big: 1, req: (r, a, b) => (r.f >= 50 || r.partner || r.married || r.engaged) && b.hh !== a.hh && b.age !== 'child', special: 'movein' },
  { id: 'exchange', c: 'special', n: 'Exchange Numbers', i: '📱', f: 3, req: (r) => r.met && !r.contact, special: 'contact' },
  { id: 'join_club', c: 'special', n: 'Invite to Club', i: '🎪', req: (r, a, b) => r.f >= 20 && G.clubs.some(c => c.members.includes(a.id) && !c.members.includes(b.id)), special: 'club' },
  { id: 'workout_together', c: 'special', n: 'Invite to Work Out', i: '🏋️', f: 6, req: r => r.f >= 15, special: 'workout' },
  { id: 'ask_leave', c: 'special', n: 'Ask to Leave', i: '🚪', req: (r, a, b) => b.hh !== G.activeHH && curLot() && curLot().ownerHH === G.activeHH, special: 'leave', always: 1 },
  { id: 'try_baby_ask', c: 'special', n: 'Talk About Having a Baby', i: '👶', r: 4, req: (r, a, b) => (r.married || r.partner || r.engaged) && b.hh === a.hh, special: 'babytalk' },
  { id: 'tickle', c: 'family', n: 'Tickle', i: '🤭', f: 8, soc: 12, req: (r, a, b) => b.age === 'child' || a.age === 'child' },
  { id: 'play_tag', c: 'family', n: 'Play Tag', i: '🏃', f: 7, soc: 12, req: (r, a, b) => b.age === 'child' || a.age === 'child', fun: 20 },
  { id: 'help_hw', c: 'family', n: 'Help with Homework', i: '📝', f: 6, req: (r, a, b) => b.age === 'child' || b.age === 'teen', special: 'homeworkhelp' },
];
const SOCIAL_CATS = [['friendly', '😊', 'Friendly'], ['funny', '😂', 'Funny'], ['romance', '❤️', 'Romance'], ['mean', '😠', 'Mean'], ['family', '👪', 'Family'], ['special', '✨', 'Special']];

// ---------- PETS ----------
const PET_BREEDS = {
  dog: [['Golden Retriever', '#d8a050', '#f0d8a0'], ['Labrador', '#2a2420', '#3a3430'], ['Husky', '#8a8a92', '#f0f0f0'], ['Beagle', '#a06030', '#f0e8d8'], ['Dalmatian', '#f4f4f4', '#222'], ['Corgi', '#d88a40', '#fff'], ['Poodle', '#f0e8e0', '#f8f0e8'], ['Shiba Inu', '#d07a3a', '#f8eedc']],
  cat: [['Tabby', '#c88a4a', '#8a5a2a'], ['Black Cat', '#1e1e22', '#333'], ['Siamese', '#f0e4d0', '#5a4030'], ['Calico', '#f4f0e8', '#d07a30'], ['Gray Shorthair', '#8a8a92', '#aaa'], ['Ginger', '#e08a3a', '#f0c080'], ['Persian', '#f8f4ee', '#ddd']],
};
const PET_TRAITS = ['Playful', 'Lazy', 'Friendly', 'Curious', 'Independent', 'Hyper', 'Loyal', 'Cuddly'];

// ---------- MEALS ----------
const MEALS = [
  { id: 'cereal', n: 'Cereal', i: '🥣', lvl: 0, cost: 5, cal: 300, q: 1, t: 10, simple: 1 },
  { id: 'pb', n: 'PB&J Sandwich', i: '🥪', lvl: 0, cost: 6, cal: 420, q: 1, t: 12, simple: 1 },
  { id: 'salad', n: 'Garden Salad', i: '🥗', lvl: 0, cost: 8, cal: 220, q: 2, t: 20, healthy: 1 },
  { id: 'mac', n: 'Mac and Cheese', i: '🧀', lvl: 0, cost: 10, cal: 650, q: 2, t: 35 },
  { id: 'pancakes', n: 'Pancakes', i: '🥞', lvl: 1, cost: 10, cal: 550, q: 3, t: 35 },
  { id: 'spaghetti', n: 'Spaghetti', i: '🍝', lvl: 2, cost: 14, cal: 600, q: 3, t: 45 },
  { id: 'stirfry', n: 'Veggie Stir Fry', i: '🥘', lvl: 3, cost: 15, cal: 380, q: 4, t: 45, healthy: 1 },
  { id: 'tacos', n: 'Tacos', i: '🌮', lvl: 3, cost: 16, cal: 620, q: 4, t: 45 },
  { id: 'curry', n: 'Chicken Curry', i: '🍛', lvl: 4, cost: 18, cal: 640, q: 5, t: 55 },
  { id: 'sushi', n: 'Sushi Platter', i: '🍣', lvl: 5, cost: 26, cal: 420, q: 6, t: 60, healthy: 1 },
  { id: 'steak', n: 'Grilled Steak', i: '🥩', lvl: 6, cost: 30, cal: 700, q: 6, t: 60 },
  { id: 'ramen', n: 'Tonkotsu Ramen', i: '🍜', lvl: 7, cost: 22, cal: 650, q: 7, t: 70 },
  { id: 'lobster', n: 'Lobster Thermidor', i: '🦞', lvl: 8, cost: 45, cal: 560, q: 8, t: 75 },
  { id: 'wellington', n: 'Beef Wellington', i: '🍖', lvl: 9, cost: 50, cal: 800, q: 9, t: 85 },
  { id: 'cake', n: 'Layer Cake', i: '🎂', lvl: 4, cost: 25, cal: 900, q: 5, t: 60, dessert: 1 },
  { id: 'protein', n: 'Protein Bowl', i: '🍱', lvl: 2, cost: 18, cal: 520, q: 4, t: 35, healthy: 1, protein: 1 },
];
const GRILL_MEALS = [
  { id: 'burger', n: 'Burgers', i: '🍔', lvl: 0, cost: 14, cal: 750, q: 3, t: 40 },
  { id: 'hotdog', n: 'Hot Dogs', i: '🌭', lvl: 0, cost: 10, cal: 550, q: 2, t: 30 },
  { id: 'kebab', n: 'Veggie Kebabs', i: '🍢', lvl: 2, cost: 14, cal: 320, q: 4, t: 40, healthy: 1 },
  { id: 'ribs', n: 'BBQ Ribs', i: '🍖', lvl: 5, cost: 28, cal: 850, q: 6, t: 60 },
];
const DRINKS = [
  { n: 'Classic Martini', i: '🍸', lvl: 0 }, { n: 'Mojito', i: '🍹', lvl: 2 }, { n: 'Sunrise Punch', i: '🥤', lvl: 0 }, { n: 'Neon Fizz', i: '🧉', lvl: 4 },
  { n: 'Smoky Old Fashioned', i: '🥃', lvl: 6 }, { n: 'Galaxy Blaster', i: '🌌', lvl: 8 },
];
const CROPS = [{ n: 'Tomato', i: '🍅', v: 18 }, { n: 'Strawberry', i: '🍓', v: 22 }, { n: 'Carrot', i: '🥕', v: 14 }, { n: 'Sunflower', i: '🌻', v: 26 }, { n: 'Pumpkin', i: '🎃', v: 40 }, { n: 'Grapes', i: '🍇', v: 35 }, { n: 'Eggplant', i: '🍆', v: 24 }];

// ---------- NAMES ----------
const NAMES_M = ['Liam', 'Noah', 'Mateo', 'Ethan', 'Jamal', 'Kai', 'Lucas', 'Omar', 'Hiro', 'Diego', 'Marcus', 'Theo', 'Andre', 'Felix', 'Jonah', 'Ravi', 'Leo', 'Malik', 'Sam', 'Caleb', 'Darius', 'Jake', 'Owen', 'Tariq', 'Wes', 'Rico', 'Ian', 'Ben'];
const NAMES_F = ['Emma', 'Olivia', 'Ava', 'Mia', 'Zara', 'Sofia', 'Aaliyah', 'Chloe', 'Priya', 'Luna', 'Maya', 'Nia', 'Isla', 'Grace', 'Yuki', 'Camila', 'Hana', 'Ruby', 'Jade', 'Elena', 'Imani', 'Lily', 'Rosa', 'Tess', 'Vera', 'Keisha', 'Amara', 'Bella'];
const SURNAMES = ['Rivera', 'Chen', 'Okafor', 'Patel', 'Novak', 'Brooks', 'Kim', 'Santos', 'Walker', 'Nguyen', 'Haddad', 'Larsen', 'Moreau', 'Johnson', 'Tanaka', 'Bennett', 'Diaz', 'Foster', 'Greene', 'Ali', 'Murphy', 'Costa', 'Reyes', 'Fischer'];
const PET_NAMES = ['Biscuit', 'Luna', 'Max', 'Mochi', 'Pepper', 'Bear', 'Cleo', 'Ziggy', 'Rocky', 'Nala', 'Oreo', 'Milo', 'Daisy', 'Tofu', 'Gizmo', 'Pumpkin'];

// ---------- CLUBS ----------
const CLUB_ACTS = [
  { id: 'workout', n: 'Work Out', i: '🏋️', tag: 'fitness' }, { id: 'social', n: 'Socialize', i: '💬', tag: 'social' }, { id: 'dance', n: 'Dance', i: '💃', tag: 'dance' },
  { id: 'read', n: 'Read Books', i: '📚', tag: 'read' }, { id: 'cook', n: 'Cook', i: '🍳', tag: 'cook' }, { id: 'games', n: 'Play Games', i: '🎮', tag: 'games' },
  { id: 'paint', n: 'Paint', i: '🎨', tag: 'creative' }, { id: 'drink', n: 'Drink at Bar', i: '🍸', tag: 'party' }, { id: 'music', n: 'Play Music', i: '🎸', tag: 'music' }, { id: 'chess', n: 'Play Chess', i: '♟️', tag: 'logic' },
];
const CLUB_PERKS = [
  { id: 'skill', n: 'Faster Skill Gain', i: '📈', cost: 150, d: '+25% skill gain during gatherings' },
  { id: 'friendly', n: 'Friendly Members', i: '😊', cost: 100, d: 'Socials with members succeed more' },
  { id: 'fun', n: 'Fun Times', i: '🎉', cost: 120, d: 'Fun need fills faster at gatherings' },
  { id: 'energy', n: 'Energetic Bunch', i: '⚡', cost: 150, d: 'Energy decays slower at gatherings' },
];

// ---------- VENUES / NEIGHBORHOOD ----------
const LOT_TYPES = {
  home: { n: 'Residential', i: '🏠' }, gym: { n: 'Gym', i: '🏋️' }, club: { n: 'Nightclub', i: '🪩' }, park: { n: 'Park', i: '🌳' },
  cafe: { n: 'Café', i: '☕' }, shop: { n: 'Clothing Boutique', i: '👗' }, library: { n: 'Library', i: '📚' }, lounge: { n: 'Bar & Lounge', i: '🍸' },
};
