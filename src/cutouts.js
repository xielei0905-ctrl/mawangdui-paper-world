// src/cutouts.js
// Loads the 6 user-supplied Mawangdui papercraft cutout sheets, crops each piece,
// removes the outer white backdrop via border flood-fill (preserving white/cream interiors!),
// trims to tight bounds, and returns clean transparent canvases ready for imageCard().
import * as THREE from 'three';
import { imageCard, boxFold, paperMaterial } from 'papercraft/lib/paperkit-3d.js';
import * as P2 from 'papercraft/lib/paperkit-2d.js';

const SHEETS = {
  s1: './assets/sheets/sheet1_artifacts.jpg',
  s2: './assets/sheets/sheet2_cats.jpg',
  s3: './assets/sheets/sheet3_celestial.jpg',
  s4: './assets/sheets/sheet4_silk.jpg',
  s5: './assets/sheets/sheet5_banquet.jpg',
  s6: './assets/sheets/sheet6_scrolls.jpg',
  s7: './assets/sheets/sheet7_grid.jpg',
  s8: './assets/sheets/sheet8_limao.jpg',
  s9: './assets/sheets/sheet9_market_goods.jpg',
  s10: './assets/sheets/sheet10_han_buildings.jpg',
  s11: './assets/sheets/sheet11_han_people.jpg',
  s12: './assets/sheets/sheet12_streetscape.jpg',
  s13: './assets/sheets/sheet13_mansion.jpg',
  s14: './assets/sheets/sheet14_npcs.jpg',
  s15: './assets/sheets/sheet15_trees.jpg',
  s16: './assets/sheets/sheet16_grass.jpg',
  s17: './assets/sheets/sheet17_mountains.jpg',
  s18: './assets/sheets/sheet18_tianmen.jpg',
};

// Normalized [x0, y0, x1, y1] crop boxes for every piece across the 6 sheets
const REGIONS = {
  // Sheet 1: Artifacts & Hall
  bronze_mirror: ['s1', 0.03, 0.02, 0.32, 0.42],
  boshanlu:      ['s1', 0.36, 0.01, 0.63, 0.46],
  coins:         ['s1', 0.68, 0.02, 0.99, 0.56],
  han_house:     ['s1', 0.01, 0.42, 0.31, 0.80],
  lacquer_jar:   ['s1', 0.26, 0.67, 0.49, 0.98],
  lady_standing: ['s1', 0.51, 0.37, 0.69, 0.89],
  yanyudeng:     ['s1', 0.70, 0.59, 0.98, 0.97],

  // Sheet 2: Junxingshi Plate & Small Food Props
  plate_junxingshi: ['s2', 0.06, 0.03, 0.63, 0.58],
  seeds:            ['s2', 0.09, 0.79, 0.39, 0.96],
  fish:             ['s2', 0.44, 0.71, 0.65, 0.97],
  mouse:            ['s2', 0.71, 0.83, 0.92, 0.98],

  // Sheet 3: Celestial T-Banner, Dragons, Clouds, Han Gate (sun_crow retired by style board)
  moon_rabbit: ['s3', 0.54, 0.02, 0.93, 0.28],
  blue_dragon: ['s3', 0.07, 0.30, 0.48, 0.56],
  red_dragon:  ['s3', 0.52, 0.27, 0.93, 0.53],
  blue_cloud:  ['s3', 0.08, 0.54, 0.54, 0.67],
  red_cloud:   ['s3', 0.53, 0.51, 0.93, 0.63],
  han_gate:    ['s3', 0.08, 0.67, 0.56, 0.98],
  silk_banner: ['s3', 0.62, 0.63, 0.86, 0.99],

  // Sheet 4: Susha Gown, Noblewoman, Jade Bi, Pendant, Sachet, Brocade
  susha_gown:   ['s4', 0.04, 0.02, 0.54, 0.45],
  lady_side:    ['s4', 0.60, 0.02, 0.98, 0.50],
  jade_bi:      ['s4', 0.06, 0.46, 0.38, 0.72],
  jade_pendant: ['s4', 0.43, 0.27, 0.62, 0.78],
  sachet:       ['s4', 0.65, 0.52, 0.94, 0.75],
  brocade:      ['s4', 0.18, 0.74, 0.80, 0.97],

  // Sheet 5: Banquet, Ear Cup, Cat Box, Musicians, Dancer, Se Zither
  ear_cup:    ['s5', 0.04, 0.07, 0.46, 0.33],
  cat_box:    ['s5', 0.56, 0.04, 0.94, 0.31],
  lady_se:    ['s5', 0.02, 0.34, 0.40, 0.66],
  lady_sheng: ['s5', 0.40, 0.24, 0.65, 0.60],
  lady_dance: ['s5', 0.66, 0.31, 0.97, 0.65],
  se_zither:  ['s5', 0.02, 0.68, 0.41, 0.93],
  caskets:    ['s5', 0.42, 0.60, 0.96, 0.83],
  melon:      ['s5', 0.52, 0.82, 0.74, 0.98],

  // Sheet 6: Silk Scroll, Bamboo Slips, Daoyin Figures, Brush, Inkstone, Lingzhi, Herbs
  scroll:       ['s6', 0.02, 0.03, 0.60, 0.40],
  bamboo_slips: ['s6', 0.58, 0.03, 0.98, 0.41],
  daoyin_red:   ['s6', 0.03, 0.40, 0.32, 0.67],
  daoyin_bow:   ['s6', 0.28, 0.45, 0.51, 0.68],
  daoyin_kick:  ['s6', 0.49, 0.33, 0.76, 0.62],
  daoyin_teal:  ['s6', 0.72, 0.42, 0.97, 0.68],
  brush:        ['s6', 0.02, 0.68, 0.24, 0.94],
  inkstone:     ['s6', 0.21, 0.74, 0.46, 0.98],
  lingzhi:      ['s6', 0.49, 0.64, 0.78, 0.87],
  herb1:        ['s6', 0.47, 0.82, 0.63, 0.98],
  herb2:        ['s6', 0.66, 0.80, 0.82, 0.98],
  herb3:        ['s6', 0.81, 0.68, 0.98, 0.98],

  // Sheet 7: Dark-slate catalog grid unique pieces (white melon seeds & lotus leaf cluster!)
  white_seeds:  ['s7', 0.90, 0.40, 0.998, 0.56],
  lotus_leaf:   ['s7', 0.20, 0.80, 0.30, 0.96],

  // Sheet 8: 盘上九狸 (Black-lacquer & gold-swirl Mawangdui wildcat turnaround!)
  limao_front:        ['s8', 0.18, 0.13, 0.33, 0.40],
  limao_side:         ['s8', 0.42, 0.13, 0.65, 0.40],
  limao_back:         ['s8', 0.74, 0.13, 0.91, 0.40],
  limao_frog_front:   ['s8', 0.17, 0.40, 0.35, 0.63],
  limao_turtle_front: ['s8', 0.17, 0.63, 0.35, 0.94],
  limao_turtle_side:  ['s8', 0.40, 0.63, 0.65, 0.94],

  // Sheet 9: Han Market Stall & Goods (veg_basket retired by style board)
  market_stall_han: ['s9', 0.04, 0.01, 0.52, 0.38],
  pottery_set:      ['s9', 0.52, 0.02, 0.96, 0.26],
  silk_rolls:       ['s9', 0.04, 0.35, 0.50, 0.59],
  fruit_baskets:    ['s9', 0.49, 0.26, 0.96, 0.48],
  lacquer_set:      ['s9', 0.49, 0.48, 0.96, 0.71],
  grain_sacks:      ['s9', 0.04, 0.56, 0.50, 0.80],
  firewood_bundle:  ['s9', 0.05, 0.80, 0.45, 0.98],

  // Sheet 10: Han Architecture & Shops (shop_tavern retired by style board)
  shop_silk:     ['s10', 0.36, 0.12, 0.69, 0.52],
  shop_pottery:  ['s10', 0.69, 0.10, 0.99, 0.52],
  han_stove_hut: ['s10', 0.01, 0.60, 0.34, 0.95],
  han_cottage:   ['s10', 0.34, 0.59, 0.69, 0.94],
  han_granary:   ['s10', 0.70, 0.55, 0.99, 0.96],

  // Sheet 11: Han Vehicles, Townspeople & Village Dog
  ox_cart:        ['s11', 0.03, 0.06, 0.52, 0.31],
  horse_carriage: ['s11', 0.52, 0.06, 0.97, 0.37],
  peddler_yoke:   ['s11', 0.02, 0.32, 0.33, 0.64],
  groom_horse:    ['s11', 0.34, 0.35, 0.74, 0.67],
  lady_basket:    ['s11', 0.75, 0.37, 0.97, 0.73],
  elder_cloth:    ['s11', 0.14, 0.62, 0.36, 0.98],
  yellow_dog:     ['s11', 0.55, 0.78, 0.72, 0.93],

  // Sheet 12: 5x6 Han Streetscape Props (dark-charcoal grid, text labels strictly excluded below y+0.178!)
  // Row 1 (y: 0.002..0.178)
  st_grass_tuft:    ['s12', 0.004, 0.002, 0.162, 0.178],
  st_red_flowers:   ['s12', 0.170, 0.002, 0.328, 0.178],
  st_white_flowers: ['s12', 0.336, 0.002, 0.494, 0.178],
  st_reeds:         ['s12', 0.502, 0.002, 0.660, 0.178],
  st_pine_tree:     ['s12', 0.668, 0.002, 0.826, 0.178],
  st_cypress_tree:  ['s12', 0.834, 0.002, 0.996, 0.178],
  // Row 2 (y: 0.202..0.378)
  st_bamboo_clump:  ['s12', 0.004, 0.202, 0.162, 0.378],
  st_shrub:         ['s12', 0.170, 0.202, 0.328, 0.378],
  st_lamp_post:     ['s12', 0.336, 0.202, 0.494, 0.378],
  st_road_sign:     ['s12', 0.502, 0.202, 0.660, 0.378],
  st_hitching_post: ['s12', 0.668, 0.202, 0.826, 0.378],
  st_banner:        ['s12', 0.834, 0.202, 0.996, 0.378],
  // Row 3 (y: 0.402..0.578)
  st_wall_house:    ['s12', 0.004, 0.402, 0.162, 0.578],
  st_milestone:     ['s12', 0.170, 0.402, 0.328, 0.578],
  st_lifang_gate:   ['s12', 0.336, 0.402, 0.494, 0.578],
  st_rope_post:     ['s12', 0.502, 0.402, 0.660, 0.578],
  st_pottery_pile:  ['s12', 0.668, 0.402, 0.826, 0.578],
  st_grain_sacks:   ['s12', 0.834, 0.402, 0.996, 0.578],
  // Row 4 (y: 0.602..0.778)
  st_firewood:      ['s12', 0.004, 0.602, 0.162, 0.778],
  st_well:          ['s12', 0.170, 0.602, 0.328, 0.778],
  st_millstone:     ['s12', 0.336, 0.602, 0.494, 0.778],
  st_manger:        ['s12', 0.502, 0.602, 0.660, 0.778],
  st_cat_nest:      ['s12', 0.668, 0.602, 0.826, 0.778],
  st_baskets:       ['s12', 0.834, 0.602, 0.996, 0.778],
  // Row 5 (y: 0.802..0.978)
  st_tea_stall:     ['s12', 0.004, 0.802, 0.162, 0.978],
  st_food_stall:    ['s12', 0.170, 0.802, 0.328, 0.978],
  st_cloth_stall:   ['s12', 0.336, 0.802, 0.494, 0.978],
  st_pottery_stall: ['s12', 0.502, 0.802, 0.660, 0.978],
  st_shoe_stall:    ['s12', 0.668, 0.802, 0.826, 0.978],
  st_fruit_stall:   ['s12', 0.834, 0.802, 0.996, 0.978],

  // Sheet 13: 5x5 Western Han Mansion Pack (24 valid cutouts; broken stone_table skipped; shifted labels corrected!)
  // Row 1 (y: 0.002..0.176)
  mn_wall_straight:      ['s13', 0.004, 0.002, 0.196, 0.176],
  mn_wall_corner:        ['s13', 0.204, 0.002, 0.396, 0.176],
  mn_main_gate:          ['s13', 0.404, 0.002, 0.596, 0.176],
  mn_red_door:           ['s13', 0.604, 0.002, 0.796, 0.176],
  mn_screen_wall:        ['s13', 0.804, 0.002, 0.996, 0.176],
  // Row 2 (y: 0.202..0.376)
  mn_corridor:           ['s13', 0.004, 0.202, 0.196, 0.376],
  mn_main_hall:          ['s13', 0.204, 0.202, 0.396, 0.376],
  mn_tower:              ['s13', 0.404, 0.202, 0.596, 0.376],
  mn_east_wing:          ['s13', 0.604, 0.202, 0.796, 0.376],
  mn_west_wing:          ['s13', 0.804, 0.202, 0.996, 0.376],
  // Row 3 (y: 0.402..0.576) — Col 3 stone_table skipped (damaged cutout); Col 4 is plum_tree!
  mn_pavilion:           ['s13', 0.004, 0.402, 0.196, 0.576],
  mn_stone_beast:        ['s13', 0.204, 0.402, 0.396, 0.576],
  mn_water_vat:          ['s13', 0.404, 0.402, 0.596, 0.576],
  mn_plum_tree:          ['s13', 0.804, 0.402, 0.996, 0.576],
  // Row 4 (y: 0.602..0.776) — Col 0 is cloud_screen, Col 1 is bronze_lamp_stand!
  mn_cloud_screen:       ['s13', 0.004, 0.602, 0.196, 0.776],
  mn_bronze_lamp_stand:  ['s13', 0.204, 0.602, 0.396, 0.776],
  mn_orchid_pot:         ['s13', 0.404, 0.602, 0.596, 0.776],
  mn_rockery:            ['s13', 0.604, 0.602, 0.796, 0.776],
  mn_stone_bridge:       ['s13', 0.804, 0.602, 0.996, 0.776],
  // Row 5 (y: 0.802..0.976)
  mn_pond_rocks:         ['s13', 0.004, 0.802, 0.196, 0.976],
  mn_old_pine:           ['s13', 0.204, 0.802, 0.396, 0.976],
  mn_bamboo:             ['s13', 0.404, 0.802, 0.596, 0.976],
  mn_rockery2:           ['s13', 0.604, 0.802, 0.796, 0.976],
  mn_waterside_pavilion: ['s13', 0.804, 0.802, 0.996, 0.976],

  // Sheet 14: 2x6 Western Han Living NPCs (maid/nightwatch/child/gatekeeper x front/side/back)
  npc_maid_front:        ['s14', 0.004, 0.002, 0.162, 0.448],
  npc_maid_side:         ['s14', 0.170, 0.002, 0.328, 0.448],
  npc_maid_back:         ['s14', 0.336, 0.002, 0.494, 0.448],
  npc_nightwatch_front:  ['s14', 0.502, 0.002, 0.660, 0.448],
  npc_nightwatch_side:   ['s14', 0.668, 0.002, 0.826, 0.448],
  npc_nightwatch_back:   ['s14', 0.834, 0.002, 0.996, 0.448],
  npc_child_front:       ['s14', 0.004, 0.495, 0.162, 0.946],
  npc_child_side:        ['s14', 0.170, 0.495, 0.328, 0.946],
  npc_child_back:        ['s14', 0.336, 0.495, 0.494, 0.946],
  npc_gatekeeper_front:  ['s14', 0.502, 0.495, 0.660, 0.946],
  npc_gatekeeper_side:   ['s14', 0.668, 0.495, 0.826, 0.946],
  npc_gatekeeper_back:   ['s14', 0.834, 0.495, 0.996, 0.946],

  // Sheet 15: 2x6 Western Han Papercraft Trees (12 species, exact dark slate bg, labels strictly excluded!)
  tr_willow:      ['s15', 0.000, 0.000, 0.167, 0.450],
  tr_locust:      ['s15', 0.168, 0.000, 0.333, 0.450],
  tr_peach:       ['s15', 0.334, 0.000, 0.499, 0.450],
  tr_wutong:      ['s15', 0.500, 0.000, 0.665, 0.450],
  tr_jujube:      ['s15', 0.666, 0.000, 0.832, 0.450],
  tr_persimmon:   ['s15', 0.833, 0.000, 0.999, 0.450],
  tr_mulberry:    ['s15', 0.000, 0.498, 0.167, 0.948],
  tr_elm:         ['s15', 0.168, 0.498, 0.333, 0.948],
  tr_pear:        ['s15', 0.334, 0.498, 0.499, 0.948],
  tr_apricot:     ['s15', 0.500, 0.498, 0.665, 0.948],
  tr_maple:       ['s15', 0.666, 0.498, 0.832, 0.948],
  tr_winter_tree: ['s15', 0.833, 0.498, 0.999, 0.948],

  // Sheet 16: 2x8 Western Han Grass & Wildflowers (16 species, exact dark slate bg, labels excluded!)
  gr_green_grass:        ['s16', 0.000, 0.000, 0.124, 0.432],
  gr_dry_grass:          ['s16', 0.125, 0.000, 0.249, 0.432],
  gr_red_wildflowers:    ['s16', 0.250, 0.000, 0.374, 0.432],
  gr_white_wildflowers:  ['s16', 0.375, 0.000, 0.499, 0.432],
  gr_yellow_wildflowers: ['s16', 0.500, 0.000, 0.624, 0.432],
  gr_purple_wildflowers: ['s16', 0.625, 0.000, 0.749, 0.432],
  gr_reed:               ['s16', 0.750, 0.000, 0.874, 0.432],
  gr_fern:               ['s16', 0.875, 0.000, 0.999, 0.432],
  gr_tall_grass:         ['s16', 0.000, 0.498, 0.124, 0.932],
  gr_ground_grass:       ['s16', 0.125, 0.498, 0.249, 0.932],
  gr_orchid_grass:       ['s16', 0.250, 0.498, 0.374, 0.932],
  gr_mugwort:            ['s16', 0.375, 0.498, 0.499, 0.932],
  gr_dandelion:          ['s16', 0.500, 0.498, 0.624, 0.932],
  gr_foxtail:            ['s16', 0.625, 0.498, 0.749, 0.932],
  gr_calamus:            ['s16', 0.750, 0.498, 0.874, 0.932],
  gr_blue_wildflowers:   ['s16', 0.875, 0.498, 0.999, 0.932],

  // Sheet 17: 2x6 Papercraft Distant Mountains & River/Garden Rocks (shore_stones skipped; steep_mountain avoided!)
  mt_green_hill:         ['s17', 0.000, 0.000, 0.165, 0.449],
  mt_layered_mountains:  ['s17', 0.166, 0.000, 0.333, 0.449],
  mt_pine_mountain:      ['s17', 0.501, 0.000, 0.666, 0.449],
  mt_waterfall_mountain: ['s17', 0.667, 0.000, 0.833, 0.449],
  mt_autumn_mountain:    ['s17', 0.834, 0.000, 0.999, 0.449],
  rk_river_rocks:        ['s17', 0.000, 0.498, 0.165, 0.947],
  rk_stone_hill:         ['s17', 0.166, 0.498, 0.333, 0.947],
  rk_peak_rock:          ['s17', 0.334, 0.498, 0.500, 0.947],
  rk_stacked_rocks:      ['s17', 0.501, 0.498, 0.666, 0.947],
  rk_cave_rock:          ['s17', 0.667, 0.498, 0.833, 0.947],

  // Sheet 18: 2x6 Western Han Tianmen Ceremonial Pack (exact dark slate bg, labels excluded!)
  tm_que_tower:          ['s18', 0.000, 0.000, 0.165, 0.450],
  tm_ascension_altar:    ['s18', 0.166, 0.000, 0.333, 0.450],
  tm_cloud_steps:        ['s18', 0.334, 0.000, 0.500, 0.450],
  tm_banner_pole:        ['s18', 0.501, 0.000, 0.666, 0.450],
  tm_banner_pole2:       ['s18', 0.667, 0.000, 0.833, 0.450],
  tm_huabiao:            ['s18', 0.834, 0.000, 0.999, 0.450],
  tm_sun_crow:           ['s18', 0.000, 0.498, 0.165, 0.955],
  tm_moon_rabbit:        ['s18', 0.166, 0.498, 0.333, 0.955],
  tm_azure_dragon:       ['s18', 0.334, 0.498, 0.500, 0.955],
  tm_red_dragon:         ['s18', 0.501, 0.498, 0.666, 0.955],
  tm_cloud_sea_l:        ['s18', 0.667, 0.498, 0.749, 0.955],
  tm_cloud_sea_r:        ['s18', 0.750, 0.498, 0.840, 0.955],
};

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load ${url}: ${e}`));
    img.src = url;
  });
}

// Flood-fill outer white/light-grey backdrop from all 4 borders of the crop box
function extractPieceCanvas(img, [x0, y0, x1, y1], { whiteThresh = 212, chromaMax = 28, keepSiblings = false, darkBg = false, slateBg = false, punchSlateHoles = false, creamBg = false, erodePx = 1, punchWhiteHoles = false, capPx = 512 } = {}) {
  const sw = img.naturalWidth, sh = img.naturalHeight;
  const sx = Math.floor(x0 * sw), sy = Math.floor(y0 * sh);
  const cw = Math.max(4, Math.ceil((x1 - x0) * sw));
  const ch = Math.max(4, Math.ceil((y1 - y0) * sh));

  const scale = Math.min(1, capPx / Math.max(cw, ch));
  const w = Math.max(4, Math.round(cw * scale));
  const h = Math.max(4, Math.round(ch * scale));

  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, sx, sy, cw, ch, 0, 0, w, h);

  const imgData = g.getImageData(0, 0, w, h);
  const d = imgData.data;
  const bg = new Uint8Array(w * h); // 1 = visited background

  // Sample top-left corner pixel for warm cream-backdrop turnaround sheets
  const cr0 = d[0], cg0 = d[1], cb0 = d[2];
  const isBg = (idx) => {
    const p = idx * 4;
    const r = d[p], gr = d[p + 1], b = d[p + 2];
    if (creamBg) {
      const dist = Math.hypot(r - cr0, gr - cg0, b - cb0);
      return dist < 44;
    }
    const mn = Math.min(r, gr, b), mx = Math.max(r, gr, b);
    if (slateBg) {
      // Exact dark slate backdrop RGB(39,34,40) on sheet14 — preserves jet-black hair & dark robes 100%!
      return Math.abs(r - cr0) <= 22 && Math.abs(gr - cg0) <= 22 && Math.abs(b - cb0) <= 22;
    }
    if (darkBg) {
      return mx <= 96 && (mx - mn) <= 28;
    }
    // White backdrop OR neutral pale-grey studio floor drop-shadow under artifacts!
    return (mn >= whiteThresh && (mx - mn) <= chromaMax) || (mn >= 182 && (mx - mn) <= 16);
  };

  // BFS queue from all border pixels
  const q = new Int32Array(w * h);
  let head = 0, tail = 0;
  const seed = (x, y) => {
    const idx = y * w + x;
    if (!bg[idx] && isBg(idx)) { bg[idx] = 1; q[tail++] = idx; }
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }

  while (head < tail) {
    const idx = q[head++];
    const x = idx % w, y = (idx / w) | 0;
    if (x > 0) { const n = idx - 1; if (!bg[n] && isBg(n)) { bg[n] = 1; q[tail++] = n; } }
    if (x + 1 < w) { const n = idx + 1; if (!bg[n] && isBg(n)) { bg[n] = 1; q[tail++] = n; } }
    if (y > 0) { const n = idx - w; if (!bg[n] && isBg(n)) { bg[n] = 1; q[tail++] = n; } }
    if (y + 1 < h) { const n = idx + w; if (!bg[n] && isBg(n)) { bg[n] = 1; q[tail++] = n; } }
  }

  // Optionally punch enclosed pure-white gaps (strict threshold so ivory interiors stay intact!)
  if (punchWhiteHoles) {
    for (let i = 0; i < w * h; i++) {
      if (bg[i]) continue;
      const p = i * 4;
      const mn = Math.min(d[p], d[p + 1], d[p + 2]), mx = Math.max(d[p], d[p + 1], d[p + 2]);
      if (mn >= 238 && (mx - mn) <= 10) bg[i] = 1;
    }
  }
  // Punch enclosed dark-slate canopy gaps between tree branches/twigs on sheet15 (preserves warm brown bark & foliage!)
  if (punchSlateHoles) {
    for (let i = 0; i < w * h; i++) {
      if (bg[i]) continue;
      const p = i * 4;
      const r = d[p], gr = d[p + 1], b = d[p + 2];
      if (Math.abs(r - cr0) <= 16 && Math.abs(gr - cg0) <= 16 && Math.abs(b - cb0) <= 16 && b >= gr) bg[i] = 1;
    }
  }

  // Connected-component filter on remaining foreground pixels:
  // eliminates 100% of neighbor-sprite corners, stray specks, and border slivers!
  const comp = new Int32Array(w * h);
  const compSizes = [0];
  const compTouchesBorder = [false];
  let compId = 0;
  for (let i = 0; i < w * h; i++) {
    if (bg[i] || comp[i]) continue;
    compId++;
    let size = 0, touches = false;
    let ch0 = 0, ct0 = 0;
    comp[i] = compId;
    q[ct0++] = i;
    while (ch0 < ct0) {
      const idx = q[ch0++];
      size++;
      const x = idx % w, y = (idx / w) | 0;
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1) touches = true;
      if (x > 0) { const n = idx - 1; if (!bg[n] && !comp[n]) { comp[n] = compId; q[ct0++] = n; } }
      if (x + 1 < w) { const n = idx + 1; if (!bg[n] && !comp[n]) { comp[n] = compId; q[ct0++] = n; } }
      if (y > 0) { const n = idx - w; if (!bg[n] && !comp[n]) { comp[n] = compId; q[ct0++] = n; } }
      if (y + 1 < h) { const n = idx + w; if (!bg[n] && !comp[n]) { comp[n] = compId; q[ct0++] = n; } }
    }
    compSizes.push(size);
    compTouchesBorder.push(touches);
  }

  // Prefer the largest INTERIOR component (not touching the crop border — neighbor corners always touch the border!).
  // Fall back to overall largest only if every component touches the border.
  let bestId = 1, bestSize = 0;
  let bestIntId = 0, bestIntSize = 0;
  for (let id = 1; id <= compId; id++) {
    if (compSizes[id] > bestSize) { bestSize = compSizes[id]; bestId = id; }
    if (!compTouchesBorder[id] && compSizes[id] > bestIntSize) { bestIntSize = compSizes[id]; bestIntId = id; }
  }
  if (bestIntId > 0 && bestIntSize >= bestSize * 0.25) {
    bestId = bestIntId;
    bestSize = bestIntSize;
  }
  const keepComp = new Uint8Array(compId + 1);
  if (bestId <= compId) keepComp[bestId] = 1;
  if (keepSiblings) {
    for (let id = 1; id <= compId; id++) {
      if (id !== bestId && !compTouchesBorder[id] && compSizes[id] >= bestSize * 0.08) keepComp[id] = 1;
    }
  }
  for (let i = 0; i < w * h; i++) {
    if (!bg[i] && !keepComp[comp[i]]) bg[i] = 1;
  }

  // Erode 1-2px of pale white paper-halo / anti-alias fringe around the outer silhouette!
  for (let pass = 0; pass < erodePx; pass++) {
    const mark = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (bg[idx]) continue;
        if (bg[idx - 1] || bg[idx + 1] || bg[idx - w] || bg[idx + w]) {
          const p = idx * 4;
          const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
          const sat = Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]);
          // Strip outer pale/white/grey rim pixels (preserves dark or colourful silhouette edges)
          if (lum > 168 && sat < 45) mark.push(idx);
        }
      }
    }
    for (const idx of mark) bg[idx] = 1;
  }

  // Soft 1px feather on pixels bordering the background to eliminate white fringe
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (bg[idx]) {
        d[p + 3] = 0;
      } else {
        const nearBg = (x > 0 && bg[idx - 1]) || (x + 1 < w && bg[idx + 1]) || (y > 0 && bg[idx - w]) || (y + 1 < h && bg[idx + w]);
        if (nearBg) {
          const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
          if (lum > 195) d[p + 3] = Math.round(Math.max(0, (235 - lum) / 40) * 160);
        }
        if (d[p + 3] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }
  g.putImageData(imgData, 0, 0);

  if (maxX <= minX || maxY <= minY) return c;
  const pad = 4;
  const tx0 = Math.max(0, minX - pad), ty0 = Math.max(0, minY - pad);
  const tw = Math.min(w - tx0, maxX - minX + 1 + pad * 2);
  const th = Math.min(h - ty0, maxY - minY + 1 + pad * 2);

  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  out.getContext('2d').drawImage(c, tx0, ty0, tw, th, 0, 0, tw, th);
  return out;
}

export async function loadCutoutLibrary() {
  const loaded = {};
  await Promise.all(
    Object.entries(SHEETS).map(async ([k, url]) => {
      loaded[k] = await loadImage(url);
    })
  );

  const cache = {};
  function getCanvas(name) {
    if (cache[name]) return cache[name];
    // Derived pure vermilion door leaf cropped from mn_red_door (no empty right gap or stone threshold!)
    if (name === 'mn_red_door_leaf') {
      const base = getCanvas('mn_red_door');
      const sx = Math.round(base.width * 0.17);
      const sy = Math.round(base.height * 0.085);
      const sw = Math.max(8, Math.round(base.width * 0.40));
      const sh = Math.max(8, Math.round(base.height * 0.80));
      const leaf = document.createElement('canvas');
      leaf.width = sw; leaf.height = sh;
      leaf.getContext('2d').drawImage(base, sx, sy, sw, sh, 0, 0, sw, sh);
      cache[name] = leaf;
      return leaf;
    }
    const spec = REGIONS[name];
    if (!spec) throw new Error(`Unknown cutout: ${name}`);
    const [sheetKey, x0, y0, x1, y1] = spec;
    // Gossamer gown & white moon rabbit need a slightly tighter white threshold so cream interiors stay solid
    const tight = name === 'susha_gown' || name === 'moon_rabbit' || name.startsWith('cat_');
    const multi = name === 'seeds' || name === 'caskets' || name === 'white_seeds'
      || name === 'pottery_set' || name === 'lacquer_set' || name === 'grain_sacks' || name === 'fruit_baskets'
      || name === 'st_pottery_pile' || name === 'st_grain_sacks' || name === 'st_cat_nest' || name === 'st_baskets';
    const isSlate = sheetKey === 's14' || sheetKey === 's15' || sheetKey === 's16' || sheetKey === 's17' || sheetKey === 's18';
    const isDark = sheetKey === 's7' || sheetKey === 's12' || sheetKey === 's13';
    const isCream = sheetKey === 's8';
    const isHiRes = sheetKey === 's10' || sheetKey === 's17' || sheetKey === 's18' || name === 'han_gate' || name === 'plate_junxingshi'
      || name === 'mn_main_hall' || name === 'mn_main_gate' || name === 'mn_tower';
    const punchHoles = name === 'market_stall_han' || name === 'han_granary' || name === 'ox_cart' || name === 'horse_carriage' || name === 'groom_horse';
    const cv = extractPieceCanvas(loaded[sheetKey], [x0, y0, x1, y1], {
      whiteThresh: tight ? 232 : 206,
      chromaMax: tight ? 18 : 28,
      keepSiblings: multi,
      darkBg: isDark,
      slateBg: isSlate,
      punchSlateHoles: sheetKey === 's15' || sheetKey === 's16',
      creamBg: isCream,
      erodePx: (tight || isSlate) ? 1 : 2,
      punchWhiteHoles: punchHoles,
      capPx: isHiRes ? 1024 : 512,
    });
    // Punch open the central doorway archway of mn_main_gate all the way up to the lintel!
    if (name === 'mn_main_gate') {
      const ctx = cv.getContext('2d');
      ctx.clearRect(
        Math.round(cv.width * 0.302),
        Math.round(cv.height * 0.235),
        Math.round(cv.width * 0.296),
        Math.round(cv.height * 0.550),
      );
    }
    cache[name] = cv;
    return cv;
  }

  function makeCardFrom(name, paper, { height = 3.2, cross = false, back = 'mirror', flipX = false, rim = 0, thickness = 0.06 } = {}) {
    const cv = getCanvas(name);
    const maxPx = Math.max(cv.width, cv.height) > 512 ? 1024 : 512;
    return imageCard(cv, {
      height, paper, cross, back, flipX, rim, thickness,
      tooth: 0.30, contact: 0.24, maxPx,
    });
  }

  // Shared warm radial glow texture for lit relic lamps (0 extra PointLights -> ultra-fast shaders, zero black screen!)
  const relicGlowCv = document.createElement('canvas');
  relicGlowCv.width = 64; relicGlowCv.height = 64;
  const rg = relicGlowCv.getContext('2d');
  const rgr = rg.createRadialGradient(32, 32, 2, 32, 32, 30);
  rgr.addColorStop(0, 'rgba(255, 232, 150, 0.95)');
  rgr.addColorStop(0.45, 'rgba(255, 170, 56, 0.45)');
  rgr.addColorStop(1, 'rgba(255, 130, 20, 0)');
  rg.fillStyle = rgr; rg.fillRect(0, 0, 64, 64);
  const relicGlowTex = new THREE.CanvasTexture(relicGlowCv);

  // Interactive glowing lamp/boshanlu wrapper around a cutout!
  function makeGlowArtifact(name, paper, { height = 1.6, lit = false, lightColor = '#ffbe55', lightY = 1.0 } = {}) {
    const card = makeCardFrom(name, paper, { height, cross: false, back: 'mirror', rim: 0 });
    const glowMat = new THREE.SpriteMaterial({
      map: relicGlowTex,
      color: lightColor,
      transparent: true,
      opacity: lit ? 0.85 : 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, lightY, 0.35);
    glow.scale.set(2.4, 2.4, 1);
    card.add(glow);
    card.userData.setLit = (on) => {
      glowMat.opacity = on ? 0.85 : 0;
    };
    return card;
  }

  // Build a TRUE 3D folded box building using boxFold + the crisp 1024px cutout facade on the front!
  // Orbiting the camera reveals matching Han paper side gables, lattice windows & tiled/thatched pitched roofs!
  function makeBoxBuilding(name, paper, {
    height = 5.6, depth = 3.2, wallCol = '#d4be96', roofCol = '#4d535c', timberCol = '#5a3822', seed = 100,
  } = {}) {
    const cv = getCanvas(name);
    const aspect = cv.width / Math.max(1, cv.height);
    const w = height * aspect;
    const wallH = height * 0.62;
    const roofH = height * 0.34;

    const g = new THREE.Group();

    // 1. Real 3D folded paper box volume behind the front cutout facade (gives true 3D sides & pitched roof!)
    const box = boxFold({
      w: w * 0.86, d: depth, wallH, roofH, overhang: 0.18, paper, seed,
      print: { pxPerUnit: 18 },
      paints: {
        front: (P) => { P.fill(wallCol); P.felt(0.45); },
        gable: (P) => {
          const { x0, x1, y0, y1 } = P.box;
          const bw = x1 - x0, bh = y1 - y0, cx = (x0 + x1) / 2;
          P.fill(wallCol);
          P.felt(0.45);
          // Han timber framing + warm glowing lattice side window
          P.layer((ctx) => {
            ctx.fillStyle = timberCol;
            ctx.fillRect(x0, y0, bw * 0.08, bh * 0.7);
            ctx.fillRect(x1 - bw * 0.08, y0, bw * 0.08, bh * 0.7);
            ctx.fillRect(x0, y0 + bh * 0.62, bw, bh * 0.06);
          }, timberCol, { depth: 0.35 });
          P.draw((ctx) => {
            const ww = bw * 0.32, wh = bh * 0.24, wy = y0 + bh * 0.36;
            ctx.fillStyle = timberCol;
            ctx.fillRect(cx - ww / 2 - 0.05, wy - wh / 2 - 0.05, ww + 0.1, wh + 0.1);
            ctx.fillStyle = '#ffe094';
            ctx.fillRect(cx - ww / 2, wy - wh / 2, ww, wh);
            ctx.strokeStyle = timberCol; ctx.lineWidth = 0.04;
            ctx.beginPath();
            ctx.moveTo(cx, wy - wh / 2); ctx.lineTo(cx, wy + wh / 2);
            ctx.moveTo(cx - ww / 2, wy); ctx.lineTo(cx + ww / 2, wy);
            ctx.stroke();
          });
          P.glow((gc) => {
            const ww = bw * 0.3, wh = bh * 0.22, wy = y0 + bh * 0.36;
            gc.fillRect(cx - ww / 2, wy - wh / 2, ww, wh);
          });
        },
        roof: (P) => {
          P.fill(roofCol);
          P.felt(0.45);
          P.marks('stripe', { color: P2.shade(roofCol, -0.3), size: 0.12, alpha: 0.55 });
        },
      },
    });
    box.position.z = -0.14;
    g.add(box);

    // 2. Crisp 1024px die-cut front facade mounted flush on the front face
    const facade = makeCardFrom(name, paper, { height, back: 'kraft', rim: 0, thickness: 0.07 });
    facade.position.z = 0.04;
    g.add(facade);

    g.userData.card = { width: w, height };
    g.userData.follow = (p) => { if (box.userData.follow) box.userData.follow(p); };
    g.userData.setGlow = (v) => {
      box.traverse((o) => { if (o.userData?.setGlow) o.userData.setGlow(v); });
    };
    return g;
  }

  // Lightweight single-plane vertical standee factory (anchor bottom-center, width = height * aspect,
  // alphaTest 0.35, transparent = false, depthWrite = true, 1 shared GPU texture & material per key!)
  const standeeMatCache = {};
  function makeStandeePlane(name, { height = 4.5, alphaTest = 0.35, castShadow = true, tint = '#ffffff', haze = 0 } = {}) {
    const cv = getCanvas(name);
    const aspect = cv.width / Math.max(1, cv.height);
    const w = height * aspect;
    const matKey = `${name}_${tint}_${haze}`;
    if (!standeeMatCache[matKey]) {
      if (!standeeMatCache[`_tex_${name}`]) {
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        standeeMatCache[`_tex_${name}`] = tex;
      }
      standeeMatCache[matKey] = new THREE.MeshLambertMaterial({
        map: standeeMatCache[`_tex_${name}`],
        color: tint,
        emissive: haze > 0 ? '#dcd4c0' : '#000000',
        emissiveIntensity: haze > 0 ? haze * 0.42 : 0,
        alphaTest,
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
      });
    }
    const geo = new THREE.PlaneGeometry(w, height);
    geo.translate(0, height / 2, 0); // Anchor strictly at bottom center!
    const mesh = new THREE.Mesh(geo, standeeMatCache[matKey]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData.card = { width: w, height };
    return mesh;
  }

  return { getCanvas, makeCardFrom, makeStandeePlane, makeGlowArtifact, makeBoxBuilding };
}
