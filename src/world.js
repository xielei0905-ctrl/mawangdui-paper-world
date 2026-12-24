// src/world.js
// 2x2 Four-Quadrant Stitched 3D Papercraft Miniature World: 《漆上狸猫 · 马王堆四宫格微缩世界》
// Style Board Locked Palette:
//   奶油纸 #f7eedc | 夯土黄 #d4be96 | 朱红 #a83428 | 青绿 #3e8c92 | 墨黑 #2c1e12 | 金 #d8a648
// Features:
//   - True 3D boxFold Han buildings (front cutout + timber/lattice side gables + pitched roofs)
//   - Recessed animated flowing Xiang River under 2 arched wooden bridges
//   - 10 museum-grade Relic Discovery Cards with [真文物]/[史实推断]/[艺术演绎] badges
//   - 5 NPC Mini-Theaters with proximity speech bubbles
//   - Opening staggered wave choreography (60ms per piece) + Night starfield + 10/10 Grand Finale
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import {
  hinge,
  makeCard,
  crossCard,
  fanCard,
  paperMaterial,
} from 'papercraft/lib/paperkit-3d.js';
import { makePaperOwl, makeRotatableSign } from './art.js?v=16';
import { buildStreetscape } from './streetscape.js?v=56';

const { shape, rng, shade } = P2;

export const WORLD_BOUNDS = { x0: -92, x1: 92, z0: -82, z1: 82 };
export const WALK_BOUNDS  = { x0: -62, x1: 64, z0: -64, z1: 52 };

export const ZONES = [
  { id: 'kitchen',   name: '西北 · 轪侯灶房', warp: [-26, -20], hint: '西北「轪侯灶房」：走近灶棚、粮仓与君幸食漆盘，点亮文物解锁图鉴。' },
  { id: 'hall',      name: '东北 · 轪侯府邸', warp: [34, -25.8], hint: '东北「轪侯府邸」：站在石板前庭，走近大门按 E 推开朱红府门步入家宴！' },
  { id: 'courtyard', name: '西南 · 汉府游园', warp: [-26, 22],  hint: '西南「汉府游园」：竹林莲池畔陈列 49 克素纱襌衣与《导引图》。' },
  { id: 'heaven',    name: '东南 · 湘水天门', warp: [36, 32.8], hint: '东南「湘水天门」：一框尽览紧凑汉阙中轴、九级云阶、升天祭坛、T 形帛画与高空双龙日月！' },
];

export function zoneForPos(x, z) {
  if (x < 0 && z < 0) return ZONES[0];
  if (x >= 0 && z < 0) return ZONES[1];
  if (x < 0 && z >= 0) return ZONES[2];
  return ZONES[3];
}

// ---------------------------------------------------------------------------
// 2x2 Four-Quadrant Layered Ground (4 direct 1024x1024 POT tiles + standard Lambert material)
// Draws each 1024x1024 quadrant directly with zero >1024 canvas and zero special blend modes
// so every Windows GPU / browser renders the warm rammed-earth ground 100% reliably!
// ---------------------------------------------------------------------------
function makeFourQuadrantGroundTiles(paper, roadImg = null, groundImg = null) {
  const W = 2048, H = 2048;
  const gw = WORLD_BOUNDS.x1 - WORLD_BOUNDS.x0;
  const gd = WORLD_BOUNDS.z1 - WORLD_BOUNDS.z0;
  const X = (wx) => ((wx - WORLD_BOUNDS.x0) / gw) * W;
  const Z = (wz) => ((wz - WORLD_BOUNDS.z0) / gd) * H;

  // Pre-build a crisp 68x68 carved stone tile canvas (denser Han flagstones: ~6 slabs across road width!)
  let stoneTile = null;
  if (roadImg && roadImg.naturalWidth > 0) {
    stoneTile = document.createElement('canvas');
    stoneTile.width = 68; stoneTile.height = 68;
    stoneTile.getContext('2d').drawImage(roadImg, 0, 0, 68, 68);
  }

  // Crop the 5 seamless ground texture tiles from ground_tiles.jpg (each 120x120px = exact ~6m x 6m tiling!)
  const cropGroundTile = (x0, x1, size = 120) => {
    if (!groundImg || !groundImg.naturalWidth) return null;
    const sw = groundImg.naturalWidth, sh = groundImg.naturalHeight;
    const sx = Math.round(x0 * sw), sy = Math.round(0.020 * sh);
    const cw = Math.round((x1 - x0) * sw), ch = Math.round(0.955 * sh);
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    c.getContext('2d').drawImage(groundImg, sx, sy, cw, ch, 0, 0, size, size);
    return c;
  };
  const tCloud = cropGroundTile(0.005, 0.194, 120); // 天门广场 cloud_plaza_tile (6m)
  const tEarth = cropGroundTile(0.204, 0.394, 120); // 墙边/道路/灶房 rammed_earth_tile (6m)
  const tBrick = cropGroundTile(0.405, 0.594, 108); // 府邸院中 blue_brick_tile (~5.4m)
  const tGrass = cropGroundTile(0.604, 0.795, 120); // 游园草地 grass_ground_tile (6m)
  const tSand  = cropGroundTile(0.805, 0.995, 120); // 河岸沙土 sand_shore_tile (6m)

  const r = rng(2026);
  const pondRipples = [];
  for (let i = 0; i < 16; i++) {
    pondRipples.push([X(-30) + (r() - 0.5) * 140, Z(14) + (r() - 0.5) * 72]);
  }

  const hRoad = [[-64, 2], [-30, -1], [0, 0], [30, 0.2], [44, -2.2], [64, -2.5]];
  const vRoad = [[-2, -56], [1, -24], [0, 0], [-1, 24], [2, 56]];
  const branchEastRoad = [[47.2, -2.2], [45.2, 7.0], [43.2, 16.2]];
  const ringRoad = [
    [-28, -22], [0, -24], [28, -22], [28, 0], [28, 24], [0, 24], [-28, 24], [-28, 0], [-28, -22],
  ];
  const riverPts = [];
  for (let a = -0.15; a <= Math.PI * 0.65; a += 0.08) {
    riverPts.push([38 - Math.cos(a) * 26, 32 - Math.sin(a) * 26]);
  }

  // Reusable scratch mask canvas for organic feathered texture-to-texture blending (ZERO hard-cut rectangles!)
  const mc = document.createElement('canvas');
  mc.width = 1024; mc.height = 1024;
  const mg = mc.getContext('2d');

  const tiles = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const tc = document.createElement('canvas');
      tc.width = 1024; tc.height = 1024;
      const g = tc.getContext('2d');

      const paintSoftMaskPuff = (ctx, wx, wz, radPx, innerRatio = 0.45, alpha = 1.0) => {
        const px = X(wx), py = Z(wz);
        const gr = ctx.createRadialGradient(px, py, radPx * innerRatio, px, py, radPx);
        gr.addColorStop(0, `rgba(0,0,0,${alpha})`);
        gr.addColorStop(0.7, `rgba(0,0,0,${alpha * 0.62})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(px, py, radPx, 0, Math.PI * 2); ctx.fill();
      };

      const compositeTexturedLayer = (tileCv, drawMaskFn) => {
        if (!tileCv) return;
        mg.globalCompositeOperation = 'source-over';
        mg.clearRect(0, 0, 1024, 1024);
        mg.save();
        mg.translate(-col * 1024, -row * 1024);
        drawMaskFn(mg);
        mg.globalCompositeOperation = 'source-in';
        mg.fillStyle = mg.createPattern(tileCv, 'repeat');
        mg.fillRect(0, 0, W, H);
        mg.restore();
        mg.globalCompositeOperation = 'source-over';
        g.drawImage(mc, 0, 0);
      };

      // 1. Base Layer: Full-world Rammed Earth texture (rammed_earth_tile — ZERO flat solid color!)
      g.save();
      g.translate(-col * 1024, -row * 1024);
      g.fillStyle = tEarth ? g.createPattern(tEarth, 'repeat') : '#d4be96';
      g.fillRect(0, 0, W, H);
      g.restore();

      // 2. SW Quadrant & Garden Meadows: Feathered organic grass_ground_tile (NO rectangular hard edges!)
      compositeTexturedLayer(tGrass, (m) => {
        for (const [gx, gz, rad] of [
          [-34, 28, 420], [-56, 18, 300], [-54, 42, 320], [-16, 36, 260],
          [-20, 14, 220], [-42, 10, 220], [-66, 30, 260], [-30, 56, 280],
          [-64, 52, 260], [-10, 52, 220],
          // Gentle natural grass meadows around Mansion back garden & outer borders
          [34, -56, 115], [22, -55, 85], [46, -55, 85],
          [-56, -48, 220], [58, -56, 210], [60, 48, 220],
        ]) {
          paintSoftMaskPuff(m, gx, gz, rad, 0.42, 1.0);
        }
      });

      // 3. Xiang Riverbanks, Lotus Pond & Back Garden Shores: Organic feathered sand_shore_tile!
      compositeTexturedLayer(tSand, (m) => {
        const srng = rng(7391);
        for (let i = 0; i < riverPts.length; i++) {
          const [wx, wz] = riverPts[i];
          for (let k = 0; k < 2; k++) {
            const ox = (srng() - 0.5) * 4.5, oz = (srng() - 0.5) * 4.5;
            paintSoftMaskPuff(m, wx + ox, wz + oz, 88 + srng() * 34, 0.46, 0.96);
          }
        }
        // Irregular sandy shore rim around SW Lotus Pond & NE Back Garden Pond
        for (let a = 0; a < 14; a++) {
          const ang = (a / 14) * Math.PI * 2;
          paintSoftMaskPuff(m, -30 + Math.cos(ang) * 8.2, 14 + Math.sin(ang) * 5.0, 54, 0.35, 0.92);
        }
        paintSoftMaskPuff(m, 34, -55.8, 86, 0.42, 0.85);
      });

      // 4. SE Tianmen Ceremonial Sanctuary: Compact cloud_plaza_tile (shrunk ~1/3 to tight ceremonial precinct x:26..46, z:17..34!)
      compositeTexturedLayer(tCloud, (m) => {
        for (const [cx, cz, rad] of [
          [36, 31, 88], [36, 26, 98], [36, 21, 102], [36, 18, 86],
          [30, 29, 76], [42, 29, 76], [29, 22, 84], [43, 22, 84],
        ]) {
          paintSoftMaskPuff(m, cx, cz, rad, 0.56, 1.0);
        }
      });

      // 5. NE Mansion Interior Courtyard: Soft feathered blue_brick_tile (rammed_earth_tile stays along outer walls!)
      compositeTexturedLayer(tBrick, (m) => {
        for (let bx = 22; bx <= 46; bx += 6) {
          for (let bz = -48; bz <= -33; bz += 5) {
            paintSoftMaskPuff(m, bx, bz, 64, 0.58, 1.0);
          }
        }
      });

      g.save();
      g.translate(-col * 1024, -row * 1024);

      // Subtle warm-ochre tone modulation in NW Kitchen so NW & NE feel distinct while keeping full rammed_earth texture!
      const nwWash = g.createRadialGradient(X(-34), Z(-28), 110, X(-34), Z(-28), 620);
      nwWash.addColorStop(0, 'rgba(182, 122, 68, 0.22)');
      nwWash.addColorStop(1, 'rgba(182, 122, 68, 0)');
      g.fillStyle = nwWash;
      g.fillRect(X(-34) - 620, Z(-28) - 620, 1240, 1240);

      // Stone Forecourt Apron connecting South Main Gate to Ring Road + Central Red Banquet Carpet
      const roadFill = stoneTile ? (g.createPattern(stoneTile, 'repeat') || '#9aa3ad') : '#9aa3ad';
      const fillSoftRect = (rx, ry, rw, rh, fillStyle) => {
        for (const [pad, alpha] of [[14, 0.14], [8, 0.22]]) {
          g.fillStyle = `rgba(176, 152, 114, ${alpha})`;
          g.beginPath(); g.roundRect(rx - pad, ry - pad, rw + pad * 2, rh + pad * 2, 12 + pad); g.fill();
        }
        g.fillStyle = fillStyle;
        g.beginPath(); g.roundRect(rx, ry, rw, rh, 10); g.fill();
      };
      g.save();
      const fx0 = X(28.5), fy0 = Z(-30.0), fw = X(39.5) - fx0, fh = Z(-21.5) - fy0;
      fillSoftRect(fx0, fy0, fw, fh, roadFill);

      // Central Axis Red Banquet Carpet inside Mansion Courtyard
      const rx0 = X(30.2), ry0 = Z(-48.0), rw = X(37.8) - rx0, rh = Z(-34.2) - ry0;
      g.fillStyle = 'rgba(168, 52, 40, 0.34)';
      g.fillRect(rx0, ry0, rw, rh);
      g.strokeStyle = 'rgba(196, 152, 74, 0.52)';
      g.lineWidth = 2.5;
      g.strokeRect(rx0, ry0, rw, rh);

      // Organic irregular pond contour helper (replaces geometric ovals with natural hand-dug shorelines!)
      const traceIrregularPond = (cx, cy, rx, ry, seed, scale = 1.0) => {
        const pRng = rng(seed);
        const p1 = pRng() * 6.28, p2 = pRng() * 6.28, p3 = pRng() * 6.28;
        const N = 48;
        g.beginPath();
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * Math.PI * 2;
          const wob = 1 + 0.13 * Math.sin(2 * a + p1) + 0.08 * Math.cos(3 * a + p2) + 0.05 * Math.sin(5 * a + p3);
          const px = cx + Math.cos(a) * rx * scale * wob;
          const py = cy + Math.sin(a) * ry * scale * wob;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
      };
      const paintIrregularPond = (cx, cy, rx, ry, seed) => {
        traceIrregularPond(cx, cy, rx, ry, seed, 1.06);
        g.fillStyle = 'rgba(178, 156, 118, 0.44)';
        g.fill();
        traceIrregularPond(cx, cy, rx, ry, seed, 1.0);
        const wg = g.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.14, cx, cy, Math.max(rx, ry) * 1.05);
        wg.addColorStop(0.0, '#1c5058');
        wg.addColorStop(0.55, '#307278');
        wg.addColorStop(0.86, '#5c9690');
        wg.addColorStop(1.0, 'rgba(124, 166, 152, 0.85)');
        g.fillStyle = wg;
        g.fill();
      };

      // Back Garden Pond at (34, -55.8)
      paintIrregularPond(X(34), Z(-55.8), 58, 25, 4101);
      g.restore();

      // Roads: Han carved stone paving with soft earthen transition edge
      const drawStrokePath = (pts, w, colStyle) => {
        g.strokeStyle = colStyle;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        pts.forEach(([wx, wz], i) => (i ? g.lineTo(X(wx), Z(wz)) : g.moveTo(X(wx), Z(wz))));
        g.stroke();
      };

      const roadFill2 = roadFill;
      for (const path of [hRoad, vRoad, ringRoad]) {
        drawStrokePath(path, 92, 'rgba(176, 152, 116, 0.28)');
        drawStrokePath(path, 80, 'rgba(116, 94, 66, 0.24)');
        drawStrokePath(path, 74, roadFill2);
      }
      // SE East Branch Path connecting East Avenue across Xiang River via wood_beam_bridge
      drawStrokePath(branchEastRoad, 56, 'rgba(176, 152, 116, 0.26)');
      drawStrokePath(branchEastRoad, 46, 'rgba(116, 94, 66, 0.22)');
      drawStrokePath(branchEastRoad, 42, roadFill2);

      // Central Crossroads Plaza (soft earthen blend edge)
      g.save();
      g.fillStyle = 'rgba(176, 152, 116, 0.30)';
      g.beginPath(); g.arc(X(0), Z(0), 100, 0, Math.PI * 2); g.fill();
      g.fillStyle = roadFill2;
      g.beginPath(); g.arc(X(0), Z(0), 92, 0, Math.PI * 2); g.fill();
      g.restore();

      // SW Quadrant: Irregular Lotus Pond painted OVER ringRoad so real water flows clearly beneath the Han Wood Arch Bridge!
      g.save();
      paintIrregularPond(X(-30), Z(14), 104, 58, 4202);
      for (const [px, py] of pondRipples) {
        const gl = g.createRadialGradient(px, py, 1, px, py, 14);
        gl.addColorStop(0, 'rgba(218, 238, 232, 0.20)');
        gl.addColorStop(1, 'rgba(180, 218, 212, 0)');
        g.fillStyle = gl;
        g.beginPath(); g.ellipse(px, py, 14, 4, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore();

      // SE Quadrant: Xiang River Shallow-to-Deep Riverbed (surrounded by textured sand_shore_tile!)
      drawStrokePath(riverPts, 96, 'rgba(148, 142, 114, 0.42)');
      drawStrokePath(riverPts, 88, 'rgba(92, 146, 142, 0.85)');
      drawStrokePath(riverPts, 70, '#2d686e');
      drawStrokePath(riverPts, 46, '#1b4850');

      g.restore();

      const tex = new THREE.CanvasTexture(tc);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = Math.min(4, paper?.map?.anisotropy || 4);
      tex.needsUpdate = true;
      tiles.push({ tex, col, row });
    }
  }
  return tiles;
}

// ---------------------------------------------------------------------------
// Animated Flowing Xiang River Surface Mesh (shallow-to-deep gradient + fine water glints, ZERO white dashes!)
// ---------------------------------------------------------------------------
function makeFlowingRiverMesh() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  // Cross-river depth gradient along V (0..256): translucent shallow sandy-aqua banks -> deep jade-teal center!
  const depthGrad = g.createLinearGradient(0, 0, 0, 256);
  depthGrad.addColorStop(0.00, 'rgba(138, 178, 166, 0.08)');
  depthGrad.addColorStop(0.12, 'rgba(98, 158, 154, 0.62)');
  depthGrad.addColorStop(0.28, 'rgba(54, 122, 128, 0.86)');
  depthGrad.addColorStop(0.50, 'rgba(26, 76, 86, 0.94)');
  depthGrad.addColorStop(0.72, 'rgba(54, 122, 128, 0.86)');
  depthGrad.addColorStop(0.88, 'rgba(98, 158, 154, 0.62)');
  depthGrad.addColorStop(1.00, 'rgba(138, 178, 166, 0.08)');
  g.fillStyle = depthGrad;
  g.fillRect(0, 0, 256, 256);

  // Organic layered current streaks + fine shimmering water reflections (ZERO white dashed lines!)
  const rr = rng(9042);
  for (let i = 0; i < 65; i++) {
    const x = rr() * 256;
    const y = 26 + rr() * 204;
    const rw = 18 + rr() * 44;
    const rh = 3 + rr() * 7;
    const light = i % 3 === 0;
    const gr = g.createRadialGradient(x, y, 1, x, y, rw * 0.55);
    gr.addColorStop(0, light ? 'rgba(190, 224, 218, 0.22)' : 'rgba(18, 56, 66, 0.26)');
    gr.addColorStop(1, 'rgba(42, 98, 104, 0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(x, y, rw * 0.55, rh, 0, 0, Math.PI * 2); g.fill();
  }
  // Fine sunlit micro-sparkles dancing across the current
  for (let i = 0; i < 90; i++) {
    const sx = rr() * 256;
    const sy = 36 + rr() * 184;
    const sr = 1.2 + rr() * 2.4;
    g.fillStyle = `rgba(232, 246, 240, ${(0.12 + rr() * 0.22).toFixed(2)})`;
    g.beginPath(); g.ellipse(sx, sy, sr * 2.2, sr * 0.65, 0, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1); // V stays locked 0..1 across river width so shallow-to-deep bank gradient holds!

  // Build curved ribbon geometry with subtle organic bank width variation along Xiang River arc
  const segs = 48;
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = -0.15 + u * (Math.PI * 0.65 + 0.15);
    const ca = Math.cos(a), sa = Math.sin(a);
    const cx = 38 - ca * 26, cz = 32 - sa * 26;
    const halfW = 3.7 + Math.sin(u * Math.PI * 7) * 0.28 + Math.cos(u * Math.PI * 11) * 0.16;
    pos.push(cx - ca * halfW, 0.038, cz - sa * halfW);
    pos.push(cx + ca * halfW, 0.038, cz + sa * halfW);
    uvs.push(u, 0, u, 1);
    if (i < segs) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({
    map: tex, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, tex };
}

// ---------------------------------------------------------------------------
// Procedural Dressing: Fences & Arched Bridge (ALL code hills/bushes/rocks removed!)
// ---------------------------------------------------------------------------
function makePaperFence(paper, seed = 680) {
  return makeCard(shape.rect(2.8, 1.05), {
    paper, seed, pxPerUnit: 40, back: 'mirror',
    paint: (P) => {
      P.fill('#8a5a36');
      P.marks('stripe', { color: '#58341c', size: 0.18, alpha: 0.55 });
    },
  });
}

// ---------------------------------------------------------------------------
// Western Han Cutout-Side Bridges (ALL 5 pure Han types: dual side-profile cutouts + natural wood plank deck!)
// ZERO bright orange boxes, ZERO red railings, ZERO post-Han stone_arch_bridge or covered_bridge!
// ---------------------------------------------------------------------------
function makeNaturalWoodPlankTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const pr = rng(5601);
  // Warm weathered raw-wood base (原木色，非纯橙色)
  g.fillStyle = '#a48a68';
  g.fillRect(0, 0, 512, 512);
  const plankCount = 16;
  const ph = 512 / plankCount;
  const tones = ['#b39976', '#a88e6b', '#9d825f', '#ae9471', '#977c5a', '#ab916f'];
  for (let i = 0; i < plankCount; i++) {
    const y0 = i * ph;
    g.fillStyle = tones[Math.floor(pr() * tones.length)];
    g.fillRect(0, y0, 512, ph);
    // Subtle wood grain fibers along plank width
    for (let k = 0; k < 14; k++) {
      const gy = y0 + 2 + pr() * (ph - 4);
      g.strokeStyle = k % 3 === 0 ? 'rgba(72, 52, 32, 0.16)' : 'rgba(222, 204, 174, 0.14)';
      g.lineWidth = 0.8 + pr() * 1.1;
      g.beginPath();
      g.moveTo(0, gy);
      g.bezierCurveTo(170, gy + (pr() - 0.5) * 3, 340, gy + (pr() - 0.5) * 3, 512, gy);
      g.stroke();
    }
    // Occasional plank end butt-joint & weathered timber knot
    if (i % 2 === 0) {
      const jx = 120 + pr() * 270;
      g.fillStyle = 'rgba(62, 45, 28, 0.45)';
      g.fillRect(jx, y0 + 1, 2, ph - 2);
    }
    // Light top bevel + crisp dark plank seam (清晰板缝!)
    g.fillStyle = 'rgba(228, 212, 184, 0.28)';
    g.fillRect(0, y0 + 2, 512, 1.5);
    g.fillStyle = 'rgba(56, 40, 24, 0.78)';
    g.fillRect(0, y0, 512, 2.5);
  }
  // Subtle raw-wood edge curb stringers along both bridge sides
  g.fillStyle = 'rgba(84, 64, 42, 0.34)';
  g.fillRect(0, 0, 24, 512);
  g.fillRect(488, 0, 24, 512);
  g.fillStyle = 'rgba(54, 38, 22, 0.55)';
  g.fillRect(23, 0, 2, 512);
  g.fillRect(487, 0, 2, 512);
  // Subtle center walking wear patina
  const wear = g.createLinearGradient(0, 0, 512, 0);
  wear.addColorStop(0.0, 'rgba(64, 48, 30, 0.14)');
  wear.addColorStop(0.25, 'rgba(215, 198, 170, 0.08)');
  wear.addColorStop(0.5, 'rgba(225, 210, 184, 0.12)');
  wear.addColorStop(0.75, 'rgba(215, 198, 170, 0.08)');
  wear.addColorStop(1.0, 'rgba(64, 48, 30, 0.14)');
  g.fillStyle = wear;
  g.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeHanStoneRampTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const pr = rng(5602);
  g.fillStyle = '#aba190';
  g.fillRect(0, 0, 256, 256);
  const rows = 6;
  const rh = 256 / rows;
  const cols = ['#b8ae9c', '#aca290', '#9f9685', '#b2a896'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      g.fillStyle = cols[Math.floor(pr() * cols.length)];
      g.fillRect(x + off + 1, r * rh + 1, 62, rh - 2);
      g.strokeStyle = 'rgba(72, 65, 56, 0.55)';
      g.lineWidth = 2;
      g.strokeRect(x + off + 1, r * rh + 1, 62, rh - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// Exact shared height evaluator used by BOTH 3D deck mesh generation and cat walking height!
function evalBridgeDeckY(spec, lx) {
  const { span, abutFrac = 0, rampNeg = 0, rampPos = 0, endY = 0.42, archH = 0 } = spec;
  const half = span * 0.5;
  const inner = span * (0.5 - abutFrac);
  if (lx < -inner) {
    const startX = -half - rampNeg;
    if (rampNeg <= 0 && abutFrac <= 0) return endY;
    const t = Math.max(0, Math.min(1, (lx - startX) / Math.max(0.01, -inner - startX)));
    const sm = t * t * (3 - 2 * t);
    return 0.03 + (endY - 0.03) * sm;
  }
  if (lx > inner) {
    const endX = half + rampPos;
    if (rampPos <= 0 && abutFrac <= 0) return endY;
    const t = Math.max(0, Math.min(1, (endX - lx) / Math.max(0.01, endX - inner)));
    const sm = t * t * (3 - 2 * t);
    return 0.03 + (endY - 0.03) * sm;
  }
  const u = (lx + inner) / Math.max(0.01, inner * 2);
  return endY + Math.sin(u * Math.PI) * archH;
}

// Build a continuous curved/flat bridge deck mesh with thickness (top plank face + dark underside + side skirts)
function makeBridgeDeckMesh(spec, plankMat, rampMat, underMat) {
  const grp = new THREE.Group();
  const { span, width, abutFrac = 0, rampNeg = 0, rampPos = 0 } = spec;
  const half = span * 0.5;
  const inner = span * (0.5 - abutFrac);
  const deckW = Math.max(0.8, width - 0.08);
  const thick = 0.14;

  const buildStrip = (x0, x1, segs, mat, vScale = 0.45) => {
    if (x1 - x0 < 0.05) return;
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const lx = x0 + (x1 - x0) * f;
      const ly = evalBridgeDeckY(spec, lx);
      const v = (lx - x0) * vScale;
      pos.push(lx, ly, -deckW * 0.5);
      pos.push(lx, ly,  deckW * 0.5);
      uvs.push(0, v, 1, v);
      if (i < segs) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const top = new THREE.Mesh(geo, mat);
    top.receiveShadow = true;
    top.castShadow = true;
    grp.add(top);

    // Underside solid soffit so the deck never looks paper-thin from low camera angles
    const uPos = [], uIdx = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const lx = x0 + (x1 - x0) * f;
      const ly = Math.max(0.01, evalBridgeDeckY(spec, lx) - thick);
      uPos.push(lx, ly, -deckW * 0.5);
      uPos.push(lx, ly,  deckW * 0.5);
      if (i < segs) {
        const k = i * 2;
        uIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    const uGeo = new THREE.BufferGeometry();
    uGeo.setAttribute('position', new THREE.Float32BufferAttribute(uPos, 3));
    uGeo.setIndex(uIdx);
    uGeo.computeVertexNormals();
    grp.add(new THREE.Mesh(uGeo, underMat));
  };

  // Main natural raw-wood plank deck across the span
  buildStrip(-inner, inner, 24, plankMat, 0.42);
  // Flush stone/timber shore approach ramps at negative & positive ends
  const negStart = -half - rampNeg;
  const posEnd   =  half + rampPos;
  if (-inner - negStart > 0.08) buildStrip(negStart, -inner, 8, rampMat, 0.50);
  if (posEnd - inner > 0.08)    buildStrip(inner, posEnd,    8, rampMat, 0.50);
  return grp;
}

// Assemble a dual side-profile cutout Western Han bridge (2 parallel vertical cutouts + wood plank deck!)
function makeHanCutoutBridge(bridgeImgs, key, spec, deckMats) {
  const g = new THREE.Group();
  const img = bridgeImgs?.[key];
  const { span, width, panelY0 = -0.8, fallbackAspect = 4.0, endGuardPos = false } = spec;
  const aspect = (img && img.naturalWidth > 0 && img.naturalHeight > 0)
    ? (img.naturalWidth / img.naturalHeight)
    : fallbackAspect;
  const panelH = span / aspect;

  // Dual vertical side-profile cutout standee panels (left & right sides of the bridge!)
  if (img && img.naturalWidth > 0) {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    const sideMat = new THREE.MeshLambertMaterial({
      map: tex,
      alphaTest: 0.35,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const sideGeo = new THREE.PlaneGeometry(span, panelH);
    const sideGroup = new THREE.Group();
    for (const sz of [-width * 0.5, width * 0.5]) {
      const panel = new THREE.Mesh(sideGeo, sideMat);
      panel.position.set(0, panelY0 + panelH * 0.5, sz);
      panel.castShadow = true;
      panel.receiveShadow = true;
      sideGroup.add(panel);
    }
    g.add(sideGroup);
    g.userData.sideGroup = sideGroup;
  }

  // Natural raw-wood plank deck connecting the two side panels cleanly
  const deck = makeBridgeDeckMesh(spec, deckMats.plank, spec.stoneRamp ? deckMats.stone : deckMats.plank, deckMats.under);
  g.add(deck);

  // Optional low raw-wood end rail for dead-end viewing pier (SW Lotus Pond east tip!)
  if (endGuardPos) {
    const ey = evalBridgeDeckY(spec, span * 0.5);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, width - 0.14), deckMats.rail);
    rail.position.set(span * 0.5 - 0.08, ey + 0.52, 0);
    rail.castShadow = true;
    g.add(rail);
    for (const pz of [-width * 0.3, 0, width * 0.3]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.11), deckMats.rail);
      post.position.set(span * 0.5 - 0.08, ey + 0.28, pz);
      post.castShadow = true;
      g.add(post);
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Build the 2x2 Four-Quadrant Mawangdui World
// ---------------------------------------------------------------------------
export function buildUnifiedWorld(scene, paper, audio, cutouts, roadImg = null, groundImg = null, bridgeImgs = {}) {
  const root = new THREE.Group();
  scene.add(root);

  // Shared natural raw-wood plank & weathered Han stone materials for ALL cutout-side bridges!
  const bridgeWoodTex = makeNaturalWoodPlankTexture();
  const bridgeStoneTex = makeHanStoneRampTexture();
  const bridgeDeckMats = {
    plank: new THREE.MeshLambertMaterial({ color: '#ffffff', map: bridgeWoodTex }),
    stone: new THREE.MeshLambertMaterial({ color: '#ffffff', map: bridgeStoneTex }),
    under: new THREE.MeshLambertMaterial({ color: '#5c4630', side: THREE.DoubleSide }),
    rail:  new THREE.MeshLambertMaterial({ color: '#8b7152' }),
  };

  // Unified bridge layout registry (used by BOTH 3D cutout bridge assembly & walkable/railing physics!)
  const BRIDGES = [
    // 1. SW 游园莲池主路 · 汉式木拱桥 (han_wood_arch_bridge, 宽=路宽 5.4u, 石桥台入水齐平接路, 桥拱流畅起伏!)
    {
      key: 'han_wood_arch_bridge',
      x: -28.0, z: 14.0, rotY: Math.PI / 2,
      span: 11.4, width: 5.4, abutFrac: 0.13, rampNeg: 1.0, rampPos: 1.0,
      endY: 0.74, archH: 0.74, panelY0: -1.16, fallbackAspect: 3.325, stoneRamp: true, hasRail: true,
    },
    // 2. SW 游园莲池西岸 · 汉式木栈桥 (pier_bridge, 西端实接旱岸 x=-40.3 不悬空, 5 根原木桩入水!)
    {
      key: 'pier_bridge',
      x: -36.6, z: 14.2, rotY: 0,
      span: 7.4, width: 2.6, abutFrac: 0.0, rampNeg: 0.85, rampPos: 0.0,
      endY: 0.42, archH: 0.0, panelY0: -0.94, fallbackAspect: 3.618, stoneRamp: false, hasRail: true, endGuardPos: true,
    },
    // 3. NE 府邸后园池塘 · 汉式木栈桥 (pier_bridge, 南北两端实接朱红后门岸边与水榭岸边, 不悬空可通行!)
    {
      key: 'pier_bridge',
      x: 34.0, z: -55.0, rotY: Math.PI / 2,
      span: 6.4, width: 2.2, abutFrac: 0.0, rampNeg: 0.75, rampPos: 0.75,
      endY: 0.36, archH: 0.0, panelY0: -0.80, fallbackAspect: 3.618, stoneRamp: false, hasRail: true,
    },
    // 4. SE 湘江西渡主路 · 汉式浮桥 (pontoon_bridge W, 宽=路宽 5.4u, 5 艘木舟入水承托原木桥面!)
    {
      key: 'pontoon_bridge',
      x: 13.4, z: 24.0, rotY: 0.18,
      span: 13.6, width: 5.4, abutFrac: 0.09, rampNeg: 0.9, rampPos: 0.9,
      endY: 0.56, archH: 0.28, panelY0: -0.46, fallbackAspect: 6.827, stoneRamp: true, hasRail: true, bobPhase: 0,
    },
    // 5. SE 湘江北渡主路 · 汉式浮桥 (pontoon_bridge N, 宽=路宽 5.4u, 5 艘木舟入水承托原木桥面!)
    {
      key: 'pontoon_bridge',
      x: 28.0, z: 8.0, rotY: Math.PI / 2 - 0.14,
      span: 13.6, width: 5.4, abutFrac: 0.09, rampNeg: 0.9, rampPos: 0.9,
      endY: 0.56, archH: 0.28, panelY0: -0.46, fallbackAspect: 6.827, stoneRamp: true, hasRail: true, bobPhase: 1.4,
    },
    // 6. SE 湘江东支路 · 汉式木梁桥 (wood_beam_bridge, 宽=支路宽 3.8u, 木排架桥墩入水, 连通东大道与天门东岸!)
    {
      key: 'wood_beam_bridge',
      x: 45.2, z: 7.0, rotY: 1.29,
      span: 12.6, width: 3.8, abutFrac: 0.12, rampNeg: 0.9, rampPos: 0.9,
      endY: 0.66, archH: 0.06, panelY0: -1.30, fallbackAspect: 4.633, stoneRamp: true, hasRail: true,
    },
  ];

  const gw = WORLD_BOUNDS.x1 - WORLD_BOUNDS.x0;
  const gd = WORLD_BOUNDS.z1 - WORLD_BOUNDS.z0;
  // Solid textureless safety base plane underneath so the ground can NEVER be black on any GPU
  const baseGeo = new THREE.PlaneGeometry(gw, gd);
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, new THREE.MeshLambertMaterial({ color: '#d4be96' }));
  baseMesh.position.y = -0.02;
  root.add(baseMesh);

  const groundTiles = makeFourQuadrantGroundTiles(paper, roadImg, groundImg);
  const tileW = gw / 2, tileD = gd / 2;
  const tileGeo = new THREE.PlaneGeometry(tileW, tileD, 4, 4);
  tileGeo.rotateX(-Math.PI / 2);
  for (const { tex, col, row } of groundTiles) {
    // Pure standard Three.js MeshLambertMaterial (no custom shader patch on ground tiles!)
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', map: tex });
    const mesh = new THREE.Mesh(tileGeo, mat);
    mesh.position.set(WORLD_BOUNDS.x0 + (col + 0.5) * tileW, 0, WORLD_BOUNDS.z0 + (row + 0.5) * tileD);
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  // Flowing recessed Xiang River surface
  const river = makeFlowingRiverMesh();
  root.add(river.mesh);

  // Night Starfield Dome (fades in smoothly during Night Mode!)
  const starN = 180;
  const starPos = new Float32Array(starN * 3);
  const sr = rng(991);
  for (let i = 0; i < starN; i++) {
    starPos[i * 3] = (sr() - 0.5) * 170;
    starPos[i * 3 + 1] = 16 + sr() * 24;
    starPos[i * 3 + 2] = (sr() - 0.5) * 150;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#fff4d4', size: 0.45, transparent: true, opacity: 0, depthWrite: false });
  const starField = new THREE.Points(starGeo, starMat);
  root.add(starField);

  const popups = [];
  const interactables = [];
  const npcs = [];
  const updaters = [];
  const protectedSpots = [];
  const solidColliders = [];
  const glowingBuildings = [];
  const lampObjs = [];
  let lampTotal = 0;
  let discoveredCount = 0;
  let forceAllOpen = false;
  let finaleActive = false;
  let nightActive = false;
  let onStateChange = null;
  let onRelicDiscovered = null;
  let onAllDiscovered = null;
  let onPuzzleToast = null;
  let onCarryChange = null;
  let onOpenHanGame = null;
  let silkBannerMesh = null;
  let bannerRise = false;
  let weatherMode = 'clear'; // 'clear' | 'rain' | 'snow' | 'blossom' | 'autumn'
  const solvedPuzzles = new Set();
  const relicRecords = [];

  function markPuzzleSolved(id, msg) {
    if (solvedPuzzles.has(id)) return;
    solvedPuzzles.add(id);
    audio.chime([62, 66, 69, 74, 78, 81]);
    if (onPuzzleToast) onPuzzleToast(msg, 'win');
    if (onStateChange) onStateChange();
  }

  // Shared 3D Han Hanging Lantern Pool (0 extra PointLights, 1 tiny 64x64 glow sprite -> 0 VRAM bloat!)
  const lanternBodyGeo = new THREE.SphereGeometry(0.18, 10, 8);
  lanternBodyGeo.scale(1, 1.25, 1);
  const lanternCapGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8);
  const lanternCordGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.24, 5);
  const lanternTasselGeo = new THREE.CylinderGeometry(0.015, 0.04, 0.16, 6);

  const lanternBodyMat = new THREE.MeshLambertMaterial({
    color: '#c63b2b',
    emissive: '#ff9a2e',
    emissiveIntensity: 0.06,
  });
  const lanternGoldMat = new THREE.MeshLambertMaterial({ color: '#d8a648', emissive: '#a86a14', emissiveIntensity: 0.05 });
  const lanternCordMat = new THREE.MeshLambertMaterial({ color: '#2c1e12' });

  const haloCv = document.createElement('canvas');
  haloCv.width = 64; haloCv.height = 64;
  const hg = haloCv.getContext('2d');
  const hgr = hg.createRadialGradient(32, 32, 2, 32, 32, 30);
  hgr.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
  hgr.addColorStop(0.45, 'rgba(255, 150, 48, 0.45)');
  hgr.addColorStop(1, 'rgba(255, 120, 20, 0)');
  hg.fillStyle = hgr; hg.fillRect(0, 0, 64, 64);
  const lanternHaloMat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCv),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const makeHangingLantern = (scale = 1.0) => {
    const g = new THREE.Group();
    const cord = new THREE.Mesh(lanternCordGeo, lanternCordMat);
    cord.position.y = -0.12;
    const topCap = new THREE.Mesh(lanternCapGeo, lanternGoldMat);
    topCap.position.y = -0.24;
    const body = new THREE.Mesh(lanternBodyGeo, lanternBodyMat);
    body.position.y = -0.44;
    const botCap = new THREE.Mesh(lanternCapGeo, lanternGoldMat);
    botCap.position.y = -0.64;
    const tassel = new THREE.Mesh(lanternTasselGeo, lanternBodyMat);
    tassel.position.y = -0.74;
    const halo = new THREE.Sprite(lanternHaloMat);
    halo.position.y = -0.44;
    halo.scale.set(1.65, 1.65, 1);
    g.add(cord, topCap, body, botCap, tassel, halo);
    g.scale.setScalar(scale);
    return g;
  };

  updaters.push((t, dt) => {
    const rainBoost = weatherMode === 'rain' ? 2.4 : 1.0;
    river.tex.offset.x -= dt * 0.22 * rainBoost; // Gentle flowing river ripples (faster in rain!)
    const targetRiverY = weatherMode === 'rain' ? 0.22 : 0.0;
    river.mesh.position.y += (targetRiverY - river.mesh.position.y) * Math.min(1, dt * 2.5);
  });

  const contactTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 60);
    gr.addColorStop(0, 'rgba(44, 30, 18, 0.48)');
    gr.addColorStop(0.55, 'rgba(44, 30, 18, 0.22)');
    gr.addColorStop(1, 'rgba(44, 30, 18, 0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  const addContactShadow = (x, z, rx, rz) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(rx * 2, rz * 2),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    root.add(m);
    return m;
  };

  const addRing = (x, z, color = '#d8a648', innerR = 0.62, outerR = 0.80) => {
    const ringGeo = new THREE.RingGeometry(innerR, outerR, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.84, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(x, 0.05, z);
    root.add(mesh);
    updaters.push((t) => {
      if (!mesh.visible) return;
      const s = 1 + Math.sin(t * 3.4) * 0.07;
      mesh.scale.set(s, 1, s);
      ringMat.opacity = 0.5 + Math.sin(t * 3.4) * 0.28;
    });
    return mesh;
  };

  const placePopup = (obj, x, z, { yaw = 0, size = 0.55, radius = 15.5, alwaysOpen = false, shadowW = 0, collideR = 0 } = {}) => {
    const h = hinge(obj, { at: new THREE.Vector3(x, 0.02, z), yaw, open: 0, size });
    root.add(h.group);
    const sh = shadowW > 0 ? addContactShadow(x, z, shadowW, shadowW * 0.45) : null;
    if (sh) sh.visible = false;
    if (collideR > 0) solidColliders.push({ x, z, r: collideR });
    const entry = { hinge: h, x, z, radius, alwaysOpen, opened: false, shadow: sh };
    popups.push(entry);
    return entry;
  };

  // True 3D folded box building helper! (with 2 hanging Han lanterns under front eaves that glow at night!)
  const placeBoxBuilding = (name, x, z, { height = 6.0, depth = 3.2, wallCol = '#d4be96', roofCol = '#4d535c', radius = 13.0, clearR = 7.4, seed = 100 } = {}) => {
    const bld = cutouts.makeBoxBuilding(name, paper, { height, depth, wallCol, roofCol, seed });
    const w = bld.userData?.card?.width || height;
    // Hang 2 vermilion & gold lanterns under the left/right front eaves (fold & pop up with the house!)
    for (const side of [-1, 1]) {
      const lan = makeHangingLantern(0.92);
      lan.position.set(side * w * 0.34, height * 0.56, 0.28);
      bld.add(lan);
    }
    protectedSpots.push({ x, z, r: Math.max(clearR, w * 0.9) });
    glowingBuildings.push(bld);
    return placePopup(bld, x, z, { size: 0.85, radius: Math.min(radius, 13.5), shadowW: Math.max(1.8, w * 0.56), collideR: Math.min(3.2, w * 0.42) });
  };

  const placeCutout = (name, x, z, { height = 2.0, radius = 11.5, flipX = false, clearR = 4.6, collide = true } = {}) => {
    const card = cutouts.makeCardFrom(name, paper, { height, back: 'mirror', flipX, rim: 0 });
    const w = card.userData?.card?.width || height;
    protectedSpots.push({ x, z, r: Math.max(clearR, w * 0.85) });
    const cr = collide && height >= 1.1 ? Math.min(2.4, Math.max(0.55, w * 0.34)) : 0;
    return placePopup(card, x, z, { size: Math.min(0.85, height * 0.16), radius: Math.min(radius, 12.0), shadowW: Math.max(0.55, w * 0.52), collideR: cr });
  };

  // Interactive Relic Discovery with Museum Knowledge Card + Codex Record + Save/Load!
  const addRelicLamp = (artifactName, x, z, relicInfo, lightColor = '#d8a648', height = 1.45) => {
    const obj = cutouts.makeGlowArtifact(artifactName, paper, { height, lit: false, lightColor, lightY: height * 0.65 });
    const w = obj.userData?.card?.width || height;
    protectedSpots.push({ x, z, r: 4.5 });
    placePopup(obj, x, z, { size: 0.48, radius: 12.0, shadowW: Math.max(0.55, w * 0.54), collideR: 0.65 });
    const ring = addRing(x, z, lightColor, Math.max(0.55, w * 0.44), Math.max(0.72, w * 0.56));
    lampObjs.push(obj);
    const id = `relic_${lampTotal}`;
    lampTotal++;
    const rec = {
      id, artifactName, x, z,
      zone: zoneForPos(x, z).name,
      title: relicInfo.title, tag: relicInfo.tag, fact: relicInfo.fact,
      discovered: false, obj, ring, inter: null,
    };
    const inter = {
      id: `disc_${interactables.length}`, x, z, radius: 2.8, label: `点亮 · ${relicInfo.title}`,
      ring, active: true,
      action: () => {
        if (!inter.active) return;
        inter.active = false; ring.visible = false; obj.userData.setLit(true);
        rec.discovered = true;
        discoveredCount++;
        audio.chime([69 + (discoveredCount % 4) * 2, 74 + (discoveredCount % 4) * 2, 78]);
        if (onRelicDiscovered) onRelicDiscovered(relicInfo, discoveredCount, lampTotal);
        if (discoveredCount >= lampTotal && !finaleActive) {
          finaleActive = true;
          if (onAllDiscovered) onAllDiscovered();
        }
        if (onStateChange) onStateChange();
      },
    };
    rec.inter = inter;
    relicRecords.push(rec);
    interactables.push(inter);
  };

  // =========================================================================
  // NW QUADRANT: 轪侯灶房与粮仓村落 (11 3D boxFold Han buildings + Mawangdui food relics!)
  // =========================================================================
  placeBoxBuilding('han_stove_hut', -38, -34, { height: 6.2, depth: 3.4, wallCol: '#c8a678', roofCol: '#c69848', seed: 101 });
  placeBoxBuilding('han_granary',   -14, -35, { height: 7.0, depth: 3.6, wallCol: '#b88b58', roofCol: '#c69848', seed: 102 });
  placeBoxBuilding('han_cottage',   -47, -22, { height: 6.2, depth: 3.6, wallCol: '#d4be96', roofCol: '#c69848', seed: 103 });
  placeBoxBuilding('shop_pottery',  -13, -15, { height: 6.8, depth: 3.4, wallCol: '#d4be96', roofCol: '#4d535c', seed: 104 });
  placeBoxBuilding('han_house',     -48, -36, { height: 5.2, depth: 3.0, wallCol: '#b6afa2', roofCol: '#6e6a62', seed: 105 });
  placeBoxBuilding('han_cottage',   -37, -45, { height: 5.8, depth: 3.2, wallCol: '#d4be96', roofCol: '#c69848', seed: 107 });
  placeBoxBuilding('han_house',     -22, -45, { height: 5.4, depth: 3.0, wallCol: '#b6afa2', roofCol: '#6e6a62', seed: 108 });
  placeBoxBuilding('shop_silk',     -48, -10, { height: 6.4, depth: 3.2, wallCol: '#d4be96', roofCol: '#4d535c', seed: 109 });
  placeBoxBuilding('han_stove_hut', -58, -28, { height: 5.8, depth: 3.2, wallCol: '#c8a678', roofCol: '#c69848', seed: 122 });
  placeBoxBuilding('han_granary',   -56, -15, { height: 6.4, depth: 3.4, wallCol: '#b88b58', roofCol: '#c69848', seed: 123 });
  placeBoxBuilding('han_cottage',    -9, -45, { height: 5.6, depth: 3.2, wallCol: '#d4be96', roofCol: '#c69848', seed: 124 });

  placeCutout('firewood_bundle', -44, -29, { height: 1.05, radius: 17.5 });
  // 漆盘统一比例 0.8m (1.44u)，前方留空 7u！
  placeCutout('plate_junxingshi', -26, -34, { height: 1.44, radius: 19.0, clearR: 6.2 });

  // =========================================================================
  // 3D PUZZLE 1 (NW -> 全图): 《3D 叼物送礼推理》 (Pick up real 3D relics on cat's head & deliver to NPCs!)
  // =========================================================================
  let carriedRelic = null; // null | 'seeds' | 'se_zither' | 'susha_gown'
  const deliveredSet = new Set();
  const deliveryEntries = [];
  const DELIVERY_QUESTS = [
    { key: 'seeds',      itemName: '138 粒甜瓜子', ix: -25, iz: -14.5, npcName: '辛追夫人', nx: 34, nz: -41.8, clue: '辛追夫人想吃“胃里留了 138 粒的那样夏果”！' },
    { key: 'se_zither',  itemName: '二十五弦漆瑟', ix: 26,  iz: -35.8, npcName: '抚瑟乐女', nx: 26.5, nz: -42.5, clue: '抚瑟乐女少了一件“二十五根弦的黑漆乐器”！' },
    { key: 'susha_gown', itemName: '49 克素纱襌衣', ix: 25.0, iz: -40.4, npcName: '织锦老者', nx: -10, nz: 17.5, clue: '织锦老者弄丢了“仅重 49 克的蝉翼轻衣”，快去府邸西厢房前木架寻来！' },
  ];
  for (const q of DELIVERY_QUESTS) {
    const pickRing = addRing(q.ix, q.iz, q.key === 'susha_gown' ? '#d8a648' : '#3e8c92', 0.72, 0.96);
    const pickInter = {
      id: `pick_${q.key}`, x: q.ix, z: q.iz, radius: 2.8,
      label: `叼起「${q.itemName}」送给对应 NPC`,
      ring: pickRing, active: true,
      action: () => {
        if (deliveredSet.has(q.key)) return;
        carriedRelic = q.key;
        if (onCarryChange) onCarryChange(q.key);
        audio.flap(0.65, true, 0);
        if (onPuzzleToast) onPuzzleToast(`🐾 已叼起「${q.itemName}」！快送到「${q.npcName}」面前交付！`, 'gold');
      },
    };
    interactables.push(pickInter);

    const delivRing = addRing(q.nx, q.nz, '#a83428', 0.72, 0.94);
    const delivInter = {
      id: `deliver_${q.key}`, x: q.nx, z: q.nz, radius: 3.2,
      label: `向「${q.npcName}」交付文物`,
      ring: delivRing, active: true,
      action: () => {
        if (deliveredSet.has(q.key)) return;
        if (carriedRelic === q.key) {
          deliveredSet.add(q.key);
          carriedRelic = null;
          pickInter.active = false; pickRing.visible = false;
          delivInter.active = false; delivRing.visible = false;
          if (onCarryChange) onCarryChange(null);
          audio.chime([69, 74, 78, 81]);
          if (deliveredSet.size >= DELIVERY_QUESTS.length) {
            markPuzzleSolved('delivery', '🎁 送礼推理通关！三位汉宫人物都收到了心爱文物！');
          } else {
            if (onPuzzleToast) onPuzzleToast(`✨ 交付成功！「${q.npcName}」开心收下（${deliveredSet.size}/3）`, 'gold');
          }
        } else {
          if (onPuzzleToast) onPuzzleToast(`💡 ${q.clue}`, 'gold');
        }
      },
    };
    interactables.push(delivInter);
    deliveryEntries.push({ key: q.key, pickInter, pickRing, delivInter, delivRing });
  }

  // =========================================================================
  // 3D PUZZLE 2 (NE 府邸前院): 《3D 青铜灯架点亮机关》 (Uses 4 mn_bronze_lamp_stand — NO duplicate yanyudeng!)
  // =========================================================================
  const lampStandState = [0, 1, 0, 1];
  const lampStandHalos = [];
  const lampStandRings = [];
  const lampStandInters = [];
  const toggleStandAt = (idx) => {
    lampStandState[idx] = 1 - lampStandState[idx];
    const next = (idx + 1) % 4;
    lampStandState[next] = 1 - lampStandState[next];
  };
  const syncStandVisuals = () => {
    for (let i = 0; i < 4; i++) {
      const on = lampStandState[i] === 1;
      if (lampStandHalos[i]) lampStandHalos[i].visible = on;
      if (lampStandRings[i]) {
        lampStandRings[i].material.color.set(on ? '#ffd25a' : '#5e4c3a');
        lampStandRings[i].scale.setScalar(on ? 1.08 : 0.86);
      }
    }
  };

  // =========================================================================
  // 3D PUZZLE 3 (SW 游园): 《3D 四狸踩石阵 (4-Cat Simultaneous Pressure Plates!)》
  // =========================================================================
  const plateStoneTex = new THREE.TextureLoader().load('./assets/plate_stone.jpg');
  plateStoneTex.colorSpace = THREE.SRGBColorSpace;
  plateStoneTex.wrapS = plateStoneTex.wrapT = THREE.RepeatWrapping;
  plateStoneTex.repeat.set(0.6, 0.6);
  const plateCoords = [[-30, 27.5], [-28, 27.5], [-26, 27.5], [-24, 27.5]];
  const stonePlates = [];
  const plateGeo = new THREE.BoxGeometry(1.55, 0.14, 1.55);
  for (let i = 0; i < plateCoords.length; i++) {
    const [px, pz] = plateCoords[i];
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', map: plateStoneTex, emissive: '#3e8c92', emissiveIntensity: 0.05 });
    const mesh = new THREE.Mesh(plateGeo, mat);
    mesh.position.set(px, 0.07, pz);
    mesh.receiveShadow = true;
    root.add(mesh);
    const ring = addRing(px, pz, '#3e8c92', 0.72, 0.88);
    protectedSpots.push({ x: px, z: pz, r: 2.6 });
    stonePlates.push({ x: px, z: pz, mesh, mat, ring, pressed: false });
  }
  let plateHoldTime = 0;

  // =========================================================================
  // 3D PUZZLE 4 (SE 湘水天门): 《3D 帛画三界星序 (Along Grand Han Twin-Que Ceremonial Axis!)》
  // =========================================================================
  const STAR_ORDER = [
    { id: 'jade',   name: '① 透雕玉璧（南广场玉门）', x: 30.2, z: 32.0 },
    { id: 'dragon', name: '② 云气双阙（汉阙天门）',   x: 36.0, z: 25.4 },
    { id: 'rabbit', name: '③ 升天祭坛（玉兔望月）',   x: 36.0, z: 21.4 },
    { id: 'banner', name: '④ T 形帛画（引魂升天）',   x: 36.0, z: 18.2 },
  ];
  let starStep = 0;
  const starRings = [];
  const starInters = [];
  const starLinePts = [];
  const starLineMat = new THREE.LineBasicMaterial({ color: '#ffe078', transparent: true, opacity: 0.92 });
  const starLineGeo = new THREE.BufferGeometry();
  const starLine = new THREE.Line(starLineGeo, starLineMat);
  starLine.visible = false;
  root.add(starLine);

  const resetStarSequence = () => {
    starStep = 0;
    starLinePts.length = 0;
    starLine.visible = false;
    starRings.forEach((r) => r.material.color.set('#3e8c92'));
  };

  STAR_ORDER.forEach((st, idx) => {
    const ring = addRing(st.x, st.z, '#3e8c92', 0.92, 1.16);
    starRings.push(ring);
    const sInter = {
      id: `star_${st.id}`, x: st.x, z: st.z, radius: 3.4,
      label: `点亮三界星序 · ${st.name}`,
      ring, active: true,
      action: () => {
        if (solvedPuzzles.has('stars')) return;
        if (idx === starStep) {
          ring.material.color.set('#ffd25a');
          starLinePts.push(new THREE.Vector3(st.x, 1.6, st.z));
          if (starLinePts.length >= 2) {
            starLineGeo.setFromPoints(starLinePts);
            starLine.visible = true;
          }
          starStep++;
          audio.chime([66 + starStep * 3, 74 + starStep * 2]);
          if (starStep >= STAR_ORDER.length) {
            bannerRise = true;
            markPuzzleSolved('stars', '✨ 三界星序连通！T 形帛画凌云升起！');
          } else if (onPuzzleToast) {
            onPuzzleToast(`✨ 星序 ${starStep}/4 点亮！下一处：${STAR_ORDER[starStep].name}`, 'gold');
          }
        } else {
          resetStarSequence();
          audio.flap(0.9, false, 0);
          if (onPuzzleToast) onPuzzleToast('⚠ 顺序不对！请按：玉璧 → 青龙 → 玉兔 → T 形帛画', 'warn');
        }
      },
    };
    starInters.push(sInter);
    interactables.push(sInter);
  });
  placeCutout('grain_sacks', -11, -28, { height: 1.45, radius: 17.5 });
  placeCutout('yellow_dog', -42, -16, { height: 1.35, radius: 17.0 });
  placeCutout('pottery_set', -13, -9.5, { height: 1.55, radius: 17.0 });
  placeCutout('lacquer_jar', -20, -29, { height: 1.45, radius: 17.5 });
  placeCutout('cat_box', -19, -19, { height: 1.35, radius: 17.5 });
  placeCutout('ear_cup', -37, -23, { height: 0.95, radius: 17.0 });
  placeCutout('ox_cart', -4, -24, { height: 4.0, radius: 18.5, clearR: 6.5 });
  placeCutout('fish', -29, -14.5, { height: 0.9, radius: 16.5 });
  placeCutout('seeds', -25, -14.5, { height: 0.65, radius: 16.5 });
  placeCutout('white_seeds', -21.5, -14.5, { height: 0.62, radius: 16.5 });
  placeCutout('mouse', -18.5, -15.0, { height: 0.55, radius: 16.5 });

  addRelicLamp('lacquer_jar', -31, -24, {
    title: '君幸食 · 狸猫纹漆食盘',
    tag: '真文物',
    fact: '1972 年长沙马王堆一号汉墓出土，盘心绘四只回首狸猫与云气纹，朱书「君幸食」，寓意“请您享用美食”。',
  }, '#d8a648', 1.15);
  addRelicLamp('boshanlu', -20, -24, {
    title: '甜瓜子与汉代粮仓',
    tag: '真文物',
    fact: '考古学家在辛追夫人食道与胃中发现了 138 粒半甜瓜子，印证她生前最后享用过清甜的夏瓜。',
  }, '#d8a648', 1.0);

  // =========================================================================
  // NE QUADRANT: 围合式西汉轪侯府邸与后园（完全退出环路，位于 x: 18..50, z: -60..-30，留足 >=4u 缓冲带！）
  // + 交互式双扇朱红府门（推开府门 100° 1.2s 缓动、关门挡路/开门放行、切夜自动关门！）
  // =========================================================================
  const S_M = 1.8;
  const mnPool = {};
  const placeMansionCard = (key, x, z, { meters = 2.0, yaw = 0, flipX = false, collideR = 0, radius = 16.0, clearR = 3.0, nightGlowY = 0, alwaysOpen = false } = {}) => {
    const height = Number((meters * S_M).toFixed(2));
    const pk = `${key}_${height}_${flipX ? 1 : 0}`;
    if (!mnPool[pk]) mnPool[pk] = cutouts.makeCardFrom(key, paper, { height, back: 'mirror', flipX, rim: 0 });
    const cardW = mnPool[pk].userData?.card?.width || height * 0.9;
    const obj = mnPool[pk].clone();
    let target = obj;
    if (nightGlowY > 0) {
      const grp = new THREE.Group();
      grp.add(obj);
      const halo = new THREE.Sprite(lanternHaloMat);
      halo.position.set(0, nightGlowY * S_M, 0.25);
      halo.scale.set(2.4, 2.4, 1);
      grp.add(halo);
      target = grp;
    }
    protectedSpots.push({ x, z, r: clearR });
    return placePopup(target, x, z, {
      yaw, size: Math.min(0.85, height * 0.12), radius, alwaysOpen,
      shadowW: Math.max(0.75, cardW * 0.52), collideR,
    });
  };

  // 1. 四面围墙首尾相接成完整闭环 (x: 18..50, z: -60..-30)，完全离开环路 (z=-22) >= 4.8u！
  for (const [cx, cz] of [[18, -30], [50, -30], [18, -60], [50, -60]]) {
    placeMansionCard('mn_wall_corner', cx, cz, { meters: 2.1, collideR: 1.5, clearR: 2.6, alwaysOpen: true });
  }
  // 南墙 (z = -30)：左右连续排满，中间留出 30.2..37.8 宽口让 main_gate 完整露出！
  for (const sx of [21.6, 25.0, 28.0, 40.0, 43.0, 46.4]) {
    placeMansionCard('mn_wall_straight', sx, -30, { meters: 2.0, collideR: 1.6, clearR: 2.4, alwaysOpen: true });
  }
  // 北墙 (z = -60)：首尾连续排满
  for (const nx of [21.6, 25.4, 29.2, 33.0, 36.8, 40.6, 44.4, 46.8]) {
    placeMansionCard('mn_wall_straight', nx, -60, { meters: 2.0, collideR: 1.6, clearR: 2.4, alwaysOpen: true });
  }
  // 东墙 (x = 50) & 西墙 (x = 18)：旋转 90° 首尾连续排满！
  for (const wz of [-33.6, -37.4, -41.2, -45.0, -48.8, -52.6, -56.4]) {
    placeMansionCard('mn_wall_straight', 18, wz, { meters: 2.0, yaw: Math.PI / 2, collideR: 1.6, clearR: 2.4, alwaysOpen: true });
    placeMansionCard('mn_wall_straight', 50, wz, { meters: 2.0, yaw: Math.PI / 2, collideR: 1.6, clearR: 2.4, alwaysOpen: true });
  }

  // 2. 南大门 main_gate (34, -30) + 双扇可推开朱红府门 (red_door 门扇严丝合缝嵌于门洞，左右门轴向内旋开 100°，1.2s 缓动！)
  placeMansionCard('mn_main_gate',   34.0, -30.0, { meters: 4.6, collideR: 0, clearR: 5.5, nightGlowY: 3.1, alwaysOpen: true });
  placeMansionCard('mn_stone_beast', 29.5, -27.4, { meters: 1.5, collideR: 0.85, clearR: 2.6, alwaysOpen: true });
  placeMansionCard('mn_stone_beast', 38.5, -27.4, { meters: 1.5, flipX: true, collideR: 0.85, clearR: 2.6, alwaysOpen: true });
  placeMansionCard('mn_screen_wall', 34.0, -34.6, { meters: 2.6, collideR: 1.35, clearR: 3.2, alwaysOpen: true });

  // Double-leaf animated vermilion wooden doors fitted precisely inside the punched archway of mn_main_gate!
  let gateOpen = false;
  let gateEverOpened = false;
  let gateAnim = 0; // 0 = closed, 1 = open 100° inward
  let forcedNpcBubble = null; // { name, line, until }
  let lastElapsed = 0;
  let lastCamYaw = 0;
  let lastCamX = 36, lastCamZ = 65;
  const dynamicColliders = [];
  const gateH = Number((4.6 * S_M).toFixed(2));
  const gateCardRef = mnPool[`mn_main_gate_${gateH}_0`];
  const gateW = gateCardRef?.userData?.card?.width || gateH * 0.978;
  const archLeftX = 34.0 + (0.302 - 0.5) * gateW;
  const archRightX = 34.0 + (0.598 - 0.5) * gateW;
  const archW = archRightX - archLeftX;
  const archBottomY = (1 - 0.785) * gateH;
  const archH = 0.556 * gateH; // full height from top stone step right up to the lintel!
  const singleLeafW = archW * 0.508;

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(archLeftX, archBottomY, -29.93);
  const leftDoorLeaf = cutouts.makeCardFrom('mn_red_door_leaf', paper, { height: archH, back: 'mirror', rim: 0 });
  const leafNaturalW = leftDoorLeaf.userData?.card?.width || singleLeafW;
  leftDoorLeaf.scale.x = singleLeafW / Math.max(0.3, leafNaturalW);
  leftDoorLeaf.position.x = singleLeafW * 0.5;
  leftDoorPivot.add(leftDoorLeaf);
  root.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(archRightX, archBottomY, -29.93);
  const rightDoorLeaf = cutouts.makeCardFrom('mn_red_door_leaf', paper, { height: archH, back: 'mirror', flipX: true, rim: 0 });
  rightDoorLeaf.scale.x = singleLeafW / Math.max(0.3, leafNaturalW);
  rightDoorLeaf.position.x = -singleLeafW * 0.5;
  rightDoorPivot.add(rightDoorLeaf);
  root.add(rightDoorPivot);

  const gateRing = addRing(34.0, -28.4, '#d8a648', 0.82, 1.06);
  const gateInter = {
    id: 'mansion_main_gate_door',
    x: 34.0, z: -28.5, radius: 3.0,
    label: '推开府门',
    ring: gateRing, active: true,
    action: () => {
      if (gateOpen) return;
      gateOpen = true;
      gateInter.active = false;
      gateRing.visible = false;
      if (audio.doorCreak) audio.doorCreak();
      else audio.flap(0.95, true, 0);
      audio.chime([62, 66, 69]);
      if (!gateEverOpened) {
        gateEverOpened = true;
        if (onPuzzleToast) onPuzzleToast('🚪 轪侯府门开了，家宴将启。', 'win');
      } else if (onPuzzleToast) {
        onPuzzleToast('🚪 朱红府门缓缓推开。', 'gold');
      }
      // Gatekeeper steps aside and welcomes the player!
      forcedNpcBubble = { name: '门房老伯', line: '“君幸食，里面请！”', until: lastElapsed + 5.2 };
    },
  };
  interactables.push(gateInter);

  updaters.push((_t, dt) => {
    const tgt = gateOpen ? 1 : 0;
    if (Math.abs(gateAnim - tgt) > 0.002) {
      const step = dt / 1.2; // 1.2s smooth opening duration!
      gateAnim = tgt > gateAnim ? Math.min(1, gateAnim + step) : Math.max(0, gateAnim - step);
      const ease = gateAnim * gateAnim * (3 - 2 * gateAnim);
      const maxAngle = THREE.MathUtils.degToRad(100);
      leftDoorPivot.rotation.y = ease * maxAngle;
      rightDoorPivot.rotation.y = -ease * maxAngle;
    }
  });

  // 3. 缓冲带花草 + 前庭马车（马车停大门外前庭，不进院！）
  for (const [bx, bz] of [[22, -26.5], [26, -26.5], [42, -26.5], [46, -26.5], [15.2, -34], [15.2, -42], [52.8, -34], [52.8, -42]]) {
    placeMansionCard('st_red_flowers', bx, bz, { meters: 0.65, collideR: 0, clearR: 1.2 });
  }
  placeCutout('horse_carriage', 43.2, -25.8, { height: 3.8, radius: 14.0, clearR: 4.5 });

  // 4. 前院主体建筑（严格按比例：正厅 5.5m、厢房 4.2m、凉亭 4.5m、楼阁 5.8m、回廊 3.4m）
  placeMansionCard('mn_main_hall', 34.0, -48.5, { meters: 5.5, collideR: 2.4, clearR: 6.0, nightGlowY: 3.4, alwaysOpen: true });
  placeMansionCard('mn_corridor',  26.4, -47.5, { meters: 3.4, collideR: 1.3, clearR: 3.5, alwaysOpen: true });
  placeMansionCard('mn_corridor',  41.6, -47.5, { meters: 3.4, flipX: true, collideR: 1.3, clearR: 3.5, alwaysOpen: true });
  placeMansionCard('mn_west_wing', 22.4, -40.5, { meters: 4.2, collideR: 1.8, clearR: 4.4, nightGlowY: 2.5, alwaysOpen: true });
  placeMansionCard('mn_east_wing', 45.6, -40.5, { meters: 4.2, collideR: 1.8, clearR: 4.4, nightGlowY: 2.5, alwaysOpen: true });
  placeMansionCard('mn_pavilion',  21.8, -48.8, { meters: 4.5, collideR: 1.6, clearR: 4.2, alwaysOpen: true });
  placeMansionCard('mn_tower',     46.2, -48.8, { meters: 5.8, collideR: 2.0, clearR: 5.0, nightGlowY: 3.8, alwaysOpen: true });

  // 5. 青砖院中陈设填空：云纹屏风 + 4 座交互青铜灯架 + 4 口大陶水缸 + 梅花/兰草/花草带 + 仅留 1 盏雁鱼灯
  placeMansionCard('mn_cloud_screen', 34.0, -43.5, { meters: 2.0, collideR: 0.9, clearR: 2.5 });
  const standCoords = [[29.0, -44.2], [39.0, -44.2], [29.0, -37.2], [39.0, -37.2]];
  standCoords.forEach(([sx, sz], idx) => {
    const obj = cutouts.makeCardFrom('mn_bronze_lamp_stand', paper, { height: 1.6 * S_M, back: 'mirror', rim: 0 });
    const grp = new THREE.Group();
    grp.add(obj);
    const halo = new THREE.Sprite(lanternHaloMat);
    halo.position.set(0, 1.35 * S_M, 0.2);
    halo.scale.set(2.0, 2.0, 1);
    halo.visible = lampStandState[idx] === 1;
    grp.add(halo);
    lampStandHalos.push(halo);
    protectedSpots.push({ x: sx, z: sz, r: 2.2 });
    placePopup(grp, sx, sz, { size: 0.42, radius: 14.0, shadowW: 0.72, collideR: 0.55 });
    const ring = addRing(sx, sz, lampStandState[idx] ? '#ffd25a' : '#5e4c3a', 0.52, 0.68);
    lampStandRings.push(ring);
    const stInter = {
      id: `stand_${idx}`, x: sx, z: sz, radius: 2.4,
      label: `点亮青铜灯架 #${idx + 1}（四架齐亮通关）`,
      ring, active: true,
      action: () => {
        if (solvedPuzzles.has('lights')) return;
        toggleStandAt(idx);
        syncStandVisuals();
        const litN = lampStandState.reduce((a, b) => a + b, 0);
        audio.chime([69 + (lampStandState[idx] ? 5 : 0)]);
        if (litN === 4) markPuzzleSolved('lights', '🏮 府邸青铜灯架全亮！万家灯火齐明！');
        else if (onPuzzleToast) onPuzzleToast(`🏮 青铜灯架已点亮 ${litN}/4 座（相邻一架同步翻转）`, 'gold');
      },
    };
    lampStandInters.push(stInter);
    interactables.push(stInter);
  });
  syncStandVisuals();

  for (const [vx, vz] of [[25.5, -37.2], [42.5, -37.2], [25.5, -44.2], [42.5, -44.2]]) {
    placeMansionCard('mn_water_vat', vx, vz, { meters: 0.95, collideR: 0.65, clearR: 2.0 });
  }
  placeMansionCard('mn_plum_tree',  23.8, -33.8, { meters: 2.8, collideR: 0.85, clearR: 2.8 });
  placeMansionCard('mn_plum_tree',  44.2, -33.8, { meters: 2.6, flipX: true, collideR: 0.85, clearR: 2.8 });
  for (const [ox, oz] of [[27.4, -33.8], [40.6, -33.8], [31.2, -40.8], [36.8, -40.8]]) {
    placeMansionCard('mn_orchid_pot', ox, oz, { meters: 0.75, collideR: 0.45, clearR: 1.6 });
  }
  for (const [fx, fz] of [[26.8, -40.5], [41.2, -40.5], [31.0, -35.8], [37.0, -35.8]]) {
    placeMansionCard('st_red_flowers', fx, fz, { meters: 0.62, collideR: 0, clearR: 1.2 });
  }

  // 6. 前院与后园分隔墙（z = -51.8）：左右连续矮墙 + red_door 朱红小门嵌入墙中
  for (const dx of [21.4, 24.4, 31.2, 35.0, 38.8, 42.6, 46.4]) {
    placeMansionCard('mn_wall_straight', dx, -51.8, { meters: 1.9, collideR: 1.5, clearR: 2.2, alwaysOpen: true });
  }
  placeMansionCard('mn_red_door', 27.6, -51.8, { meters: 2.3, collideR: 0, clearR: 2.6, alwaysOpen: true });

  // 后园园林（池塘/纯汉式木栈桥 pier_bridge 已统一由 BRIDGES[2] 挂载/水榭 4.5m/老松/修竹/叠石假山 — 不用后世石拱桥！）
  placeMansionCard('mn_pond_rocks',         31.2, -56.4, { meters: 1.8, collideR: 1.1, clearR: 2.6 });
  placeMansionCard('mn_waterside_pavilion', 41.2, -56.0, { meters: 4.5, collideR: 1.6, clearR: 4.0, nightGlowY: 2.8 });
  placeMansionCard('mn_old_pine',           21.8, -56.2, { meters: 3.6, collideR: 0.9, clearR: 3.0 });
  placeMansionCard('mn_bamboo',             25.8, -57.2, { meters: 3.2, collideR: 0.8, clearR: 2.8 });
  placeMansionCard('mn_bamboo',             46.2, -57.0, { meters: 3.2, flipX: true, collideR: 0.8, clearR: 2.8 });
  placeMansionCard('mn_rockery',            29.5, -57.4, { meters: 2.5, collideR: 1.1, clearR: 2.8 });
  placeMansionCard('mn_rockery2',           46.8, -53.5, { meters: 2.5, collideR: 1.1, clearR: 2.8 });

  // 府邸院内人物（严格 1.7m = 3.06u，全部鲜活动起来！）与文物
  placeCutout('lacquer_set', 31.5, -39.2, { height: 1.25, radius: 13.0 });
  const seEntry = placeCutout('lady_se', 26.5, -42.5, { height: 3.06, radius: 13.0 });
  const shengEntry = placeCutout('lady_sheng', 41.2, -42.5, { height: 3.06, radius: 13.0 });
  const danceEntry = placeCutout('lady_dance', 43.2, -39.2, { height: 3.06, radius: 13.0 });
  updaters.push((t) => {
    seEntry.hinge.pivot.rotation.z = Math.sin(t * 2.2) * 0.048;
    shengEntry.hinge.pivot.rotation.z = Math.sin(t * 1.9 + 1.1) * 0.042;
    danceEntry.hinge.pivot.rotation.z = Math.sin(t * 2.9) * 0.085;
    danceEntry.hinge.pivot.position.y = Math.abs(Math.sin(t * 2.9)) * 0.07;
  });

  // 辛追夫人：院中缓步踱步与停顿（带接触阴影、绕竖轴朝相机、动态跟随气泡！）
  const npcShadowGeo = new THREE.CircleGeometry(0.68, 16);
  npcShadowGeo.rotateX(-Math.PI / 2);
  const npcShadowMat = new THREE.MeshBasicMaterial({ color: '#2b1b0e', transparent: true, opacity: 0.24, depthWrite: false });

  const xzGrp = new THREE.Group();
  const xzPivot = new THREE.Group();
  const xzCard = cutouts.makeCardFrom('lady_standing', paper, { height: 3.06, back: 'mirror', rim: 0 });
  xzPivot.add(xzCard);
  xzGrp.add(xzPivot);
  const xzShadow = new THREE.Mesh(npcShadowGeo, npcShadowMat);
  xzShadow.position.y = 0.025;
  xzShadow.scale.set(1.0, 1, 0.65);
  xzGrp.add(xzShadow);
  xzGrp.position.set(34.0, 0.03, -41.8);
  root.add(xzGrp);
  const xzState = {
    x: 34.0, z: -41.8, seg: 0, pause: 3.2, phase: 0,
    pts: [[34.0, -41.8], [32.4, -40.6], [35.6, -40.6]],
  };
  dynamicColliders.push({ getPos: () => ({ x: xzState.x, z: xzState.z }), r: 0.55, isVisible: () => true });
  updaters.push((_t, dt) => {
    xzGrp.rotation.y = lastCamYaw;
    if (xzState.pause > 0) {
      xzState.pause = Math.max(0, xzState.pause - dt);
      xzPivot.position.y *= 0.82;
      xzPivot.rotation.z *= 0.82;
      return;
    }
    if (Math.hypot(lastHeroX - xzState.x, lastHeroZ - xzState.z) < 1.55) {
      xzPivot.position.y *= 0.82;
      return;
    }
    const nxt = (xzState.seg + 1) % xzState.pts.length;
    const [tx, tz] = xzState.pts[nxt];
    const dx = tx - xzState.x, dz = tz - xzState.z;
    const d = Math.hypot(dx, dz);
    const step = 1.05 * dt;
    if (d <= step + 0.05) {
      xzState.x = tx; xzState.z = tz; xzState.seg = nxt; xzState.pause = 3.5;
    } else {
      xzState.x += (dx / d) * step; xzState.z += (dz / d) * step;
      xzState.phase += step * 3.6;
      xzPivot.position.y = Math.abs(Math.sin(xzState.phase)) * 0.065;
      xzPivot.rotation.z = Math.sin(xzState.phase) * 0.025;
      if (Math.abs(dx) > 0.15) xzCard.scale.x = dx > 0 ? -1 : 1;
    }
    xzGrp.position.set(xzState.x, 0.03, xzState.z);
  });

  placeCutout('se_zither', 26.0, -35.8, { height: 1.4, radius: 13.0 });
  placeCutout('melon', 41.5, -35.8, { height: 0.72, radius: 13.0 });
  placeCutout('bronze_mirror', 24.4, -37.8, { height: 1.0, radius: 13.0 });

  // 素纱襌衣移出道路，置于府邸西厢房前 (25.0, -40.4)：加木架台座与金圈提示，严格按 1.8m 比例展示，不堵路！
  const sushaDisplay = new THREE.Group();
  const rackWoodMat = new THREE.MeshLambertMaterial({ color: '#5c361e' });
  const rackTrimMat = new THREE.MeshLambertMaterial({ color: '#8f5b32' });
  // Stepped wooden plinth pedestal
  const plinthA = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.88), rackWoodMat);
  plinthA.position.y = 0.08; plinthA.castShadow = plinthA.receiveShadow = true;
  const plinthB = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 0.70), rackTrimMat);
  plinthB.position.y = 0.22; plinthB.castShadow = plinthB.receiveShadow = true;
  sushaDisplay.add(plinthA, plinthB);
  // Upright timber rack posts + horizontal display crossbar (~1.8m scale total)
  for (const px of [-0.54, 0.54]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.52, 6), rackWoodMat);
    post.position.set(px, 1.52, -0.05);
    post.castShadow = true;
    sushaDisplay.add(post);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.88, 6), rackTrimMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 2.74, -0.05);
  topBar.castShadow = true;
  sushaDisplay.add(topBar);
  const sushaRelicCard = cutouts.makeCardFrom('susha_gown', paper, { height: 2.32, back: 'mirror', rim: 0 });
  sushaRelicCard.position.set(0, 0.36, 0.02);
  sushaDisplay.add(sushaRelicCard);
  protectedSpots.push({ x: 25.0, z: -40.4, r: 3.4 });
  placePopup(sushaDisplay, 25.0, -40.4, { size: 0.55, radius: 13.5, shadowW: 1.15, collideR: 0.72, alwaysOpen: true });

  // =========================================================================
  // 4-DIRECTION LIVING HAN NPCs (sheet14_npcs.jpg: maid/nightwatch/child/gatekeeper x front/side/back!)
  // =========================================================================
  const createFourDirNpc = ({
    keyPrefix, name, meters = 1.68, waypoints, speed = 1.8, pauseSec = 2.8,
    nightOnly = false, lanternGlow = false, spinOnPause = false, collideR = 0.52,
    lines = [], unlockedLines = [], customUpdate = null,
  }) => {
    const height = Number((meters * S_M).toFixed(2));
    const grp = new THREE.Group();
    const pivot = new THREE.Group();
    const spFront = cutouts.makeCardFrom(`${keyPrefix}_front`, paper, { height, back: 'mirror', rim: 0 });
    const spSide  = cutouts.makeCardFrom(`${keyPrefix}_side`,  paper, { height, back: 'mirror', rim: 0 });
    const spBack  = cutouts.makeCardFrom(`${keyPrefix}_back`,  paper, { height, back: 'mirror', rim: 0 });
    spSide.visible = false;
    spBack.visible = false;
    pivot.add(spFront, spSide, spBack);

    let lanternSprite = null;
    if (lanternGlow) {
      lanternSprite = new THREE.Sprite(lanternHaloMat);
      lanternSprite.position.set(-0.42, height * 0.44, 0.22);
      lanternSprite.scale.set(2.35, 2.35, 1);
      pivot.add(lanternSprite);
    }

    grp.add(pivot);
    const sh = new THREE.Mesh(npcShadowGeo, npcShadowMat);
    sh.position.y = 0.025;
    sh.scale.set(meters < 1.3 ? 0.78 : 1.0, 1, 0.65);
    grp.add(sh);

    const state = {
      x: waypoints[0][0], z: waypoints[0][1],
      seg: 0, pause: pauseSec * 0.5, walkPhase: Math.random() * 6,
      dir: 'front',
    };
    grp.position.set(state.x, 0.03, state.z);
    if (nightOnly) grp.visible = false;
    root.add(grp);

    const setFacing = (dx, dz, moving) => {
      if (!moving) {
        spFront.visible = true; spSide.visible = false; spBack.visible = false;
        if (lanternSprite) lanternSprite.position.x = -0.42;
        return;
      }
      if (Math.abs(dx) > Math.abs(dz) * 1.05) {
        spFront.visible = false; spSide.visible = true; spBack.visible = false;
        spSide.scale.x = dx > 0 ? -1 : 1; // side sprite faces West (-X); flipX faces East (+X)!
        if (lanternSprite) lanternSprite.position.x = dx > 0 ? 0.42 : -0.42;
      } else if (dz < 0) {
        spFront.visible = false; spSide.visible = false; spBack.visible = true;
        if (lanternSprite) lanternSprite.position.x = -0.35;
      } else {
        spFront.visible = true; spSide.visible = false; spBack.visible = false;
        if (lanternSprite) lanternSprite.position.x = -0.42;
      }
    };

    dynamicColliders.push({
      getPos: () => ({ x: state.x, z: state.z }),
      r: collideR,
      isVisible: () => grp.visible,
    });
    npcs.push({
      name, r: 4.8, lines, unlockedLines,
      getPos: () => ({ x: state.x, z: state.z }),
      isVisible: () => grp.visible,
    });

    updaters.push((t, dt) => {
      if (nightOnly) {
        grp.visible = nightActive;
        if (!grp.visible) return;
      }
      grp.rotation.y = lastCamYaw;
      if (lanternSprite) {
        const pulse = 2.2 + Math.sin(t * 5.2) * 0.25;
        lanternSprite.scale.set(pulse, pulse, 1);
      }
      if (customUpdate) {
        customUpdate({ t, dt, state, grp, pivot, setFacing });
        return;
      }
      const distHero = Math.hypot(lastHeroX - state.x, lastHeroZ - state.z);
      if (state.pause > 0) {
        state.pause = Math.max(0, state.pause - dt);
        setFacing(0, 1, false);
        if (spinOnPause) {
          pivot.position.y = Math.abs(Math.sin(t * 5.5)) * 0.08;
          pivot.rotation.z = Math.sin(t * 5.5) * 0.075;
        } else {
          pivot.position.y *= 0.82;
          pivot.rotation.z *= 0.82;
        }
        return;
      }
      if (distHero < 1.45) {
        setFacing(0, 1, false);
        pivot.position.y *= 0.82;
        pivot.rotation.z *= 0.82;
        return;
      }
      const nxt = (state.seg + 1) % waypoints.length;
      const [tx, tz] = waypoints[nxt];
      const dx = tx - state.x, dz = tz - state.z;
      const d = Math.hypot(dx, dz);
      const step = speed * dt;
      if (d <= step + 0.05) {
        state.x = tx; state.z = tz;
        state.seg = nxt;
        state.pause = pauseSec;
        setFacing(0, 1, false);
      } else {
        state.x += (dx / d) * step;
        state.z += (dz / d) * step;
        state.walkPhase += step * 3.8;
        pivot.position.y = Math.abs(Math.sin(state.walkPhase)) * 0.095;
        pivot.rotation.z = Math.sin(state.walkPhase) * 0.035;
        setFacing(dx, dz, true);
      }
      grp.position.set(state.x, 0.03, state.z);
    });

    return { grp, pivot, state, setFacing };
  };

  // 1. 侍女：端漆盘在正厅与东西厢房往返，每站停顿 3 秒
  createFourDirNpc({
    keyPrefix: 'npc_maid', name: '端盘侍女', meters: 1.62,
    waypoints: [[34.0, -45.2], [42.0, -40.8], [34.0, -45.2], [26.0, -40.8]],
    speed: 1.85, pauseSec: 3.0,
    lines: [
      '“君幸食，今日家宴有刚切好的甜瓜与鲜美羹汤！”',
      '“雁鱼灯该添油了，入夜后正厅和厢房都要亮堂堂的。”',
      '“刚把四只狸猫纹漆盘端去正厅，盘心小狸画得可灵动啦。”',
      '“东西厢房之间来回送茶水，容我站稳歇三息再走～”',
    ],
  });

  // 2. 巡夜人：只在夜晚出现，提灯绕轪侯府邸围墙外侧缓冲带巡逻一圈，灯真发光！
  createFourDirNpc({
    keyPrefix: 'npc_nightwatch', name: '巡夜更夫', meters: 1.72,
    waypoints: [[15.4, -26.8], [52.6, -26.8], [52.6, -62.4], [15.4, -62.4]],
    speed: 2.1, pauseSec: 1.6, nightOnly: true, lanternGlow: true,
    lines: [
      '“天干物燥，小心火烛！轪侯府四面围墙一切平安～”',
      '“入夜府门已自动落闩，小狸想进院可再推开朱红大门。”',
      '“雁鱼灯该添油了，我手里这盏油灯也得照亮整条围墙！”',
      '“每到三更，院里就有十五只小狸猫围着漆盘开夜宴呢。”',
    ],
  });

  // 3. 风车孩童：市集-游园沿安全石板路欢快奔跑，偶尔停下原地转风车！
  createFourDirNpc({
    keyPrefix: 'npc_child', name: '风车孩童', meters: 1.12,
    waypoints: [[18.0, -3.2], [2.2, -3.2], [-12.5, 2.2], [-18.5, 13.0], [-12.5, 2.2], [2.2, -3.2]],
    speed: 3.1, pauseSec: 2.8, spinOnPause: true, collideR: 0.42,
    lines: [
      '“呼呼～跑起来五彩纸风车转得飞快！小狸来追我呀！”',
      '“刚去游园看素纱襌衣，轻得像云一样，风一吹就飘起来！”',
      '“市集食摊蒸笼冒着白花花的热气，听说今日还有甜瓜呢！”',
      '“等会儿歇脚去莲池边看阿翁下六博棋吧！”',
    ],
  });

  // 4. 老门房：站大门内侧 (34, -31.8)，开门时侧身让路至 (36.5, -31.8) 并冒气泡「君幸食，里面请」
  createFourDirNpc({
    keyPrefix: 'npc_gatekeeper', name: '门房老伯', meters: 1.70,
    waypoints: [[34.0, -31.8]], speed: 1.9, pauseSec: 0, collideR: 0.48,
    lines: [
      '“君幸食，里面请！夫人正在正厅前候着各位贵客呢。”',
      '“府门前一对石辟邪镇宅纳福，绕过影壁便是青砖前院。”',
      '“院里青铜雁鱼灯该添油了，点亮四座灯架整座府邸更明亮。”',
      '“听说素纱衣轻得像云，就在府邸西廊和西南游园都能见到！”',
    ],
    customUpdate: ({ dt, state, grp, pivot, setFacing }) => {
      const targetX = gateOpen ? 36.5 : 34.0;
      const dx = targetX - state.x;
      if (Math.abs(dx) > 0.05) {
        const step = Math.min(Math.abs(dx), 2.0 * dt);
        state.x += Math.sign(dx) * step;
        state.walkPhase += step * 4.0;
        pivot.position.y = Math.abs(Math.sin(state.walkPhase)) * 0.075;
        setFacing(dx, 0, true);
      } else {
        state.x = targetX;
        pivot.position.y *= 0.82;
        setFacing(0, 1, false);
      }
      grp.position.set(state.x, 0.03, state.z);
    },
  });

  // =========================================================================
  // 烟火气：灶房烟囱炊烟粒子 + 食摊蒸笼热气 + 府邸晾衣绳挂素纱衣轻摆
  // =========================================================================
  const puffCv = document.createElement('canvas');
  puffCv.width = 64; puffCv.height = 64;
  const pg = puffCv.getContext('2d');
  const pgr = pg.createRadialGradient(32, 32, 4, 32, 32, 30);
  pgr.addColorStop(0, 'rgba(252, 248, 240, 0.72)');
  pgr.addColorStop(0.55, 'rgba(235, 228, 218, 0.34)');
  pgr.addColorStop(1, 'rgba(230, 224, 214, 0)');
  pg.fillStyle = pgr; pg.fillRect(0, 0, 64, 64);
  const puffTex = new THREE.CanvasTexture(puffCv);

  const smokeParticles = [];
  const addPuffEmitter = (ox, oy, oz, { count = 8, color = '#ece6dc', rise = 3.6, spread = 0.65, size0 = 0.65, size1 = 1.85, speed = 0.34 } = {}) => {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: puffTex, color, transparent: true, opacity: 0.45, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      root.add(sp);
      smokeParticles.push({
        sp, mat, ox, oy, oz, rise, spread, size0, size1, speed,
        age: i / count, ph: i * 1.37 + ox * 0.2,
      });
    }
  };
  // 灶房烟囱炊烟（两处灶棚屋顶袅袅炊烟）
  addPuffEmitter(-38.0, 5.6, -34.0, { count: 9, color: '#dfd6c8', rise: 4.4, spread: 0.9, size0: 0.75, size1: 2.2, speed: 0.28 });
  addPuffEmitter(-58.0, 5.2, -28.0, { count: 6, color: '#dfd6c8', rise: 3.8, spread: 0.8, size0: 0.65, size1: 1.9, speed: 0.26 });
  // 市集食摊蒸笼热气 + 灶棚蒸笼白汽
  addPuffEmitter(16.0, 2.35, -7.2,  { count: 8, color: '#ffffff', rise: 2.5, spread: 0.42, size0: 0.45, size1: 1.35, speed: 0.44 });
  addPuffEmitter(-39.1, 2.3, -33.2, { count: 6, color: '#ffffff', rise: 2.2, spread: 0.38, size0: 0.42, size1: 1.2,  speed: 0.42 });

  updaters.push((t, dt) => {
    for (const p of smokeParticles) {
      p.age = (p.age + dt * p.speed) % 1;
      const a = p.age;
      p.sp.position.set(
        p.ox + Math.sin(t * 1.4 + p.ph) * p.spread * a + a * 0.55,
        p.oy + a * p.rise,
        p.oz + Math.cos(t * 1.1 + p.ph) * (p.spread * 0.5) * a - a * 0.25,
      );
      const s = p.size0 + (p.size1 - p.size0) * a;
      p.sp.scale.set(s, s, 1);
      p.mat.opacity = Math.sin(a * Math.PI) * 0.58;
    }
  });

  // 府邸偏院晾衣绳挂素纱衣轻摆（位于西廊南侧 (24.0..27.0, -45.4)，空旷不挡路！）
  const laundryGrp = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: '#6b472b' });
  const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.55, 6);
  for (const lx of [-1.5, 1.5]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(lx, 1.27, 0);
    post.castShadow = true;
    laundryGrp.add(post);
  }
  const ropeGeo = new THREE.CylinderGeometry(0.018, 0.018, 3.05, 5);
  ropeGeo.rotateZ(Math.PI / 2);
  const ropeMesh = new THREE.Mesh(ropeGeo, new THREE.MeshLambertMaterial({ color: '#d8c49e' }));
  ropeMesh.position.set(0, 2.32, 0);
  laundryGrp.add(ropeMesh);

  const hangingGowns = [];
  // 中间挂轻盈素纱襌衣，两侧挂薄纱素绢轻摆
  const sushaPivot = new THREE.Group();
  sushaPivot.position.set(0, 2.30, 0);
  const sushaCard = cutouts.makeCardFrom('susha_gown', paper, { height: 1.55, back: 'mirror', rim: 0 });
  sushaCard.position.y = -1.52;
  sushaCard.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      o.material.transparent = true;
      o.material.opacity = 0.86;
    }
  });
  sushaPivot.add(sushaCard);
  laundryGrp.add(sushaPivot);
  hangingGowns.push({ pivot: sushaPivot, ph: 0 });

  for (const [cx, col, ph] of [[-0.92, '#f5ecd8', 1.4], [0.92, '#e2efe9', 2.7]]) {
    const cp = new THREE.Group();
    cp.position.set(cx, 2.30, 0);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 1.05),
      new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
    );
    cloth.position.y = -0.54;
    cp.add(cloth);
    laundryGrp.add(cp);
    hangingGowns.push({ pivot: cp, ph });
  }
  laundryGrp.position.set(25.4, 0.03, -45.4);
  root.add(laundryGrp);
  solidColliders.push({ x: 25.4, z: -45.4, r: 0.9 });
  updaters.push((t) => {
    for (const hg of hangingGowns) {
      hg.pivot.rotation.x = Math.sin(t * 2.1 + hg.ph) * 0.14 + 0.04;
      hg.pivot.rotation.z = Math.cos(t * 1.5 + hg.ph) * 0.045;
    }
  });

  // 全图仅保留 1 盏青铜雁鱼灯真文物（灯炉类统一 0.55m -> 1.0u！）
  addRelicLamp('yanyudeng', 34.0, -39.2, {
    title: '汉代彩绘青铜雁鱼灯',
    tag: '史实推断',
    fact: '西汉环保灯具代表：灯烟沿鸿雁颈部导入盛水雁腹，可过滤烟尘，与马王堆同属西汉贵族生活器用。',
  }, '#d8a648', 1.0);

  const sign = makeRotatableSign(paper, 0, 315);
  protectedSpots.push({ x: 27, z: -22, r: 4.5 });
  placePopup(sign, 27, -22, { size: 0.48, radius: 16.5, shadowW: 0.65, collideR: 0.65 });
  updaters.push((t, dt) => sign.userData.updateSpin(dt));
  const signRing = addRing(27, -22, '#d8a648', 0.65, 0.84);
  interactables.push({
    id: 'plaza_sign', x: 27, z: -22, radius: 2.6, label: '转动漆木印牌',
    ring: signRing, active: true,
    action: () => {
      const sym = sign.userData.rotateNext();
      audio.flap(0.45, true, 0);
      if (sym === 'star') audio.chime([74, 78, 81]);
    },
  });

  // =========================================================================
  // SW QUADRANT: 汉府游园与织锦素纱坊 (8 3D boxFold buildings + 49g Susha Gown + Daoyin!)
  // =========================================================================
  placeBoxBuilding('shop_silk',     -15, 11, { height: 7.0, depth: 3.4, wallCol: '#d4be96', roofCol: '#4d535c', seed: 106 });
  placeBoxBuilding('han_house',     -48, 12, { height: 5.6, depth: 3.2, wallCol: '#b6afa2', roofCol: '#6e6a62', seed: 114 });
  placeBoxBuilding('han_cottage',   -50, 26, { height: 6.0, depth: 3.4, wallCol: '#d4be96', roofCol: '#c69848', seed: 115 });
  placeBoxBuilding('han_stove_hut', -46, 40, { height: 5.8, depth: 3.2, wallCol: '#c8a678', roofCol: '#c69848', seed: 116 });
  placeBoxBuilding('han_granary',   -12, 41, { height: 6.4, depth: 3.4, wallCol: '#b88b58', roofCol: '#c69848', seed: 117 });
  placeBoxBuilding('shop_pottery',  -58, 18, { height: 6.2, depth: 3.2, wallCol: '#d4be96', roofCol: '#4d535c', seed: 128 });
  placeBoxBuilding('han_house',     -56, 34, { height: 5.4, depth: 3.0, wallCol: '#b6afa2', roofCol: '#6e6a62', seed: 129 });
  placeBoxBuilding('han_cottage',   -37, 46, { height: 5.8, depth: 3.2, wallCol: '#d4be96', roofCol: '#c69848', seed: 130 });
  placeCutout('market_stall_han',   -29, 43, { height: 4.4, radius: 18.5, clearR: 6.0 });
  placeCutout('silk_rolls', -15, 16.5, { height: 1.25, radius: 17.5 });
  // 人物统一 1.7m (3.06u)！素纱襌衣已移出道路、安放于府邸西厢房前木架台座！
  placeCutout('elder_cloth', -10, 17.5, { height: 3.06, radius: 17.5 });
  placeCutout('scroll', -39, 17, { height: 1.85, radius: 17.5 });
  placeCutout('brocade', -15, 22, { height: 1.85, radius: 17.5 });
  // 莲池岸边仅留荷叶（水里不放陆生草）+ 统一装配全图 6 座纯西汉双侧面立牌桥梁（木拱桥/浮桥×2/木栈桥×2/木梁桥）！
  for (const b of BRIDGES) {
    const bMesh = makeHanCutoutBridge(bridgeImgs, b.key, b, bridgeDeckMats);
    bMesh.position.set(b.x, 0, b.z);
    bMesh.rotation.y = b.rotY;
    root.add(bMesh);
    b._mesh = bMesh;
    if (b.key !== 'pier_bridge') {
      protectedSpots.push({ x: b.x, z: b.z, r: Math.max(6.2, b.span * 0.56) });
    }
  }
  // Gentle water swell on the two Xiang River pontoon bridges
  updaters.push((t) => {
    for (const b of BRIDGES) {
      if (b.bobPhase !== undefined && b._mesh?.userData?.sideGroup) {
        b._mesh.userData.sideGroup.position.y = Math.sin(t * 2.0 + b.bobPhase) * 0.025;
      }
    }
  });

  placeCutout('lotus_leaf', -34.2, 11.6, { height: 1.15, radius: 16.5, collide: false });
  placeCutout('lotus_leaf', -23.4, 13.8, { height: 1.10, radius: 16.5, flipX: true, collide: false });

  [['daoyin_red', -39, 31], ['daoyin_bow', -31, 33], ['daoyin_kick', -22, 33], ['daoyin_teal', -14, 34]].forEach(([dn, dx, dz], i) => {
    const entry = placeCutout(dn, dx, dz, { height: 3.06, radius: 17.0 });
    updaters.push((t) => { entry.hinge.sway = Math.sin(t * 2.0 + i * 1.4) * 0.05; });
  });
  placeCutout('sachet', -41, 24, { height: 0.72, radius: 16.5 });
  placeCutout('lingzhi', -24, 38, { height: 0.85, radius: 16.5 });
  placeCutout('brush', -34, 38, { height: 0.82, radius: 16.5 });
  placeCutout('inkstone', -18, 38, { height: 0.72, radius: 16.5 });
  placeCutout('herb1', -43, 35, { height: 0.95, radius: 16.5 });
  placeCutout('herb2', -11, 25, { height: 0.95, radius: 16.5 });
  placeCutout('herb3', -43, 15, { height: 1.0, radius: 16.5 });

  // 灯炉类文物统一 0.55m (1.0u)
  addRelicLamp('boshanlu', -32, 26, {
    title: '直裾素纱襌衣',
    tag: '真文物',
    fact: '马王堆一号汉墓出土，衣长 128 厘米却仅重 49 克，薄如蝉翼、轻若烟雾，代表西汉缫丝织造巅峰。',
  }, '#d8a648', 1.0);
  addRelicLamp('boshanlu', -20, 26, {
    title: '帛画《导引图》',
    tag: '真文物',
    fact: '马王堆三号汉墓出土，绘有 44 幅西汉健身吐纳动作，是迄今发现最早的彩绘气功体操图谱。',
  }, '#d8a648', 1.0);

  // =========================================================================
  // =========================================================================
  // SE QUADRANT: 隆重西汉天门礼制中轴（x = 36.0，南广场 → 石辟邪/灯架/旗幡 → 九级云阶 → 华表 → 9m 汉代双阙与云气门 → 升天祭坛与 T 形帛画 → 高空日月与盘绕双龙 + 流动云海！）
  // （已彻底删掉绿琉璃牌坊 han_gate 与地上双龙；湘江浮桥×2 与东支路木梁桥已统一由 BRIDGES 装配；棺椁 caskets 移归东南墓葬区！）
  // =========================================================================

  // Protect the compact Tianmen ceremonial axis from stray random trees!
  for (const tz of [31, 27, 23, 19]) {
    protectedSpots.push({ x: 36.0, z: tz, r: 6.2 });
  }

  // Shared permanent warm-gold & celadon soft celestial glow textures (0 extra PointLights -> 0 black-screen risk!)
  const makeCelestialGlowTex = (c0, c1, c2) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, c0); gr.addColorStop(0.45, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  };
  const tianmenGoldGlowMat = new THREE.SpriteMaterial({
    map: makeCelestialGlowTex('rgba(255,238,178,0.88)', 'rgba(248,196,96,0.34)', 'rgba(248,180,64,0)'),
    transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const tianmenJadeGlowMat = new THREE.SpriteMaterial({
    map: makeCelestialGlowTex('rgba(218,248,244,0.82)', 'rgba(116,204,198,0.30)', 'rgba(72,164,162,0)'),
    transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false,
  });

  const tmStandeeShadowGeo = new THREE.CircleGeometry(1, 20);
  tmStandeeShadowGeo.rotateX(-Math.PI / 2);
  const tmStandeeShadowMat = new THREE.MeshBasicMaterial({ color: '#2b1b0e', transparent: true, opacity: 0.24, depthWrite: false });
  const tmBillboards = [];
  const placeTianmenProp = (key, x, z, { height = 4.0, flip = false, collideR = 0, shadowScale = 0.48, glowMat = null, glowY = 0.6, glowScale = 3.2, swayAmp = 0, swayPh = 0, independentMat = false } = {}) => {
    const mesh = cutouts.makeStandeePlane(key, { height, alphaTest: 0.35, castShadow: true });
    if (independentMat && mesh.material) {
      mesh.material = mesh.material.clone();
      mesh.material.alphaTest = 0.05;
    }
    if (flip) mesh.scale.x = -1;
    const w = mesh.userData?.card?.width || height;
    const bb = new THREE.Group();
    bb.position.set(x, 0.03, z);
    bb.add(mesh);
    if (shadowScale > 0) {
      const sh = new THREE.Mesh(tmStandeeShadowGeo, tmStandeeShadowMat);
      sh.position.y = 0.015;
      sh.scale.set(w * shadowScale, 1, Math.min(2.6, w * shadowScale * 0.55));
      bb.add(sh);
    }
    let glowSprite = null;
    if (glowMat) {
      const gm = independentMat ? glowMat.clone() : glowMat;
      glowSprite = new THREE.Sprite(gm);
      glowSprite.position.set(0, height * glowY, 0.35);
      glowSprite.scale.set(glowScale, glowScale, 1);
      bb.add(glowSprite);
    }
    root.add(bb);
    tmBillboards.push({ bb, mesh, swayAmp, swayPh });
    if (collideR > 0) solidColliders.push({ x, z, r: collideR });
    protectedSpots.push({ x, z, r: Math.max(2.6, w * 0.45) });
    return { bb, mesh, glowSprite, x, z, w, h: height };
  };

  // 1. 紧凑对称仪仗中轴（x=36.0，广场缩小三分之一，石辟邪/青铜灯架/双排旗幡/华表成对等距紧排，绝无大片空地！）
  placeTianmenProp('mn_stone_beast', 31.6, 32.2, { height: 2.6, collideR: 0.85 });
  placeTianmenProp('mn_stone_beast', 40.4, 32.2, { height: 2.6, flip: true, collideR: 0.85 });

  placeTianmenProp('mn_bronze_lamp_stand', 32.0, 29.4, { height: 2.8, collideR: 0.5, glowMat: tianmenGoldGlowMat, glowY: 0.82, glowScale: 2.6 });
  placeTianmenProp('mn_bronze_lamp_stand', 40.0, 29.4, { height: 2.8, flip: true, collideR: 0.5, glowMat: tianmenGoldGlowMat, glowY: 0.82, glowScale: 2.6 });
  placeTianmenProp('mn_bronze_lamp_stand', 32.0, 26.4, { height: 2.8, collideR: 0.5, glowMat: tianmenGoldGlowMat, glowY: 0.82, glowScale: 2.6 });
  placeTianmenProp('mn_bronze_lamp_stand', 40.0, 26.4, { height: 2.8, flip: true, collideR: 0.5, glowMat: tianmenGoldGlowMat, glowY: 0.82, glowScale: 2.6 });

  placeTianmenProp('tm_banner_pole',  30.2, 30.0, { height: 5.5, collideR: 0.4, swayAmp: 0.045, swayPh: 0.2 });
  placeTianmenProp('tm_banner_pole',  41.8, 30.0, { height: 5.5, flip: true, collideR: 0.4, swayAmp: 0.045, swayPh: 1.6 });
  placeTianmenProp('tm_banner_pole2', 30.2, 26.8, { height: 5.7, collideR: 0.4, swayAmp: 0.045, swayPh: 2.8 });
  placeTianmenProp('tm_banner_pole2', 41.8, 26.8, { height: 5.7, flip: true, collideR: 0.4, swayAmp: 0.045, swayPh: 4.1 });

  // 2. 华表一对紧贴旗幡列收尾，直通升天祭坛自带石阶（已移除多余的独立云阶立牌 tm_cloud_steps！）
  placeTianmenProp('tm_huabiao', 30.4, 23.8, { height: 5.8, collideR: 0.6 });
  placeTianmenProp('tm_huabiao', 41.6, 23.8, { height: 5.8, flip: true, collideR: 0.6 });

  // 4. 汉代双阙紧贴祭坛左右两翼（x=27.2 & 44.8, z=20.4，高 7m -> 11.0u 全图最高但不压画面，靠近相机时 34% 半透明淡出！）
  const queLeft = placeTianmenProp('tm_que_tower', 27.2, 20.4, {
    height: 11.0, collideR: 1.9, glowMat: tianmenGoldGlowMat, glowY: 0.62, glowScale: 4.4, independentMat: true,
  });
  const queRight = placeTianmenProp('tm_que_tower', 44.8, 20.4, {
    height: 11.0, flip: true, collideR: 1.9, glowMat: tianmenGoldGlowMat, glowY: 0.62, glowScale: 4.4, independentMat: true,
  });
  const queTowers = [
    { ...queLeft,  alpha: 1.0 },
    { ...queRight, alpha: 1.0 },
  ];

  // 阙间云气门柔光幕（烘托双阙与祭坛，不遮挡台阶与帛画）
  const portalGlow = new THREE.Sprite(tianmenGoldGlowMat);
  portalGlow.position.set(36.0, 4.4, 20.2);
  portalGlow.scale.set(9.5, 8.6, 1);
  root.add(portalGlow);
  const portalJadeGlow = new THREE.Sprite(tianmenJadeGlowMat);
  portalJadeGlow.position.set(36.0, 3.4, 20.4);
  portalJadeGlow.scale.set(7.6, 6.4, 1);
  root.add(portalJadeGlow);

  // 5. 升天祭坛紧贴双阙后（z=19.8）+ T 形帛画紧立坛后正中（z=17.6），层层紧挨一框尽览！
  placeTianmenProp('tm_ascension_altar', 36.0, 19.8, { height: 5.0, collideR: 1.4, glowMat: tianmenGoldGlowMat, glowY: 0.72, glowScale: 5.4 });

  const bannerPivot = new THREE.Group();
  bannerPivot.position.set(36.0, 2.6, 17.6);
  const bannerCard = cutouts.makeStandeePlane('silk_banner', { height: 6.4, alphaTest: 0.35, castShadow: true });
  bannerPivot.add(bannerCard);
  const bannerAura = new THREE.Sprite(tianmenGoldGlowMat);
  bannerAura.position.set(0, 3.3, -0.2);
  bannerAura.scale.set(7.0, 8.6, 1);
  bannerPivot.add(bannerAura);
  root.add(bannerPivot);
  silkBannerMesh = bannerPivot;

  // 6. 高空环境收进双阙上方空域：金乌红日左、广寒玉兔右紧悬双阙顶上方 + 青龙/赤龙紧轨盘绕双阙上方 + 云海托祭坛脚下！
  const skySunGrp = new THREE.Group();
  skySunGrp.position.set(27.4, 8.8, 19.2);
  const sunMesh = cutouts.makeStandeePlane('tm_sun_crow', { height: 3.6, alphaTest: 0.35, castShadow: false });
  const sunHalo = new THREE.Sprite(tianmenGoldGlowMat);
  sunHalo.position.set(0, 1.8, -0.25); sunHalo.scale.set(6.0, 6.0, 1);
  skySunGrp.add(sunHalo, sunMesh);
  root.add(skySunGrp);

  const skyMoonGrp = new THREE.Group();
  skyMoonGrp.position.set(44.6, 8.8, 19.2);
  const moonMesh = cutouts.makeStandeePlane('tm_moon_rabbit', { height: 3.6, alphaTest: 0.35, castShadow: false });
  const moonHalo = new THREE.Sprite(tianmenJadeGlowMat);
  moonHalo.position.set(0, 1.8, -0.25); moonHalo.scale.set(5.8, 5.8, 1);
  skyMoonGrp.add(moonHalo, moonMesh);
  root.add(skyMoonGrp);

  // Floating Azure & Red Dragons tucked into the compact airspace right above Twin Que & Altar
  const skyAzureGrp = new THREE.Group();
  const azureMesh = cutouts.makeStandeePlane('tm_azure_dragon', { height: 4.1, alphaTest: 0.35, castShadow: false });
  const azureHalo = new THREE.Sprite(tianmenJadeGlowMat);
  azureHalo.position.set(0, 2.0, -0.2); azureHalo.scale.set(5.4, 5.4, 1);
  skyAzureGrp.add(azureHalo, azureMesh);
  root.add(skyAzureGrp);

  const skyRedGrp = new THREE.Group();
  const redMesh = cutouts.makeStandeePlane('tm_red_dragon', { height: 4.1, alphaTest: 0.35, castShadow: false });
  const redHalo = new THREE.Sprite(tianmenGoldGlowMat);
  redHalo.position.set(0, 2.0, -0.2); redHalo.scale.set(5.4, 5.4, 1);
  skyRedGrp.add(redHalo, redMesh);
  root.add(skyRedGrp);

  // Cloud sea tightly cradling the foot of the Ascension Altar & Twin Que bases!
  const cloudSeaItems = [];
  const cloudSpecs = [
    ['tm_cloud_sea_l', 31.6, 0.7, 19.6, 2.4, 0.0],
    ['tm_cloud_sea_r', 40.4, 0.7, 19.6, 2.4, 1.4],
    ['tm_cloud_sea_l', 33.4, 0.5, 18.0, 2.6, 2.3],
    ['tm_cloud_sea_r', 38.6, 0.5, 18.0, 2.6, 3.5],
    ['tm_cloud_sea_l', 25.8, 1.4, 20.8, 2.3, 0.8],
    ['tm_cloud_sea_r', 46.2, 1.4, 20.8, 2.3, 2.9],
    ['tm_cloud_sea_l', 36.0, 0.9, 16.4, 2.8, 4.2],
  ];
  for (const [ck, cx, cy, cz, ch, ph] of cloudSpecs) {
    const cg = new THREE.Group();
    const cm = cutouts.makeStandeePlane(ck, { height: ch, alphaTest: 0.35, castShadow: false });
    cg.add(cm);
    cg.position.set(cx, cy, cz);
    root.add(cg);
    cloudSeaItems.push({ grp: cg, cx, cy, cz, ph });
  }

  // Tianmen Night Star-River Canopy (夜里星河璀璨，0 extra PointLights!)
  const tmStarN = 150;
  const tmStarPos = new Float32Array(tmStarN * 3);
  const tmStarRng = rng(9918);
  for (let i = 0; i < tmStarN; i++) {
    const u = i / tmStarN;
    tmStarPos[i * 3]     = 14 + u * 44 + (tmStarRng() - 0.5) * 6;
    tmStarPos[i * 3 + 1] = 11.5 + Math.sin(u * Math.PI) * 9.5 + (tmStarRng() - 0.5) * 3.2;
    tmStarPos[i * 3 + 2] = 11 + tmStarRng() * 24;
  }
  const tmStarGeo = new THREE.BufferGeometry();
  tmStarGeo.setAttribute('position', new THREE.BufferAttribute(tmStarPos, 3));
  const tmStarMat = new THREE.PointsMaterial({ color: '#fff2c2', size: 0.65, transparent: true, opacity: 0.16, depthWrite: false });
  root.add(new THREE.Points(tmStarGeo, tmStarMat));

  // Animate Sky Sun/Moon, Orbiting Dragons (+ ascension on main-quest finale!), Flowing Cloud Sea & Celestial Glows!
  let ascensionBoost = 0;
  updaters.push((t, dt) => {
    for (const tb of tmBillboards) {
      tb.bb.rotation.y = lastCamYaw;
      if (tb.swayAmp > 0) tb.mesh.rotation.z = Math.sin(t * 2.4 + tb.swayPh) * tb.swayAmp;
    }
    const ascendTarget = (bannerRise || finaleActive) ? 1 : 0;
    ascensionBoost += (ascendTarget - ascensionBoost) * Math.min(1, dt * 1.4);

    // Sun & Moon hovering cleanly directly above the Twin Que roofs (all inside 1 panorama frame!)
    skySunGrp.position.y = 8.8 + Math.sin(t * 1.1) * 0.28 + ascensionBoost * 1.2;
    skySunGrp.rotation.y = lastCamYaw;
    skyMoonGrp.position.y = 8.8 + Math.cos(t * 1.1) * 0.28 + ascensionBoost * 1.2;
    skyMoonGrp.rotation.y = lastCamYaw;

    // Azure & Red Dragons orbiting tightly in the airspace directly over Twin Que & Altar
    const angA = t * 0.42;
    const angR = angA + Math.PI;
    const orbitRx = 6.2 - ascensionBoost * 1.0;
    const orbitRz = 2.0;
    const baseDragonY = 8.2 + ascensionBoost * 4.2;
    skyAzureGrp.position.set(36.0 + Math.cos(angA) * orbitRx, baseDragonY + Math.sin(t * 1.6) * 0.55, 19.0 + Math.sin(angA) * orbitRz);
    skyAzureGrp.rotation.y = lastCamYaw;
    azureMesh.scale.x = Math.sin(angA) >= 0 ? -1 : 1;

    skyRedGrp.position.set(36.0 + Math.cos(angR) * orbitRx, baseDragonY + Math.cos(t * 1.6) * 0.55, 19.0 + Math.sin(angR) * orbitRz);
    skyRedGrp.rotation.y = lastCamYaw;
    redMesh.scale.x = Math.sin(angR) >= 0 ? -1 : 1;

    // T-Banner unfolds wider & ascends majestically on finale!
    bannerPivot.rotation.y = lastCamYaw;
    bannerPivot.position.y = 2.6 + Math.sin(t * 1.4) * 0.14 + ascensionBoost * 3.8;
    const bScale = 1 + ascensionBoost * 0.32;
    bannerCard.scale.set(bScale, bScale, 1);

    // Dynamic Que Tower Translucent Fade:
    // When hero cat walks between/near the Twin Que, smoothly fade the Que tower closer to the camera
    // (or any Que blocking the sightline to hero/altar/T-banner), and smoothly restore when walking out!
    const inBetweenQue = lastHeroX >= 22.0 && lastHeroX <= 50.0 && lastHeroZ >= 14.5 && lastHeroZ <= 24.5;
    const dCamL = Math.hypot(lastCamX - queTowers[0].x, lastCamZ - queTowers[0].z);
    const dCamR = Math.hypot(lastCamX - queTowers[1].x, lastCamZ - queTowers[1].z);
    const blocksSight = (q, tx, tz) => {
      const vx = tx - lastCamX, vz = tz - lastCamZ;
      const lenSq = vx * vx + vz * vz;
      if (lenSq < 1) return false;
      const proj = ((q.x - lastCamX) * vx + (q.z - lastCamZ) * vz) / lenSq;
      if (proj <= 0.08 || proj >= 0.98) return false;
      const cx = lastCamX + vx * proj, cz = lastCamZ + vz * proj;
      return Math.hypot(q.x - cx, q.z - cz) < q.w * 0.52;
    };
    queTowers.forEach((q, idx) => {
      const otherDist = idx === 0 ? dCamR : dCamL;
      const myDist = idx === 0 ? dCamL : dCamR;
      const closerToCam = myDist < otherDist - 1.2 || (Math.abs(myDist - otherDist) <= 1.2 && Math.hypot(lastHeroX - q.x, lastHeroZ - q.z) < 12.5);
      const occludesKey = blocksSight(q, lastHeroX, lastHeroZ) || blocksSight(q, 36.0, 19.8) || blocksSight(q, 36.0, 17.6);
      const wantFade = (inBetweenQue && closerToCam) || occludesKey;
      const targetA = wantFade ? 0.36 : 1.0;
      q.alpha += (targetA - q.alpha) * Math.min(1, dt * 6.5);
      const mat = q.mesh.material;
      if (mat) {
        const isFaded = q.alpha < 0.98;
        if (mat.transparent !== isFaded) {
          mat.transparent = isFaded;
          mat.depthWrite = !isFaded;
          mat.needsUpdate = true;
        }
        mat.opacity = q.alpha;
      }
      if (q.glowSprite?.material) {
        q.glowSprite.material.opacity = tianmenGoldGlowMat.opacity * q.alpha;
      }
    });

    // Flowing cloud sea drift
    for (const cs of cloudSeaItems) {
      cs.grp.rotation.y = lastCamYaw;
      cs.grp.position.set(
        cs.cx + Math.sin(t * 0.45 + cs.ph) * 1.35,
        cs.cy + Math.cos(t * 0.75 + cs.ph) * 0.25,
        cs.cz + Math.cos(t * 0.38 + cs.ph) * 0.45,
      );
    }

    // Permanent soft celestial glow (balanced so carved altar steps stay crisp — never overexposed white!)
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    tianmenGoldGlowMat.opacity = (nightActive ? 0.36 : 0.22) + pulse * 0.06 + ascensionBoost * 0.10;
    tianmenJadeGlowMat.opacity = (nightActive ? 0.34 : 0.20) + pulse * 0.06 + ascensionBoost * 0.10;
    tmStarMat.opacity = nightActive ? (0.88 + pulse * 0.12) : (0.12 + ascensionBoost * 0.45);
  });

  // 东南边隅墓葬区（棺椁 caskets 彻底移归远隅墓葬区，天门广场只留仪仗成对排开！）+ 外围汉代民居（全部避让宽展双阙与祭坛视线）
  placeCutout('caskets', 55.8, 42.5, { height: 1.35, radius: 15.0 });
  placeCutout('lady_side', 24.8, 29.0, { height: 3.06, radius: 17.5 });
  placeCutout('groom_horse', 6, 18, { height: 3.5, radius: 18.0, clearR: 6.0 });
  placeCutout('jade_pendant', 12, 34, { height: 1.25, radius: 16.5 });
  placeBoxBuilding('han_cottage',    8, 39, { height: 5.8, depth: 3.2, wallCol: '#d4be96', roofCol: '#c69848', seed: 118 });
  placeBoxBuilding('han_house',     59, 13, { height: 5.6, depth: 3.2, wallCol: '#b6afa2', roofCol: '#6e6a62', seed: 119 });
  placeBoxBuilding('shop_pottery',  58, 30, { height: 6.4, depth: 3.4, wallCol: '#d4be96', roofCol: '#4d535c', seed: 120 });
  placeBoxBuilding('han_granary',   54, 44, { height: 6.4, depth: 3.4, wallCol: '#b88b58', roofCol: '#c69848', seed: 121 });
  placeBoxBuilding('shop_silk',     19, 46, { height: 6.2, depth: 3.2, wallCol: '#d4be96', roofCol: '#4d535c', seed: 131 });
  placeBoxBuilding('han_stove_hut',  9,  9, { height: 5.6, depth: 3.2, wallCol: '#c8a678', roofCol: '#c69848', seed: 133 });

  addRelicLamp('jade_bi', 30.2, 32.0, {
    title: '透雕龙纹青玉璧',
    tag: '真文物',
    fact: '西汉礼天重器，常与 T 形帛画相伴，象征沟通天地人神、引魂升仙的玉门通道。',
  }, '#3e8c92', 1.2);
  addRelicLamp('boshanlu', 30.6, 25.4, {
    title: '青铜博山炉',
    tag: '真文物',
    fact: '炉盖铸作海上仙山博山之形，点燃茅香、辛夷等香料后烟气从山峰孔洞袅袅升起，宛若仙境。',
  }, '#d8a648', 1.0);
  addRelicLamp('boshanlu', 41.4, 25.4, {
    title: '马王堆 T 形帛画',
    tag: '真文物',
    fact: '全长 205 厘米，自下而上绘地下、人间与天界三境：双龙穿璧、金乌蟾蜍玉兔，展现西汉宏大宇宙观。',
  }, '#d8a648', 1.0);
  addRelicLamp('boshanlu', 41.8, 32.0, {
    title: '盘上九狸 · 狸猫伴行',
    tag: '艺术演绎',
    fact: '以马王堆漆食盘狸猫纹为灵感衍生的立体纸艺形象，带你以小狸视角漫游西汉长沙国。',
  }, '#d8a648', 1.0);

  // =========================================================================
  // 3 IN-WORLD HAN TRADITIONAL GAMES TRIGGERS (投壶 / 六博 / 捞瓜子)
  // =========================================================================
  for (const [gid, gx, gz, glabel, gcol] of [
    ['scoop', -22, -17, '游艺 · 漆盘捞瓜子', '#d8a648'],
    ['touhu',  34, -18, '游艺 · 汉代投壶',   '#a83428'],
    ['liubo', -19,  21, '游艺 · 马王堆六博棋', '#3e8c92'],
  ]) {
    const ring = addRing(gx, gz, gcol, 0.72, 0.94);
    interactables.push({
      id: `hangame_${gid}`, x: gx, z: gz, radius: 2.8, label: glabel, ring, active: true,
      action: () => { if (onOpenHanGame) onOpenHanGame(gid); },
    });
  }

  // =========================================================================
  // NIGHT EXCLUSIVE EVENT: 15-CAT NIGHT BANQUET (狸猫夜宴开席! 0 extra textures!)
  // =========================================================================
  const nightBanquetGroup = new THREE.Group();
  nightBanquetGroup.visible = false;
  const nightCatA = cutouts.makeCardFrom('limao_front', paper, { height: 1.02, back: 'mirror', rim: 0 });
  const nightCatB = cutouts.makeCardFrom('limao_frog_front', paper, { height: 0.92, back: 'mirror', rim: 0 });
  const nightCats = [];
  for (let i = 0; i < 15; i++) {
    const ang = (i / 15) * Math.PI * 2;
    const rad = 5.4 + (i % 2) * 0.65;
    const cat = (i % 2 === 0 ? nightCatA : nightCatB).clone();
    cat.position.set(34 + Math.cos(ang) * rad, 0.03, -40 + Math.sin(ang) * rad);
    nightBanquetGroup.add(cat);
    nightCats.push({ mesh: cat, ph: i * 0.65 });
  }
  root.add(nightBanquetGroup);
  updaters.push((t) => {
    if (!nightBanquetGroup.visible) return;
    for (const nc of nightCats) {
      nc.mesh.position.y = 0.03 + Math.abs(Math.sin(t * 3.8 + nc.ph)) * 0.16;
      nc.mesh.rotation.z = Math.sin(t * 3.8 + nc.ph) * 0.08;
    }
  });

  // =========================================================================
  // NPC MINI-THEATERS (Multi-Line Cycling Dialogue Trees + Post-Discovery Lines!)
  // =========================================================================
  npcs.push(
    {
      name: '辛追夫人', r: 5.2,
      getPos: () => ({ x: xzState.x, z: xzState.z }),
      lines: [
        '“君幸食，今日家宴有刚冰镇好的夏令甜瓜，小狸别偷吃光了呀～”',
        '“雁鱼灯该添油了，今晚轪侯府开家宴，四座灯架都要点亮。”',
        '“西廊晾衣绳上那件素纱衣轻得像云，才四十九克呢。”',
        '“切到夜晚看看前院，十五只狸猫会围盘开夜宴！”',
      ],
      unlockedLines: [
        '“好乖的小狸！已经点亮这么多文物灯火，轪侯府满堂生辉啦！”',
        '“听说连天门的 T 形帛画都感应到你的灵气了呢～”',
      ],
    },
    {
      name: '抚瑟乐女', x: 26.5, z: -42.5, r: 5.0,
      lines: [
        '“二十五弦瑟音起，请小狸听一曲西汉清商丝竹。”',
        '“君幸食今日有甜瓜，弹完这一曲我也去尝一牙！”',
        '“走出府门听听市集人声、灶房柴火、湘水水声，各有意趣。”',
        '“前院四座青铜灯架暗藏玄机，全亮时整座府邸都会生辉！”',
      ],
      unlockedLines: [
        '“灯火渐明，二十五弦瑟声也更清亮了！”',
        '“小狸真是长沙国最懂雅乐的知音～”',
      ],
    },
    {
      name: '织锦老者', x: -10, z: 17.5, r: 5.0,
      lines: [
        '“这件素纱襌衣轻得像云，称一称才 49 克呢！”',
        '“游园莲池畔摆着马王堆出土的真六博棋具，快去下一局吧。”',
        '“四块发光汉砖要靠四只小狸排成一排同时踩住才能激活！”',
        '“若想留影，点右上角菜单开拍照模式再切个飞雪天气，绝美！”',
      ],
      unlockedLines: [
        '“这件素纱襌衣能在千年后仍被记住，老朽甚感欣慰。”',
        '“小狸们齐心协力的模样，真是游园里最美的景致！”',
      ],
    },
    {
      name: '导引小人', x: -31, z: 33, r: 5.5,
      lines: [
        '“伸臂弯腰、熊经鸟伸，随我一起习《导引图》吧！”',
        '“《导引图》共有 44 式，是两千多年前西汉人的健身操。”',
        '“带着身后四只小狸一起绕圈走，它们会乖乖排成一列跟着你！”',
        '“累了就点右下角小地图看看，四区方位一目了然。”',
      ],
      unlockedLines: [
        '“筋骨舒展、灯火通明，小狸真是养生达人！”',
      ],
    },
  );

  // =========================================================================
  // 4-ZONE THEMED FOREST, BAMBOO, BUSHES & ROCKS (strictly clear of roads/water/artifacts!)
  // =========================================================================
  const inLotusPond = (x, z) => ((x + 30) / 7.2) ** 2 + ((z - 14) / 4.2) ** 2 < 1.0;
  const inXiangRiver = (x, z) => {
    const dx = 38 - x, dz = 32 - z;
    if (dx < -4 || dz < -4) return false;
    return Math.abs(Math.hypot(dx, dz) - 26) < 3.4;
  };
  const onRingRoad = (x, z) =>
    (Math.abs(Math.abs(x) - 28) < 4.0 && Math.abs(z) < 28) ||
    (Math.abs(Math.abs(z) - 23) < 4.0 && Math.abs(x) < 32);
  const onBanquetCarpet = (x, z) => x > 14 && x < 54 && z > -63 && z < -26;

  // Protect all 6 roadside direction signs & milestones from tree canopy occlusion!
  for (const [sx, sz] of [[-7.8, -5.2], [7.8, -5.2], [-7.8, 5.2], [7.8, 5.2], [-24.2, -5.2], [24.2, -5.2]]) {
    protectedSpots.push({ x: sx, z: sz, r: 4.2 });
  }

  const isNearXiangRiver = (x, z) => {
    const dx = 38 - x, dz = 32 - z;
    if (dx < -4 || dz < -4) return false;
    return Math.abs(Math.hypot(dx, dz) - 26) < 4.9; // Keeps cypress trees & land grass strictly ON SHORE!
  };
  const isClearOfArtifacts = (px, pz, pad = 0) => {
    if (inLotusPond(px, pz) || isNearXiangRiver(px, pz) || onRingRoad(px, pz) || onBanquetCarpet(px, pz)) return false;
    for (const s of protectedSpots) {
      if (Math.hypot(px - s.x, pz - s.z) < Math.max(3.0, s.r - pad)) return false;
      // Keep 7.0u sightline clear directly south (in front) of every relic, building facade, NPC & sign!
      if (Math.abs(px - s.x) < 3.2 && pz > s.z && pz < s.z + 7.0) return false;
    }
    return true;
  };

  // =========================================================================
  // 17-SPECIES PAPERCRAFT CUTOUT FOREST (ZERO procedural code trees anywhere!)
  // 12 new from sheet15 (willow/locust/peach/wutong/jujube/persimmon/mulberry/elm/pear/apricot/maple/winter_tree)
  // + 5 existing cutouts (pine_tree/cypress_tree/bamboo_clump/plum_tree/old_pine) = 17 species!
  // Single-plane vertical standees rotating ONLY around Y axis toward camera, bottom-center anchor, alphaTest 0.35!
  // =========================================================================
  const ALL_17_TREES = [
    'tr_willow', 'tr_locust', 'tr_peach', 'tr_wutong', 'tr_jujube', 'tr_persimmon',
    'tr_mulberry', 'tr_elm', 'tr_pear', 'tr_apricot', 'tr_maple', 'tr_winter_tree',
    'st_pine_tree', 'st_cypress_tree', 'st_bamboo_clump', 'mn_plum_tree', 'mn_old_pine',
  ];
  const TREE_COLOR_GROUP = {
    tr_willow: 'green', tr_locust: 'green', tr_wutong: 'green', tr_mulberry: 'green', tr_elm: 'green', st_bamboo_clump: 'green',
    tr_peach: 'pink', tr_apricot: 'pink', mn_plum_tree: 'pink',
    tr_pear: 'white',
    tr_jujube: 'warm_fruit', tr_persimmon: 'warm_fruit', tr_maple: 'red',
    st_pine_tree: 'evergreen', st_cypress_tree: 'evergreen', mn_old_pine: 'evergreen',
    tr_winter_tree: 'bare',
  };
  const ZONE_TREE_POOLS = {
    // 灶房区：桑、枣、柿多，少量混种
    kitchen: [
      'tr_mulberry', 'tr_mulberry', 'tr_mulberry',
      'tr_jujube', 'tr_jujube', 'tr_jujube',
      'tr_persimmon', 'tr_persimmon', 'tr_persimmon',
      'tr_locust', 'tr_elm', 'tr_apricot', 'st_pine_tree', 'tr_wutong',
    ],
    // 家宴区：桃、杏、梨、梅、松、柏、老松多
    hall: [
      'tr_peach', 'tr_peach', 'tr_peach',
      'tr_apricot', 'tr_apricot', 'tr_apricot',
      'tr_pear', 'tr_pear', 'tr_pear',
      'mn_plum_tree', 'mn_plum_tree', 'mn_plum_tree',
      'st_pine_tree', 'st_pine_tree', 'st_cypress_tree', 'st_cypress_tree', 'mn_old_pine', 'mn_old_pine',
      'tr_wutong', 'tr_persimmon',
    ],
    // 游园区：柳、槐、梧桐、竹多
    courtyard: [
      'tr_willow', 'tr_willow', 'tr_willow',
      'tr_locust', 'tr_locust', 'tr_locust',
      'tr_wutong', 'tr_wutong', 'tr_wutong',
      'st_bamboo_clump', 'st_bamboo_clump', 'st_bamboo_clump',
      'tr_peach', 'tr_pear', 'tr_mulberry', 'mn_plum_tree',
    ],
    // 天门区：枫、榆、老松、柏多（冬枯树另行定点放置于墓葬/天门边缘 2 棵，芦苇点缀湘水岸！）
    heaven: [
      'tr_maple', 'tr_maple', 'tr_maple',
      'tr_elm', 'tr_elm', 'tr_elm',
      'mn_old_pine', 'mn_old_pine', 'st_cypress_tree', 'st_cypress_tree',
      'tr_willow', 'tr_wutong', 'st_pine_tree',
    ],
  };

  // Pre-build 1 pooled base standee per species (4.5m manifest baseline -> 5.4u; bamboo 4.5u)
  const treeBasePool = {};
  for (const key of ALL_17_TREES) {
    const baseH = key === 'st_bamboo_clump' ? 4.5 : 5.4;
    treeBasePool[key] = cutouts.makeStandeePlane(key, { height: baseH, alphaTest: 0.35 });
  }
  const treeBillboards = [];
  const treeStats = {
    codeTreesRemaining: 0,
    totalTrees: 0,
    speciesCounts: Object.fromEntries(ALL_17_TREES.map((k) => [k, 0])),
    byZone: { kitchen: {}, hall: {}, courtyard: {}, heaven: {} },
  };
  // Count existing Mansion plum/old_pine trees so audit reflects whole world accurately
  treeStats.speciesCounts.mn_plum_tree += 2;
  treeStats.speciesCounts.mn_old_pine += 1;

  // ALL code-drawn green mounds & paper rocks removed! Replaced by real sheet17 mountains & rocks + sheet16 grass!
  const fenceTpl = makePaperFence(paper, 1801);

  const placedTrees = [];
  let lastPickedSpecies = '';
  const rd = rng(888);
  const trd = rng(202615); // Dedicated RNG for species/scale/flip so exact original (px, pz) positions stay preserved!

  const pickTreeSpecies = (px, pz, zoneId) => {
    const pool = ZONE_TREE_POOLS[zoneId];
    // Gather nearby species & color groups so same species never line up and same colors never clump!
    const nearSpecies = new Set();
    const nearColors = new Set();
    for (const pt of placedTrees) {
      const d = Math.hypot(px - pt.x, pz - pt.z);
      if (d < 10.5) nearSpecies.add(pt.species);
      if (d < 7.2) nearColors.add(TREE_COLOR_GROUP[pt.species]);
    }
    // Guarantee every species in this zone's pool appears at least once!
    const missingInZone = pool.filter((k) => treeStats.speciesCounts[k] === 0 && !nearSpecies.has(k));
    if (missingInZone.length > 0) return missingInZone[0];

    const strict = pool.filter((k) => k !== lastPickedSpecies && !nearSpecies.has(k) && !nearColors.has(TREE_COLOR_GROUP[k]));
    if (strict.length > 0) return strict[Math.floor(trd() * strict.length)];
    const relaxed = pool.filter((k) => k !== lastPickedSpecies && !nearSpecies.has(k));
    if (relaxed.length > 0) return relaxed[Math.floor(trd() * relaxed.length)];
    const fallback = pool.filter((k) => k !== lastPickedSpecies);
    return fallback[Math.floor(trd() * fallback.length)] || pool[0];
  };

  const spawnCutoutTree = (key, px, pz, sc, flip, zoneId) => {
    const mesh = treeBasePool[key].clone();
    mesh.scale.set(flip ? -sc : sc, sc, 1);
    const bb = new THREE.Group();
    bb.add(mesh);
    treeBillboards.push(bb);
    const w = (treeBasePool[key].userData?.card?.width || 4.0) * sc;
    placePopup(bb, px, pz, { size: 0.6, radius: 12.0, shadowW: Math.max(1.05, Math.min(2.1, w * 0.44)), collideR: 0.72 });
    placedTrees.push({ x: px, z: pz, species: key });
    lastPickedSpecies = key;
    treeStats.totalTrees++;
    treeStats.speciesCounts[key] = (treeStats.speciesCounts[key] || 0) + 1;
    treeStats.byZone[zoneId][key] = (treeStats.byZone[zoneId][key] || 0) + 1;
  };

  for (let i = 0; i < 960; i++) {
    const px = -70 + rd() * 140;
    const pz = -60 + rd() * 120;
    if (Math.hypot(px, pz) < 7.6) continue;
    if (Math.abs(px) < 5.6 || Math.abs(pz) < 5.6) continue; // Keep road edges & sightlines crisp!
    if (!isClearOfArtifacts(px, pz, 1.0)) continue;
    let tooClose = false;
    for (const pt of placedTrees) {
      if (Math.hypot(px - pt.x, pz - pt.z) < 2.6) { tooClose = true; break; }
    }
    if (tooClose) continue;

    const zoneId = px < 0 && pz < 0 ? 'kitchen' : px >= 0 && pz < 0 ? 'hall' : px < 0 && pz >= 0 ? 'courtyard' : 'heaven';
    const species = pickTreeSpecies(px, pz, zoneId);
    const rawSc = 0.8 + trd() * 0.5; // Exact 0.8–1.3x random scale!
    const nearRoadOrEdge = Math.abs(px) < 9.5 || Math.abs(pz) < 9.5;
    const sc = nearRoadOrEdge ? Math.min(rawSc, 1.0) : rawSc;
    const flip = trd() < 0.5;
    // Preserve rd() draw parity from previous sc/yaw & undergrowth draws so exact tree positions stay stable!
    rd(); rd();
    for (let k = 0; k < 3; k++) { rd(); rd(); rd(); }
    spawnCutoutTree(species, px, pz, sc, flip, zoneId);
  }

  // 天门南广场外缘补满枫/榆/老松与紫花芦苇花带（不留大片米白空地，中轴礼道留空！）
  for (const [tk, tx, tz, sc, flip] of [
    ['tr_maple',    22.8, 33.5, 0.96, false],
    ['tr_elm',      23.2, 41.2, 0.92, true],
    ['mn_old_pine', 48.8, 32.8, 0.98, true],
    ['tr_maple',    48.4, 41.6, 0.94, false],
    ['tr_elm',      24.2, 24.5, 0.88, false],
    ['mn_old_pine', 48.5, 22.8, 0.92, true],
  ]) {
    spawnCutoutTree(tk, tx, tz, sc, flip, 'heaven');
  }

  // 冬枯树（tr_winter_tree）：仅在东南墓葬/天门边缘定点放置 2 棵，营造苍凉古意而不乱入其他区！
  for (const [wx, wz, sc, flip] of [[52.5, 19.5, 1.08, false], [44.5, 39.5, 0.96, true]]) {
    spawnCutoutTree('tr_winter_tree', wx, wz, sc, flip, 'heaven');
  }

  // 家宴区府邸外围黄沙空地点缀观景汉树（避开前庭石板、环路、马车与巡夜路线！）
  for (const [tk, tx, tz, sc, flip] of [
    ['tr_peach',    22.2, -25.4, 0.88, false],
    ['tr_apricot',  14.2, -37.5, 0.92, true],
    ['st_pine_tree',55.4, -25.6, 0.94, false],
    ['tr_pear',     55.8, -38.0, 0.90, true],
    ['mn_old_pine', 56.2, -52.5, 0.92, false],
  ]) {
    spawnCutoutTree(tk, tx, tz, sc, flip, 'hall');
  }

  // 天门紧凑广场四周成排围合林带（紧贴广场西/东/南三面边缘成组围合，彻底收住边界，不再空地连空地！）
  for (const [tk, tx, tz, sc, flip] of [
    // 西缘围合（贴西广场边缘 x: 23.6..25.6）
    ['tr_maple',       25.0, 32.8, 0.94, false],
    ['st_cypress_tree',24.4, 29.0, 0.98, true],
    ['tr_elm',         24.8, 25.6, 0.92, false],
    ['mn_old_pine',    22.6, 22.4, 0.96, true],
    ['tr_willow',      21.8, 30.8, 0.94, false],
    ['st_pine_tree',   21.5, 35.8, 0.98, true],
    // 东缘围合（贴东广场边缘 x: 46.4..52.5）
    ['tr_maple',       47.0, 32.8, 0.95, true],
    ['st_cypress_tree',47.6, 29.0, 0.98, false],
    ['tr_elm',         47.2, 25.6, 0.92, true],
    ['mn_old_pine',    49.4, 22.0, 0.98, false],
    ['tr_maple',       51.2, 26.8, 0.92, true],
    ['st_pine_tree',   51.0, 33.4, 1.00, false],
    ['tr_willow',      49.8, 36.5, 0.94, true],
    // 南缘双翼围合（z: 35.2..39.5，正中留出宽敞入口 x=32..40）
    ['mn_old_pine',    29.6, 36.4, 0.92, false],
    ['tr_maple',       26.8, 37.8, 0.96, true],
    ['st_pine_tree',   24.2, 41.2, 1.02, false],
    ['mn_old_pine',    42.4, 36.4, 0.92, true],
    ['tr_maple',       45.2, 37.8, 0.96, false],
    ['st_cypress_tree',48.2, 40.6, 1.02, true],
    ['tr_elm',         31.0, 41.5, 0.92, false],
    ['tr_elm',         41.0, 41.5, 0.92, true],
    ['st_pine_tree',   36.0, 44.2, 0.96, false],
  ]) {
    spawnCutoutTree(tk, tx, tz, sc, flip, 'heaven');
  }

  // 天门区湘水岸边与水际芦苇丛（st_reeds），呼应“水里只留芦苇、菖蒲、礁石”！
  const reedBase = cutouts.makeStandeePlane('st_reeds', { height: 1.48, alphaTest: 0.35, castShadow: false });
  for (const [rx, rz, fl] of [
    [13.5, 16.0, false], [17.8, 12.2, true], [23.2, 8.6, false],
    [12.4, 30.8, true], [18.5, 34.5, false], [24.0, 15.2, true],
    [34.5, 9.4, false], [40.5, 11.2, true],
  ]) {
    const rm = reedBase.clone();
    const rsc = 0.85 + trd() * 0.35;
    rm.scale.set(fl ? -rsc : rsc, rsc, 1);
    const rbb = new THREE.Group();
    rbb.add(rm);
    treeBillboards.push(rbb);
    placePopup(rbb, rx, rz, { size: 0.32, radius: 11.5, shadowW: 0.65, collideR: 0 });
  }

  // =========================================================================
  // 远山与山石素材包（sheet17_mountains.jpg，彻底替代代码画的山包！shore_stones 与黑云 steep_mountain 不上场！）
  //   1. 远山 5 种（8-10m，放世界边缘与河对岸远处，大小错落、远淡近浓、不排一排、不入河，山脚配接触阴影与草丛遮边！）
  //   2. 山石 5 种（river_rocks 放河中礁石/岸边，stone_hill/peak_rock/stacked_rocks/cave_rock 放岸边与游园，1.2-4m！）
  // =========================================================================
  const rockShadowGeo = new THREE.CircleGeometry(1, 20);
  rockShadowGeo.rotateX(-Math.PI / 2);
  const rockShadowMat = new THREE.MeshBasicMaterial({ color: '#2b1b0e', transparent: true, opacity: 0.22, depthWrite: false });
  const mountainFooterPositions = []; // Grass tufts placed around every mountain/rock base right after grass pool init!

  const placeMountainOrRock = (key, x, z, { meters = 4.5, flip = false, tint = '#ffffff', haze = 0, collideR = 0, castShadow = true, isMountain = false } = {}) => {
    const h = Number((meters * 1.65).toFixed(2));
    const mesh = cutouts.makeStandeePlane(key, { height: h, alphaTest: 0.35, castShadow, tint, haze });
    if (flip) mesh.scale.x = -1;
    const w = mesh.userData?.card?.width || h;
    const bb = new THREE.Group();
    bb.position.set(x, 0.02, z);
    bb.add(mesh);
    // Elliptical contact shadow at foot of mountain/rock
    const sh = new THREE.Mesh(rockShadowGeo, rockShadowMat);
    sh.position.y = 0.015;
    sh.scale.set(w * 0.46, 1, Math.min(2.4, w * 0.20));
    bb.add(sh);
    root.add(bb);
    treeBillboards.push(bb);
    if (collideR > 0) solidColliders.push({ x, z, r: collideR });
    mountainFooterPositions.push({ x, z, w, isMountain });
  };

  // 1. 远山（缩小至一半 4.0–5.4m，退至世界边缘、山脚离可走区 WALK_BOUNDS 至少 10–20u，双层错落重叠 + 淡雾色调！
  //    家宴区背景采用淡雅 layered_mountains + pine_mountain；红山 autumn_mountain 仅在天门远角小面积淡雾点缀 1 座！）
  const distantMountains = [
    // NE 家宴区北侧 & 东侧：双层前后错落重叠，淡雅雾气色调（z: -74..-80，离可走区 z=-64 达 10-16u！）
    ['mt_layered_mountains',  16, -79, 5.2, false, '#c4d4d8', 0.50],
    ['mt_layered_mountains',  38, -80, 5.4, true,  '#c2d2d6', 0.52],
    ['mt_pine_mountain',      62, -79, 5.0, false, '#c8d6d2', 0.48],
    ['mt_pine_mountain',       8, -74, 4.3, true,  '#d6e2de', 0.30],
    ['mt_pine_mountain',      28, -75, 4.5, false, '#d6e2de', 0.30],
    ['mt_layered_mountains',  50, -74, 4.4, false, '#d2e0e2', 0.32],
    ['mt_pine_mountain',      76, -68, 4.5, true,  '#d4e0dc', 0.32],
    ['mt_layered_mountains',  82, -55, 5.1, true,  '#c4d4d8', 0.50],
    ['mt_layered_mountains',  76, -42, 4.3, false, '#d2e0e2', 0.32],
    ['mt_pine_mountain',      83, -29, 4.8, false, '#cad6d2', 0.46],
    ['mt_pine_mountain',      75, -16, 4.2, true,  '#d6e2de', 0.30],
    // NW 灶房区北侧 & 西侧：淡青层山与松林远山（无艳红山！）
    ['mt_layered_mountains', -54, -79, 5.0, false, '#c4d4d8', 0.50],
    ['mt_pine_mountain',     -34, -75, 4.4, true,  '#d6e2de', 0.32],
    ['mt_green_hill',        -14, -79, 4.7, false, '#ccd8d6', 0.44],
    ['mt_pine_mountain',     -78, -52, 4.7, false, '#ccd8d4', 0.44],
    ['mt_layered_mountains', -82, -26, 5.1, true,  '#c4d4d8', 0.50],
    ['mt_green_hill',        -75,  -4, 4.3, false, '#d4dedc', 0.34],
    // SW 游园区西侧 & 南侧远景（离可走区 >= 11u）
    ['mt_waterfall_mountain',-79,  24, 4.7, true,  '#cce0e0', 0.42],
    ['mt_pine_mountain',     -76,  48, 4.5, false, '#d2deda', 0.38],
    ['mt_layered_mountains', -54,  68, 5.1, false, '#c4d4d8', 0.50],
    ['mt_pine_mountain',     -24,  65, 4.4, true,  '#d4e0dc', 0.34],
    ['mt_layered_mountains',   8,  68, 4.9, true,  '#c4d4d8', 0.48],
    // SE 天门区河对岸与东南外围：层次远山围合边界（收住广场外缘视野，不再空地连空地！）
    ['mt_waterfall_mountain', 68,  10, 4.9, false, '#cee0e0', 0.36],
    ['mt_layered_mountains',  72,  24, 5.4, true,  '#c4d4d8', 0.44],
    ['mt_pine_mountain',      68,  38, 4.8, false, '#d0dcd8', 0.34],
    ['mt_layered_mountains',  76,  48, 5.2, false, '#c2d2d6', 0.48],
    ['mt_autumn_mountain',    72,  56, 4.1, true,  '#d4c4b8', 0.48],
    ['mt_pine_mountain',      52,  58, 4.7, false, '#cedad6', 0.38],
    ['mt_layered_mountains',  34,  62, 5.1, true,  '#c6d6da', 0.44],
    ['mt_green_hill',         18,  60, 4.6, false, '#ccd8d6', 0.42],
  ];
  for (const [mk, mx, mz, meters, flip, tint, haze] of distantMountains) {
    placeMountainOrRock(mk, mx, mz, { meters, flip, tint, haze, collideR: 0, castShadow: false, isMountain: true });
  }

  // 2. 河中礁石（水里只留芦苇、菖蒲、礁石！避开两座拱桥）
  for (const [rx, rz, meters, flip] of [
    [17.6, 16.2, 1.35, false],
    [22.8, 11.5, 1.55, true],
    [13.4, 33.6, 1.40, false],
    [37.4,  6.5, 1.50, true],
  ]) {
    placeMountainOrRock('rk_river_rocks', rx, rz, { meters, flip, collideR: 0 });
  }

  // 3. 河岸与游园山石（stone_hill / peak_rock / stacked_rocks / cave_rock，1.6-3.8m，山前留空地不挡路与文物！）
  for (const [rk, rx, rz, meters, flip, cr] of [
    // 湘水岸边山石
    ['rk_stacked_rocks',  10.2, 18.8, 2.3, false, 1.0],
    ['rk_peak_rock',      20.6,  6.2, 2.0, true,  0.9],
    ['rk_stone_hill',     52.2, 16.5, 3.2, false, 1.1],
    ['rk_cave_rock',      52.5, 28.5, 3.6, true,  1.4],
    ['rk_stacked_rocks',  23.2, 39.2, 2.4, true,  1.0],
    ['rk_river_rocks',    33.2, 11.0, 1.4, false, 0.7],
    // 西南游园莲池畔与园角山石
    ['rk_stacked_rocks', -39.2, 10.6, 2.6, false, 1.1],
    ['rk_stone_hill',    -40.5, 19.6, 3.1, true,  1.0],
    ['rk_peak_rock',     -21.2,  9.4, 1.8, false, 0.85],
    ['rk_cave_rock',     -46.5, 33.0, 3.5, false, 1.4],
  ]) {
    placeMountainOrRock(rk, rx, rz, { meters, flip, collideR: cr });
  }

  // Keep every single-plane tree, mountain & rock standee rotating ONLY around vertical Y axis to face camera!
  updaters.push(() => {
    for (const bb of treeBillboards) bb.rotation.y = lastCamYaw;
  });

  // Expose live self-check audit for automated & browser QA verification!
  treeStats.all17Present = ALL_17_TREES.every((k) => (treeStats.speciesCounts[k] || 0) > 0);
  treeStats.speciesPresentCount = ALL_17_TREES.filter((k) => (treeStats.speciesCounts[k] || 0) > 0).length;
  treeStats.codeHillsRemaining = 0;
  treeStats.distantMountainsCount = distantMountains.length;
  window.__treeAudit = treeStats;

  // =========================================================================
  // 20-SPECIES PAPERCRAFT CUTOUT GRASS & WILDFLOWERS (ZERO code-drawn grass!)
  // 16 new from sheet16 + 4 existing from sheet12 = 20 species, 0.6m baseline,
  // 0.7–1.4x random scale, random mirror, Y-axis camera standee, alphaTest 0.35,
  // ZERO collision, randomized per-tuft breeze sway!
  // =========================================================================
  const ALL_20_GRASS = [
    'gr_green_grass', 'gr_dry_grass', 'gr_red_wildflowers', 'gr_white_wildflowers',
    'gr_yellow_wildflowers', 'gr_purple_wildflowers', 'gr_reed', 'gr_fern',
    'gr_tall_grass', 'gr_ground_grass', 'gr_orchid_grass', 'gr_mugwort',
    'gr_dandelion', 'gr_foxtail', 'gr_calamus', 'gr_blue_wildflowers',
    'st_grass_tuft', 'st_red_flowers', 'st_white_flowers', 'st_reeds',
  ];
  const ZONE_GRASS_POOLS = {
    // 灶房区：麦黄枯草、艾草、狗尾巴草为主
    kitchen: [
      'gr_dry_grass', 'gr_dry_grass', 'gr_dry_grass',
      'st_grass_tuft', 'st_grass_tuft',
      'gr_mugwort', 'gr_mugwort', 'gr_mugwort',
      'gr_foxtail', 'gr_foxtail', 'gr_foxtail',
      'gr_yellow_wildflowers', 'gr_ground_grass', 'gr_tall_grass', 'gr_green_grass',
    ],
    // 家宴区：红白野花、兰草为主
    hall: [
      'gr_red_wildflowers', 'gr_red_wildflowers', 'gr_red_wildflowers',
      'st_red_flowers', 'st_red_flowers',
      'gr_white_wildflowers', 'gr_white_wildflowers', 'gr_white_wildflowers',
      'st_white_flowers', 'st_white_flowers',
      'gr_orchid_grass', 'gr_orchid_grass', 'gr_orchid_grass',
      'gr_yellow_wildflowers', 'gr_green_grass', 'gr_ground_grass',
    ],
    // 游园区：青绿草、蕨、蒲公英为主
    courtyard: [
      'gr_green_grass', 'gr_green_grass', 'gr_green_grass',
      'gr_fern', 'gr_fern', 'gr_fern',
      'gr_dandelion', 'gr_dandelion', 'gr_dandelion',
      'gr_blue_wildflowers', 'gr_blue_wildflowers',
      'gr_ground_grass', 'gr_orchid_grass', 'gr_white_wildflowers', 'gr_tall_grass',
    ],
    // 天门区：芦苇、菖蒲、紫花为主
    heaven: [
      'gr_reed', 'gr_reed', 'gr_reed',
      'st_reeds', 'st_reeds',
      'gr_calamus', 'gr_calamus', 'gr_calamus',
      'gr_purple_wildflowers', 'gr_purple_wildflowers', 'gr_purple_wildflowers',
      'gr_blue_wildflowers', 'gr_white_wildflowers', 'gr_tall_grass', 'gr_green_grass',
    ],
  };

  // Pre-build 1 pooled single-plane standee per species (0.6m manifest baseline = 1.08u; ground_grass lower; reeds taller)
  const grassBasePool = {};
  for (const key of ALL_20_GRASS) {
    const bh = key === 'gr_ground_grass' ? 0.62
      : (key === 'gr_reed' || key === 'gr_calamus' || key === 'gr_tall_grass' || key === 'st_reeds') ? 1.28
      : 1.08; // 0.6m * 1.8 = 1.08u
    grassBasePool[key] = cutouts.makeStandeePlane(key, { height: bh, alphaTest: 0.35, castShadow: false });
  }

  const grassSwayList = [];
  const placedGrasses = [];
  const grassStats = {
    codeGrassRemaining: 0,
    totalGrass: 0,
    speciesCounts: Object.fromEntries(ALL_20_GRASS.map((k) => [k, 0])),
    byZone: { kitchen: {}, hall: {}, courtyard: {}, heaven: {} },
  };
  let lastGrassKey = '';
  const grng = rng(4042);
  const gsr = rng(202616);

  const onMansionCenterAxis = (x, z) => x > 29.0 && x < 39.0 && z > -52.0 && z < -28.0;
  const nearAnyRelic = (x, z, pad = 2.0) => {
    for (const rec of relicRecords) {
      if (Math.hypot(x - rec.x, z - rec.z) < pad) return true;
    }
    return false;
  };

  const pickGrassSpecies = (gx, gz, zoneId, forcedPool = null) => {
    const pool = forcedPool || ZONE_GRASS_POOLS[zoneId];
    const nearKeys = new Set();
    for (let j = Math.max(0, placedGrasses.length - 48); j < placedGrasses.length; j++) {
      const pg = placedGrasses[j];
      if (Math.hypot(gx - pg.x, gz - pg.z) < 3.4) nearKeys.add(pg.key);
    }
    const missing = pool.filter((k) => grassStats.speciesCounts[k] === 0 && !nearKeys.has(k));
    if (missing.length > 0) return missing[0];
    const fresh = pool.filter((k) => k !== lastGrassKey && !nearKeys.has(k));
    if (fresh.length > 0) return fresh[Math.floor(gsr() * fresh.length)];
    const alt = pool.filter((k) => k !== lastGrassKey);
    return alt[Math.floor(gsr() * alt.length)] || pool[0];
  };

  const inLotusPondWide = (x, z) => ((x + 30) / 8.8) ** 2 + ((z - 14) / 5.8) ** 2 < 1.0;
  const onAnyBridgeFootprint = (x, z) => {
    for (const b of BRIDGES) {
      const dx = x - b.x, dz = z - b.z;
      const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const minX = -b.span * 0.5 - (b.rampNeg || 0) - 0.6;
      const maxX =  b.span * 0.5 + (b.rampPos || 0) + 0.6;
      if (lx >= minX && lx <= maxX && Math.abs(lz) <= b.width * 0.5 + 0.75) return true;
    }
    return false;
  };
  const spawnCutoutGrass = (gx, gz, zoneId, { forcedPool = null, scaleBoost = 1.0, allowInWater = false } = {}) => {
    if (onAnyBridgeFootprint(gx, gz)) return false;
    if (!allowInWater && (inLotusPondWide(gx, gz) || isNearXiangRiver(gx, gz))) return false;
    if (onMansionCenterAxis(gx, gz)) return false;
    if (nearAnyRelic(gx, gz, 2.1)) return false;
    const key = pickGrassSpecies(gx, gz, zoneId, forcedPool);
    const mesh = grassBasePool[key].clone();
    const sc = (0.7 + gsr() * 0.7) * scaleBoost; // Exact 0.7–1.4x random scale!
    const flip = gsr() < 0.5;
    mesh.scale.set(flip ? -sc : sc, sc, 1);
    const bb = new THREE.Group();
    bb.position.set(gx, 0.025, gz);
    bb.add(mesh);
    root.add(bb);
    grassSwayList.push({
      bb, mesh,
      ph: gsr() * Math.PI * 2,
      spd: 1.45 + gsr() * 1.15,
      amp: 0.045 + gsr() * 0.055,
    });
    placedGrasses.push({ x: gx, z: gz, key });
    lastGrassKey = key;
    grassStats.totalGrass++;
    grassStats.speciesCounts[key] = (grassStats.speciesCounts[key] || 0) + 1;
    grassStats.byZone[zoneId][key] = (grassStats.byZone[zoneId][key] || 0) + 1;
    return true;
  };

  // 1. 均匀密铺全图空地草丛与野花带（分层抖动网格 + 保留原野点位，彻底消除大片空秃土地，同时避开道路/水体/中轴礼道！）
  const onTianmenAxis = (x, z) => x > 28.0 && x < 44.0 && z > 16.5 && z < 33.8;
  // Tight perimeter wildflower & reed border hugging the compact Tianmen plaza edges (NO sparse scattered weeds inside!)
  const tianmenBorderPool = ['gr_purple_wildflowers', 'gr_white_wildflowers', 'gr_blue_wildflowers', 'gr_reed', 'gr_calamus'];
  for (let bz = 20.0; bz <= 33.4; bz += 1.65) {
    spawnCutoutGrass(26.8 + (gsr() - 0.5) * 0.5, bz, 'heaven', { forcedPool: tianmenBorderPool, scaleBoost: 1.02 });
    spawnCutoutGrass(45.2 + (gsr() - 0.5) * 0.5, bz, 'heaven', { forcedPool: tianmenBorderPool, scaleBoost: 1.02 });
  }
  for (let bx = 26.8; bx <= 45.2; bx += 1.65) {
    if (Math.abs(bx - 36.0) < 3.4) continue; // Keep central entrance cleanly open
    spawnCutoutGrass(bx, 33.6 + (gsr() - 0.5) * 0.5, 'heaven', { forcedPool: tianmenBorderPool, scaleBoost: 1.02 });
  }
  let grassPlaced = 0;
  // Uniform jittered grid across all 4 quadrants (every 4.8u cell gets lush organic grass/wildflowers!)
  for (let gx0 = -64; gx0 <= 62; gx0 += 4.8) {
    for (let gz0 = -56; gz0 <= 50; gz0 += 4.8) {
      const gx = gx0 + (grng() - 0.5) * 3.8;
      const gz = gz0 + (grng() - 0.5) * 3.8;
      if (Math.hypot(gx, gz) < 7.4) continue;
      if (Math.abs(gx) < 4.7 || Math.abs(gz) < 4.7) continue;
      if (inLotusPondWide(gx, gz) || isNearXiangRiver(gx, gz) || onRingRoad(gx, gz) || onBanquetCarpet(gx, gz) || onTianmenAxis(gx, gz)) continue;
      const zoneId = gx < 0 && gz < 0 ? 'kitchen' : gx >= 0 && gz < 0 ? 'hall' : gx < 0 && gz >= 0 ? 'courtyard' : 'heaven';
      if (spawnCutoutGrass(gx, gz, zoneId)) grassPlaced++;
    }
  }
  // Extra organic filler tufts for rich layered meadows (total ~850 uniformly distributed across open earth!)
  for (let i = 0; i < 600 && grassPlaced < 860; i++) {
    const gx = -64 + grng() * 128;
    const gz = -56 + grng() * 106;
    if (Math.hypot(gx, gz) < 7.4) continue;
    if (Math.abs(gx) < 4.7 || Math.abs(gz) < 4.7) continue;
    if (inLotusPondWide(gx, gz) || isNearXiangRiver(gx, gz) || onRingRoad(gx, gz) || onBanquetCarpet(gx, gz) || onTianmenAxis(gx, gz)) continue;
    const zoneId = gx < 0 && gz < 0 ? 'kitchen' : gx >= 0 && gz < 0 ? 'hall' : gx < 0 && gz >= 0 ? 'courtyard' : 'heaven';
    if (spawnCutoutGrass(gx, gz, zoneId)) grassPlaced++;
  }

  // 2. 墙边成簇 + 府邸周边黄沙空地花带草丛（避开大门、前庭石板、马车与院子中轴红毯！）
  for (const [wx, wz] of [
    [19.2, -31.2], [22.5, -31.2], [26.8, -31.2], [41.2, -31.2], [45.2, -31.2], [48.6, -31.2],
    [19.4, -36.0], [19.4, -43.5], [19.4, -50.2], [48.6, -36.0], [48.6, -43.5], [48.6, -50.2],
    [20.5, -58.6], [27.0, -58.6], [34.0, -58.6], [42.0, -58.6], [48.0, -58.6],
    [16.8, -32.0], [16.8, -39.5], [16.8, -47.0], [51.2, -32.0], [51.2, -39.5], [51.2, -47.0],
    [20.5, -28.6], [25.2, -28.6], [42.8, -28.6], [47.5, -28.6],
  ]) {
    spawnCutoutGrass(wx, wz, 'hall', { scaleBoost: 0.92 });
    spawnCutoutGrass(wx + (gsr() - 0.5) * 1.1, wz + (gsr() - 0.5) * 0.9, 'hall', { scaleBoost: 0.85 });
  }
  // 补齐府邸前庭东西两侧、外墙外侧与北缘黄沙空地花草带（不再留大块空黄沙！）
  const sandMeadowSpots = [
    // 前庭西侧黄沙缓冲带花带 (x: 14..27, z: -29..-23)
    [16.5, -25.2], [18.8, -24.8], [20.8, -27.2], [24.2, -25.0], [26.2, -26.8], [23.5, -28.2],
    // 前庭东侧与马车旁黄沙空地花带 (x: 41..58, z: -29..-16，避开马车 43.2,-25.8)
    [40.6, -27.5], [47.8, -25.2], [50.4, -27.0], [53.2, -24.6], [56.8, -26.8],
    [46.5, -19.2], [50.2, -18.0], [54.5, -19.5], [57.8, -21.2], [49.0, -14.8], [53.5, -15.2],
    // 府邸东外侧黄沙草坡 (x: 52..61, z: -58..-30)
    [53.4, -33.5], [57.2, -35.2], [54.2, -41.8], [58.5, -44.2], [53.8, -48.5], [57.6, -55.0], [54.0, -58.2],
    // 府邸西外侧黄沙草坡 (x: 11..16, z: -56..-31)
    [12.8, -33.0], [14.8, -41.5], [12.4, -46.8], [14.6, -53.2],
    // 府邸北墙外通向远山的草花缓冲带 (z: -62..-64)
    [20.0, -62.4], [26.5, -63.0], [33.5, -62.5], [40.5, -63.0], [47.5, -62.4], [53.5, -62.8],
  ];
  for (const [sx, sz] of sandMeadowSpots) {
    spawnCutoutGrass(sx, sz, 'hall', { scaleBoost: 0.96 });
    spawnCutoutGrass(sx + (gsr() - 0.5) * 1.4, sz + (gsr() - 0.5) * 1.2, 'hall', { scaleBoost: 0.88 });
  }

  // 3. 树下点缀：为每两棵树根脚边添一簇贴地野花草丛（避开道路与文物）
  for (let i = 0; i < placedTrees.length; i += 2) {
    const pt = placedTrees[i];
    const gx = pt.x + (gsr() - 0.5) * 1.8;
    const gz = pt.z + 0.45 + gsr() * 0.7;
    if (Math.abs(gx) < 4.7 || Math.abs(gz) < 4.7 || onRingRoad(gx, gz)) continue;
    const zoneId = gx < 0 && gz < 0 ? 'kitchen' : gx >= 0 && gz < 0 ? 'hall' : gx < 0 && gz >= 0 ? 'courtyard' : 'heaven';
    spawnCutoutGrass(gx, gz, zoneId, { scaleBoost: 0.9 });
  }

  // 4. 河边与莲池畔芦苇菖蒲带（水里/水际只留芦苇、菖蒲、礁石，陆生草花移上岸！）
  const aquaticOnlyPool = ['gr_reed', 'gr_calamus', 'st_reeds'];
  const bankFlowerPool = ['gr_reed', 'gr_calamus', 'gr_purple_wildflowers', 'gr_blue_wildflowers', 'gr_tall_grass'];
  for (let a = 0; a < 28; a++) {
    const ang = Math.PI + (a / 27) * (Math.PI * 0.65);
    // Right at water's edge: strictly reeds & calamus!
    for (const rad of [22.6, 29.4]) {
      const rx = 38 + Math.cos(ang) * rad;
      const rz = 32 + Math.sin(ang) * rad;
      if (rx < 5 || rx > 58 || rz < 5 || rz > 48) continue;
      if (Math.hypot(rx - 14.5, rz - 24.5) < 5.5 || Math.hypot(rx - 29.0, rz - 7.5) < 5.5) continue;
      spawnCutoutGrass(rx, rz, 'heaven', { forcedPool: aquaticOnlyPool, scaleBoost: 1.05, allowInWater: true });
    }
    // Up on the sandy shore: wildflowers + reeds!
    if (a % 2 === 0) {
      for (const rad of [20.6, 31.4]) {
        const rx = 38 + Math.cos(ang) * rad;
        const rz = 32 + Math.sin(ang) * rad;
        if (rx < 5 || rx > 58 || rz < 5 || rz > 48) continue;
        if (Math.hypot(rx - 14.5, rz - 24.5) < 5.8 || Math.hypot(rx - 29.0, rz - 7.5) < 5.8) continue;
        spawnCutoutGrass(rx, rz, 'heaven', { forcedPool: bankFlowerPool, scaleBoost: 0.98 });
      }
    }
  }
  // 莲池岸边仅在岸线外缘留芦苇（水里彻底去草，不放蒲公英/蕨/野花入水！）
  const pondReedPool = ['gr_reed', 'st_reeds'];
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    const wob = 1 + 0.13 * Math.sin(2 * ang + 1.1);
    const px = -30 + Math.cos(ang) * 8.6 * wob;
    const pz = 14 + Math.sin(ang) * 5.6 * wob;
    if (onRingRoad(px, pz) || inLotusPond(px, pz)) continue;
    spawnCutoutGrass(px, pz, 'courtyard', { forcedPool: pondReedPool, scaleBoost: 0.96, allowInWater: true });
  }

  // 天门南广场外围花草带（围绕广场四周与仪仗两侧补满紫花、蓝花、芦苇、青草，消除大片空白！）
  const tmEdgeSpots = [
    [25.2, 39.2], [27.4, 40.6], [29.8, 41.5], [42.2, 41.5], [44.6, 40.6], [46.8, 39.2],
    [24.4, 34.5], [25.6, 30.2], [25.0, 26.8], [47.6, 34.5], [46.4, 30.2], [47.0, 26.8],
    [24.8, 21.0], [47.2, 21.0], [28.0, 15.2], [44.0, 15.2], [32.0, 42.6], [40.0, 42.6],
  ];
  for (const [tx, tz] of tmEdgeSpots) {
    spawnCutoutGrass(tx, tz, 'heaven', { scaleBoost: 1.02 });
    spawnCutoutGrass(tx + (gsr() - 0.5) * 1.5, tz + (gsr() - 0.5) * 1.2, 'heaven', { scaleBoost: 0.92 });
  }

  // 5. 山脚与山石根部草丛遮边（每座远山与山石脚下点缀草丛/芦苇自然融边！）
  for (const mf of mountainFooterPositions) {
    const count = mf.isMountain ? 4 : 2;
    const inWat = inXiangRiver(mf.x, mf.z);
    for (let k = 0; k < count; k++) {
      const fx = mf.x + ((k / Math.max(1, count - 1)) - 0.5) * Math.min(mf.w * 0.75, 10) + (gsr() - 0.5) * 0.8;
      const fz = mf.z + 0.35 + gsr() * 0.55;
      const zId = fx < 0 && fz < 0 ? 'kitchen' : fx >= 0 && fz < 0 ? 'hall' : fx < 0 && fz >= 0 ? 'courtyard' : 'heaven';
      spawnCutoutGrass(fx, fz, zId, {
        forcedPool: inWat ? aquaticOnlyPool : null,
        scaleBoost: mf.isMountain ? 1.35 : 0.95,
        allowInWater: inWat,
      });
    }
  }

  // Wind sway animation: each grass tuft gently sways around its bottom root with randomized phase + faces camera!
  updaters.push((t) => {
    for (const g of grassSwayList) {
      g.bb.rotation.y = lastCamYaw;
      g.mesh.rotation.z = Math.sin(t * g.spd + g.ph) * g.amp;
    }
  });

  // Expose live grass audit for self-check!
  grassStats.all20Present = ALL_20_GRASS.every((k) => (grassStats.speciesCounts[k] || 0) > 0);
  grassStats.speciesPresentCount = ALL_20_GRASS.filter((k) => (grassStats.speciesCounts[k] || 0) > 0).length;
  window.__grassAudit = grassStats;

  for (const [fx, fz, yaw] of [
    [-12, -5.8, 0], [-20, -5.8, 0], [-36, -5.8, 0], [12, -5.8, 0], [20, -5.8, 0], [36, -5.8, 0],
    [-12, 5.8, 0], [-20, 5.8, 0], [-36, 5.8, 0], [12, 5.8, 0], [20, 5.8, 0],
    [-6.2, -14, Math.PI / 2], [-6.2, -32, Math.PI / 2], [6.2, -14, Math.PI / 2], [6.2, -32, Math.PI / 2],
    [-6.2, 14, Math.PI / 2], [-6.2, 32, Math.PI / 2], [6.2, 14, Math.PI / 2],
  ]) {
    placePopup(fenceTpl.clone(), fx, fz, { yaw, size: 0.35, radius: 10.0 });
  }

  for (const [cx, cz, idx] of [[-28, -22, 0], [28, -22, 1], [-28, 24, 2], [36, 26, 3]]) {
    const owl = makePaperOwl(paper, 2100 + idx * 7);
    root.add(owl);
    updaters.push((t) => {
      const a = t * (0.36 + idx * 0.04) + idx * 1.6;
      owl.position.set(cx + Math.cos(a) * 14, 11.8 + Math.sin(t * 1.4 + idx) * 0.6, cz + Math.sin(a) * 10);
      owl.rotation.y = -a;
      owl.userData.flap(t);
    });
  }

  // Soft circular floating golden motes
  const moteTex = (() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    gr.addColorStop(0, 'rgba(255,244,196,1)'); gr.addColorStop(1, 'rgba(255,228,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  const moteN = 100;
  const motePos = new Float32Array(moteN * 3);
  const motes = Array.from({ length: moteN }, () => ({
    x: -60 + rd() * 120, y: 0.5 + rd() * 10, z: -50 + rd() * 100, spd: 0.3 + rd() * 0.5, ph: rd() * 6.28,
  }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({ map: moteTex, color: '#ffe5a2', size: 0.36, transparent: true, opacity: 0.72, depthWrite: false });
  root.add(new THREE.Points(moteGeo, moteMat));
  updaters.push((t, dt) => {
    const boost = finaleActive ? 2.4 : (nightActive ? 1.55 : 1.0);
    for (let i = 0; i < moteN; i++) {
      const m = motes[i];
      m.y += m.spd * boost * dt;
      m.x += Math.sin(t * (nightActive ? 2.1 : 1.0) + m.ph) * (nightActive ? 0.55 : 0.25) * dt;
      if (m.y > 12.5) m.y = 0.4;
      motePos[i * 3] = m.x; motePos[i * 3 + 1] = m.y; motePos[i * 3 + 2] = m.z;
    }
    moteGeo.attributes.position.needsUpdate = true;
    if (nightActive) moteMat.opacity = 0.65 + Math.sin(t * 4.2) * 0.22;
  });

  // 5-Mode Dramatic Weather & 4-Seasons System (detailed 128px crystal/petal sprites + seasonal ground texture overlay!)
  const makeWeatherTex = (kind) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (kind === 'rain') {
      g.strokeStyle = 'rgba(210, 236, 255, 0.94)';
      g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(82, 10); g.lineTo(46, 118); g.stroke();
    } else if (kind === 'snow') {
      // Crisp 6-branch dendritic paper snowflake crystal with visible filigree!
      g.translate(64, 64);
      const gr = g.createRadialGradient(0, 0, 6, 0, 0, 56);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.55, 'rgba(235,246,255,0.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 56, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        g.save(); g.rotate((i * Math.PI) / 3);
        g.lineWidth = 4.5;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); g.stroke();
        // Side crystal barbs
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(0, -22); g.lineTo(-12, -33);
        g.moveTo(0, -22); g.lineTo(12, -33);
        g.moveTo(0, -35); g.lineTo(-9, -43);
        g.moveTo(0, -35); g.lineTo(9, -43);
        g.stroke();
        g.restore();
      }
      g.fillStyle = '#e4f2ff';
      g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
    } else if (kind === 'blossom') {
      // Detailed 5-petal peach blossom with veins & golden stamen center!
      g.translate(64, 64);
      for (let i = 0; i < 5; i++) {
        g.save(); g.rotate((i * Math.PI * 2) / 5);
        const pg = g.createLinearGradient(0, -8, 0, -52);
        pg.addColorStop(0, '#ff8aa6');
        pg.addColorStop(0.55, '#ffc2d0');
        pg.addColorStop(1, '#fff2f5');
        g.fillStyle = pg;
        g.beginPath();
        g.moveTo(0, -6);
        g.bezierCurveTo(-20, -16, -24, -44, 0, -52);
        g.bezierCurveTo(24, -44, 20, -16, 0, -6);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(210, 90, 120, 0.45)'; g.lineWidth = 1.6;
        g.stroke();
        // Delicate petal vein
        g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -38); g.stroke();
        g.restore();
      }
      // Golden stamen center
      g.fillStyle = '#f2b840';
      g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff3c4';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        g.beginPath(); g.arc(Math.cos(a) * 12, Math.sin(a) * 12, 2.8, 0, Math.PI * 2); g.fill();
      }
    } else {
      // Detailed vermilion-gold autumn maple leaf with ribs
      g.translate(64, 64); g.rotate(0.25);
      g.fillStyle = '#c84226';
      g.beginPath();
      g.moveTo(0, -48); g.lineTo(20, -16); g.lineTo(48, -8); g.lineTo(20, 14);
      g.lineTo(28, 44); g.lineTo(0, 26); g.lineTo(-28, 44); g.lineTo(-20, 14);
      g.lineTo(-48, -8); g.lineTo(-20, -16); g.closePath(); g.fill();
      g.strokeStyle = '#f0be58'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.moveTo(0, 28); g.lineTo(0, -36); g.moveTo(0, 4); g.lineTo(-28, -6); g.moveTo(0, 4); g.lineTo(28, -6); g.stroke();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  };
  const weatherTexMap = {
    rain: makeWeatherTex('rain'),
    snow: makeWeatherTex('snow'),
    blossom: makeWeatherTex('blossom'),
    autumn: makeWeatherTex('autumn'),
  };

  // Seasonal Ground Pattern Overlay (makes snow drifts/crystals & fallen blossom/leaf patterns vividly visible on the ground!)
  const makeGroundWeatherTex = (kind) => {
    const S = 512;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const grng = rng(kind === 'snow' ? 771 : kind === 'blossom' ? 772 : kind === 'autumn' ? 773 : 774);
    if (kind === 'snow') {
      // Soft frosted snow blanket + curved wind-blown snowdrift ridges + embossed snowflake motifs!
      g.fillStyle = 'rgba(244, 249, 255, 0.78)';
      g.fillRect(0, 0, S, S);
      // Curved snowdrift waves
      for (let i = 0; i < 24; i++) {
        const x = grng() * S, y = grng() * S, rad = 45 + grng() * 80;
        const gr = g.createRadialGradient(x, y, 4, x, y, rad);
        gr.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        gr.addColorStop(0.65, 'rgba(216, 232, 248, 0.35)');
        gr.addColorStop(1, 'rgba(216, 232, 248, 0)');
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      // Delicate snow ripple contour lines
      g.strokeStyle = 'rgba(182, 206, 230, 0.55)'; g.lineWidth = 2.2;
      for (let i = 0; i < 18; i++) {
        const x = grng() * S, y = grng() * S, len = 48 + grng() * 80;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.5, y - 14, x + len, y); g.stroke();
      }
      // Crisp 6-pointed frost/snowflake filigree imprints across the snow surface!
      g.strokeStyle = 'rgba(255, 255, 255, 0.92)'; g.lineCap = 'round';
      for (let i = 0; i < 34; i++) {
        const cx = grng() * S, cy = grng() * S, r0 = 8 + grng() * 14;
        g.save(); g.translate(cx, cy); g.rotate(grng() * Math.PI);
        g.lineWidth = 1.6;
        for (let k = 0; k < 6; k++) {
          g.rotate(Math.PI / 3);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r0);
          g.moveTo(0, -r0 * 0.55); g.lineTo(-r0 * 0.28, -r0 * 0.82);
          g.moveTo(0, -r0 * 0.55); g.lineTo(r0 * 0.28, -r0 * 0.82);
          g.stroke();
        }
        g.restore();
      }
    } else if (kind === 'blossom') {
      // Rich carpet of fallen 5-petal peach blossoms & swirling spring petals!
      g.fillStyle = 'rgba(255, 236, 240, 0.20)';
      g.fillRect(0, 0, S, S);
      // Draw 45 detailed 5-petal blossoms on the ground
      for (let i = 0; i < 45; i++) {
        const cx = grng() * S, cy = grng() * S, r0 = 7 + grng() * 9;
        g.save(); g.translate(cx, cy); g.rotate(grng() * Math.PI * 2);
        for (let k = 0; k < 5; k++) {
          g.rotate((Math.PI * 2) / 5);
          g.fillStyle = (i % 3 === 0) ? '#ffa3ba' : ((i % 3 === 1) ? '#ffc6d4' : '#ffe8ee');
          g.beginPath(); g.ellipse(0, -r0 * 0.65, r0 * 0.42, r0 * 0.62, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(205, 86, 118, 0.42)'; g.lineWidth = 0.9; g.stroke();
        }
        g.fillStyle = '#e8ad38';
        g.beginPath(); g.arc(0, 0, r0 * 0.26, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // Plus 90 loose individual fallen petals with vein lines
      for (let i = 0; i < 90; i++) {
        const cx = grng() * S, cy = grng() * S, r0 = 4 + grng() * 5;
        g.save(); g.translate(cx, cy); g.rotate(grng() * Math.PI * 2);
        g.fillStyle = i % 2 === 0 ? 'rgba(255, 168, 190, 0.88)' : 'rgba(255, 218, 228, 0.9)';
        g.beginPath(); g.ellipse(0, 0, r0 * 1.3, r0 * 0.7, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    } else if (kind === 'autumn') {
      // Scattered vermilion, burnt-orange & gold fallen maple leaves!
      g.fillStyle = 'rgba(218, 152, 82, 0.16)';
      g.fillRect(0, 0, S, S);
      const cols = ['#c84226', '#d87630', '#e0a63a', '#a83428'];
      for (let i = 0; i < 65; i++) {
        const cx = grng() * S, cy = grng() * S, r0 = 7 + grng() * 8;
        g.save(); g.translate(cx, cy); g.rotate(grng() * Math.PI * 2);
        g.fillStyle = cols[i % cols.length];
        g.beginPath();
        g.moveTo(0, -r0); g.lineTo(r0 * 0.45, -r0 * 0.3); g.lineTo(r0, -r0 * 0.15); g.lineTo(r0 * 0.4, r0 * 0.3);
        g.lineTo(r0 * 0.6, r0 * 0.9); g.lineTo(0, r0 * 0.5); g.lineTo(-r0 * 0.6, r0 * 0.9); g.lineTo(-r0 * 0.4, r0 * 0.3);
        g.lineTo(-r0, -r0 * 0.15); g.lineTo(-r0 * 0.45, -r0 * 0.3); g.closePath(); g.fill();
        g.restore();
      }
    } else {
      // Subtle cool damp sheen on earth during rain — ZERO ripple rings on dry land! (Rain ripples appear strictly on water!)
      g.fillStyle = 'rgba(110, 145, 175, 0.14)';
      g.fillRect(0, 0, S, S);
    }
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(13, 12);
    return tx;
  };
  const groundWeatherTexMap = {
    snow: makeGroundWeatherTex('snow'),
    blossom: makeGroundWeatherTex('blossom'),
    autumn: makeGroundWeatherTex('autumn'),
    rain: makeGroundWeatherTex('rain'),
  };
  const groundOverlayMat = new THREE.MeshBasicMaterial({
    map: groundWeatherTexMap.snow,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const groundOverlayGeo = new THREE.PlaneGeometry(gw, gd);
  groundOverlayGeo.rotateX(-Math.PI / 2);
  const groundOverlayMesh = new THREE.Mesh(groundOverlayGeo, groundOverlayMat);
  groundOverlayMesh.position.y = 0.015;
  groundOverlayMesh.visible = false;
  root.add(groundOverlayMesh);
  let targetOverlayOpacity = 0;

  const wN = 650;
  const wPos = new Float32Array(wN * 3);
  const wParts = Array.from({ length: wN }, () => ({
    ox: (rd() - 0.5) * 56, y: rd() * 22, oz: (rd() - 0.5) * 48,
    spd: 0.78 + rd() * 0.65, drift: (rd() - 0.5) * 1.8, ph: rd() * 6.28,
  }));
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  const wMat = new THREE.PointsMaterial({ map: weatherTexMap.snow, color: '#ffffff', size: 1.05, transparent: true, opacity: 0.95, depthWrite: false });
  const weatherPoints = new THREE.Points(wGeo, wMat);
  weatherPoints.visible = false;
  weatherPoints.frustumCulled = false;
  root.add(weatherPoints);

  function setWeather(mode) {
    weatherMode = mode || 'clear';
    if (weatherMode === 'clear') {
      weatherPoints.visible = false;
      targetOverlayOpacity = 0;
      return;
    }
    weatherPoints.visible = true;
    wMat.map = weatherTexMap[weatherMode] || weatherTexMap.snow;
    wMat.needsUpdate = true;
    groundOverlayMat.map = groundWeatherTexMap[weatherMode] || groundWeatherTexMap.snow;
    groundOverlayMat.needsUpdate = true;
    groundOverlayMesh.visible = true;
    if (weatherMode === 'rain') { wMat.color.set('#dceeff'); wMat.size = 1.15; wMat.opacity = 0.88; targetOverlayOpacity = 0.52; }
    else if (weatherMode === 'snow') { wMat.color.set('#ffffff'); wMat.size = 1.18; wMat.opacity = 0.96; targetOverlayOpacity = 0.76; }
    else if (weatherMode === 'blossom') { wMat.color.set('#ffffff'); wMat.size = 1.32; wMat.opacity = 0.96; targetOverlayOpacity = 0.86; }
    else if (weatherMode === 'autumn') { wMat.color.set('#ffffff'); wMat.size = 1.32; wMat.opacity = 0.95; targetOverlayOpacity = 0.78; }
  }

  let lastHeroX = -26, lastHeroZ = -20;
  updaters.push((t, dt) => {
    // Smoothly fade seasonal ground texture blanket in/out!
    if (Math.abs(groundOverlayMat.opacity - targetOverlayOpacity) > 0.005) {
      groundOverlayMat.opacity += (targetOverlayOpacity - groundOverlayMat.opacity) * Math.min(1, dt * 3.2);
      if (groundOverlayMat.opacity < 0.01 && targetOverlayOpacity === 0) groundOverlayMesh.visible = false;
    }
    if (!weatherPoints.visible) return;
    const fallSpd = weatherMode === 'rain' ? 24.0 : (weatherMode === 'snow' ? 3.2 : (weatherMode === 'blossom' ? 3.6 : 4.2));
    const windX = weatherMode === 'rain' ? -4.8 : (weatherMode === 'snow' ? 1.4 : (weatherMode === 'blossom' ? 2.6 : 3.2));
    const swayAmt = weatherMode === 'rain' ? 0.3 : (weatherMode === 'snow' ? 1.8 : 2.8);
    for (let i = 0; i < wN; i++) {
      const p = wParts[i];
      p.y -= fallSpd * p.spd * dt;
      p.ox += (windX + Math.sin(t * 2.1 + p.ph) * swayAmt + p.drift * 0.4) * dt;
      p.oz += Math.cos(t * 1.5 + p.ph) * (swayAmt * 0.45) * dt;
      if (p.y < 0.05) {
        p.y = 20 + Math.random() * 4;
        p.ox = (Math.random() - 0.5) * 56;
        p.oz = (Math.random() - 0.5) * 48;
      }
      if (p.ox < -28) p.ox += 56; else if (p.ox > 28) p.ox -= 56;
      if (p.oz < -24) p.oz += 48; else if (p.oz > 24) p.oz -= 48;
      wPos[i * 3] = lastHeroX + p.ox;
      wPos[i * 3 + 1] = p.y;
      wPos[i * 3 + 2] = lastHeroZ + p.oz;
    }
    wGeo.attributes.position.needsUpdate = true;
  });

  // Opening Staggered Wave (60ms stagger per piece radiating outward from hero!)
  function triggerOpeningWave(originX, originZ) {
    const near = popups
      .map((p) => ({ p, d: Math.hypot(p.x - originX, p.z - originZ) }))
      .filter((e) => e.d < e.p.radius)
      .sort((a, b) => a.d - b.d);
    near.forEach(({ p }, idx) => {
      p.opened = true;
      p.hinge.set(1, idx * 0.06); // 60ms wave stagger!
    });
  }

  function setNightMode(isNight) {
    nightActive = isNight;
    // Switching to night automatically closes the mansion doors (walk up to push open again!)
    if (isNight && gateOpen) {
      gateOpen = false;
      gateInter.active = true;
      gateRing.visible = true;
    }
    starMat.opacity = isNight ? 0.88 : 0;
    nightBanquetGroup.visible = isNight;
    moteMat.color.set(isNight ? '#d8ff72' : '#ffe5a2');
    moteMat.size = isNight ? 0.48 : 0.36;
    if (!isNight) moteMat.opacity = 0.72;
    lanternBodyMat.emissiveIntensity = isNight ? 2.45 : 0.06;
    lanternGoldMat.emissiveIntensity = isNight ? 0.55 : 0.05;
    lanternHaloMat.opacity = isNight ? 0.72 : 0;
    for (const b of glowingBuildings) {
      if (b.userData?.setGlow) b.userData.setGlow(isNight ? 1.85 : 0.35);
    }
    if (finaleActive) {
      for (const l of lampObjs) { if (l.userData?.setLit) l.userData.setLit(true); }
    }
  }

  // Gentle warm candlelight shimmer on all hanging lanterns at night!
  updaters.push((t) => {
    if (nightActive) {
      lanternBodyMat.emissiveIntensity = 2.35 + Math.sin(t * 4.6) * 0.22;
      lanternHaloMat.opacity = 0.68 + Math.sin(t * 4.6 + 0.8) * 0.08;
    }
  });

  // Build the Western Han Changsha Streetscape (verge strips, drainage canals, ward walls, lamp posts, milestones, flags, stalls, avenue pines, patrol carriage, walking NPCs & birds!)
  const streetscape = buildStreetscape({
    root, paper, cutouts, audio, placePopup, lanternHaloMat,
    protectedSpots, updaters, bridgeImgs, bridgeStoneTex,
    groundYAt: (gx, gz) => groundYAt(gx, gz),
    onCatNest: (msg) => { if (onPuzzleToast) onPuzzleToast(msg, 'gold'); },
  });
  // Register living streetscape walkers into dynamic collision & proximity gossip bubbles!
  for (const w of (streetscape.walkers || [])) {
    dynamicColliders.push({ getPos: w.getPos, r: 0.52, isVisible: w.isVisible });
    npcs.push({ name: w.name, r: w.r, lines: w.lines, getPos: w.getPos, isVisible: w.isVisible });
  }

  function update(t, dt, heroX, heroZ, allowAutoPop = true, catPositions = null, camYawRad = 0, camX = 36, camZ = 65) {
    lastElapsed = t;
    lastCamYaw = camYawRad;
    lastCamX = camX;
    lastCamZ = camZ;
    lastHeroX = heroX;
    lastHeroZ = heroZ;
    streetscape.updateStreetscape(t, dt, heroX, heroZ, camYawRad);
    for (const p of popups) {
      const dist = Math.hypot(heroX - p.x, heroZ - p.z);
      if (allowAutoPop) {
        let wantOpen = forceAllOpen || p.alwaysOpen;
        if (!wantOpen) {
          if (dist < p.radius) p.opened = true;
          else if (dist > p.radius + 3.0) p.opened = false;
          wantOpen = p.opened;
        }
        const target = wantOpen ? 1 : 0;
        if (p.hinge.open !== target) {
          p.hinge.set(target, 0);
          audio.flap(0.55, target === 1, THREE.MathUtils.clamp((p.x - heroX) / 20, -0.8, 0.8));
        }
      }
      const prog = p.hinge.update(dt);
      p.hinge.group.visible = forceAllOpen || dist < 52 || prog > 0.02;
      if (p.shadow) {
        p.shadow.visible = p.hinge.group.visible && prog > 0.08;
        p.shadow.material.opacity = Math.min(1, prog);
      }
    }

    // Update 3D Puzzle 3: SW 《四狸踩石阵》 — check if all 4 cats simultaneously stand on the 4 pressure plates!
    if (catPositions && stonePlates.length === 4) {
      let activeCount = 0;
      for (const sp of stonePlates) {
        let onIt = solvedPuzzles.has('plates');
        if (!onIt) {
          for (const c of catPositions) {
            if (Math.hypot(c.x - sp.x, c.z - sp.z) < 1.35) { onIt = true; break; }
          }
        }
        if (onIt) activeCount++;
        sp.mat.emissiveIntensity = onIt ? 1.15 : 0.05;
        sp.mat.color.set(onIt ? '#98f2e8' : '#ffffff');
        sp.mesh.position.y = onIt ? 0.03 : 0.07;
        sp.ring.material.color.set(onIt ? '#ffd25a' : '#3e8c92');
      }
      if (!solvedPuzzles.has('plates')) {
        if (activeCount === 4) {
          plateHoldTime += dt;
          if (plateHoldTime >= 0.35) {
            markPuzzleSolved('plates', '🐾 四狸踩石阵成功激活！四只小狸配合默契！');
          }
        } else {
          plateHoldTime = 0;
        }
      }
    }

    for (const fn of updaters) fn(t, dt);
  }

  // Rain ripples strictly on water surfaces (Xiang River + SW Lotus Pond + NE Back Garden Pond — NEVER on land!)
  const rainRippleGeo = new THREE.RingGeometry(0.18, 0.26, 20);
  rainRippleGeo.rotateX(-Math.PI / 2);
  const rainRipples = [];
  const waterRippleSpots = [
    // SW Lotus Pond water
    [-33.5, 13.5], [-31.8, 16.0], [-24.5, 14.8], [-25.2, 12.2], [-34.5, 15.8],
    // NE Back Garden Pond water
    [32.5, -55.6], [35.8, -56.0],
    // SE Xiang River water
    [13.5, 29.5], [16.8, 19.5], [20.5, 13.8], [24.8, 10.2], [33.5, 6.8], [39.0, 6.2], [12.5, 34.5], [15.0, 21.8],
  ];
  for (let i = 0; i < waterRippleSpots.length; i++) {
    const [rx, rz] = waterRippleSpots[i];
    const rMat = new THREE.MeshBasicMaterial({ color: '#e6f4f0', transparent: true, opacity: 0, depthWrite: false });
    const rm = new THREE.Mesh(rainRippleGeo, rMat);
    rm.position.set(rx, 0.055, rz);
    rm.visible = false;
    root.add(rm);
    rainRipples.push({ mesh: rm, mat: rMat, phase: i / waterRippleSpots.length, spd: 0.72 + (i % 4) * 0.14 });
  }
  updaters.push((_t, dt) => {
    const isRain = weatherMode === 'rain';
    for (const rr of rainRipples) {
      rr.mesh.visible = isRain;
      if (!isRain) continue;
      rr.phase = (rr.phase + dt * rr.spd) % 1;
      const sc = 0.5 + rr.phase * 2.6;
      rr.mesh.scale.set(sc, 1, sc);
      rr.mat.opacity = (1 - rr.phase) * 0.55;
    }
  });

  function bridgeLocal(b, x, z) {
    // Exact inverse of Three.js Y-axis rotation: dx = lx*cos(r) + lz*sin(r), dz = -lx*sin(r) + lz*cos(r)
    const dx = x - b.x, dz = z - b.z;
    const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
    return { lx: dx * c - dz * s, lz: dx * s + dz * c };
  }
  function bridgeHeightAt(x, z) {
    for (const b of BRIDGES) {
      const { lx, lz } = bridgeLocal(b, x, z);
      const minX = -b.span * 0.5 - (b.rampNeg || 0);
      const maxX =  b.span * 0.5 + (b.rampPos || 0);
      const halfWid = b.width * 0.5;
      const walkHalfW = b.hasRail ? (halfWid - 0.34) : halfWid;
      if (lx >= minX && lx <= maxX && Math.abs(lz) <= walkHalfW) {
        return evalBridgeDeckY(b, lx);
      }
    }
    return null;
  }
  function onBridgeRailing(x, z) {
    for (const b of BRIDGES) {
      if (!b.hasRail) continue;
      const { lx, lz } = bridgeLocal(b, x, z);
      const minX = -b.span * 0.5 - (b.rampNeg || 0) + 0.45;
      const maxX =  b.span * 0.5 + (b.rampPos || 0) - 0.45;
      const halfWid = b.width * 0.5;
      const walkHalfW = halfWid - 0.34;
      if (lx >= minX && lx <= maxX && Math.abs(lz) > walkHalfW && Math.abs(lz) <= halfWid + 0.38) {
        return true;
      }
      // Dead-end viewing pier end-railing prevents walking off the tip into water
      if (b.endGuardPos && lx > b.span * 0.5 - 0.25 && lx < b.span * 0.5 + 0.45 && Math.abs(lz) <= halfWid + 0.2) {
        return true;
      }
    }
    return false;
  }

  function groundYAt(x, z) {
    const bh = bridgeHeightAt(x, z);
    return bh !== null ? bh : 0.03;
  }

  function isBlocked(x, z) {
    if (x < WALK_BOUNDS.x0 || x > WALK_BOUNDS.x1 || z < WALK_BOUNDS.z0 || z > WALK_BOUNDS.z1) return true;
    // Closed mansion main gate blocks entry until pushed open!
    if (gateAnim < 0.7 && Math.abs(x - 34.0) < 2.6 && Math.abs(z + 30.0) < 1.35) return true;
    // Bridge side railings block falling sideways into water!
    if (onBridgeRailing(x, z)) return true;
    const onBridge = bridgeHeightAt(x, z) !== null;
    if (!onBridge) {
      if (inLotusPond(x, z)) return true;
      if (inXiangRiver(x, z)) return true;
    }
    for (const c of solidColliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.r) return true;
    }
    for (const dc of dynamicColliders) {
      if (dc.isVisible && !dc.isVisible()) continue;
      const p = dc.getPos();
      // Only block moving INTO the NPC (prevents getting trapped if an NPC stops beside hero!)
      const nextD = Math.hypot(x - p.x, z - p.z);
      const curD = Math.hypot(lastHeroX - p.x, lastHeroZ - p.z);
      if (nextD < dc.r && nextD < curD) return true;
    }
    return false;
  }

  function nearestNpc(x, z, elapsed = 0) {
    if (forcedNpcBubble && elapsed < forcedNpcBubble.until) {
      return { name: forcedNpcBubble.name, line: forcedNpcBubble.line };
    }
    let best = null, bestD = Infinity;
    for (const n of npcs) {
      if (n.isVisible && !n.isVisible()) continue;
      const pos = n.getPos ? n.getPos() : { x: n.x, z: n.z };
      const d = Math.hypot(x - pos.x, z - pos.z);
      if (d < n.r && d < bestD) {
        bestD = d;
        const pool = (discoveredCount >= 3 || solvedPuzzles.size >= 2) && n.unlockedLines?.length
          ? [...n.unlockedLines, ...n.lines]
          : n.lines;
        const idx = Math.floor(elapsed / 5.0) % pool.length;
        best = { name: n.name, line: pool[idx] };
      }
    }
    return best;
  }

  // Story Quest Chain: 《帮辛追夫人备宴》 tying all 4 3D puzzles into a guided journey!
  function getCurrentQuest() {
    if (!solvedPuzzles.has('delivery')) {
      return { step: 1, total: 4, zone: '灶房/家宴/游园', text: `主线 1/4 · 筹备家宴奇珍（已交付 ${deliveredSet.size}/3：叼起瓜子/漆瑟/素纱襌衣送给对应 NPC）` };
    }
    if (!solvedPuzzles.has('lights')) {
      return { step: 2, total: 4, zone: '东北 · 家宴', text: '主线 2/4 · 点亮轪侯灯阵（前往家宴广场 3×3 青铜灯阵，按 E 全亮通关）' };
    }
    if (!solvedPuzzles.has('plates')) {
      return { step: 3, total: 4, zone: '西南 · 游园', text: '主线 3/4 · 四狸演练导引（前往游园 4 块发光汉砖，带小狸排成一排同时踩住）' };
    }
    if (!solvedPuzzles.has('stars')) {
      return { step: 4, total: 4, zone: '东南 · 天门', text: '主线 4/4 · 连通三界星序（跨过湘水拱桥，按 玉璧→青龙→玉兔→T形帛画 顺序点亮）' };
    }
    return { step: 4, total: 4, zone: '全图圆满', text: '🏆 主线圆满！辛追夫人设下十五狸夜宴，自由探索、拍照与体验汉代三戏吧！' };
  }

  function restoreProgress({ discoveredIds = [], solvedIds = [] } = {}) {
    for (const rec of relicRecords) {
      if (discoveredIds.includes(rec.id) && !rec.discovered) {
        rec.discovered = true;
        rec.inter.active = false;
        rec.ring.visible = false;
        rec.obj.userData.setLit(true);
        discoveredCount++;
      }
    }
    if (discoveredCount >= lampTotal && lampTotal > 0) finaleActive = true;
    for (const pid of solvedIds) {
      solvedPuzzles.add(pid);
      if (pid === 'delivery') {
        for (const de of deliveryEntries) {
          deliveredSet.add(de.key);
          de.pickInter.active = false; de.pickRing.visible = false;
          de.delivInter.active = false; de.delivRing.visible = false;
        }
      }
      if (pid === 'lights') {
        lampStandState.fill(1);
        syncStandVisuals();
      }
      if (pid === 'stars') bannerRise = true;
    }
  }

  function resetAllProgress() {
    // 1. Reset all relics & finale state
    discoveredCount = 0;
    finaleActive = false;
    for (const rec of relicRecords) {
      rec.discovered = false;
      rec.inter.active = true;
      rec.ring.visible = true;
      if (rec.obj?.userData?.setLit) rec.obj.userData.setLit(false);
    }
    // 2. Reset all 4 3D puzzle levels cleanly in-place
    solvedPuzzles.clear();
    deliveredSet.clear();
    carriedRelic = null;
    if (onCarryChange) onCarryChange(null);
    for (const de of deliveryEntries) {
      de.pickInter.active = true; de.pickRing.visible = true;
      de.delivInter.active = true; de.delivRing.visible = true;
    }
    lampStandState[0] = 0; lampStandState[1] = 1; lampStandState[2] = 0; lampStandState[3] = 1;
    for (const si of lampStandInters) si.active = true;
    for (const sr of lampStandRings) sr.visible = true;
    syncStandVisuals();

    plateHoldTime = 0;
    for (const sp of stonePlates) {
      sp.mat.emissiveIntensity = 0.05;
      sp.mat.color.set('#ffffff');
      sp.mesh.position.y = 0.07;
      sp.ring.material.color.set('#3e8c92');
    }

    resetStarSequence();
    bannerRise = false;
    for (const si of starInters) si.active = true;
    for (const sr of starRings) sr.visible = true;

    // 3. Reset Mansion main gate cleanly to closed
    gateOpen = false;
    gateAnim = 0;
    gateEverOpened = false;
    gateInter.active = true;
    gateRing.visible = true;
    leftDoorPivot.rotation.y = 0;
    rightDoorPivot.rotation.y = 0;
    forcedNpcBubble = null;

    if (onStateChange) onStateChange();
  }

  function setForceAllOpen(val) {
    forceAllOpen = val;
    if (!val) {
      for (const p of popups) { if (!p.alwaysOpen) p.opened = false; }
    }
  }

  return {
    root,
    interactables,
    update,
    groundYAt,
    isBlocked,
    nearestNpc,
    triggerOpeningWave,
    setNightMode,
    setWeather,
    getWeather: () => weatherMode,
    setForceAllOpen,
    raiseSilkBanner: () => { bannerRise = true; },
    getForceAllOpen: () => forceAllOpen,
    getDiscovered: () => discoveredCount,
    getTotalDiscoveries: () => lampTotal,
    getSolvedPuzzles: () => solvedPuzzles.size,
    getSolvedIds: () => Array.from(solvedPuzzles),
    getDiscoveredIds: () => relicRecords.filter((r) => r.discovered).map((r) => r.id),
    getRelicRecords: () => relicRecords.map(({ id, artifactName, title, tag, fact, zone, x, z, discovered }) => ({ id, artifactName, title, tag, fact, zone, x, z, discovered })),
    getCurrentQuest,
    restoreProgress,
    resetAllProgress,
    getZoneClue: (zoneId) => {
      if (zoneId === 'kitchen') return '🎁 3D 送礼推理：去灶房/家宴/游园按 E 叼起「瓜子/漆瑟/素纱襌衣」，浮在头顶送给对应 NPC！';
      if (zoneId === 'hall') return '🏮 3D 轪侯灯阵：走进家宴广场的 3×3 青铜雁鱼灯阵，按 E 翻转自身与相邻灯火，9 盏全亮即通关！';
      if (zoneId === 'courtyard') return '🐾 3D 四狸踩石阵：带着身后 3 只小狸沿游园 4 块发光汉砖排成一排同时踩住，激活青绿光阵！';
      return '✨ 3D 帛画三界星序：跨过湘水拱桥，按「① 玉璧 → ② 青龙 → ③ 玉兔 → ④ T 形帛画」顺序依次按 E 点亮！';
    },
    setCallbacks: ({ onState, onRelic, onFinale, onPuzzleToast: pToast, onCarryChange: cChg, onOpenHanGame: openHg }) => {
      onStateChange = onState;
      onRelicDiscovered = onRelic;
      onAllDiscovered = onFinale;
      onPuzzleToast = pToast;
      onCarryChange = cChg;
      onOpenHanGame = openHg;
    },
  };
}
