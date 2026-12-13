// ===================== 3D catalog: model mapping + extra items =====================
'use strict';
// variants: list of model names (Poly Haven CC0) or 'proc' for procedural parts
const MODEL_VARIANTS = {
  chair_dining: ['painted_wooden_chair_02', 'gallinera_chair', 'proc'],
  chair_arm: ['ArmChair_01', 'GreenChair_01', 'modern_arm_chair_01', 'mid_century_lounge_chair', 'chinese_armchair', 'Rockingchair_01', 'proc'],
  sofa: ['Sofa_01', 'sofa_02', 'painted_wooden_sofa', 'vintage_day_bed', 'proc'],
  sofa_lux: ['sofa_03', 'proc'],
  stool_bar: ['bar_chair_round_01', 'wooden_stool_01', 'proc'],
  bench_park: ['painted_wooden_bench', 'proc'],
  table_dining: ['WoodenTable_01', 'dining_table', 'proc'],
  table_small: ['side_table_01', 'ClassicNightstand_01', 'painted_wooden_nightstand', 'side_table_tall_01', 'proc'],
  table_coffee: ['CoffeeTable_01', 'proc'],
  desk: ['metal_office_desk', 'proc'],
  bed_lux: ['GothicBed_01', 'proc'],
  stove: ['electric_stove', 'proc'],
  trash: ['metal_trash_can', 'proc'],
  lamp_post: ['street_lamp_02', 'proc'],
  sconce: ['industrial_wall_sconce', 'proc'],
  plant_pot: ['potted_plant_04', 'planter_pot_clay', 'proc'],
  mirror_wall: ['ornate_mirror_01', 'proc'],
  clock_wall: ['wall_clock', 'proc'],
  statue: ['garden_gnome', 'concrete_cat_statue'],
  vase_tall: ['antique_ceramic_vase_01', 'ceramic_vase_01', 'proc'],
  wardrobe: ['GothicCabinet_01', 'proc'],
  dresser: ['vintage_wooden_drawer_01', 'proc'],
  picnic: ['wooden_picnic_table', 'proc'],
  painting: ['fancy_picture_frame_01', 'hanging_picture_frame_02', 'hanging_picture_frame_01', 'proc'],
};
const MODEL_OPTS = { // per-model tweaks: rot offset (quarter turns), scale mult, z offset, upscale allowed
  painted_wooden_sofa: { s: .82 }, vintage_day_bed: { s: .9 }, modern_coffee_table_01: { r: 1 }, wooden_picnic_table: { r: 1 },
  potted_plant_04: { s: 2.6, up: 1 }, planter_pot_clay: { s: 2.2, up: 1 }, antique_ceramic_vase_01: { s: 2.2, up: 1 }, ceramic_vase_01: { s: 2.4, up: 1 },
  garden_gnome: { s: 1, up: 1 }, concrete_cat_statue: { s: 2.5, up: 1 }, metal_trash_can: { s: .55 },
  ornate_mirror_01: { s: 1.6, up: 1, wallZ: 1.35 }, wall_clock: { s: 1.2, up: 1, wallZ: 1.7 }, fancy_picture_frame_01: { s: 1.3, up: 1, wallZ: 1.45 },
  hanging_picture_frame_02: { s: 1.1, up: 1, wallZ: 1.45 }, hanging_picture_frame_01: { s: 1.1, up: 1, wallZ: 1.45 }, industrial_wall_sconce: { s: 1.1, up: 1, wallZ: 1.6 },
  street_lamp_02: { s: 1.5, up: 1 }, electric_stove: { s: 1.3, up: 1 }, GothicCabinet_01: { s: .85 },
};
// extra catalog items built around Poly Haven models
const M = (id, o) => { OBJ[id] = Object.assign({ id, use: 'front', colors: [['#ffffff']], parts: [], solid: o.solid ?? 1 }, o); };
M('ottoman', { name: 'Leather Ottoman', cat: 'seating', price: 220, w: 1, d: 1, use: 'on', seat: 1, comfort: 3, model: 'Ottoman_01', acts: ['sit'] });
M('rocker', { name: 'Rocking Chair', cat: 'seating', price: 380, w: 1, d: 1, use: 'on', seat: 1, comfort: 4, model: 'Rockingchair_01', acts: ['sit', 'nap'] });
M('lounge_chair', { name: 'Mid-Century Lounger', cat: 'seating', price: 1400, w: 1, d: 1, use: 'on', seat: 1, comfort: 8, model: 'mid_century_lounge_chair', acts: ['sit', 'nap'] });
M('daybed', { name: 'Vintage Daybed', cat: 'seating', price: 900, w: 2, d: 1, use: 'on', seat: 1, comfort: 6, model: 'vintage_day_bed', slots: [{ x: .55, y: .55, on: 1 }, { x: 1.45, y: .55, on: 1 }], acts: ['sit', 'nap'] });
M('round_table', { name: 'Round Pedestal Table', cat: 'surfaces', price: 420, w: 1, d: 1, surface: .76, model: 'round_wooden_table_01', acts: ['play_cards'] });
M('coffee_round', { name: 'Round Glass Coffee Table', cat: 'surfaces', price: 340, w: 1, d: 1, surface: .45, model: 'coffee_table_round_01', acts: ['admire'] });
M('console_table', { name: 'Classic Console', cat: 'surfaces', price: 520, w: 2, d: 1, surface: .9, model: 'ClassicConsole_01', decor: 2, acts: ['admire'] });
M('sideboard', { name: 'Modern Sideboard', cat: 'surfaces', price: 880, w: 2, d: 1, surface: .68, model: 'modern_wooden_cabinet', decor: 2, acts: ['admire'] });
M('cabinet', { name: 'Painted Cabinet', cat: 'storage', price: 450, w: 1, d: 1, surface: 1.18, model: 'painted_wooden_cabinet', acts: ['change_outfit', 'plan_outfit'], wardrobe: 1 });
M('bookcase', { name: 'Worn Bookcase', cat: 'decor', price: 520, w: 1, d: 1, model: 'wooden_bookshelf_worn', acts: ['read_book', 'browse_books'] });
M('grand_clock', { name: 'Grandfather Clock', cat: 'decor', price: 1100, w: 1, d: 1, model: 'vintage_grandfather_clock_01', decor: 5, acts: ['check_time', 'admire'] });
M('bust', { name: 'Marble Bust on Plinth', cat: 'decor', price: 1300, w: 1, d: 1, model: 'marble_bust_01', modelZ: .9, decor: 7, parts: [B(.25, .25, 0, .5, .5, .9, '#eeeae4')], acts: ['admire'] });
M('chalkboard', { name: 'Standing Chalkboard', cat: 'kids', price: 140, w: 1, d: 1, model: 'standing_chalkboard_01', acts: ['draw_chalk', 'homework'] });
M('dartboard', { name: 'Dartboard', cat: 'hobbies', price: 90, w: 1, d: 1, model: 'dartboard', wall: 1, solid: 0, approach: 2, acts: ['play_darts'] });
M('fire_pit', { name: 'Stone Fire Pit', cat: 'outdoor', price: 650, w: 2, d: 2, model: 'stone_fire_pit', modelZ: .19, outdoor: 1, light: 5, fire: 1, use: 'front', slots: [{ ax: 0, ay: 2 }, { ax: 1, ay: 2 }, { ax: -1, ay: 0 }, { ax: 2, ay: 1 }], parts: [EM(1, 1, .35, .6, '🔥')], acts: ['roast_marshmallows', 'tell_stories', 'warm_up'] });
M('bistro_set', { name: 'Bistro Table Set', cat: 'outdoor', price: 480, w: 1, d: 2, model: 'outdoor_table_chair_set_01', outdoor: 1, use: 'on', seat: 1, slots: [{ x: .5, y: .45, on: 1 }, { x: .5, y: 1.55, on: 1, face: 2 }], acts: ['sit'] });
M('coffee_cart', { name: 'Coffee Cart', cat: 'venue', price: 2200, w: 2, d: 1, model: 'CoffeeCart_01', acts: ['buy_coffee', 'buy_food'] });
M('heater', { name: 'Masonry Heater', cat: 'decor', price: 1600, w: 1, d: 1, model: 'scandinavian_masonry_heater', decor: 4, light: 3, acts: ['warm_up'] });
// surface decor (sits on tables/counters; can also go on the floor)
const SD = (id, o) => M(id, Object.assign({ cat: 'decor', w: 1, d: 1, solid: 0, onSurface: 1, smallObj: 1 }, o));
SD('microwave', { name: 'Retro Microwave', cat: 'appliances', price: 180, model: 'vintage_microwave', ms: .42, acts: ['microwave_meal'] });
SD('kettle', { name: 'Electric Kettle', cat: 'appliances', price: 60, model: 'vintage_electric_kettle', ms: .7, acts: ['make_tea'] });
SD('retro_tv', { name: 'Retro TV', cat: 'electronics', price: 260, model: 'Television_01', ms: .9, tv: 1, approach: 2, acts: ['watch_tv'] });
SD('tiny_tv', { name: 'Portable TV', cat: 'electronics', price: 150, model: 'television_02', ms: .9, tv: 1, approach: 2, acts: ['watch_tv'] });
SD('boombox', { name: 'Boombox', cat: 'electronics', price: 140, model: 'boombox', ms: .55, stereo: 1, approach: 2, acts: ['listen_music', 'dance'] });
SD('desk_lamp', { name: 'Arm Desk Lamp', cat: 'lighting', price: 90, model: 'desk_lamp_arm_01', ms: .6, light: 2.5, acts: ['toggle_light'] });
SD('elephant', { name: 'Carved Elephant', price: 45, model: 'carved_wooden_elephant', ms: 2.2, decor: 2, acts: ['admire'] });
SD('horse', { name: 'Horse Figurine', price: 120, model: 'horse_statue_01', ms: 1.6, decor: 3, acts: ['admire'] });
SD('cat_statue', { name: 'Cat Statuette', price: 85, model: 'concrete_cat_statue', ms: 1.3, decor: 2, acts: ['admire'] });
SD('vase_small', { name: 'Blue Porcelain Vase', price: 140, model: 'antique_ceramic_vase_01', ms: .9, decor: 3, acts: ['admire'] });
SD('succulent', { name: 'Potted Succulent', price: 35, model: 'potted_plant_04', ms: 1.1, decor: 2, acts: ['water_plant', 'admire'] });
SD('photo_frame', { name: 'Photo Frame', price: 30, model: 'standing_picture_frame_01', ms: 1.2, decor: 2, acts: ['admire'] });
SD('basket', { name: 'Wicker Basket', price: 40, model: 'wicker_basket_01', ms: 1, decor: 1, acts: ['admire'] });
SD('pillows', { name: 'Throw Pillows', price: 60, model: 'throw_pillows_01', ms: .6, decor: 2, acts: ['admire'] });
SD('duck', { name: 'Rubber Duck', cat: 'kids', price: 10, model: 'rubber_duck_toy', ms: .5, decor: 1, acts: ['play_toys'] });
SD('cake_stand', { name: 'Strawberry Cake', cat: 'kids', price: 60, model: 'strawberry_chocolate_cake', ms: 1.3, cakeObj: 1, acts: ['celebrate_bday', 'eat_cake'] });
SD('console_game', { name: 'Game Console Box', cat: 'electronics', price: 400, model: 'gaming_console', ms: .8, acts: ['play_console'] });
SD('ukulele', { name: 'Ukulele', cat: 'hobbies', price: 120, model: 'Ukulele_01', ms: 1.2, acts: ['play_guitar'] });
SD('register', { name: 'Cash Register', cat: 'venue', price: 300, model: 'CashRegister_01', ms: .7, acts: ['buy_food', 'buy_coffee'] });
OBJ.computer.seatH = .45; OBJ.desk.seatH = .45; OBJ.piano.seatH = .45; OBJ.toilet.seatH = .42; OBJ.swing.seatH = .45; OBJ.hottub.seatH = .12;
for (const id in MODEL_VARIANTS) if (OBJ[id]) OBJ[id].variants = MODEL_VARIANTS[id];
// gnome uses models
OBJ.statue.parts = []; OBJ.statue.name = 'Garden Statues';
// default colors for model items
for (const k in OBJ) { const o = OBJ[k]; if (o.model && !o.variants) o.variants = [o.model]; if (o.solid === undefined) o.solid = o.wall ? 0 : 1; }
// extra floors (Poly Haven textures)
const FLOOR_TEX = {
  0: ['leafy_grass', null], 1: ['wood_floor', null], 2: ['dark_wooden_planks', null], 3: ['long_white_tiles', null], 4: ['checkered_pavement_tiles', null],
  5: ['dirty_carpet', '#e0d2b8'], 6: ['dirty_carpet', '#4a5a80'], 7: ['marble_01', null], 8: ['concrete_floor_01', null], 9: ['grey_stone_path', null],
  10: ['square_tiles', '#9ad0ee'], 11: ['dirty_carpet', '#e8a8b8'], 12: ['patterned_slate_tiles', null], 13: ['rubber_tiles', null], 14: ['concrete_floor_01', '#e8d8a8'],
  15: ['asphalt_02', null], 16: ['terrazzo_tiles', '#3a3448'], 17: ['square_tiles', '#b8e8d0'],
};
FLOORS.push({ id: 18, name: 'Herringbone Parquet', c: '#a87a4a', price: 14 }, { id: 19, name: 'Diagonal Parquet', c: '#b08050', price: 14 }, { id: 20, name: 'Terracotta Tile', c: '#c07a50', price: 9 },
  { id: 21, name: 'Terrazzo', c: '#dcd8d0', price: 12 }, { id: 22, name: 'Patio Tiles', c: '#c8b8a8', price: 7 }, { id: 23, name: 'Wood Deck', c: '#9a7048', price: 8 }, { id: 24, name: 'Brick Pavers', c: '#a85a40', price: 6 },
  { id: 25, name: 'Lavender Carpet', c: '#c8b8e8', price: 5 }, { id: 26, name: 'Laminate', c: '#c8a070', price: 6 });
Object.assign(FLOOR_TEX, { 18: ['herringbone_parquet', null], 19: ['diagonal_parquet', null], 20: ['terracotta_floor_tiles', null], 21: ['terrazzo_tiles', null], 22: ['patio_tiles', null], 23: ['wood_floor_deck', null], 24: ['brick_pavement_02', null], 25: ['dirty_carpet', '#d0c0f0'], 26: ['laminate_floor_02', null] });
const WALL_TEX = { 1: ['plastered_wall', '#f2eee6'], 2: ['beige_wall_001', null], 3: ['brick_wall_001', null], 4: ['wooden_panels', null], 5: ['plastered_wall', '#a8cce8'], 6: ['plastered_wall', '#b0cca8'], 7: ['concrete_floor_01', '#b0b0ae'], 8: ['plastered_wall', '#f0c8d0'], 9: ['plastered_wall', '#4a5260'], 10: ['plastered_wall', '#f4e0a0'], 11: ['stone_tile_wall', null], 12: ['plastered_wall', '#ccbce4'] };
WALLS.push({ name: 'White Brick', c: '#e8e4dc' }, { name: 'White Planks', c: '#f0eee8' }, { name: 'Bathroom Tile', c: '#e0e8ec' }, { name: 'Damask Wallpaper', c: '#d8c8b0' }, { name: 'Exterior Siding', c: '#c8c4bc' }, { name: 'Terracotta Plaster', c: '#c88a6a' });
Object.assign(WALL_TEX, { 13: ['castle_brick_02_white', null], 14: ['white_planks_clean', null], 15: ['square_tiled_wall', null], 16: ['patterned_plaster_wall', null], 17: ['exterior_wall_cladding', null], 18: ['red_plaster_weathered', null] });
