// render3d.js — the 3D warung kitchen, built from procedural low-poly
// primitives with Three.js. Warm golden-hour lighting, a wooden counter,
// wok with steam, charcoal grill, drinks station, ingredient bowls the
// player can click, and the plate where each dish is assembled in 3D.
import * as THREE from 'three';
import { INGREDIENTS, INGREDIENT_BY_ID, DISH_BY_ID } from './config.js';
import { makeRng } from './random.js';
import {
  makeRealFoodMesh, buildFinishedDish, sataySkewer, tileTexture,
} from './realfood.js';

const PLATE_POS = new THREE.Vector3(0, 1.66, 1.35);
// Stations pulled inward so the wok and grill sit between the HUD side
// panels instead of hiding behind them at the frame edges.
const WOK_POS = new THREE.Vector3(-4.3, 1.62, -0.55);
const GRILL_POS = new THREE.Vector3(4.3, 1.62, -0.55);
const DRINKS_POS = new THREE.Vector3(2.3, 1.62, -0.85);
// Camera closer and lower than round 2 so the plate and the food fill the
// frame and the back wall takes less of the upper-middle band.
const CAMERA_BASE = new THREE.Vector3(0, 7.8, 10.6);
const CAMERA_LOOK = new THREE.Vector3(0, 1.45, 0.5);

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function woodTexture(base, plank) {
  const grain = makeRng(987654321);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = plank; g.fillRect(0, y, w, 3);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 40; i++) {
        g.fillRect(grain() * w, y + 4 + grain() * 24, 20 + grain() * 40, 1.5);
      }
    }
  });
}

function makeLabelSprite(text, scale) {
  const tex = canvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = 'rgba(20,10,5,0.82)';
    g.beginPath(); g.roundRect(4, 6, w - 8, h - 12, 14); g.fill();
    g.fillStyle = '#ffe9b0';
    g.font = 'bold 30px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 1);
  });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.25 * (scale || 1), 0.31 * (scale || 1), 1);
  return sprite;
}

function menuBoardTexture() {
  const dishes = [
    ['Indonesian Fried Rice', '15.000'], ['Stir-Fried Noodles', '14.000'],
    ['Chicken Satay', '18.000'], ['Vegetable Peanut Salad', '12.000'],
    ['Chicken Soup', '16.000'], ['Grilled Corn', '8.000'], ['Sweet Iced Tea', '5.000'],
  ];
  return canvasTexture(512, 640, (g, w, h) => {
    g.fillStyle = '#2a1a0e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c98f2e'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#ffcf5c'; g.font = 'bold 44px Georgia, serif';
    g.textAlign = 'center'; g.fillText('WARUNG', w / 2, 70);
    g.fillText('NUSANTARA', w / 2, 118);
    g.fillStyle = '#ffe9b0'; g.font = 'italic 22px Georgia, serif';
    g.fillText('— Indonesian Street Kitchen —', w / 2, 152);
    g.strokeStyle = '#c98f2e'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(40, 172); g.lineTo(w - 40, 172); g.stroke();
    g.textAlign = 'left'; g.font = '26px Georgia, serif';
    dishes.forEach(([name, price], i) => {
      const y = 216 + i * 56;
      g.fillStyle = '#fff3d6'; g.fillText(name, 36, y);
      g.fillStyle = '#ffcf5c'; g.textAlign = 'right'; g.fillText('Rp ' + price, w - 36, y);
      g.textAlign = 'left';
    });
    g.fillStyle = '#ff9d5c'; g.font = 'bold 24px Georgia, serif'; g.textAlign = 'center';
    g.fillText('OPEN 24 HOURS • SINCE 1968', w / 2, h - 34);
  });
}

function skyTexture() {
  return canvasTexture(16, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2b1a4d');
    grad.addColorStop(0.45, '#7a2d5e');
    grad.addColorStop(0.72, '#e2603c');
    grad.addColorStop(0.9, '#ffb36b');
    grad.addColorStop(1, '#ffd9a0');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}

// One food mesh per ingredient — the realistic models live in realfood.js
// (visible rice grains, glossy noodle strands, charred satay, amber iced
// tea, golden soto broth, kernelled corn). This keeps every call site
// (plate, wok, grill, ingredient bowls) working unchanged.
export function makeFoodMesh(ingId) {
  return makeRealFoodMesh(ingId);
}

export function createKitchen(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x3a1f3d, 26, 60);
  const camera = new THREE.PerspectiveCamera(48, 1280 / 720, 0.1, 120);
  camera.position.copy(CAMERA_BASE);
  camera.lookAt(CAMERA_LOOK);

  const rng = makeRng(20261125);
  const pickables = []; // { mesh, type, id }
  const disposables = [];

  function box(w, h, d, color, x, y, z, opts) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...(opts || {}) }),
    );
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m); return m;
  }
  function cyl(rt, rb, h, color, x, y, z, opts, seg) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(rt, rb, h, seg || 20),
      new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...(opts || {}) }),
    );
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m); return m;
  }

  // ---- lights ----
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x3a2418, 0.85));
  const sun = new THREE.DirectionalLight(0xffb36b, 2.0);
  sun.position.set(9, 15, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
  sun.shadow.camera.far = 45;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9db8ff, 0.35);
  fill.position.set(-8, 10, 8);
  scene.add(fill);

  // ---- sky, sun disc, ground ----
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 55),
    new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false }),
  );
  sky.position.set(0, 18, -34);
  scene.add(sky);
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }),
  );
  sunDisc.position.set(-14, 12, -33);
  scene.add(sunDisc);
  const groundTex = tileTexture();
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(14, 10);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 60),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9 }),
  );
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 2);
  ground.receiveShadow = true;
  scene.add(ground);
  const walk = box(34, 0.12, 7, 0x6b5a49, 0, 0.06, 4.6);
  walk.receiveShadow = true;

  // ---- street backdrop: buildings, palm, string lights ----
  const buildingColors = [0x241a2e, 0x2e2138, 0x1f2a3a, 0x33241f, 0x2a2a33];
  for (let i = 0; i < 9; i++) {
    const bw = 4 + rng() * 3.5, bh = 4.5 + rng() * 2.5, bd = 3 + rng() * 2;
    const bx = -26 + i * 6.4 + rng() * 2;
    const bz = -8 - rng() * 3;
    const b = box(bw, bh, bd, buildingColors[i % buildingColors.length], bx, bh / 2, bz);
    b.castShadow = false;
    // lit windows
    const winCount = Math.floor(rng() * 5) + 2;
    for (let j = 0; j < winCount; j++) {
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 0.7),
        new THREE.MeshBasicMaterial({ color: rng() < 0.5 ? 0xffcf5c : 0x9fd8ef }),
      );
      win.position.set(
        bx - bw / 2 + 0.7 + rng() * (bw - 1.4),
        1.2 + rng() * (bh - 2),
        bz + bd / 2 + 0.06,
      );
      scene.add(win);
    }
  }
  // palm tree, left
  const trunk = cyl(0.22, 0.34, 5.4, 0x6b4a2f, -11.5, 2.7, -5.5, {}, 10);
  trunk.rotation.z = 0.12;
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 3.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.9 }),
    );
    frond.position.set(-11.2 + Math.cos(i * 1.05) * 1.2, 5.6, -5.5 + Math.sin(i * 1.05) * 1.2);
    frond.rotation.set(Math.sin(i * 1.05) * 1.1, 0, Math.cos(i * 1.05) * 1.1);
    frond.castShadow = true;
    scene.add(frond);
  }
  // string lights across the back of the warung
  const bulbGeo = new THREE.SphereGeometry(0.09, 8, 8);
  for (let row = 0; row < 2; row++) {
    const yBase = 6.6 - row * 0.9;
    for (let i = 0; i <= 16; i++) {
      const x = -12 + i * 1.5;
      const y = yBase - Math.sin((i / 16) * Math.PI) * 0.7;
      const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({
        color: [0xffd166, 0xff8fa3, 0x9fd8ef][i % 3],
      }));
      bulb.position.set(x, y, -6.5 - row * 1.5);
      scene.add(bulb);
    }
  }

  // ---- warung structure: back wall, roof, posts, menu board ----
  const woodTex = woodTexture('#7a5230', '#5e3d22');
  // Lower back wall so the street skyline shows above it at golden hour.
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(20, 4.6, 0.3),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }),
  );
  backWall.position.set(0, 2.3, -3.2);
  backWall.receiveShadow = true;
  scene.add(backWall);
  const roof = box(21, 0.35, 6.5, 0xb5502a, 0, 6.6, -1.2, { roughness: 0.7 });
  roof.rotation.x = 0.12;
  const fascia = box(21, 0.7, 0.25, 0x8e3b1d, 0, 6.15, 1.9);
  const signTex = canvasTexture(1024, 96, (g, w, h) => {
    g.fillStyle = '#8e3b1d'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe9b0'; g.font = 'bold 54px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('★  OPEN 24 HOURS  •  SINCE 1968  ★', w / 2, h / 2 + 2);
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 0.77),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  // Slimmer than round 2 so the whole sign fits between the HUD panels,
  // and it carries the hours line now — the cover banner carries the name.
  sign.position.set(0, 5.6, 2.04);
  scene.add(sign);
  for (const px of [-9.6, 9.6]) {
    cyl(0.16, 0.16, 6.4, 0x5e3d22, px, 3.2, 2.1, {}, 10);
  }
  // Menu board moved inward so it reads between the HUD panels instead
  // of hiding behind the order board — it hangs on the wall behind the
  // wok, its top half clear above the stove.
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 3.6),
    new THREE.MeshStandardMaterial({ map: menuBoardTexture(), roughness: 0.85 }),
  );
  board.position.set(-4.2, 2.5, -3.0);
  scene.add(board);
  // Big round wall clock in the middle of the back wall, built as one
  // group so it can sit low enough to clear the lamp shades: it fills
  // the empty upper-middle band and makes the day timer a physical thing
  // in the kitchen. Fixed hands at 6:30 — the warung opens at dawn.
  const wallClock = new THREE.Group();
  wallClock.position.set(0, 2.95, -3.0);
  // Slightly smaller and lower than the first pass: the centre lamp shade
  // hangs in front of the wall, so the clock sits clear below it.
  wallClock.scale.setScalar(0.85);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 32),
    new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.5 }),
  );
  wallClock.add(clockFace);
  const clockRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.1, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0xc98f2e, roughness: 0.35, metalness: 0.5 }),
  );
  clockRim.position.z = 0.02;
  wallClock.add(clockRim);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tickMark = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, i % 3 === 0 ? 0.19 : 0.11, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x3a2314 }),
    );
    tickMark.position.set(Math.sin(a) * 0.8, Math.cos(a) * 0.8, 0.03);
    tickMark.rotation.z = -a;
    wallClock.add(tickMark);
  }
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.5, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x3a2314 }),
  );
  hourHand.position.set(-0.12, -0.14, 0.04);
  hourHand.rotation.z = 0.5;
  wallClock.add(hourHand);
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.72, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x3a2314 }),
  );
  minuteHand.position.set(0, 0.2, 0.04);
  minuteHand.rotation.z = 0.15;
  wallClock.add(minuteHand);
  const clockPin = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 12),
    new THREE.MeshBasicMaterial({ color: 0xc0392b }),
  );
  clockPin.position.z = 0.05;
  wallClock.add(clockPin);
  scene.add(wallClock);
  // Hanging strings of dried chilies and garlic fill the wall between the
  // lamps and the clock, so no stretch of bare wood is left.
  function chiliString(x, z) {
    const group = new THREE.Group();
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.9 }),
    );
    cord.position.y = -0.55;
    group.add(cord);
    for (let i = 0; i < 5; i++) {
      const chili = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0xe53935 : 0xc62828, roughness: 0.5 }),
      );
      chili.position.set((i % 2 ? 0.09 : -0.09), -0.25 - i * 0.2, 0);
      chili.rotation.z = (i % 2 ? 1 : -1) * 0.5;
      group.add(chili);
      const garlic = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xf5f0dc, roughness: 0.8 }),
      );
      garlic.position.set((i % 2 ? -0.1 : 0.1), -0.35 - i * 0.2, 0);
      group.add(garlic);
    }
    group.position.set(x, 5.1, z);
    scene.add(group);
  }
  // Chili strings hang between the menu board and the clock, and between
  // the clock and the shelf — clear of both, so no stretch of bare wood
  // is left in the middle of the wall.
  chiliString(-1.7, -2.95);
  chiliString(1.7, -2.95);
  // Shelf with jars and bottles on the back wall.
  const shelf = box(6.5, 0.14, 0.7, 0x5e3d22, 4.6, 3.4, -2.9);
  const jarColors = [0xd98a4b, 0x8d5524, 0xe53935, 0x4caf50, 0xffd23f];
  for (let i = 0; i < 5; i++) {
    cyl(0.26, 0.26, 0.62, jarColors[i], 2.4 + i * 1.1, 3.78, -2.9, { roughness: 0.4 }, 14);
    cyl(0.28, 0.28, 0.08, 0x3a2314, 2.4 + i * 1.1, 4.12, -2.9, {}, 14);
  }
  // Second, lower shelf row: sauce bottles under the jars.
  const shelf2 = box(5.4, 0.12, 0.6, 0x5e3d22, 4.6, 2.15, -2.9);
  const bottleColors = [0x7a1f1f, 0x2e7d32, 0xff8f00, 0x5d4037];
  for (let i = 0; i < 4; i++) {
    cyl(0.16, 0.16, 0.5, bottleColors[i], 2.8 + i * 1.2, 2.46, -2.9, { roughness: 0.3 }, 12);
    cyl(0.07, 0.07, 0.18, 0x3a2314, 2.8 + i * 1.2, 2.78, -2.9, {}, 8);
  }
  // ---- hanging lamps over the counter (bigger shades, lower, so their
  // warm glow fills the upper-middle band) ----
  const lampLights = [];
  for (const lx of [-4.5, 0, 4.5]) {
    cyl(0.03, 0.03, 1.6, 0x2a1a0e, lx, 5.6, 0.6, {}, 6);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.64, 0.58, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }),
    );
    shade.position.set(lx, 4.75, 0.6);
    shade.castShadow = true;
    scene.add(shade);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe6a8 }),
    );
    bulb.position.set(lx, 4.53, 0.6);
    scene.add(bulb);
    const pl = new THREE.PointLight(0xffc46b, 14, 11, 1.8);
    pl.position.set(lx, 4.4, 0.6);
    scene.add(pl);
    lampLights.push(pl);
  }

  // ---- counter ----
  const counterTex = woodTexture('#8a5f36', '#6b4526');
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(16.5, 1.6, 4.2),
    new THREE.MeshStandardMaterial({ map: counterTex, roughness: 0.85 }),
  );
  counter.position.set(0, 0.8, 0.4);
  counter.castShadow = true; counter.receiveShadow = true;
  scene.add(counter);
  const counterTop = box(16.9, 0.14, 4.6, 0xa9743f, 0, 1.66, 0.4, { roughness: 0.6 });
  counterTop.receiveShadow = true;
  // front panel stripes (batik-ish band)
  const bandTex = canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = '#7a1f1f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffcf5c';
    for (let x = 8; x < w; x += 32) {
      g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 12, h / 2); g.lineTo(x, h - 8); g.lineTo(x - 12, h / 2); g.closePath(); g.fill();
    }
  });
  const band = new THREE.Mesh(
    new THREE.PlaneGeometry(16.5, 0.5),
    new THREE.MeshStandardMaterial({ map: bandTex, roughness: 0.85 }),
  );
  band.position.set(0, 1.15, 2.52);
  scene.add(band);

  // ---- plate (center of the counter) ----
  const plateGroup = new THREE.Group();
  plateGroup.position.copy(PLATE_POS);
  scene.add(plateGroup);
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.6, 0.1, 28),
    new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.3 }),
  );
  plate.position.y = 0.1; plate.castShadow = true; plate.receiveShadow = true;
  plateGroup.add(plate);
  const plateRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.045, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0xc98f2e, roughness: 0.35, metalness: 0.4 }),
  );
  plateRim.rotation.x = Math.PI / 2; plateRim.position.y = 0.15;
  plateGroup.add(plateRim);
  const foodLayer = new THREE.Group();
  foodLayer.position.y = 0.16;
  plateGroup.add(foodLayer);

  // ---- wok station ----
  const wokGroup = new THREE.Group();
  wokGroup.position.copy(WOK_POS);
  scene.add(wokGroup);
  const stove = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.85, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.55, metalness: 0.5 }),
  );
  stove.position.y = 0.42; stove.castShadow = true;
  wokGroup.add(stove);
  const wok = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }),
  );
  wok.position.y = 1.32; wok.scale.y = 0.75; wok.castShadow = true;
  wokGroup.add(wok);
  // Hot oil sheen inside the wok: a glossy dark disc that catches the lamps.
  const oilSheen = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshStandardMaterial({ color: 0x2a1a08, roughness: 0.06, metalness: 0.25 }),
  );
  oilSheen.rotation.x = -Math.PI / 2;
  oilSheen.position.y = 1.18;
  wokGroup.add(oilSheen);
  // Ring of flames licking the wok base (visible from the front), plus a
  // short central flame inside the bowl.
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff7b24, transparent: true, opacity: 0.9 });
  const flame = new THREE.Group();
  flame.position.y = 1.12;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 8), flameMat);
    tongue.position.set(Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52);
    tongue.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
    flame.add(tongue);
  }
  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.42, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95 }),
  );
  flameCore.position.y = 0.05;
  flame.add(flameCore);
  wokGroup.add(flame);
  const wokLight = new THREE.PointLight(0xff7b24, 0, 6, 1.6);
  wokLight.position.set(0, 1.4, 0);
  wokGroup.add(wokLight);
  const wokFood = new THREE.Group();
  wokFood.position.y = 1.32;
  wokGroup.add(wokFood);
  const wokLabel = makeLabelSprite('WOK', 0.9);
  wokLabel.position.set(0, 2.35, 0);
  wokGroup.add(wokLabel);
  pickables.push({ mesh: stove, type: 'station', id: 'wok' });
  pickables.push({ mesh: wok, type: 'station', id: 'wok' });

  // ---- grill station ----
  const grillGroup = new THREE.Group();
  grillGroup.position.copy(GRILL_POS);
  scene.add(grillGroup);
  const grillBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.7, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.7, metalness: 0.4 }),
  );
  grillBox.position.y = 0.35; grillBox.castShadow = true;
  grillGroup.add(grillBox);
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6),
      new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: 0.8, roughness: 0.3 }),
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.74, -0.5 + i * 0.2);
    grillGroup.add(bar);
  }
  // charcoal embers
  const emberMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, emissive: 0xff4400, emissiveIntensity: 0.9 });
  for (let i = 0; i < 8; i++) {
    const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), emberMat);
    ember.position.set(-0.7 + (i % 4) * 0.45, 0.68, -0.4 + Math.floor(i / 4) * 0.7);
    grillGroup.add(ember);
  }
  // Charred grill bed under the bars: dark, scorched metal.
  const charBed = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.95, metalness: 0.2 }),
  );
  charBed.rotation.x = -Math.PI / 2;
  charBed.position.y = 0.66;
  grillGroup.add(charBed);
  const skewers = new THREE.Group();
  skewers.position.y = 0.82;
  grillGroup.add(skewers);
  const grillLight = new THREE.PointLight(0xff5722, 0, 5, 1.6);
  grillLight.position.set(0, 1.2, 0);
  grillGroup.add(grillLight);
  const grillLabel = makeLabelSprite('GRILL', 0.9);
  grillLabel.position.set(0, 2.35, 0);
  grillGroup.add(grillLabel);
  pickables.push({ mesh: grillBox, type: 'station', id: 'grill' });

  // ---- drinks station ----
  const drinksGroup = new THREE.Group();
  drinksGroup.position.copy(DRINKS_POS);
  scene.add(drinksGroup);
  const drinksTray = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.12, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.7 }),
  );
  drinksTray.position.y = 0.06; drinksTray.castShadow = true;
  drinksGroup.add(drinksTray);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, transparent: true, opacity: 0.35, roughness: 0.1 });
  const teaMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, transparent: true, opacity: 0.9, roughness: 0.2 });
  const drinkGlasses = [];
  for (let i = 0; i < 3; i++) {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.5, 14), glassMat);
    glass.position.set(-0.55 + i * 0.55, 0.37, 0.15);
    drinksGroup.add(glass);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.4, 14), teaMat);
    tea.position.set(-0.55 + i * 0.55, 0.34, 0.15);
    tea.scale.y = i === 1 ? 1 : 0.55;
    drinksGroup.add(tea);
    drinkGlasses.push(tea);
  }
  const teapot = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x8e24aa, roughness: 0.4, metalness: 0.3 }),
  );
  teapot.scale.set(1, 0.8, 1); teapot.position.set(0, 0.32, -0.35);
  drinksGroup.add(teapot);
  const iceBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.5, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.4 }),
  );
  iceBox.position.set(0.55, 0.3, -0.3); iceBox.castShadow = true;
  drinksGroup.add(iceBox);
  const drinksLabel = makeLabelSprite('DRINKS', 0.9);
  drinksLabel.position.set(0, 2.35, 0);
  drinksGroup.add(drinksLabel);
  pickables.push({ mesh: drinksTray, type: 'station', id: 'drinks' });
  pickables.push({ mesh: teapot, type: 'station', id: 'drinks' });

  // ---- ingredient bowls along the front edge of the counter ----
  const bowlGroup = new THREE.Group();
  scene.add(bowlGroup);
  const bowlPositions = [];
  INGREDIENTS.forEach((ing, i) => {
    const side = i < 7 ? -1 : 1;
    const idx = i < 7 ? i : i - 7;
    // Bowls packed tighter toward the middle so twelve of the fourteen
    // stay visible between the HUD panels instead of eight.
    const x = side * (1.35 + idx * 0.88);
    const z = 2.05;
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.22, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.4 }),
    );
    bowl.position.set(x, 1.82, z);
    bowl.castShadow = true;
    bowlGroup.add(bowl);
    const fill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: ing.color, roughness: 0.6 }),
    );
    fill.position.set(x, 1.92, z);
    bowlGroup.add(fill);
    // a few pieces on top for texture
    for (let k = 0; k < 3; k++) {
      const piece = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 6),
        new THREE.MeshStandardMaterial({ color: ing.color, roughness: 0.7 }),
      );
      piece.position.set(x - 0.1 + k * 0.1, 1.97, z - 0.05 + (k % 2) * 0.1);
      bowlGroup.add(piece);
    }
    // Bowl labels are sized to the bowl spacing so neighbouring labels
    // never cover each other's last letter.
    const label = makeLabelSprite(ing.name.toUpperCase(), 0.72);
    label.position.set(x, 2.42, z);
    bowlGroup.add(label);
    bowlPositions.push({ x, z });
    pickables.push({ mesh: bowl, type: 'ingredient', id: ing.id });
    pickables.push({ mesh: fill, type: 'ingredient', id: ing.id });
  });
  pickables.push({ mesh: plate, type: 'plate', id: 'plate' });

  // ---- steam / smoke particles (deterministic positions from fixed time) ----
  // Soft round sprite so puffs render as steam, not hard squares.
  function softDotTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }
  const softDot = softDotTexture();
  function makePuffs(count, origin, spread, height, color, size, opacity) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i++) seeds.push(rng());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, map: softDot,
    });
    const points = new THREE.Points(geo, mat);
    points.position.copy(origin);
    scene.add(points);
    return { points, pos, seeds, count, spread, height };
  }
  const wokSteam = makePuffs(34, new THREE.Vector3(WOK_POS.x, 2.6, WOK_POS.z), 0.55, 2.6, 0xffffff, 0.34, 0.5);
  const grillSmoke = makePuffs(22, new THREE.Vector3(GRILL_POS.x, 2.3, GRILL_POS.z), 0.8, 2.2, 0xbbbbbb, 0.4, 0.42);
  const drinkSteam = makePuffs(10, new THREE.Vector3(DRINKS_POS.x, 2.2, DRINKS_POS.z), 0.3, 1.2, 0xffffff, 0.22, 0.4);
  // Steam rising off the plated dish when food is on the plate.
  const plateSteam = makePuffs(12, new THREE.Vector3(PLATE_POS.x, 2.1, PLATE_POS.z), 0.4, 1.1, 0xffffff, 0.2, 0.4);
  // Dust motes drifting in the warm lamp light above the counter.
  const moteGeo = new THREE.BufferGeometry();
  const moteCount = 70;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeeds = [];
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = -8 + rng() * 16;
    motePos[i * 3 + 1] = 2 + rng() * 3.5;
    motePos[i * 3 + 2] = -2 + rng() * 4;
    moteSeeds.push(rng());
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0xffe6a8, size: 0.05, transparent: true, opacity: 0.55,
    depthWrite: false, sizeAttenuation: true, map: softDot,
  }));
  scene.add(motes);

  function updatePuffs(puffs, t, strength) {
    for (let i = 0; i < puffs.count; i++) {
      const s = puffs.seeds[i];
      const phase = (t * (0.35 + s * 0.3) + s * 7) % 1;
      const a = s * Math.PI * 2 + t * 0.4;
      const r = puffs.spread * (0.3 + phase * 0.9);
      puffs.pos[i * 3] = Math.cos(a) * r;
      puffs.pos[i * 3 + 1] = phase * puffs.height;
      puffs.pos[i * 3 + 2] = Math.sin(a) * r;
    }
    puffs.points.geometry.attributes.position.needsUpdate = true;
    puffs.points.material.opacity = 0.5 * strength;
    puffs.points.visible = strength > 0.02;
  }

  // ---- crates and sacks for street density ----
  box(1.1, 0.8, 1.1, 0x6b4a2f, -9.8, 0.4, 3.4);
  box(0.9, 0.6, 0.9, 0x7a5230, -9.6, 1.1, 3.3, { roughness: 0.9 });
  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.95 }),
  );
  sack.scale.set(1, 0.75, 1); sack.position.set(9.9, 0.4, 3.2); sack.castShadow = true;
  scene.add(sack);
  const sack2 = sack.clone(); sack2.position.set(10.6, 0.35, 2.4); sack2.scale.set(0.85, 0.65, 0.85);
  scene.add(sack2);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let lastPlateKey = '';
  let lastCookKey = '';
  let lastDishId = '';

  function plateKeyFor(world) {
    const dish = world.orders.find((o) => o.id === world.selectedOrderId);
    const dishId = dish ? dish.dishId : '';
    return dishId + '|' + world.plate.stepsDone.map((s) => s.ing + ':' + s.quality).join(',');
  }

  function rebuildPlate(world) {
    while (foodLayer.children.length) foodLayer.remove(foodLayer.children[0]);
    const dish = world.orders.find((o) => o.id === world.selectedOrderId);
    const dishId = dish ? dish.dishId : '';
    lastDishId = dishId;
    const isTea = dishId === 'iced-tea';
    // For iced tea the plate becomes a serving glass.
    plate.visible = !isTea;
    plateRim.visible = !isTea;
    // A finished plate shows the whole dish as it is really served — the
    // hero for the serve screenshot — instead of separate pieces.
    if (world.plate.ready && dishId) {
      const finished = buildFinishedDish(dishId);
      finished.position.y = 0.02;
      finished.scale.setScalar(1.2);
      foodLayer.add(finished);
      return;
    }
    if (isTea) {
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.32, 0.75, 18),
        new THREE.MeshStandardMaterial({ color: 0xcfd8dc, transparent: true, opacity: 0.3, roughness: 0.1 }),
      );
      glass.position.y = 0.42;
      foodLayer.add(glass);
    }
    world.plate.stepsDone.forEach((step, i) => {
      const mesh = makeFoodMesh(step.ing);
      if (isTea) {
        mesh.position.set(0, 0.12 + i * 0.2, 0);
        mesh.scale.setScalar(step.ing === 'tea' ? 1 : 0.8);
      } else {
        // Plating stacks in the middle like a real dish being built: each
        // new ingredient lands on top of the last, slightly offset, so the
        // plate reads as food piling up instead of pieces in a ring.
        const angle = i * 2.4 + 0.6;
        const radius = world.plate.stepsDone.length <= 1 ? 0 : 0.13;
        mesh.position.set(Math.cos(angle) * radius, i * 0.07, Math.sin(angle) * radius);
        mesh.scale.setScalar(step.quality === 'perfect' ? 1.15 : 1.05);
        if (step.ing === 'egg' && i > 0) {
          // A fried egg sits flat at the front of the plate, yolk up,
          // clearly visible next to the mound instead of sinking into it.
          mesh.position.set(0.3, 0.04, 0.34);
          mesh.rotation.set(0, 0.3, 0);
          mesh.scale.setScalar(1.12);
        }
      }
      foodLayer.add(mesh);
    });
  }

  function rebuildCook(world) {
    while (wokFood.children.length) wokFood.remove(wokFood.children[0]);
    while (skewers.children.length) skewers.remove(skewers.children[0]);
    const cook = world.cook;
    if (cook) {
      if (cook.station === 'wok') {
        const mesh = makeFoodMesh(cook.ing);
        mesh.scale.setScalar(0.85);
        wokFood.add(mesh);
      } else if (cook.station === 'grill') {
        // Real satay skewers on the grill: charred cubes on bamboo sticks.
        for (let i = 0; i < 3; i++) {
          const skewer = sataySkewer();
          skewer.scale.setScalar(0.85);
          skewer.position.set(0, 0, -0.45 + i * 0.45);
          skewers.add(skewer);
        }
      }
    }
    // Flame and grill glow follow the active station; the wok keeps a
    // small pilot flame (and warm glow) even while idle, so the wok never
    // reads as a black hole.
    const wokOn = !!cook && cook.station === 'wok';
    const grillOn = !!cook && cook.station === 'grill';
    wokLight.intensity = wokOn ? 26 : 7;
    grillLight.intensity = grillOn ? 16 : 0;
    flame.visible = true;
    flameCore.visible = true;
  }

  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function update(world, t, frozen) {
    // Camera: gentle sway in live play, locked for screenshots.
    if (frozen) {
      camera.position.copy(CAMERA_BASE);
    } else {
      camera.position.set(
        CAMERA_BASE.x + Math.sin(t * 0.24) * 0.35,
        CAMERA_BASE.y + Math.sin(t * 0.17) * 0.18,
        CAMERA_BASE.z,
      );
    }
    camera.lookAt(CAMERA_LOOK);
    // Plate and cook visuals follow the world.
    const pk = plateKeyFor(world);
    if (pk !== lastPlateKey) { lastPlateKey = pk; rebuildPlate(world); }
    const ck = world.cook ? world.cook.station + ':' + world.cook.ing : 'none';
    if (ck !== lastCookKey) { lastCookKey = ck; rebuildCook(world); }
    // Flame flicker, lamp glow, steam. The pilot flame runs at 60% size
    // when the wok is idle so it still peeks above the rim.
    const wokOn = !!(world.cook && world.cook.station === 'wok');
    const flameScale = wokOn ? 1 : 0.6;
    const flick = 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 29) * 0.05;
    flame.scale.set(flick * flameScale, (0.9 + Math.sin(t * 17) * 0.12) * flameScale, flick * flameScale);
    flameCore.scale.set(1 / flick, flameScale, 1 / flick);
    lampLights.forEach((pl, i) => { pl.intensity = 13 + Math.sin(t * 3 + i * 2.1) * 1.2; });
    updatePuffs(wokSteam, t, world.cook && world.cook.station === 'wok' ? 1 : 0.55);
    updatePuffs(grillSmoke, t, world.cook && world.cook.station === 'grill' ? 1 : 0.45);
    updatePuffs(drinkSteam, t, world.cook && world.cook.station === 'drinks' ? 1 : 0.35);
    // Steam off the plate whenever food is being assembled or served.
    updatePuffs(plateSteam, t, world.plate.stepsDone.length > 0 ? 0.7 : 0);
    // Dust motes drift slowly through the lamp light.
    for (let i = 0; i < moteCount; i++) {
      const s = moteSeeds[i];
      motePos[i * 3 + 1] = 2 + ((s * 3.5 + t * 0.06) % 3.5);
      motePos[i * 3] += Math.sin(t * 0.5 + s * 9) * 0.0015;
    }
    moteGeo.attributes.position.needsUpdate = true;
    // Wok food bounces while stir-frying.
    if (wokFood.children.length) {
      wokFood.position.y = 1.32 + Math.abs(Math.sin(t * 9)) * 0.22;
      wokFood.rotation.y = t * 1.4;
    }
    if (skewers.children.length) {
      skewers.rotation.y = Math.sin(t * 2.2) * 0.12;
    }
    renderer.render(scene, camera);
  }

  function pickAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables.map((p) => p.mesh), false);
    if (!hits.length) return null;
    const hit = pickables.find((p) => p.mesh === hits[0].object);
    return hit ? { type: hit.type, id: hit.id } : null;
  }

  resize(1280, 720);
  return {
    renderer, scene, camera, update, resize, pickAt,
    forcePlateRebuild(world) { lastPlateKey = ''; },
    // The cover shot carries the title in its own banner, so the 3D
    // fascia sign hides there instead of colliding with it.
    setSignVisible(v) { sign.visible = v; },
  };
}
