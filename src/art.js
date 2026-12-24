// src/art.js
// Procedural papercraft props used in the Mawangdui 3D miniature world:
// Trees (autumn / snow-dusted pine), circling paper owls, and rotatable lacquer emblem signs.
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, crossCard } from 'papercraft/lib/paperkit-3d.js';

const { shape, rng, shade } = P2;

export const SIGN_SYMBOLS = ['moon', 'key', 'star'];

function makeSignFace(paper, sym, seed) {
  const pts = shape.rect(1.15, 1.15);
  return makeCard(pts, {
    paper, seed, pxPerUnit: 64, back: 'mirror', folds: [],
    paint: (P) => {
      const { x0, x1, y0, y1 } = P.box;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      P.fill('#f4e8cd');
      P.layer((g) => {
        g.strokeStyle = '#5c3c20';
        g.lineWidth = 0.07;
        g.strokeRect(x0 + 0.08, y0 + 0.08, (x1 - x0) - 0.16, (y1 - y0) - 0.16);
      }, '#5c3c20', { depth: 0.25 });

      if (sym === 'moon') {
        P.layer((g) => {
          g.fillStyle = '#36567c';
          g.beginPath(); g.arc(cx + 0.05, cy, 0.31, 0, Math.PI * 2); g.fill();
          g.globalCompositeOperation = 'destination-out';
          g.beginPath(); g.arc(cx + 0.19, cy + 0.05, 0.26, 0, Math.PI * 2); g.fill();
        }, '#36567c', { depth: 0.45 });
      } else if (sym === 'key') {
        P.layer((g) => {
          g.fillStyle = '#9a3b2c';
          g.beginPath(); g.arc(cx, cy + 0.17, 0.15, 0, Math.PI * 2); g.fill();
          g.fillRect(cx - 0.05, cy - 0.29, 0.1, 0.4);
          g.fillRect(cx, cy - 0.24, 0.17, 0.08);
          g.fillRect(cx, cy - 0.1, 0.14, 0.08);
        }, '#9a3b2c', { depth: 0.45 });
      } else {
        P.layer((g) => {
          g.fillStyle = '#d89220';
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 + Math.PI / 2;
            const rad = i % 2 === 0 ? 0.36 : 0.15;
            const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
            if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.closePath();
          g.fill();
        }, '#d89220', { depth: 0.45 });
        P.glow((gc) => {
          gc.beginPath(); gc.arc(cx, cy, 0.3, 0, Math.PI * 2); gc.fill();
        });
      }
    },
  });
}

export function makeRotatableSign(paper, initialIndex = 0, seed = 310) {
  const g = new THREE.Group();
  const post = crossCard(shape.rect(0.2, 2.0), {
    paper, seed, pxPerUnit: 44,
    paint: (P) => { P.fill('#4a311e'); },
  });
  g.add(post);

  const spinner = new THREE.Group();
  spinner.position.set(0, 1.35, 0.02);
  g.add(spinner);

  const faces = SIGN_SYMBOLS.map((sym, i) => {
    const f = makeSignFace(paper, sym, seed + i * 11);
    f.position.y = -0.58;
    f.visible = i === initialIndex;
    spinner.add(f);
    return f;
  });

  let idx = initialIndex;
  let spinAnim = 0;
  const setIndex = (newIdx) => {
    idx = newIdx % SIGN_SYMBOLS.length;
    faces.forEach((f, i) => { f.visible = i === idx; });
    spinAnim = 1;
  };
  g.userData.getSymbol = () => SIGN_SYMBOLS[idx];
  g.userData.rotateNext = () => { setIndex(idx + 1); return SIGN_SYMBOLS[idx]; };
  g.userData.updateSpin = (dt) => {
    if (spinAnim > 0) {
      spinAnim = Math.max(0, spinAnim - dt * 3.8);
      spinner.rotation.y = spinAnim * Math.PI;
    }
  };
  return g;
}

export function makeTree(paper, { style = 'autumn', height = 3.8, seed = 500 } = {}) {
  const r = rng(seed);
  if (style === 'pine_snow') {
    const w = height * 0.55;
    const pts = [
      [-w * 0.16, 0], [w * 0.16, 0], [w * 0.14, height * 0.16],
      [w * 0.52, height * 0.18], [w * 0.24, height * 0.44],
      [w * 0.42, height * 0.46], [w * 0.18, height * 0.72],
      [w * 0.28, height * 0.74], [0, height],
      [-w * 0.28, height * 0.74], [-w * 0.18, height * 0.72],
      [-w * 0.42, height * 0.46], [-w * 0.24, height * 0.44],
      [-w * 0.52, height * 0.18], [-w * 0.14, height * 0.16],
    ];
    return crossCard(pts, {
      paper, seed, pxPerUnit: 40,
      paint: (P) => {
        P.fill('#27473c');
        P.felt(0.45);
        P.layer((g) => {
          g.fillStyle = '#efeae2';
          g.beginPath(); g.moveTo(0, height); g.lineTo(w * 0.25, height * 0.74); g.lineTo(-w * 0.25, height * 0.74); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(0, height * 0.74); g.lineTo(w * 0.38, height * 0.48); g.lineTo(-w * 0.38, height * 0.48); g.closePath(); g.fill();
        }, '#efeae2', { depth: 0.45 });
        P.layer((g) => {
          g.fillStyle = '#4e3322';
          g.fillRect(-w * 0.13, 0, w * 0.26, height * 0.18);
        }, '#4e3322', { depth: 0.35 });
      },
    });
  }

  const w = height * 0.64;
  const pts = [
    [-w * 0.14, 0], [w * 0.14, 0], [w * 0.12, height * 0.32],
    [w * 0.48, height * 0.42], [w * 0.54, height * 0.68], [w * 0.34, height * 0.9],
    [0, height], [-w * 0.34, height * 0.9], [-w * 0.54, height * 0.68],
    [-w * 0.48, height * 0.42], [-w * 0.12, height * 0.32],
  ];
  const crownCols = ['#a65428', '#c47b2e', '#8c3f22', '#b86c28'];
  const c0 = crownCols[Math.floor(r() * crownCols.length)];
  return crossCard(pts, {
    paper, seed, pxPerUnit: 40,
    paint: (P) => {
      P.fill(c0);
      P.felt(0.5);
      P.marks('leaf', { color: shade(c0, 0.32), size: 0.14, density: 1.3, alpha: 0.72 });
      P.marks('leaf', { color: shade(c0, -0.35), size: 0.12, density: 0.9, alpha: 0.55 });
      P.layer((g) => {
        g.fillStyle = '#4a2e1e';
        g.fillRect(-w * 0.12, 0, w * 0.24, height * 0.42);
      }, '#4a2e1e', { depth: 0.4 });
    },
  });
}

export function makePaperOwl(paper, seed = 800) {
  const g = new THREE.Group();
  const wingPts = [[0, 0], [0.75, 0.28], [0.62, -0.18], [0, -0.14]];
  const wingMatOpts = {
    paper, seed, thickness: 0.03, edgeWidth: 0.02, pxPerUnit: 44, back: 'mirror',
    paint: (P) => {
      P.fill('#f2eadc');
      P.marks('tick', { color: '#9c8a74', size: 0.18, alpha: 0.45 });
    },
  };
  const wR = new THREE.Group();
  wR.add(makeCard(wingPts, wingMatOpts));
  const wL = new THREE.Group();
  wL.add(makeCard(wingPts.map(([x, y]) => [-x, y]).reverse(), { ...wingMatOpts, seed: seed + 1 }));
  wR.rotation.x = Math.PI / 2;
  wL.rotation.x = Math.PI / 2;
  g.add(wR, wL);
  g.userData.flap = (t) => {
    const a = Math.sin(t * 7.5 + seed) * 0.48;
    wR.rotation.z = a;
    wL.rotation.z = -a;
  };
  return g;
}
