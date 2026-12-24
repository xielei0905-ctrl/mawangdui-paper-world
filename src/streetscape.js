// src/streetscape.js
// 《漆上狸猫》汉代里坊长街沿线布置系统（全部采用用户上传的 sheet12 30 件实绘汉代街道素材！）：
//   一、连续带：四区分色花草带打底（高 <= 1.1 不挡文物，留 3.5+ 宽净走道）+ 汉代青绿排水渠 + 里坊矮墙与坊门
//   二、节点物件：夜亮油灯柱（16）+ 木路牌与石碑里程碑（6）+ 风动丝帛旗幡（8）+ 拴马桩/马槽/水井/石碾/器物/3 处猫窝彩蛋
//   三、沿街成排：家宴区环路段 6 连排不同主题汉代市集摊位（茶/食/布/陶/履/果）+ 16 棵对齐行道松柏 + 环路巡逻马车
//   四、街头活气：3 位往返行人 NPC + 8 处惊鸟群
// Every repeated prop clones a single pooled cutout template -> minimal VRAM, 0 extra PointLights!
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';

const { rng } = P2;

export function buildStreetscape({
  root,
  paper,
  cutouts,
  audio,
  placePopup,
  lanternHaloMat,
  protectedSpots,
  updaters,
  bridgeImgs = {},
  bridgeStoneTex = null,
  groundYAt,
  onCatNest,
}) {
  const sr = rng(202612);

  // Strict clearance check: never cover water, bridges, or any key museum relic / NPC!
  const isClearSpot = (x, z, relicPad = 0) => {
    // Lotus pond
    if (((x + 30) / 7.8) ** 2 + ((z - 14) / 4.8) ** 2 < 1.0) return false;
    // Xiang river arc (generous 5.2u shore clearance so cypress trees & land grass NEVER enter the river!)
    const dx = 38 - x, dz = 32 - z;
    if (dx > -4 && dz > -4 && Math.abs(Math.hypot(dx, dz) - 26) < 5.2) return false;
    // River & branch bridges (pontoon W, pontoon N, wood_beam E)
    if (Math.hypot(x - 13.4, z - 24.0) < 8.2) return false;
    if (Math.hypot(x - 28.0, z - 8.0) < 8.2) return false;
    if (Math.hypot(x - 45.2, z - 7.0) < 7.8) return false;
    if (relicPad > 0) {
      for (const s of protectedSpots) {
        if (Math.hypot(x - s.x, z - s.z) < Math.max(2.4, relicPad)) return false;
      }
    }
    return true;
  };

  // Pooled cutout factory (1 GPU texture per asset key, cloned cleanly everywhere!)
  const poolCache = {};
  const cloneCutout = (name, height, { flipX = false } = {}) => {
    const k = `${name}_${height}_${flipX ? 1 : 0}`;
    if (!poolCache[k]) {
      poolCache[k] = cutouts.makeCardFrom(name, paper, { height, back: 'mirror', flipX, rim: 0 });
    }
    return poolCache[k].clone();
  };

  // =========================================================================
  // 一、连续带（四区分色路缘花草带打底 + 汉代青绿排水渠 + 里坊矮墙与坊门）
  // =========================================================================

  // 1. 路缘花草带（沿十字大道 + 环路两侧，使用 20 种草丛野花素材混种，单项立牌朝相机 + 随风轻摆，不加碰撞！）
  const zoneKeyFor = (x, z) => (x < 0 && z < 0 ? 'kitchen' : x >= 0 && z < 0 ? 'hall' : x < 0 && z >= 0 ? 'courtyard' : 'heaven');
  const vergePalette = {
    kitchen:   ['gr_dry_grass', 'gr_mugwort', 'gr_foxtail', 'st_grass_tuft', 'gr_yellow_wildflowers', 'gr_ground_grass'],
    hall:      ['gr_red_wildflowers', 'gr_white_wildflowers', 'gr_orchid_grass', 'st_red_flowers', 'st_white_flowers', 'gr_yellow_wildflowers'],
    courtyard: ['gr_green_grass', 'gr_fern', 'gr_dandelion', 'gr_blue_wildflowers', 'gr_ground_grass', 'gr_orchid_grass'],
    heaven:    ['gr_reed', 'gr_calamus', 'gr_purple_wildflowers', 'st_reeds', 'gr_blue_wildflowers', 'gr_white_wildflowers'],
  };
  const vergeBasePool = {};
  const vergeSwayList = [];
  let lastVergeKey = '';
  const placeVerge = (x, z) => {
    if (!isClearSpot(x, z, 2.2)) return;
    if (Math.hypot(x, z) < 7.8) return;
    const list = vergePalette[zoneKeyFor(x, z)];
    const cands = list.filter((k) => k !== lastVergeKey);
    const key = cands[Math.floor(sr() * cands.length)] || list[0];
    lastVergeKey = key;
    if (!vergeBasePool[key]) {
      const bh = key === 'gr_ground_grass' ? 0.62 : (key === 'gr_reed' || key === 'gr_calamus' || key === 'st_reeds' ? 1.22 : 1.02);
      vergeBasePool[key] = cutouts.makeStandeePlane(key, { height: bh, alphaTest: 0.35, castShadow: false });
    }
    const mesh = vergeBasePool[key].clone();
    const sc = 0.72 + sr() * 0.56;
    const flip = sr() < 0.5;
    mesh.scale.set(flip ? -sc : sc, sc, 1);
    const bb = new THREE.Group();
    bb.position.set(x, 0.025, z);
    bb.add(mesh);
    root.add(bb);
    vergeSwayList.push({ bb, mesh, ph: sr() * Math.PI * 2, spd: 1.5 + sr() * 1.1, amp: 0.045 + sr() * 0.05 });
  };

  // Cross Avenues: both sides at ±4.4 (clear walkway = 8.8 - 1.2 > 7.0u, well above 3.5u!)
  for (let t = -52; t <= 52; t += 2.8) {
    if (Math.abs(t) < 7.8 || Math.abs(Math.abs(t) - 28) < 4.5) continue;
    placeVerge(t, -4.4);
    placeVerge(t,  4.4);
  }
  for (let t = -46; t <= 46; t += 2.8) {
    if (Math.abs(t) < 7.8 || Math.abs(Math.abs(t) - 23) < 4.5) continue;
    placeVerge(-4.4, t);
    placeVerge( 4.4, t);
  }
  // Ring Road outer/inner verge accents (keeping 3.5+ clear stone road!)
  for (let t = -22; t <= 22; t += 3.5) {
    if (Math.abs(t) < 5.5) continue;
    placeVerge(t, -26.8);
    placeVerge(t,  27.8);
  }
  for (let t = -18; t <= 18; t += 3.5) {
    if (Math.abs(t) < 5.5) continue;
    placeVerge(-32.2, t);
    placeVerge( 32.2, t);
  }

  // 2. 汉代夯土暗青浅水排水渠（去掉白色虚线，渠宽收窄至约一半 ~0.36u，不规则夯土沟沿 + 暗青流动反光浅水
  //    + 沿边小石块与芦苇菖蒲 + 路口/门前断开架小石板桥，全程不加碰撞、狸猫可自由跨过！）
  const ditchBankCv = document.createElement('canvas');
  ditchBankCv.width = 256; ditchBankCv.height = 64;
  const dbg = ditchBankCv.getContext('2d');
  dbg.clearRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x++) {
    const u = (x / 256) * Math.PI * 2;
    const topOuter = 6 + Math.sin(u * 2) * 2.8 + Math.sin(u * 5 + 1.1) * 1.6;
    const botOuter = 58 + Math.cos(u * 2 + 0.7) * 2.8 + Math.sin(u * 4 + 2.3) * 1.6;
    const topWater = topOuter + 10.5 + Math.sin(u * 3 + 0.6) * 1.7;
    const botWater = botOuter - 10.5 + Math.cos(u * 3 + 1.9) * 1.7;
    // Irregular rammed-earth (夯土色) sloping ditch banks
    const earthGrad = dbg.createLinearGradient(0, topOuter, 0, botOuter);
    earthGrad.addColorStop(0.00, 'rgba(182, 152, 108, 0.85)');
    earthGrad.addColorStop(0.18, 'rgba(148, 118, 78, 0.96)');
    earthGrad.addColorStop(0.28, 'rgba(84, 68, 48, 0.98)');
    earthGrad.addColorStop(0.50, 'rgba(34, 62, 64, 0.96)');
    earthGrad.addColorStop(0.72, 'rgba(84, 68, 48, 0.98)');
    earthGrad.addColorStop(0.82, 'rgba(148, 118, 78, 0.96)');
    earthGrad.addColorStop(1.00, 'rgba(182, 152, 108, 0.85)');
    dbg.fillStyle = earthGrad;
    dbg.fillRect(x, topOuter, 1.5, Math.max(4, botOuter - topOuter));
    // Dark muted teal shallow water bed inside the earthen groove
    const bedGrad = dbg.createLinearGradient(0, topWater, 0, botWater);
    bedGrad.addColorStop(0.0, '#223c3e');
    bedGrad.addColorStop(0.45, '#2e5456');
    bedGrad.addColorStop(1.0, '#1e3638');
    dbg.fillStyle = bedGrad;
    dbg.fillRect(x, topWater, 1.5, Math.max(4, botWater - topWater));
  }
  // Organic earth grain speckles on the rammed-earth banks (zero straight stripes!)
  for (let i = 0; i < 160; i++) {
    const sx = sr() * 256;
    const isTop = i % 2 === 0;
    const sy = isTop ? (7 + sr() * 11) : (46 + sr() * 11);
    dbg.fillStyle = i % 3 === 0 ? 'rgba(92, 70, 44, 0.45)' : 'rgba(212, 188, 146, 0.42)';
    dbg.fillRect(sx, sy, 2 + sr() * 3, 1.5 + sr() * 2);
  }
  const ditchBankTex = new THREE.CanvasTexture(ditchBankCv);
  ditchBankTex.colorSpace = THREE.SRGBColorSpace;
  ditchBankTex.wrapS = THREE.RepeatWrapping;
  ditchBankTex.wrapT = THREE.ClampToEdgeWrapping;
  const ditchBankMat = new THREE.MeshLambertMaterial({
    map: ditchBankTex, transparent: true, opacity: 0.94, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });

  // Subtle flowing water reflection overlay (soft dappled organic glints — NO white dashes!)
  const ditchWaterCv = document.createElement('canvas');
  ditchWaterCv.width = 256; ditchWaterCv.height = 32;
  const dwg = ditchWaterCv.getContext('2d');
  dwg.clearRect(0, 0, 256, 32);
  for (let i = 0; i < 28; i++) {
    const rx = sr() * 240, ry = 5 + sr() * 22;
    const rw = 8 + sr() * 18, rh = 2.0 + sr() * 3.2;
    const gr = dwg.createRadialGradient(rx + rw * 0.5, ry, 0.5, rx + rw * 0.5, ry, rw * 0.55);
    gr.addColorStop(0, i % 3 === 0 ? 'rgba(202, 224, 214, 0.34)' : 'rgba(132, 174, 168, 0.24)');
    gr.addColorStop(1, 'rgba(64, 108, 108, 0)');
    dwg.fillStyle = gr;
    dwg.beginPath();
    dwg.ellipse(rx + rw * 0.5, ry, rw * 0.55, rh, 0, 0, Math.PI * 2);
    dwg.fill();
  }
  const ditchWaterTex = new THREE.CanvasTexture(ditchWaterCv);
  ditchWaterTex.colorSpace = THREE.SRGBColorSpace;
  ditchWaterTex.wrapS = THREE.RepeatWrapping;
  ditchWaterTex.wrapT = THREE.ClampToEdgeWrapping;
  const ditchWaterMat = new THREE.MeshBasicMaterial({
    map: ditchWaterTex, transparent: true, opacity: 0.72, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  // Shared pebble & stone-slab footbridge assets (0 collision so cats walk freely across!)
  const pebbleGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const pebbleMats = [
    new THREE.MeshLambertMaterial({ color: '#8f8678' }),
    new THREE.MeshLambertMaterial({ color: '#787166' }),
    new THREE.MeshLambertMaterial({ color: '#a39680' }),
  ];
  const slabBridgeMat = bridgeStoneTex
    ? new THREE.MeshLambertMaterial({ color: '#ffffff', map: bridgeStoneTex })
    : new THREE.MeshLambertMaterial({ color: '#b4aa9a' });
  let stonePierSideMat = null;
  let stonePierAspect = 4.627;
  if (bridgeImgs?.stone_pier_bridge && bridgeImgs.stone_pier_bridge.naturalWidth > 0) {
    const spImg = bridgeImgs.stone_pier_bridge;
    stonePierAspect = spImg.naturalWidth / spImg.naturalHeight;
    const spTex = new THREE.Texture(spImg);
    spTex.colorSpace = THREE.SRGBColorSpace;
    spTex.anisotropy = 4;
    spTex.needsUpdate = true;
    stonePierSideMat = new THREE.MeshLambertMaterial({
      map: spTex, alphaTest: 0.35, transparent: false, depthWrite: true, side: THREE.DoubleSide,
    });
  }
  const ditchPlantKeys = ['gr_reed', 'gr_calamus', 'gr_green_grass'];
  const ditchPlantPool = {};
  const addDitchPlant = (px, pz) => {
    const key = ditchPlantKeys[Math.floor(sr() * ditchPlantKeys.length)];
    if (!ditchPlantPool[key]) {
      const bh = key === 'gr_green_grass' ? 0.62 : 0.88;
      ditchPlantPool[key] = cutouts.makeStandeePlane(key, { height: bh, alphaTest: 0.35, castShadow: false });
    }
    const mesh = ditchPlantPool[key].clone();
    const sc = 0.72 + sr() * 0.42;
    mesh.scale.set(sr() < 0.5 ? -sc : sc, sc, 1);
    const bb = new THREE.Group();
    bb.position.set(px, 0.025, pz);
    bb.add(mesh);
    root.add(bb);
    vergeSwayList.push({ bb, mesh, ph: sr() * Math.PI * 2, spd: 1.5 + sr() * 1.0, amp: 0.05 + sr() * 0.04 });
  };

  // Han Stone-Pier Slab Bridge (stone_pier_bridge 石墩石板桥): dual side-profile cutouts + carved stone slab top!
  const addStoneSlabBridge = (bx, bz, horizontal) => {
    if (!isClearSpot(bx, bz, 0)) return;
    const grp = new THREE.Group();
    const span = 1.55, width = 1.15;
    const panelH = span / stonePierAspect;
    if (stonePierSideMat) {
      const sGeo = new THREE.PlaneGeometry(span, panelH);
      for (const sz of [-width * 0.5, width * 0.5]) {
        const p = new THREE.Mesh(sGeo, stonePierSideMat);
        // Piers plunge beneath ditch bed while flat stone slabs sit flush at y=0.09!
        p.position.set(0, -0.24 + panelH * 0.5, sz);
        p.castShadow = p.receiveShadow = true;
        grp.add(p);
      }
    }
    // Weathered Han dressed stone slab top connecting the two side-profile cutouts
    const slab = new THREE.Mesh(new THREE.BoxGeometry(span * 0.92, 0.06, width - 0.04), slabBridgeMat);
    slab.position.y = 0.068;
    slab.receiveShadow = true;
    slab.castShadow = true;
    grp.add(slab);
    grp.position.set(bx, 0.005, bz);
    // Span PERPENDICULAR across the ditch (E-W ditch -> N-S bridge; N-S ditch -> E-W bridge!)
    if (horizontal) grp.rotation.y = Math.PI / 2;
    root.add(grp);
  };

  const addCanalStrip = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 1.2) return;
    // Never lay roadside ditch over the Xiang River or Lotus Pond!
    if (!isClearSpot((x0 + x1) / 2, (z0 + z1) / 2, 0)) return;
    const ang = -Math.atan2(z1 - z0, x1 - x0);
    const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    const nx = -uz, nz = ux; // perpendicular vector across ditch
    const repX = Math.max(1, len / 6.0);

    // 1. Irregular rammed-earth ditch + dark teal bed (total ~0.52u including earthen rim; water ~0.34u, half of old 0.78u!)
    const bankGeo = new THREE.PlaneGeometry(len, 0.52);
    bankGeo.rotateX(-Math.PI / 2);
    const uvB = bankGeo.attributes.uv;
    for (let i = 0; i < uvB.count; i++) uvB.setX(i, uvB.getX(i) * repX);
    const bankMesh = new THREE.Mesh(bankGeo, ditchBankMat);
    bankMesh.position.set((x0 + x1) / 2, 0.022, (z0 + z1) / 2);
    bankMesh.rotation.y = ang;
    bankMesh.receiveShadow = true;
    root.add(bankMesh);

    // 2. Softly flowing dappled water sheen inside the channel (~0.30u wide!)
    const waterGeo = new THREE.PlaneGeometry(len, 0.30);
    waterGeo.rotateX(-Math.PI / 2);
    const uvW = waterGeo.attributes.uv;
    for (let i = 0; i < uvW.count; i++) uvW.setX(i, uvW.getX(i) * repX);
    const waterMesh = new THREE.Mesh(waterGeo, ditchWaterMat);
    waterMesh.position.set((x0 + x1) / 2, 0.028, (z0 + z1) / 2);
    waterMesh.rotation.y = ang;
    root.add(waterMesh);

    // 3. Irregular bankside pebbles + occasional reeds/calamus (never ruler-straight, 0 collision!)
    const steps = Math.max(1, Math.floor(len / 3.8));
    for (let s = 0; s < steps; s++) {
      const dist = 1.4 + s * (len / steps) + (sr() - 0.5) * 1.1;
      if (dist < 0.9 || dist > len - 0.9) continue;
      const side = (s % 2 === 0 ? 1 : -1) * (0.24 + sr() * 0.14);
      const px = x0 + ux * dist + nx * side;
      const pz = z0 + uz * dist + nz * side;
      if (!isClearSpot(px, pz, 1.4)) continue;
      // Small pebble cluster on bank
      const pCount = 1 + (s % 2);
      for (let k = 0; k < pCount; k++) {
        const st = new THREE.Mesh(pebbleGeo, pebbleMats[(s + k) % pebbleMats.length]);
        const sc = 0.75 + sr() * 0.65;
        st.scale.set(sc * 1.35, sc * 0.45, sc * 0.95);
        st.position.set(px + (sr() - 0.5) * 0.24, 0.045, pz + (sr() - 0.5) * 0.24);
        st.rotation.y = sr() * Math.PI;
        root.add(st);
      }
      // Reeds or calamus every other cluster
      if (s % 2 === 0) addDitchPlant(px + nx * (side > 0 ? 0.10 : -0.10), pz + nz * (side > 0 ? 0.10 : -0.10));
    }
  };

  // Segmented ditches cleanly disconnected at crossroads, ring junctions, market stalls & gate approaches!
  for (const sz of [-3.72, 3.72]) {
    addCanalStrip(-54, sz, -34.0, sz);
    addCanalStrip(-22.5, sz, -15.8, sz);
    addCanalStrip(-13.8, sz, -8.8, sz);
    addCanalStrip(8.8, sz, 14.5, sz);
    addCanalStrip(16.8, sz, 22.5, sz);
    addCanalStrip(35.0, sz, 41.8, sz);
    addCanalStrip(44.2, sz, 54.0, sz);
    // Stone slab footbridges spanning across key roadside openings & market approaches
    addStoneSlabBridge(-14.8, sz, true);
    addStoneSlabBridge(15.65, sz, true);
    addStoneSlabBridge(43.0, sz, true);
  }
  for (const sx of [-3.72, 3.72]) {
    addCanalStrip(sx, -48.0, sx, -29.0);
    addCanalStrip(sx, -17.5, sx, -13.2);
    addCanalStrip(sx, -11.2, sx, -8.8);
    addCanalStrip(sx, 8.8, sx, 12.2);
    addCanalStrip(sx, 14.2, sx, 17.8);
    addCanalStrip(sx, 29.5, sx, 48.0);
    // Stone slab footbridges spanning across the N/S ditches
    addStoneSlabBridge(sx, -12.2, false);
    addStoneSlabBridge(sx, 13.2, false);
  }
  updaters.push((_t, dt) => { ditchWaterTex.offset.x -= dt * 0.22; });

  // 3. 里坊夯土压瓦矮墙（使用真夯土矮墙 mn_wall_straight，不用 wall_house！）+ 里坊坊门（st_lifang_gate）
  const wardWallCoords = [
    [-21, -27.5, false], [-14, -27.5, false], [-36, -27.5, false],
    [-21,  28.5, false], [-14,  28.5, false], [-36,  28.5, false],
    [-42,  28.5, false],
    [-33.2, -16, false], [-33.2,  -9, false], [-33.2,   9, false], [-33.2,  16, false],
    [-33.2,  34, false],
    // Lifang Ward Gates at key openings (NE Mansion has its own enclosed courtyard walls!)
    [-17.5, -27.5, true], [-17.5, 28.5, true], [-33.2, -12.5, true],
  ];
  for (const [wx, wz, isGate] of wardWallCoords) {
    if (!isClearSpot(wx, wz, 2.2)) continue;
    const obj = cloneCutout(isGate ? 'st_lifang_gate' : 'mn_wall_straight', isGate ? 2.85 : 1.55);
    placePopup(obj, wx, wz, { size: 0.45, radius: 12.5, shadowW: isGate ? 1.2 : 0.9, collideR: isGate ? 0.9 : 0.85 });
  }

  // =========================================================================
  // 二、节点物件（灯柱 16 + 木路牌/石碑里程碑 6 + 风动旗幡 8 + 拴马桩/水井/石碾/器物/猫窝）
  // =========================================================================

  // 4. 汉代油灯柱（16 根，实绘 st_lamp_post + 夜晚自动亮起的暖金灯盏光晕！）
  const makeStreetLamp = () => {
    const g = new THREE.Group();
    const card = cloneCutout('st_lamp_post', 2.65);
    g.add(card);
    if (lanternHaloMat) {
      const halo = new THREE.Sprite(lanternHaloMat);
      halo.position.set(0.32, 2.08, 0.16);
      halo.scale.set(1.75, 1.75, 1);
      g.add(halo);
    }
    return g;
  };
  const lampPostCoords = [
    [-16, -4.9], [16, -4.9], [-16, 4.9], [16, 4.9],
    [-4.9, -14], [4.9, -14], [-4.9, 14], [4.9, 14],
    [-25, -20.5], [25, -20.5], [-25, 21.5], [25, 21.5],
    [-31.2, -2], [31.2, -2], [-2, -26.2], [-2, 27.2],
  ];
  for (const [lx, lz] of lampPostCoords) {
    if (!isClearSpot(lx, lz, 2.0)) continue;
    placePopup(makeStreetLamp(), lx, lz, { size: 0.45, radius: 12.5, shadowW: 0.65, collideR: 0.4 });
  }

  // 5. 木质方向路牌（st_road_sign）+ 石刻里程碑（st_milestone）共 6 座
  for (const [mx, mz, key, h] of [
    [-7.8, -5.2, 'st_road_sign', 1.85],
    [ 7.8, -5.2, 'st_road_sign', 1.85],
    [-7.8,  5.2, 'st_milestone', 1.75],
    [ 7.8,  5.2, 'st_milestone', 1.75],
    [-24.2, -5.2, 'st_road_sign', 1.80],
    [ 24.2, -5.2, 'st_milestone', 1.75],
  ]) {
    if (!isClearSpot(mx, mz, 2.0)) continue;
    placePopup(cloneCutout(key, h), mx, mz, { size: 0.42, radius: 11.5, shadowW: 0.65, collideR: 0.45 });
  }

  // 6. 风动无字旗幡（8 面实绘 st_banner，沿大道两侧成对迎风摆动！）
  const flagCoords = [
    [-11, -5.0], [-11, 5.0], [11, -5.0], [11, 5.0],
    [-5.0, -10], [5.0, -10], [-5.0, 10], [5.0, 10],
  ];
  flagCoords.forEach(([fx, fz], idx) => {
    if (!isClearSpot(fx, fz, 2.0)) return;
    const fl = cloneCutout('st_banner', 3.05, { flipX: idx % 2 === 1 });
    const entry = placePopup(fl, fx, fz, { size: 0.5, radius: 12.0, shadowW: 0.6, collideR: 0.35 });
    updaters.push((t) => {
      entry.hinge.sway = Math.sin(t * 2.4 + idx * 1.1) * 0.085;
      fl.rotation.z = Math.sin(t * 3.1 + idx * 0.9) * 0.065;
    });
  });

  // 7. 特色节点物件（拴马桩+马槽+系绳桩、青石水井+石碾、陶罐堆/粮袋/柴堆/竹筐、3 处猫窝彩蛋！）
  for (const [key, nx, nz, h, cr] of [
    ['st_hitching_post', -18.5, -10.5, 1.45, 0.45],
    ['st_manger',        -17.0, -10.5, 0.95, 0.55],
    ['st_hitching_post',  18.5, -31.5, 1.45, 0.45],
    ['st_manger',         20.0, -31.5, 0.95, 0.55],
    ['st_rope_post',       9.2,  13.0, 1.30, 0.40],
    ['st_rope_post',      38.5,  12.0, 1.30, 0.40],
    ['st_well',           -9.5,   9.5, 1.95, 0.85],
    ['st_millstone',      -7.6,  10.2, 1.15, 0.70],
    ['st_well',          -33.5,   6.5, 1.95, 0.85],
    ['st_firewood',      -21.0,  -5.9, 0.95, 0.55],
    ['st_grain_sacks',   -13.0,  -5.9, 1.20, 0.60],
    ['st_pottery_pile',  -33.0,  -5.9, 1.15, 0.60],
    ['st_baskets',        19.0,  -5.9, 1.05, 0.55],
    ['st_baskets',       -13.5,   5.9, 1.05, 0.55],
  ]) {
    if (!isClearSpot(nx, nz, 2.2)) continue;
    placePopup(cloneCutout(key, h), nx, nz, { size: 0.38, radius: 11.5, shadowW: 0.8, collideR: cr });
  }

  // 3 处路边猫窝彩蛋点（实绘 st_cat_nest 草编猫窝 + 小陶碗，狸猫经过弹出彩蛋提示！）
  const catNests = [
    { x: -18, z: -5.1, triggered: false, msg: '🐱 发现灶房路边草编猫窝！小狸凑近陶碗嗅了嗅香甜瓜子～' },
    { x:  18, z:  5.1, triggered: false, msg: '🐱 发现湘水畔小猫窝！陶碗里还留着两条小鱼干呢～' },
    { x: -5.1, z: 18,  triggered: false, msg: '🐱 发现游园竹下猫窝！五只小狸一起喵喵打招呼～' },
  ];
  for (const cn of catNests) {
    placePopup(cloneCutout('st_cat_nest', 0.85), cn.x, cn.z, { size: 0.28, radius: 10.5, shadowW: 0.65, collideR: 0 });
  }

  // =========================================================================
  // 三、沿街成排（家宴环路段 6 连排不同主题市集摊位 + 16 棵对齐行道松柏 + 环路巡逻马车）
  // =========================================================================

  // 8. 家宴区南侧外街 5 连排汉代市集摊位（已剔除红果像番茄的 fruit_stall！留足 3.5+ 宽走道！）
  const marketRowCoords = [
    ['st_tea_stall',     10.5, -7.2],
    ['st_food_stall',    16.0, -7.2],
    ['st_cloth_stall',   38.0, -7.2],
    ['st_pottery_stall', 43.5, -7.2],
    ['st_shoe_stall',    49.0, -7.2],
  ];
  for (const [stallKey, sx, sz] of marketRowCoords) {
    if (!isClearSpot(sx, sz, 2.0)) continue;
    placePopup(cloneCutout(stallKey, 3.65), sx, sz, { size: 0.65, radius: 13.0, shadowW: 1.55, collideR: 1.35 });
  }

  // 9. 十字大道两侧对齐行道树（16 棵，按四区混种实绘树种，单片立牌绕竖轴朝相机，alphaTest 0.35，同种不连排！）
  const avenuePineCoords = [
    [-16, -7.2], [-24, -7.2], [16, -7.2], [24, -7.2],
    [-16,  7.2], [-24,  7.2], [16,  7.2], [24,  7.2],
    [-7.2, -16], [7.2, -16], [-7.2, 16], [7.2, 16],
    [-38, -7.2], [38, -7.2], [-38, 7.2], [38, 7.2],
  ];
  const avenuePools = {
    kitchen:   ['tr_mulberry', 'tr_jujube', 'tr_persimmon', 'st_pine_tree'],
    hall:      ['tr_peach', 'tr_apricot', 'st_pine_tree', 'st_cypress_tree'],
    courtyard: ['tr_willow', 'tr_locust', 'tr_wutong', 'st_bamboo_clump'],
    heaven:    ['tr_maple', 'tr_elm', 'mn_old_pine', 'st_cypress_tree'],
  };
  const avenueBillboards = [];
  avenuePineCoords.forEach(([tx, tz], idx) => {
    if (!isClearSpot(tx, tz, 2.4)) return;
    const zPool = avenuePools[zoneKeyFor(tx, tz)];
    const tKey = zPool[idx % zPool.length];
    const sc = 0.84 + sr() * 0.24; // gentle 0.84-1.08 along avenue so sightlines & signs stay clear!
    const h = (tKey === 'st_bamboo_clump' ? 4.4 : 4.9) * sc;
    const mesh = cutouts.makeStandeePlane(tKey, { height: h, alphaTest: 0.35 });
    if (idx % 2 === 1) mesh.scale.x = -1;
    const bb = new THREE.Group();
    bb.add(mesh);
    avenueBillboards.push(bb);
    placePopup(bb, tx, tz, { size: 0.55, radius: 12.0, shadowW: Math.max(1.0, (mesh.userData.card.width || 3.2) * 0.46), collideR: 0.65 });
  });

  // 10. 沿环路慢速巡逻的汉代马车（顺时针巡游，碰到狸猫礼让停车！）
  const patrolCarriage = cutouts.makeCardFrom('horse_carriage', paper, { height: 3.6, back: 'mirror', rim: 0 });
  patrolCarriage.position.set(-28, 0.04, -22);
  root.add(patrolCarriage);
  const ringWaypoints = [[-28, -22], [28, -22], [28, 22], [-28, 22]];
  let carSeg = 0, carU = 0;

  // =========================================================================
  // 四、街头活气（3 位沿大道/灶房-市集往返行走的 NPC 行人 + 接触阴影 + 闲话气泡 + 8 处惊起飞鸟群）
  // =========================================================================
  const walkerShadowGeo = new THREE.CircleGeometry(0.68, 16);
  walkerShadowGeo.rotateX(-Math.PI / 2);
  const walkerShadowMat = new THREE.MeshBasicMaterial({ color: '#2b1b0e', transparent: true, opacity: 0.24, depthWrite: false });

  const makeWalker = ({ key, name, height, waypoints, spd, pauseSec, lines }) => {
    const grp = new THREE.Group();
    const pivot = new THREE.Group();
    const card = cutouts.makeCardFrom(key, paper, { height, back: 'mirror', rim: 0 });
    pivot.add(card);
    grp.add(pivot);
    const sh = new THREE.Mesh(walkerShadowGeo, walkerShadowMat);
    sh.position.y = 0.025;
    sh.scale.set(1.0, 1, 0.65);
    grp.add(sh);
    const x = waypoints[0][0], z = waypoints[0][1];
    grp.position.set(x, 0.03, z);
    root.add(grp);
    return {
      name, grp, pivot, card, waypoints, spd, pauseSec, lines,
      seg: 0, x, z, pause: 0, walkPhase: Math.random() * 6,
      r: 4.5,
      getPos: () => ({ x: grp.position.x, z: grp.position.z }),
      isVisible: () => grp.visible,
    };
  };

  const walkers = [
    makeWalker({
      key: 'peddler_yoke', name: '挑担小贩', height: 3.06,
      waypoints: [[-26, 2.2], [26, 2.2]], spd: 2.05, pauseSec: 2.2,
      lines: [
        '“新鲜夏令甜瓜、干枣、陶耳杯！君幸食今日有甜瓜！”',
        '“十字大道刚铺好青石板，挑着担子走起来稳当多啦。”',
        '“食摊蒸笼热气腾腾的，赶集歇脚来一碗粟米羹吧！”',
        '“听说轪侯府今晚摆家宴，好些漆器都是从东市订的呢。”',
      ],
    }),
    makeWalker({
      key: 'lady_basket', name: '提篮女子', height: 3.06,
      waypoints: [[-22, -10.5], [-2.2, -10.5], [-2.2, -2.5], [16.5, -2.5], [-2.2, -2.5], [-2.2, -10.5]],
      spd: 1.9, pauseSec: 2.6,
      lines: [
        '“刚从灶房陶仓房领了新粟米，这就提篮去东市换些香料。”',
        '“君幸食，今日灶房切了好多甜瓜，小狸可别贪嘴偷吃！”',
        '“灶房烟囱炊烟袅袅的，蒸笼里的粟饭快熟透啦。”',
        '“路过市集听着人声鼎沸，心里真欢喜！”',
      ],
    }),
    makeWalker({
      key: 'elder_cloth', name: '抱布老者', height: 3.06,
      waypoints: [[-28, -14], [-28, 18]], spd: 1.65, pauseSec: 2.5,
      lines: [
        '“这匹新织的素纱襌衣轻得像云，叠起来还不到一掌大！”',
        '“游园里竹影婆娑、鸟鸣清脆，最适合午后散步啦。”',
        '“马王堆织锦纹样繁复精巧，一寸锦要织上好几天呢。”',
        '“小狸带着四只小伙伴逛长街，好不威风呀！”',
      ],
    }),
  ];

  const birdGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
  birdGeo.rotateX(Math.PI / 2);
  const birdMat = new THREE.MeshLambertMaterial({ color: '#f7eedc' });
  const birds = [];
  for (const [bx, bz] of [
    [-16, -7.2], [16, -7.2], [-16, 7.2], [16, 7.2],
    [-7.2, -16], [7.2, -16], [-7.2, 16], [7.2, 16],
  ]) {
    const grp = new THREE.Group();
    for (let k = 0; k < 2; k++) {
      const b = new THREE.Mesh(birdGeo, birdMat);
      b.position.set(k * 0.42 - 0.2, 3.6 + k * 0.25, k * 0.2);
      grp.add(b);
    }
    grp.position.set(bx, 0, bz);
    root.add(grp);
    birds.push({ grp, bx, bz, fly: 0, ph: bx * 0.3 + bz * 0.2 });
  }

  function updateStreetscape(t, dt, heroX, heroZ, camYawRad = 0) {
    // Keep all avenue tree standees & roadside grass rotating ONLY around vertical Y axis + gentle grass breeze sway!
    for (const bb of avenueBillboards) bb.rotation.y = camYawRad;
    for (const vg of vergeSwayList) {
      vg.bb.rotation.y = camYawRad;
      vg.mesh.rotation.z = Math.sin(t * vg.spd + vg.ph) * vg.amp;
    }
    // Patrol carriage along ring road (stops politely if hero cat is within 4.2u!)
    const a = ringWaypoints[carSeg];
    const b = ringWaypoints[(carSeg + 1) % 4];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cx = a[0] + (b[0] - a[0]) * carU;
    const cz = a[1] + (b[1] - a[1]) * carU;
    if (Math.hypot(heroX - cx, heroZ - cz) > 4.2) {
      carU += (3.2 * dt) / segLen;
      if (carU >= 1) { carU -= 1; carSeg = (carSeg + 1) % 4; }
    }
    const nx = a[0] + (b[0] - a[0]) * carU;
    const nz = a[1] + (b[1] - a[1]) * carU;
    const carBaseY = groundYAt ? groundYAt(nx, nz) : 0.04;
    patrolCarriage.position.set(nx, carBaseY + Math.abs(Math.sin(t * 7)) * 0.05, nz);
    if (Math.abs(b[0] - a[0]) > 1) patrolCarriage.scale.x = b[0] > a[0] ? -1 : 1;

    // 3 Living Walking NPCs (Y-axis camera facing, smooth walk bob, polite yield near hero!)
    for (const w of walkers) {
      w.grp.rotation.y = camYawRad;
      const distHero = Math.hypot(heroX - w.x, heroZ - w.z);
      if (w.pause > 0) {
        w.pause = Math.max(0, w.pause - dt);
        w.pivot.position.y *= 0.82;
        w.pivot.rotation.z *= 0.82;
        continue;
      }
      if (distHero < 1.45) {
        w.pivot.position.y *= 0.82;
        continue;
      }
      const nxtIdx = (w.seg + 1) % w.waypoints.length;
      const [tx, tz] = w.waypoints[nxtIdx];
      const dx = tx - w.x, dz = tz - w.z;
      const d = Math.hypot(dx, dz);
      const step = w.spd * dt;
      if (d <= step + 0.05) {
        w.x = tx; w.z = tz;
        w.seg = nxtIdx;
        w.pause = w.pauseSec;
      } else {
        w.x += (dx / d) * step;
        w.z += (dz / d) * step;
        w.walkPhase += step * 3.4;
        w.pivot.position.y = Math.abs(Math.sin(w.walkPhase)) * 0.09;
        w.pivot.rotation.z = Math.sin(w.walkPhase) * 0.035;
        if (Math.abs(dx) > 0.25) w.card.scale.x = dx > 0 ? -1 : 1;
      }
      const wBaseY = groundYAt ? groundYAt(w.x, w.z) : 0.03;
      w.grp.position.set(w.x, wBaseY, w.z);
    }

    // Startled birds perching near avenue trees
    for (const bd of birds) {
      const d = Math.hypot(heroX - bd.bx, heroZ - bd.bz);
      const wantFly = d < 6.0 ? 1 : 0;
      bd.fly += (wantFly - bd.fly) * Math.min(1, dt * 2.2);
      bd.grp.position.set(
        bd.bx + Math.sin(t * 2.4 + bd.ph) * bd.fly * 3.8,
        bd.fly * 6.5 + Math.sin(t * 9 + bd.ph) * bd.fly * 0.35,
        bd.bz + Math.cos(t * 2.1 + bd.ph) * bd.fly * 3.2
      );
      bd.grp.rotation.y = t * 2.0 * bd.fly;
    }

    // 3 Cat-Nest Easter Eggs
    for (const cn of catNests) {
      const d = Math.hypot(heroX - cn.x, heroZ - cn.z);
      if (d < 2.2 && !cn.triggered) {
        cn.triggered = true;
        audio.chime([74, 78, 81]);
        if (onCatNest) onCatNest(cn.msg);
      } else if (d > 8.0) {
        cn.triggered = false;
      }
    }
  }

  return { updateStreetscape, walkers };
}
