// src/main.js
// 《漆上狸猫 · 马王堆 3D 纸艺微缩世界》
// Features:
//   - Opening ceremony (cover -> aerial camera descent -> 60ms staggered wave pop-up -> wildcat drop-in)
//   - Converged macro lens (maxBlur 8, focusBand 0.42, camDist 28, pitch 44°)
//   - Day / Night mode toggle (moonlight + starfield + glowing lamps & building windows)
//   - Companion mini-cat (08 戏蛙狸) following behind 07 护粮狸 + breathing idle + waddle walk
//   - Obstacle-sliding click-to-walk + camera-relative WASD/joystick
//   - Museum Relic Cards ([真文物]/[史实推断]/[艺术演绎]) + 10/10 Finale + NPC Speech Bubbles
//   - Photo Mode (hide HUD + free orbit + 1-click PNG export)
import * as THREE from 'three';
import {
  paperTextures,
  paperLights,
  fitShadow,
  PaperPost,
  PAPER_LIGHT,
} from 'papercraft/lib/paperkit-3d.js';
import { loadCutoutLibrary } from './cutouts.js?v=53';
import { buildUnifiedWorld, ZONES, zoneForPos, WALK_BOUNDS } from './world.js?v=63';
import { createAudio } from './audio.js?v=43';

function showFatalError(msg) {
  const el = document.getElementById('loading');
  if (!el) return;
  el.classList.remove('done');
  el.textContent = '';
  const box = document.createElement('div');
  box.style.cssText = 'color:#f5c878;padding:24px;max-width:84vw;text-align:center;line-height:1.7;';
  box.textContent = msg;
  el.appendChild(box);
}

const testCanvas = document.createElement('canvas');
if (!testCanvas.getContext('webgl2')) {
  showFatalError('当前浏览器不支持 WebGL2，请升级至最新版 Chrome / Edge / Safari 16.4+ 后重新打开。');
  throw new Error('WebGL2 unsupported');
}

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const isMobileDevice = isTouch || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const appStage = document.getElementById('appStage') || document.body;
let forceLandscape = false;
let stageW = window.innerWidth;
let stageH = window.innerHeight;

function computeStageMetrics() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  forceLandscape = (isMobileDevice || vw <= 540) && vh > vw;
  stageW = forceLandscape ? vh : vw;
  stageH = forceLandscape ? vw : vh;
  document.documentElement.style.setProperty('--stage-w', `${stageW}px`);
  document.documentElement.style.setProperty('--stage-h', `${stageH}px`);
  document.body.classList.toggle('force-landscape', forceLandscape);
  document.body.classList.toggle('is-mobile-landscape', isMobileDevice || forceLandscape || stageH <= 520);
  return { w: stageW, h: stageH };
}
function clientToStage(clientX, clientY) {
  if (!forceLandscape) return { x: clientX, y: clientY };
  return { x: clientY, y: window.innerWidth - clientX };
}
computeStageMetrics();

// Default to Direct Native MSAA WebGL (zero offscreen FBOs -> 100% black-screen-free on all Windows GPUs!)
// Users can still toggle Tilt-Shift DoF ("景深") from the top-right HUD button anytime.
let usePost = false;
let isNight = false;
let photoMode = false;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(isTouch ? 1 : Math.min(devicePixelRatio, 1.5));
renderer.setSize(stageW, stageH);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.domElement.setAttribute('aria-label', '漆上狸猫马王堆3D纸艺微缩世界画布');
let contextLostFlag = false;
const recoverLostContext = () => {
  if (!contextLostFlag) return;
  showFatalError('检测到浏览器回收了后台 3D 画布，正在自动恢复画面…');
  setTimeout(() => location.reload(), 250);
};
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  contextLostFlag = true;
  if (!document.hidden) recoverLostContext();
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  location.reload();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    try {
      if (contextLostFlag || renderer.getContext().isContextLost()) {
        contextLostFlag = true;
        recoverLostContext();
      }
    } catch {}
  }
});
appStage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d4be96');

const camera = new THREE.PerspectiveCamera(26, stageW / stageH, 4, 280);
const paper = paperTextures(renderer, { color: '#f7eedc', seed: 4, unitsPerTile: 5, fibres: 1.4, mottle: 0.07, normalStrength: 2.8 });

const lights = paperLights(scene, {
  key: '#ffd8a0', keyIntensity: 2.65, keyDir: [-0.82, 0.88, 0.54],
  fill: '#e6caa4', fillIntensity: 0.92,
  sky: '#fff0d4', ground: '#8c704c', skyIntensity: 0.62,
  shadowExtent: 32, mapSize: 1024, distance: 64,
});
PAPER_LIGHT.leak.value.set('#804c28');
PAPER_LIGHT.wrap.value = 0.32;

// Optional Tilt-Shift Macro Lens (lazy-initialized only if user clicks "景深" button!)
let post = null;
function ensurePost() {
  if (post) return post;
  try {
    post = new PaperPost(renderer, scene, camera, {
      focusBand: 0.42, ramp: 0.34, maxBlur: 8, nearGain: 1.25, farGain: 0.9, depthWeight: 0.78,
      ao: 0.95, aoRadius: 1.35, aoBias: 0.07, aoTint: '#482a14',
      exposure: 0.89, tint: [1.02, 0.99, 0.96], saturation: 1.04, contrast: 1.07,
      haze: '#dec8a2', hazeStart: 38, hazeEnd: 98, hazeAmount: 0.24,
      vignette: 0.06, vignetteColor: '#2c1e12', grain: 0.008,
    });
    post.setSize(stageW, stageH);
  } catch (e) {
    console.warn('PaperPost init failed, staying on direct WebGL render:', e);
    post = null;
    usePost = false;
  }
  return post;
}

function renderFrame(elapsed) {
  if (usePost && post) {
    renderer.toneMapping = THREE.NoToneMapping;
    post.focus.set(window.__heroFocusX ?? -26, 1.2, window.__heroFocusZ ?? -20);
    post.render(elapsed);
  } else {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isNight ? 0.92 : 1.02;
    renderer.render(scene, camera);
  }
}

function applyDayNight(world) {
  const wMode = world?.getWeather ? world.getWeather() : 'clear';
  if (isNight) {
    scene.background.set('#141c30');
    scene.fog = new THREE.Fog('#141c30', 46, 115);
    lights.key.color.set('#8ea8e0'); lights.key.intensity = 1.15;
    lights.fill.color.set('#566c9e'); lights.fill.intensity = 0.52;
    lights.sky.color.set('#344a7c'); lights.sky.groundColor.set('#1a1c2a'); lights.sky.intensity = 0.58;
    PAPER_LIGHT.leak.value.set('#1c2a54');
    PAPER_LIGHT.wrap.value = 0.42;
    if (post) Object.assign(post.o, { exposure: 0.94, tint: [0.96, 0.98, 1.06], shadowTint: '#121a38', haze: '#141e36', hazeAmount: 0.36, vignette: 0.14 });
  } else if (wMode === 'rain') {
    // Moody cool Jiangnan misty rain!
    scene.background.set('#7a8fa2');
    scene.fog = new THREE.Fog('#889eae', 32, 86);
    lights.key.color.set('#b8d0e4'); lights.key.intensity = 1.85;
    lights.fill.color.set('#8ea6ba'); lights.fill.intensity = 0.95;
    lights.sky.color.set('#c4d8e8'); lights.sky.groundColor.set('#566672'); lights.sky.intensity = 0.72;
    PAPER_LIGHT.leak.value.set('#3d5468');
    PAPER_LIGHT.wrap.value = 0.38;
    if (post) Object.assign(post.o, { exposure: 0.88, tint: [0.94, 0.98, 1.05], shadowTint: '#2b3e50', haze: '#889eae', hazeAmount: 0.34, vignette: 0.08 });
  } else if (wMode === 'snow') {
    // Crisp bright winter snow daylight!
    scene.background.set('#cbd8e6');
    scene.fog = new THREE.Fog('#d8e4f0', 36, 94);
    lights.key.color.set('#eef6ff'); lights.key.intensity = 2.45;
    lights.fill.color.set('#c8dcf0'); lights.fill.intensity = 1.05;
    lights.sky.color.set('#f2f8ff'); lights.sky.groundColor.set('#96a8ba'); lights.sky.intensity = 0.78;
    PAPER_LIGHT.leak.value.set('#587498');
    PAPER_LIGHT.wrap.value = 0.36;
    if (post) Object.assign(post.o, { exposure: 0.92, tint: [0.98, 1.0, 1.05], shadowTint: '#3e5470', haze: '#d8e4f0', hazeAmount: 0.30, vignette: 0.05 });
  } else if (wMode === 'blossom') {
    // Soft rosy spring blossom sunlight!
    scene.background.set('#e8d4d0');
    scene.fog = new THREE.Fog('#f0dcd6', 44, 108);
    lights.key.color.set('#ffe0d8'); lights.key.intensity = 2.65;
    lights.fill.color.set('#f0ccd0'); lights.fill.intensity = 0.98;
    lights.sky.color.set('#fff0ee'); lights.sky.groundColor.set('#9e7e78'); lights.sky.intensity = 0.68;
    PAPER_LIGHT.leak.value.set('#94585c');
    PAPER_LIGHT.wrap.value = 0.34;
    if (post) Object.assign(post.o, { exposure: 0.91, tint: [1.04, 0.99, 1.0], shadowTint: '#4c2c30', haze: '#f0dcd6', hazeAmount: 0.24, vignette: 0.05 });
  } else if (wMode === 'autumn') {
    // Rich golden-amber autumn sunset!
    scene.background.set('#c9945a');
    scene.fog = new THREE.Fog('#d49e62', 38, 98);
    lights.key.color.set('#ffb464'); lights.key.intensity = 2.85;
    lights.fill.color.set('#e0a668'); lights.fill.intensity = 0.88;
    lights.sky.color.set('#ffe2b4'); lights.sky.groundColor.set('#7a4e28'); lights.sky.intensity = 0.60;
    PAPER_LIGHT.leak.value.set('#8c4018');
    PAPER_LIGHT.wrap.value = 0.32;
    if (post) Object.assign(post.o, { exposure: 0.90, tint: [1.06, 0.98, 0.92], shadowTint: '#48220c', haze: '#d49e62', hazeAmount: 0.28, vignette: 0.08 });
  } else {
    scene.background.set('#dfd2b8');
    // Gentle distant horizon mist (starts at 62u -> foreground 100% sharp, distant mountains fade softly into mist!)
    scene.fog = new THREE.Fog('#e4d8be', 62, 152);
    lights.key.color.set('#ffd8a0'); lights.key.intensity = 2.65;
    lights.fill.color.set('#e6caa4'); lights.fill.intensity = 0.92;
    lights.sky.color.set('#fff0d4'); lights.sky.groundColor.set('#8c704c'); lights.sky.intensity = 0.62;
    PAPER_LIGHT.leak.value.set('#804c28');
    PAPER_LIGHT.wrap.value = 0.32;
    if (post) Object.assign(post.o, { exposure: 0.89, tint: [1.02, 0.99, 0.96], shadowTint: '#3a2210', haze: '#dec8a2', hazeAmount: 0.24, vignette: 0.06 });
  }
  if (post) post.apply();
  world.setNightMode(isNight);
  if (window.__setHeroNightLight) window.__setHeroNightLight(isNight);
}

async function boot() {
  const loadImgOpt = (src) => new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
  const [cutouts, roadImg, groundImg, bArch, bPontoon, bPier, bStonePier, bWoodBeam] = await Promise.all([
    loadCutoutLibrary(),
    loadImgOpt('./assets/road_stone.jpg'),
    loadImgOpt('./assets/ground_tiles.jpg'),
    loadImgOpt('./assets/bridges/han_wood_arch_bridge.webp'),
    loadImgOpt('./assets/bridges/pontoon_bridge.webp'),
    loadImgOpt('./assets/bridges/pier_bridge.webp'),
    loadImgOpt('./assets/bridges/stone_pier_bridge.webp'),
    loadImgOpt('./assets/bridges/wood_beam_bridge.webp'),
  ]);
  const bridgeImgs = {
    han_wood_arch_bridge: bArch,
    pontoon_bridge: bPontoon,
    pier_bridge: bPier,
    stone_pier_bridge: bStonePier,
    wood_beam_bridge: bWoodBeam,
  };
  const audio = createAudio();
  const world = buildUnifiedWorld(scene, paper, audio, cutouts, roadImg, groundImg, bridgeImgs);

  // Soft contact shadow texture for Hero & Companion Cat
  const makeCatShadow = (w, h) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 28);
    gr.addColorStop(0, 'rgba(44,30,18,0.52)'); gr.addColorStop(1, 'rgba(44,30,18,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    return m;
  };

  // Hero: 4-Directional 《盘上九狸 · 07 护粮狸》 (0.45m unified scale -> 0.88u)
  const hero = new THREE.Group();
  const heroPivot = new THREE.Group();
  hero.add(heroPivot);
  const spriteFront = cutouts.makeCardFrom('limao_front', paper, { height: 0.88, back: 'mirror', rim: 0 });
  const spriteBack  = cutouts.makeCardFrom('limao_back',  paper, { height: 0.88, back: 'mirror', rim: 0 });
  const spriteLeft  = cutouts.makeCardFrom('limao_side',  paper, { height: 0.88, back: 'mirror', rim: 0 });
  const spriteRight = cutouts.makeCardFrom('limao_side',  paper, { height: 0.88, back: 'mirror', flipX: true, rim: 0 });
  spriteBack.visible = spriteLeft.visible = spriteRight.visible = false;
  heroPivot.add(spriteFront, spriteBack, spriteLeft, spriteRight);
  hero.add(makeCatShadow(1.05, 0.50));

  // 3D Carried Relic Slot floating playfully above hero cat's head during 《3D 叼物送礼推理》!
  const carryHolder = new THREE.Group();
  carryHolder.position.set(0, 1.38, 0);
  hero.add(carryHolder);
  const carryModels = {
    seeds:      cutouts.makeCardFrom('seeds',      paper, { height: 0.65, back: 'mirror', rim: 0 }),
    se_zither:  cutouts.makeCardFrom('se_zither',  paper, { height: 0.82, back: 'mirror', rim: 0 }),
    susha_gown: cutouts.makeCardFrom('susha_gown', paper, { height: 0.92, back: 'mirror', rim: 0 }),
  };
  Object.values(carryModels).forEach((m) => { m.visible = false; carryHolder.add(m); });

  // Cozy small-radius warm foot illumination under hero cat at night!
  const heroLight = new THREE.PointLight('#ffcc78', 0, 7.6, 1.8);
  heroLight.position.set(0, 1.35, 0.25);
  hero.add(heroLight);
  const footGlowCv = document.createElement('canvas');
  footGlowCv.width = 128; footGlowCv.height = 128;
  const fg = footGlowCv.getContext('2d');
  const fgr = fg.createRadialGradient(64, 64, 4, 64, 64, 60);
  fgr.addColorStop(0, 'rgba(255, 222, 138, 0.72)');
  fgr.addColorStop(0.5, 'rgba(255, 174, 72, 0.30)');
  fgr.addColorStop(1, 'rgba(255, 140, 40, 0)');
  fg.fillStyle = fgr; fg.fillRect(0, 0, 128, 128);
  const heroFootGlowMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(footGlowCv),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const heroFootGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), heroFootGlowMat);
  heroFootGlow.rotation.x = -Math.PI / 2;
  heroFootGlow.position.y = 0.04;
  hero.add(heroFootGlow);
  window.__setHeroNightLight = (on) => {
    heroLight.intensity = on ? 5.6 : 0;
    heroFootGlowMat.opacity = on ? 0.42 : 0;
  };

  hero.visible = false; // Appears during opening ceremony drop-in!
  scene.add(hero);

  // Full Mawangdui Wildcat Parade: all companion cats follow smoothly in a trail behind hero (07 护粮狸)!
  const makeFollowerCat = (specs) => {
    const group = new THREE.Group();
    const pivot = new THREE.Group();
    group.add(pivot);
    const sprites = {};
    for (const [k, [name, height, flipX]] of Object.entries(specs.sprites)) {
      const sp = cutouts.makeCardFrom(name, paper, { height, back: 'mirror', flipX: !!flipX, rim: 0 });
      sp.visible = k === 'front';
      pivot.add(sp);
      sprites[k] = sp;
    }
    group.add(makeCatShadow(specs.shadowW, specs.shadowH));
    group.visible = false;
    scene.add(group);
    return {
      group, pivot, sprites,
      pos: new THREE.Vector3(specs.x, 0.03, specs.z),
      gap: specs.gap,
      walkDist: 0,
      phase: specs.phase,
    };
  };

  const followers = [
    // Follower 1: 08 戏蛙狸 (0.45m scale)
    makeFollowerCat({
      x: -27.9, z: -19.5, gap: 1.7, shadowW: 0.92, shadowH: 0.44, phase: 0.8,
      sprites: {
        front: ['limao_frog_front', 0.81, false],
        right: ['limao_frog_front', 0.81, true],
      },
    }),
    // Follower 2: 09 乘龟狸 (switches front / left / right as it follows!)
    makeFollowerCat({
      x: -29.8, z: -19.0, gap: 3.4, shadowW: 1.06, shadowH: 0.50, phase: 1.7,
      sprites: {
        front: ['limao_turtle_front', 0.92, false],
        left:  ['limao_turtle_side',  0.92, false],
        right: ['limao_turtle_side',  0.92, true],
      },
    }),
    // Follower 3: 小戏蛙狸 (mini kitten)
    makeFollowerCat({
      x: -31.5, z: -18.6, gap: 5.0, shadowW: 0.78, shadowH: 0.38, phase: 2.6,
      sprites: {
        front: ['limao_frog_front', 0.68, true],
        right: ['limao_frog_front', 0.68, false],
      },
    }),
    // Follower 4: 小护粮狸 (playful 5th cat that occasionally darts & pounces at nearby melon seeds!)
    makeFollowerCat({
      x: -33.2, z: -18.2, gap: 6.5, shadowW: 0.78, shadowH: 0.38, phase: 3.4,
      sprites: {
        front: ['limao_front', 0.72, false],
        right: ['limao_side',  0.72, true],
        left:  ['limao_side',  0.72, false],
      },
    }),
  ];
  let pounceState = { timer: 6.5, active: 0, tx: -25, tz: -14.5 };

  const heroPos = new THREE.Vector3(-26, 0.03, -20);
  // Breadcrumb trail so every cat follows the hero's exact path (even across arched bridges!)
  const heroTrail = [];
  const resetTrail = (hx, hz) => {
    heroTrail.length = 0;
    for (let i = 0; i < 40; i++) {
      heroTrail.push({ x: hx - i * 0.2, z: hz + i * 0.06 });
    }
    for (const f of followers) {
      f.pos.set(hx - f.gap, world.groundYAt(hx - f.gap, hz + f.gap * 0.25), hz + f.gap * 0.25);
    }
  };
  resetTrail(heroPos.x, heroPos.z);
  let heroDir = 'front';
  let walkedDist = 0;
  let stepAccum = 0;
  let stepFoot = 0;
  let clickTarget = null;
  let stuckTime = 0;
  let currentZone = ZONES[0];

  // Opening Ceremony State Machine: 'cover' -> 'intro' (1.9s aerial descent + wave pop) -> 'play'
  let phase = 'cover';
  let introT = 0;

  const camTarget = new THREE.Vector3(-26, 0.8, -22.0);
  let camYaw = 0;
  let camPitch = 56;       // Starts high aerial for opening ceremony -> glides to raised 49°!
  let camDist = 56;        // Effective camera distance (smoothly pulls back in Tianmen to show full axis!)
  let userBaseDist = 28;   // User's chosen zoom distance outside Tianmen
  let userBasePitch = 49;  // Raised default pitch outside Tianmen (49°); gently opens to 38° panorama inside Tianmen!
  let tianmenZoomBoost = 0;
  let tianmenLookAhead = 0;
  let tianmenTargetY = 0.8;
  let dragActive = false;
  let dragMoved = false;
  let dragStart = { x: 0, y: 0, yaw: 0, pitch: 0 };
  const keys = new Set();
  let joyVec = { x: 0, z: 0 };
  let pinchDist0 = 0, pinchCam0 = 28;

  // DOM Elements
  const coverOverlay = document.getElementById('coverOverlay');
  const btnStartWorld = document.getElementById('btnStartWorld');
  const hudTL = document.getElementById('hudTL');
  const hudTR = document.getElementById('hudTR');
  const hudBottom = document.getElementById('hudBottom');
  const photoBar = document.getElementById('photoBar');
  const chapterTitle = document.getElementById('chapterTitle');
  const progressLabel = document.getElementById('progressLabel');
  const storyBar = document.getElementById('storyBar');
  const interactPrompt = document.getElementById('interactPrompt');
  const npcBubble = document.getElementById('npcBubble');
  const relicCard = document.getElementById('relicCard');
  const relicBadge = document.getElementById('relicBadge');
  const relicTitle = document.getElementById('relicTitle');
  const relicFact = document.getElementById('relicFact');
  const relicClose = document.getElementById('relicClose');
  const btnFold = document.getElementById('btnFold');
  const btnDayNight = document.getElementById('btnDayNight');
  const btnQuality = document.getElementById('btnQuality');
  const btnPhoto = document.getElementById('btnPhoto');
  const btnAudio = document.getElementById('btnAudio');
  const btnExportPng = document.getElementById('btnExportPng');
  const btnExitPhoto = document.getElementById('btnExitPhoto');
  const btnMenuToggle = document.getElementById('btnMenuToggle');
  const menuDropdown = document.getElementById('menuDropdown');
  const btnToggleStory = document.getElementById('btnToggleStory');
  const storyWrap = document.getElementById('storyWrap');
  const btnClue = document.getElementById('btnClue');

  btnMenuToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    menuDropdown?.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (menuDropdown?.classList.contains('open') && !menuDropdown.contains(e.target) && e.target !== btnMenuToggle) {
      menuDropdown.classList.remove('open');
    }
  });
  btnToggleStory?.addEventListener('click', () => {
    const collapsed = storyWrap?.classList.toggle('collapsed');
    if (btnToggleStory) btnToggleStory.textContent = collapsed ? '▴ 任务' : '▾';
  });
  const btnCodex = document.getElementById('btnCodex');
  const btnWeather = document.getElementById('btnWeather');
  const codexModal = document.getElementById('codexModal');
  const codexGrid = document.getElementById('codexGrid');
  const codexCount = document.getElementById('codexCount');
  const btnCodexClose = document.getElementById('btnCodexClose');
  const btnResetSave = document.getElementById('btnResetSave');
  const btnResetLevels = document.getElementById('btnResetLevels');
  const minimapCanvas = document.getElementById('minimapCanvas');
  const minimapWrap = document.getElementById('minimapWrap');
  const minimapCtx = minimapCanvas?.getContext('2d');
  const puzzleProgress = document.getElementById('puzzleProgress');
  const puzzleToast = document.getElementById('puzzleToast');
  const chBtns = Array.from(document.querySelectorAll('[data-ch]'));

  const WEATHER_LIST = [
    { id: 'clear',   label: '🌤 晴' },
    { id: 'rain',    label: '🌧 湘雨' },
    { id: 'snow',    label: '❄ 飞雪' },
    { id: 'blossom', label: '🌸 落花' },
    { id: 'autumn',  label: '🍁 秋叶' },
  ];
  let weatherIdx = 0;

  // Save / Load (localStorage persistence so progress survives reloads!)
  const SAVE_KEY = 'mawangdui_limao_save_v1';
  let suppressSave = false;
  function saveProgress() {
    if (suppressSave) return;
    try {
      const payload = {
        discoveredIds: world.getDiscoveredIds(),
        solvedIds: world.getSolvedIds(),
        isNight,
        weather: WEATHER_LIST[weatherIdx].id,
        hx: Math.round(heroPos.x * 10) / 10,
        hz: Math.round(heroPos.z * 10) / 10,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {}
  }
  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      world.restoreProgress({ discoveredIds: d.discoveredIds || [], solvedIds: d.solvedIds || [] });
      if (typeof d.hx === 'number' && typeof d.hz === 'number' && !world.isBlocked(d.hx, d.hz)) {
        heroPos.set(d.hx, world.groundYAt(d.hx, d.hz), d.hz);
        resetTrail(heroPos.x, heroPos.z);
        camTarget.set(heroPos.x, 0.8, heroPos.z - 1.5);
        currentZone = zoneForPos(heroPos.x, heroPos.z);
      }
      if (d.weather) {
        const wi = WEATHER_LIST.findIndex((w) => w.id === d.weather);
        if (wi >= 0) { weatherIdx = wi; world.setWeather(d.weather); }
      }
      if (d.isNight) isNight = true;
      applyDayNight(world);
    } catch {}
  }

  // 10-Relic Collection Codex (color artwork when discovered, black lacquer silhouette when locked!)
  const codexThumbCache = {};
  const getCodexThumb = (name) => {
    if (codexThumbCache[name]) return codexThumbCache[name];
    try { codexThumbCache[name] = cutouts.getCanvas(name).toDataURL('image/png'); }
    catch { codexThumbCache[name] = ''; }
    return codexThumbCache[name];
  };
  function renderCodex() {
    if (!codexGrid) return;
    const recs = world.getRelicRecords();
    const got = recs.filter((r) => r.discovered).length;
    if (codexCount) codexCount.textContent = `已收录 ${got} / ${recs.length}`;
    codexGrid.innerHTML = recs.map((r) => `
      <div class="cx-card ${r.discovered ? 'got' : 'locked'}">
        <div class="cx-img-wrap">
          <img src="${getCodexThumb(r.artifactName)}" alt="${r.discovered ? r.title : '未发现文物'}">
        </div>
        <div class="cx-meta">
          <div class="cx-head">
            <span class="relic-badge" data-tag="${r.tag}">${r.discovered ? r.tag : '未点亮'}</span>
            <span class="cx-zone">${r.zone.split('·')[1] || r.zone}</span>
          </div>
          <div class="cx-title">${r.discovered ? r.title : '？？？ 神秘汉代文物'}</div>
          <div class="cx-fact">${r.discovered ? r.fact : `线索：前往「${r.zone}」寻找发光圆环，按 E 点亮即可收入图鉴册。`}</div>
        </div>
      </div>
    `).join('');
  }
  btnCodex?.addEventListener('click', () => { audio.unlock(); renderCodex(); codexModal?.classList.add('visible'); });
  btnCodexClose?.addEventListener('click', () => codexModal?.classList.remove('visible'));
  codexModal?.addEventListener('click', (e) => { if (e.target === codexModal) codexModal.classList.remove('visible'); });
  function resetAllLevelsAndSave() {
    audio.unlock();
    suppressSave = true;
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    world.resetAllProgress();
    isNight = false;
    weatherIdx = 0;
    world.setWeather('clear');
    applyDayNight(world);
    clickTarget = null;
    stuckTime = 0;
    const [sx, sz] = ZONES[0].warp;
    heroPos.set(sx, world.groundYAt(sx, sz), sz);
    resetTrail(sx, sz);
    camTarget.set(sx, 0.8, sz - 1.5);
    currentZone = ZONES[0];
    codexModal?.classList.remove('visible');
    relicCard?.classList.remove('visible');
    menuDropdown?.classList.remove('open');
    btnMenuToggle?.classList.remove('active');
    renderCodex();
    syncHUD();
    suppressSave = false;
    audio.flap(0.75, true, 0);
    showPuzzleToast('🔄 已重置全部关卡、3D 解谜、文物与存档！', 'gold');
  }
  btnResetSave?.addEventListener('click', resetAllLevelsAndSave);
  btnResetLevels?.addEventListener('click', resetAllLevelsAndSave);

  let toastTimer = null;
  function showPuzzleToast(text, kind = 'gold') {
    if (!puzzleToast) return;
    puzzleToast.textContent = text;
    puzzleToast.dataset.kind = kind;
    puzzleToast.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => puzzleToast.classList.remove('visible'), 3600);
  }
  btnClue?.addEventListener('click', () => {
    audio.unlock();
    showPuzzleToast(world.getZoneClue(currentZone.id), 'gold');
  });
  btnWeather?.addEventListener('click', () => {
    audio.unlock();
    weatherIdx = (weatherIdx + 1) % WEATHER_LIST.length;
    const w = WEATHER_LIST[weatherIdx];
    world.setWeather(w.id);
    applyDayNight(world);
    if (w.id === 'rain') showPuzzleToast('🌧 湘水烟雨笼罩，东南河道水位微微上涨！', 'gold');
    else if (w.id === 'snow') showPuzzleToast('❄ 瑞雪纷飞！试试右上角「📷 拍照」留影吧！', 'gold');
    else if (w.id === 'blossom') showPuzzleToast('🌸 春风拂面，桃花瓣随风飘落！', 'gold');
    else if (w.id === 'autumn') showPuzzleToast('🍁 晚秋斜阳，红金枫叶漫天飞舞！', 'gold');
    else showPuzzleToast('🌤 云开雾散，重回明媚晴日！', 'gold');
    syncHUD();
    saveProgress();
  });

  let relicTimer = null;
  function showRelicCard(info, count, total) {
    if (!relicCard) return;
    relicBadge.textContent = info.tag;
    relicBadge.dataset.tag = info.tag;
    relicTitle.textContent = `${info.title}  (${count}/${total})`;
    relicFact.textContent = info.fact;
    relicCard.classList.add('visible');
    if (relicTimer) clearTimeout(relicTimer);
    relicTimer = setTimeout(() => relicCard.classList.remove('visible'), 6500);
  }
  relicClose?.addEventListener('click', () => relicCard.classList.remove('visible'));

  function syncHUD() {
    chapterTitle.innerHTML = `微缩世界 <span class="sep">/</span> ${currentZone.name}`;
    progressLabel.textContent = `点亮文物 ${world.getDiscovered()}/${world.getTotalDiscoveries()}`;
    if (puzzleProgress) puzzleProgress.textContent = `3D 解谜 ${world.getSolvedPuzzles()}/4`;
    const quest = world.getCurrentQuest();
    storyBar.textContent = quest ? quest.text : currentZone.hint;
    const zIdx = ZONES.findIndex((z) => z.id === currentZone.id);
    chBtns.forEach((b, i) => b.classList.toggle('active', i === zIdx));
    btnFold.textContent = world.getForceAllOpen() ? '合拢' : '展开';
    if (btnDayNight) btnDayNight.textContent = isNight ? '☽ 夜' : '☀ 昼';
    if (btnWeather) btnWeather.textContent = WEATHER_LIST[weatherIdx].label;
    if (btnQuality) btnQuality.textContent = usePost ? '景深开' : '高清直出';
    btnAudio.textContent = audio.isMuted() ? '♪ 关' : '♪ 开';
  }

  world.setCallbacks({
    onState: () => { syncHUD(); saveProgress(); },
    onRelic: showRelicCard,
    onPuzzleToast: (msg, kind) => {
      showPuzzleToast(msg, kind);
      if (kind === 'win' && msg.includes('灯阵')) {
        isNight = true;
        applyDayNight(world);
        syncHUD();
      }
      saveProgress();
    },
    onCarryChange: (key) => {
      for (const [k, m] of Object.entries(carryModels)) m.visible = k === key;
    },
    onFinale: () => {
      isNight = true;
      applyDayNight(world);
      world.setForceAllOpen(true);
      audio.chime([62, 66, 69, 74, 78, 81]);
      showRelicCard({
        title: '帛画升天 · 四区圆满',
        tag: '真文物',
        fact: '全部 10 处马王堆灯火已点亮！全图灯火齐明、T 形帛画凌云升起，感谢你与小狸共游西汉长沙国。',
      }, world.getTotalDiscoveries(), world.getTotalDiscoveries());
      syncHUD();
      saveProgress();
    },
  });
  loadProgress();
  syncHUD();

  // Start Opening Ceremony!
  function startOpeningCeremony() {
    if (phase !== 'cover') return;
    phase = 'intro';
    introT = 0;
    audio.unlock();
    // On Android Chrome/Edge, request native landscape lock on user gesture (iOS/WeChat seamlessly use force-landscape CSS!)
    if (isMobileDevice) {
      try {
        const fs = document.documentElement.requestFullscreen?.();
        if (fs && typeof fs.then === 'function') {
          fs.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
        } else {
          screen.orientation?.lock?.('landscape')?.catch?.(() => {});
        }
      } catch {}
    }
    audio.flap(0.8, true, 0);
    coverOverlay?.classList.add('hidden');
    world.triggerOpeningWave(heroPos.x, heroPos.z);
  }
  btnStartWorld?.addEventListener('click', startOpeningCeremony);

  function warpToZone(idx) {
    const z = ZONES[idx];
    if (!z) return;
    heroPos.set(z.warp[0], world.groundYAt(z.warp[0], z.warp[1]), z.warp[1]);
    resetTrail(heroPos.x, heroPos.z);
    camTarget.set(heroPos.x, 0.8, heroPos.z - 1.5);
    clickTarget = null;
    stuckTime = 0;
    currentZone = z;
    audio.setZoneAmbient(z.id);
    audio.flap(0.65, true, 0);
    syncHUD();
    saveProgress();
  }

  chBtns.forEach((btn) => {
    btn.addEventListener('click', () => { audio.unlock(); warpToZone(Number(btn.dataset.ch)); });
  });
  btnFold.addEventListener('click', () => {
    audio.unlock();
    const next = !world.getForceAllOpen();
    world.setForceAllOpen(next);
    audio.flap(0.7, next, 0);
    syncHUD();
  });
  btnDayNight?.addEventListener('click', () => {
    isNight = !isNight;
    applyDayNight(world);
    if (isNight) showPuzzleToast('🌙 夜晚降临：十五只狸猫正在东北家宴围盘开夜宴，萤火虫飞舞！', 'gold');
    syncHUD();
    saveProgress();
  });
  btnQuality?.addEventListener('click', () => {
    usePost = !usePost;
    if (usePost) {
      ensurePost();
      applyDayNight(world);
    }
    syncHUD();
  });
  btnAudio.addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    syncHUD();
  });

  // Photo Mode (hide HUD + PNG export!)
  function setPhotoMode(on) {
    photoMode = on;
    hudTL.classList.toggle('hud-hidden', on);
    hudTR.classList.toggle('hud-hidden', on);
    hudBottom.classList.toggle('hud-hidden', on);
    minimapWrap?.classList.toggle('hud-hidden', on);
    if (on) { relicCard?.classList.remove('visible'); npcBubble?.classList.remove('visible'); }
    photoBar?.classList.toggle('visible', on);
  }
  btnPhoto?.addEventListener('click', () => setPhotoMode(true));
  btnExitPhoto?.addEventListener('click', () => setPhotoMode(false));
  btnExportPng?.addEventListener('click', () => {
    // Render a fresh frame right before capture for crisp PNG!
    window.__heroFocusX = heroPos.x; window.__heroFocusZ = heroPos.z;
    renderFrame(elapsed);
    const a = document.createElement('a');
    a.download = `漆上狸猫-马王堆微缩世界-${Date.now()}.png`;
    a.href = renderer.domElement.toDataURL('image/png');
    a.click();
  });

  let nearestInteractable = null;
  function triggerInteract() {
    if (phase !== 'play') return;
    if (nearestInteractable && nearestInteractable.active) nearestInteractable.action();
  }
  interactPrompt.addEventListener('click', () => { audio.unlock(); triggerInteract(); });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (codexModal?.classList.contains('visible')) { codexModal.classList.remove('visible'); return; }
      if (photoMode) setPhotoMode(false);
      relicCard?.classList.remove('visible');
      return;
    }
    if (codexModal?.classList.contains('visible')) return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (phase === 'cover' && (k === 'enter' || k === ' ')) { startOpeningCeremony(); return; }
    if (phase !== 'play') return;
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keys.add(k); clickTarget = null; audio.unlock();
    }
    if ((k === 'e' || k === ' ') && !e.repeat) { audio.unlock(); triggerInteract(); }
    if (['1', '2', '3', '4'].includes(k) && !e.repeat) { audio.unlock(); warpToZone(Number(k) - 1); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => { keys.clear(); joyVec.x = joyVec.z = 0; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); joyVec.x = joyVec.z = 0; } });

  // Mobile Virtual Joystick (supports both native landscape & CSS auto-rotated portrait phones!)
  const joyZone = document.getElementById('joyZone');
  const joyKnob = document.getElementById('joyKnob');
  if (joyZone && joyKnob) {
    if (isMobileDevice || forceLandscape) joyZone.classList.add('active');
    let joyId = null, joyCx = 0, joyCy = 0;
    const maxR = 34;
    joyZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); audio.unlock();
      joyId = e.pointerId; joyZone.setPointerCapture(joyId);
      const rect = joyZone.getBoundingClientRect();
      const c = clientToStage(rect.left + rect.width / 2, rect.top + rect.height / 2);
      joyCx = c.x; joyCy = c.y;
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyId) return;
      e.stopPropagation();
      const pt = clientToStage(e.clientX, e.clientY);
      let dx = pt.x - joyCx, dy = pt.y - joyCy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      joyVec.x = d > 6 ? dx / maxR : 0;
      joyVec.z = d > 6 ? dy / maxR : 0;
      if (d > 6) clickTarget = null;
    });
    const endJoy = (e) => {
      if (e.pointerId !== joyId) return;
      joyId = null; joyVec.x = joyVec.z = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
    };
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);
  }

  renderer.domElement.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      dragActive = false;
      pinchDist0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      pinchCam0 = userBaseDist;
    }
  }, { passive: true });
  renderer.domElement.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchDist0 > 10) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      userBaseDist = THREE.MathUtils.clamp(pinchCam0 * (pinchDist0 / Math.max(10, d)), 16, 56);
    }
  }, { passive: true });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (phase === 'cover') return;
    audio.unlock();
    const pt = clientToStage(e.clientX, e.clientY);
    dragActive = true; dragMoved = false;
    dragStart = { x: pt.x, y: pt.y, yaw: camYaw, pitch: camPitch };
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragActive) return;
    const pt = clientToStage(e.clientX, e.clientY);
    const dx = pt.x - dragStart.x, dy = pt.y - dragStart.y;
    if (Math.hypot(dx, dy) > 6) dragMoved = true;
    if (dragMoved) {
      camYaw = THREE.MathUtils.clamp(dragStart.yaw - dx * 0.14, -55, 55);
      userBasePitch = THREE.MathUtils.clamp(dragStart.pitch + dy * 0.12, 30, 62);
      camPitch = userBasePitch;
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!dragActive) return;
    dragActive = false;
    if (dragMoved || phase !== 'play' || photoMode) return;

    const pt = clientToStage(e.clientX, e.clientY);
    ndc.x = (pt.x / stageW) * 2 - 1;
    ndc.y = -(pt.y / stageH) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(floorPlane, hit)) {
      for (const inter of world.interactables) {
        if (!inter.active) continue;
        const hitGate = inter.id === 'mansion_main_gate_door'
          && hit.x >= 30.2 && hit.x <= 37.8 && hit.z >= -34.0 && hit.z <= -26.2;
        if (hitGate || Math.hypot(hit.x - inter.x, hit.z - inter.z) < 2.6) {
          if (Math.hypot(heroPos.x - inter.x, heroPos.z - inter.z) <= inter.radius + 1.2) {
            inter.action(); return;
          } else {
            clickTarget = { x: inter.x, z: inter.z, onArrive: () => inter.action() };
            stuckTime = 0; return;
          }
        }
      }
      clickTarget = {
        x: THREE.MathUtils.clamp(hit.x, WALK_BOUNDS.x0 + 1, WALK_BOUNDS.x1 - 1),
        z: THREE.MathUtils.clamp(hit.z, WALK_BOUNDS.z0 + 1, WALK_BOUNDS.z1 - 1),
        onArrive: null,
      };
      stuckTime = 0;
    }
  });

  window.addEventListener('wheel', (e) => {
    if (phase === 'cover') return;
    userBaseDist = THREE.MathUtils.clamp(userBaseDist + e.deltaY * 0.02, 16, 56);
  }, { passive: true });
  function handleStageResize() {
    const s = computeStageMetrics();
    if (joyZone) joyZone.classList.toggle('active', isMobileDevice || forceLandscape);
    camera.aspect = s.w / s.h;
    camera.updateProjectionMatrix();
    renderer.setSize(s.w, s.h);
    if (post) post.setSize(s.w, s.h);
  }
  window.addEventListener('resize', handleStageResize);
  window.addEventListener('orientationchange', () => {
    handleStageResize();
    setTimeout(handleStageResize, 160);
  });

  document.getElementById('loading')?.classList.add('done');

  let lastTime = performance.now();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    // Opening Ceremony Choreography: aerial descent (0..1.7s) + wildcat drop-in (1.1..1.85s)!
    if (phase === 'intro') {
      introT += dt;
      const u = Math.min(1, introT / 1.75);
      const e = u * u * (3 - 2 * u);
      camDist = 56 + (28 - 56) * e;
      camPitch = 56 + (49 - 56) * e;

      if (introT > 1.05) {
        hero.visible = true;
        const du = Math.min(1, (introT - 1.05) / 0.65);
        const dropY = (1 - du) * (1 - du) * 5.2;
        heroPivot.position.y = dropY;
        followers.forEach((f, idx) => {
          f.group.visible = true;
          f.pivot.position.y = dropY * (0.85 + idx * 0.12);
        });
      }
      if (introT >= 1.8) {
        phase = 'play';
        heroPivot.position.y = 0;
        for (const f of followers) f.pivot.position.y = 0;
        hudTL.classList.remove('hud-hidden');
        hudTR.classList.remove('hud-hidden');
        hudBottom.classList.remove('hud-hidden');
        minimapWrap?.classList.remove('hud-hidden');
        audio.setZoneAmbient(currentZone.id);
        audio.chime([69, 74, 78, 81]);
      }
    }

    let sx = joyVec.x, sz = joyVec.z;
    if (phase === 'play' && !photoMode) {
      if (keys.has('w') || keys.has('arrowup')) sz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) sz += 1;
      if (keys.has('a') || keys.has('arrowleft')) sx -= 1;
      if (keys.has('d') || keys.has('arrowright')) sx += 1;
    }

    let vx = 0, vz = 0;
    const yawRad = THREE.MathUtils.degToRad(camYaw);
    const cy = Math.cos(yawRad), sy = Math.sin(yawRad);

    if (sx !== 0 || sz !== 0) {
      vx = sx * cy + sz * sy;
      vz = -sx * sy + sz * cy;
    } else if (phase === 'play' && clickTarget) {
      const dx = clickTarget.x - heroPos.x, dz = clickTarget.z - heroPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.55) {
        const cb = clickTarget.onArrive;
        clickTarget = null;
        if (cb) cb();
      } else {
        vx = dx / dist; vz = dz / dist;
      }
    }

    const speed = 8.0;
    let gait = 0;
    if (vx !== 0 || vz !== 0) {
      const len = Math.hypot(vx, vz);
      vx /= len; vz /= len;
      const prevX = heroPos.x, prevZ = heroPos.z;
      const stepX = vx * speed * dt, stepZ = vz * speed * dt;

      // Try direct move, axis-separated slide, then ±45° tangential detour around obstacles!
      if (!world.isBlocked(heroPos.x + stepX, heroPos.z + stepZ)) {
        heroPos.x += stepX; heroPos.z += stepZ;
      } else {
        if (!world.isBlocked(heroPos.x + stepX, heroPos.z)) heroPos.x += stepX;
        if (!world.isBlocked(heroPos.x, heroPos.z + stepZ)) heroPos.z += stepZ;
        if (Math.hypot(heroPos.x - prevX, heroPos.z - prevZ) < 0.01) {
          for (const ang of [0.78, -0.78]) {
            const tx = (vx * Math.cos(ang) - vz * Math.sin(ang)) * speed * dt;
            const tz = (vx * Math.sin(ang) + vz * Math.cos(ang)) * speed * dt;
            if (!world.isBlocked(heroPos.x + tx, heroPos.z + tz)) {
              heroPos.x += tx; heroPos.z += tz; break;
            }
          }
        }
      }

      const moved = Math.hypot(heroPos.x - prevX, heroPos.z - prevZ);
      if (moved < 0.01) {
        if (clickTarget) {
          stuckTime += dt;
          if (stuckTime > 0.45) { clickTarget = null; stuckTime = 0; }
        }
      } else {
        stuckTime = 0;
        gait = 1;
        walkedDist += moved;
        stepAccum += moved;
        if (stepAccum > 1.35) {
          stepAccum = 0; stepFoot = 1 - stepFoot;
          audio.step('stone', stepFoot);
        }
      }

      const relX = vx * cy - vz * sy;
      const relZ = vx * sy + vz * cy;
      if (Math.abs(relX) >= Math.abs(relZ) * 0.85) heroDir = relX > 0 ? 'right' : 'left';
      else heroDir = relZ > 0 ? 'front' : 'back';
    }

    heroPos.y = world.groundYAt(heroPos.x, heroPos.z);
    hero.position.copy(heroPos);
    hero.rotation.y = yawRad;
    spriteFront.visible = heroDir === 'front';
    spriteBack.visible  = heroDir === 'back';
    spriteLeft.visible  = heroDir === 'left';
    spriteRight.visible = heroDir === 'right';

    if (phase === 'play') {
      // Playful left-right waddle when walking; gentle breathing pulse when standing still!
      if (gait > 0) {
        heroPivot.position.y = Math.abs(Math.sin(walkedDist * 4.2)) * 0.11;
        heroPivot.rotation.z = Math.sin(walkedDist * 4.2) * 0.09;
        heroPivot.scale.set(1, 1, 1);
      } else {
        heroPivot.position.y = 0;
        heroPivot.rotation.z *= 0.85;
        const breathe = 1 + Math.sin(elapsed * 2.6) * 0.025;
        heroPivot.scale.set(1 / Math.sqrt(breathe), breathe, 1);
      }
    }

    // Record hero breadcrumb trail whenever hero moves >= 0.18u
    const head = heroTrail[0];
    if (!head || Math.hypot(heroPos.x - head.x, heroPos.z - head.z) >= 0.18) {
      heroTrail.unshift({ x: heroPos.x, z: heroPos.z });
      if (heroTrail.length > 90) heroTrail.pop();
    }

    // All Companion Cats follow smoothly along the hero's exact trail!
    const sampleTrailAtDist = (targetDist) => {
      let acc = 0;
      for (let i = 1; i < heroTrail.length; i++) {
        const a = heroTrail[i - 1], b = heroTrail[i];
        const seg = Math.hypot(b.x - a.x, b.z - a.z);
        if (acc + seg >= targetDist && seg > 1e-4) {
          const t = (targetDist - acc) / seg;
          return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        }
        acc += seg;
      }
      return heroTrail[heroTrail.length - 1] || { x: heroPos.x, z: heroPos.z };
    };

    // Playful 5th kitten occasionally darts & pounces toward nearby melon seeds!
    pounceState.timer -= dt;
    if (pounceState.timer <= 0 && phase === 'play') {
      pounceState.timer = 7.5 + Math.random() * 4.5;
      pounceState.active = 1.6;
      const a = Math.random() * Math.PI * 2;
      pounceState.tx = heroPos.x + Math.cos(a) * 3.2;
      pounceState.tz = heroPos.z + Math.sin(a) * 3.2;
    }
    if (pounceState.active > 0) pounceState.active = Math.max(0, pounceState.active - dt);

    for (let fi = 0; fi < followers.length; fi++) {
      const f = followers[fi];
      const isPouncing = fi === followers.length - 1 && pounceState.active > 0;
      const tgt = isPouncing ? { x: pounceState.tx, z: pounceState.tz } : sampleTrailAtDist(f.gap);
      const fdx = tgt.x - f.pos.x, fdz = tgt.z - f.pos.z;
      const fdist = Math.hypot(fdx, fdz);
      let fGait = 0;
      if (fdist > 0.12) {
        const step = Math.min(fdist, (isPouncing ? 11.0 : 8.6) * dt);
        f.pos.x += (fdx / fdist) * step;
        f.pos.z += (fdz / fdist) * step;
        f.walkDist += step;
        fGait = 1;
        // Orient sprite based on camera-relative horizontal velocity
        const fRelX = (fdx / fdist) * cy - (fdz / fdist) * sy;
        const fRelZ = (fdx / fdist) * sy + (fdz / fdist) * cy;
        let fDir = 'front';
        if (f.sprites.left && Math.abs(fRelX) >= Math.abs(fRelZ) * 0.85) {
          fDir = fRelX > 0 ? 'right' : 'left';
        } else if (f.sprites.right && Math.abs(fRelX) > 0.25) {
          fDir = fRelX > 0 ? 'right' : 'front';
        }
        for (const [k, sp] of Object.entries(f.sprites)) sp.visible = k === fDir;
      }
      f.pos.y = world.groundYAt(f.pos.x, f.pos.z);
      f.group.position.copy(f.pos);
      f.group.rotation.y = yawRad;
      if (phase === 'play') {
        const hopAmp = isPouncing ? 0.26 : 0.10;
        f.pivot.position.y = (fGait || isPouncing) ? Math.abs(Math.sin(f.walkDist * 4.8 + f.phase + (isPouncing ? elapsed * 8 : 0))) * hopAmp : 0;
        f.pivot.rotation.z = fGait ? Math.sin(f.walkDist * 4.8 + f.phase) * 0.09 : f.pivot.rotation.z * 0.85;
        const bbr = 1 + Math.sin(elapsed * 2.8 + f.phase) * 0.025;
        f.pivot.scale.set(1, fGait ? 1 : bbr, 1);
      }
    }

    const zNow = zoneForPos(heroPos.x, heroPos.z);
    if (zNow.id !== currentZone.id) {
      currentZone = zNow;
      syncHUD();
      saveProgress();
    }
    // 5-zone ambient audio crossfade: market bustle near stalls, hall silk-bamboo, kitchen fire, courtyard birds, Xiang water!
    const inMarketStrip = heroPos.x >= 6 && heroPos.x <= 52 && heroPos.z >= -14 && heroPos.z <= -1;
    const desiredAmb = inMarketStrip ? 'market' : zNow.id;
    if (desiredAmb !== window.__activeAmbZone) {
      window.__activeAmbZone = desiredAmb;
      audio.setZoneAmbient(desiredAmb);
    }

    carryHolder.position.y = 1.36 + Math.sin(elapsed * 4.0) * 0.06;
    const catPositions = [
      { x: heroPos.x, z: heroPos.z },
      ...followers.map((f) => ({ x: f.pos.x, z: f.pos.z })),
    ];
    world.update(elapsed, dt, heroPos.x, heroPos.z, phase === 'play', catPositions, yawRad, camera.position.x, camera.position.z);

    // Interactable prompt + NPC mini-theater speech bubble
    nearestInteractable = null;
    let bestD = Infinity;
    if (phase === 'play' && !photoMode) {
      for (const inter of world.interactables) {
        if (!inter.active) continue;
        const d = Math.hypot(heroPos.x - inter.x, heroPos.z - inter.z);
        if (d < inter.radius && d < bestD) { bestD = d; nearestInteractable = inter; }
      }
    }
    if (nearestInteractable) {
      interactPrompt.textContent = `[E] ${nearestInteractable.label}`;
      interactPrompt.classList.add('visible');
    } else {
      interactPrompt.classList.remove('visible');
    }

    const npc = (phase === 'play' && !photoMode) ? world.nearestNpc(heroPos.x, heroPos.z, elapsed) : null;
    if (npc && npcBubble) {
      npcBubble.textContent = `${npc.name}：${npc.line}`;
      npcBubble.classList.add('visible');
    } else {
      npcBubble?.classList.remove('visible');
    }

    // Draw circular papercraft minimap (4 zones, roads, river, pond, relic dots, hero arrow!)
    if (minimapCtx && phase === 'play' && !photoMode) {
      const S = 124, C = 62;
      const mx = (wx) => C + (wx / 66) * 54;
      const mz = (wz) => C + (wz / 56) * 54;
      minimapCtx.clearRect(0, 0, S, S);
      minimapCtx.save();
      minimapCtx.beginPath(); minimapCtx.arc(C, C, 60, 0, Math.PI * 2); minimapCtx.clip();
      // 4 quadrant paper colors
      minimapCtx.fillStyle = '#d4aa72'; minimapCtx.fillRect(0, 0, C, C);       // NW 灶房
      minimapCtx.fillStyle = '#e0b868'; minimapCtx.fillRect(C, 0, C, C);       // NE 家宴
      minimapCtx.fillStyle = '#92b49e'; minimapCtx.fillRect(0, C, C, C);       // SW 游园
      minimapCtx.fillStyle = '#f2e8d2'; minimapCtx.fillRect(C, C, C, C);       // SE 天门
      // Stone cross roads
      minimapCtx.strokeStyle = 'rgba(130, 138, 146, 0.78)'; minimapCtx.lineWidth = 4;
      minimapCtx.beginPath(); minimapCtx.moveTo(0, C); minimapCtx.lineTo(S, C); minimapCtx.moveTo(C, 0); minimapCtx.lineTo(C, S); minimapCtx.stroke();
      // Shifted NE Enclosed Mansion footprint on minimap (x: 18..50, z: -60..-30, north of Ring Road!)
      const mmx = mx(18), mmz = mz(-60), mmw = mx(50) - mmx, mmh = mz(-30) - mmz;
      minimapCtx.fillStyle = 'rgba(168, 52, 40, 0.32)';
      minimapCtx.fillRect(mmx, mmz, mmw, mmh);
      minimapCtx.strokeStyle = '#a83428'; minimapCtx.lineWidth = 1.6;
      minimapCtx.strokeRect(mmx, mmz, mmw, mmh);
      // South Main Gate dot
      minimapCtx.fillStyle = '#ffe066';
      minimapCtx.fillRect(mx(34) - 2.5, mz(-30) - 1.5, 5, 3);
      // Lotus pond & Xiang River
      minimapCtx.fillStyle = '#3e8c92';
      minimapCtx.beginPath(); minimapCtx.ellipse(mx(-30), mz(14), 6, 4, 0, 0, Math.PI * 2); minimapCtx.fill();
      minimapCtx.strokeStyle = '#3e8c92'; minimapCtx.lineWidth = 4;
      minimapCtx.beginPath(); minimapCtx.arc(mx(38), mz(32), 21, Math.PI, Math.PI * 1.65); minimapCtx.stroke();
      // 10 Relic dots (pulsing gold = undiscovered, green = discovered)
      const pulse = 2.6 + Math.sin(elapsed * 5.0) * 0.8;
      for (const r of world.getRelicRecords()) {
        minimapCtx.fillStyle = r.discovered ? '#2d8a64' : '#ffe066';
        minimapCtx.beginPath(); minimapCtx.arc(mx(r.x), mz(r.z), r.discovered ? 2.1 : pulse, 0, Math.PI * 2); minimapCtx.fill();
      }
      // Hero cat marker
      const hx = mx(heroPos.x), hz = mz(heroPos.z);
      minimapCtx.fillStyle = '#a83428';
      minimapCtx.beginPath(); minimapCtx.arc(hx, hz, 4.2, 0, Math.PI * 2); minimapCtx.fill();
      minimapCtx.strokeStyle = '#fff9ec'; minimapCtx.lineWidth = 1.6; minimapCtx.stroke();
      // Zone initials
      minimapCtx.fillStyle = 'rgba(44,30,18,0.62)'; minimapCtx.font = 'bold 9px serif'; minimapCtx.textAlign = 'center';
      minimapCtx.fillText('灶', 28, 22); minimapCtx.fillText('宴', 96, 22);
      minimapCtx.fillText('园', 28, 110); minimapCtx.fillText('天', 96, 110);
      minimapCtx.restore();
    }

    // Entering Tianmen smoothly pulls camera back & opens panoramic framing so 1 shot shows:
    // South Entrance + Paired Lamps/Banners/Huabiao + Steps + Twin Que + Altar + T-Banner + Sky Sun/Moon & Twin Dragons!
    const inTianmenZone = phase === 'play' && !photoMode && currentZone.id === 'heaven';
    const wantBoost = inTianmenZone ? 21.0 : 0.0;
    const wantLookAhead = (inTianmenZone && heroPos.z >= 19.5) ? -8.6 : -1.5;
    const wantTargetY = inTianmenZone ? 2.8 : 0.8;
    const wantPitch = (inTianmenZone && !dragActive) ? Math.min(userBasePitch, 38.5) : userBasePitch;
    tianmenZoomBoost += (wantBoost - tianmenZoomBoost) * Math.min(1, dt * 3.4);
    tianmenLookAhead += (wantLookAhead - tianmenLookAhead) * Math.min(1, dt * 3.4);
    tianmenTargetY += (wantTargetY - tianmenTargetY) * Math.min(1, dt * 3.4);
    if (phase === 'play') {
      const targetDist = THREE.MathUtils.clamp(userBaseDist + tianmenZoomBoost, 16, 66);
      camDist += (targetDist - camDist) * Math.min(1, dt * 4.0);
      if (!dragActive) camPitch += (wantPitch - camPitch) * Math.min(1, dt * 3.4);
    }

    camTarget.x += (heroPos.x - camTarget.x) * Math.min(1, dt * 4.5);
    camTarget.y = tianmenTargetY;
    camTarget.z += ((heroPos.z + tianmenLookAhead) - camTarget.z) * Math.min(1, dt * 4.5);

    const pitRad = THREE.MathUtils.degToRad(camPitch);
    camera.position.set(
      camTarget.x + Math.sin(yawRad) * Math.cos(pitRad) * camDist,
      camTarget.y + Math.sin(pitRad) * camDist,
      camTarget.z + Math.cos(yawRad) * Math.cos(pitRad) * camDist
    );
    camera.lookAt(camTarget);

    fitShadow(lights, camTarget);
    window.__heroFocusX = heroPos.x;
    window.__heroFocusZ = heroPos.z;
    renderFrame(elapsed);
  }

  requestAnimationFrame(animate);
}

boot().catch((err) => {
  console.error('Boot failed:', err);
  showFatalError('加载失败：' + (err?.message || '请刷新重试'));
});
