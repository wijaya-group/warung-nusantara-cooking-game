// realfood.js — realistic Indonesian dish models for Warung Nusantara 3D.
//
// Every dish is built from procedural geometry and canvas textures so each
// plate reads as the real dish at a glance: rice with visible individual
// grains and a glossy kecap sheen, noodle strands with sauce gloss, satay
// with charred grill marks, amber iced tea with ice and condensation,
// golden soto broth, and corn with kernel rows and charred patches.
// No external images: all textures are painted in code.
import * as THREE from 'three';
import { makeRng } from './random.js';

// ---------- small helpers ----------

function std(color, opts) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.02, ...(opts || {}) });
}

function put(group, mesh, x, y, z, rx, ry, rz, s) {
  mesh.position.set(x || 0, y || 0, z || 0);
  if (rx) mesh.rotation.x = rx;
  if (ry) mesh.rotation.y = ry;
  if (rz) mesh.rotation.z = rz;
  if (s) mesh.scale.setScalar(s);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function paintTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------- procedural textures (canvas, no external images) ----------

// Dark grill stripes over caramelised brown — for satay cubes and the grill.
export function charTexture() {
  const rng = makeRng(31337);
  return paintTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#a8642a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(90,40,10,0.55)' : 'rgba(210,140,60,0.5)';
      const x = rng() * w, y = rng() * h, r = 4 + rng() * 14;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(20,8,2,0.85)';
    for (let x = -8; x < w + 8; x += 22) {
      g.save();
      g.translate(x, h / 2); g.rotate(0.5);
      g.fillRect(-4, -h, 8, h * 2);
      g.restore();
    }
    for (let i = 0; i < 14; i++) {
      g.fillStyle = 'rgba(15,5,2,0.7)';
      g.beginPath(); g.arc(rng() * w, rng() * h, 2 + rng() * 5, 0, Math.PI * 2); g.fill();
    }
  });
}

// Prawn cracker: pale pink with bubbled, blistered surface.
export function crackerTexture() {
  const rng = makeRng(5150);
  return paintTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#f6c9d4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const r = 1.5 + rng() * 5;
      g.fillStyle = rng() < 0.5 ? 'rgba(255,235,240,0.85)' : 'rgba(214,120,140,0.45)';
      g.beginPath(); g.arc(rng() * w, rng() * h, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = 'rgba(180,90,110,0.35)';
      g.beginPath(); g.arc(rng() * w, rng() * h, 6 + rng() * 8, 0, Math.PI * 2); g.fill();
    }
  });
}

// Peanut sauce: warm brown with crushed peanut flecks.
export function peanutTexture() {
  const rng = makeRng(777);
  return paintTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#9c6b30'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) {
      g.fillStyle = ['#c89b6d', '#e0b183', '#7a4a1e', '#d9a05b'][Math.floor(rng() * 4)];
      g.beginPath(); g.arc(rng() * w, rng() * h, 1.5 + rng() * 4, 0, Math.PI * 2); g.fill();
    }
  });
}

// Tempeh: pale tan with darker fermented speckles.
export function tempehTexture() {
  const rng = makeRng(4242);
  return paintTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#d9b380'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rng() < 0.6 ? 'rgba(120,80,40,0.5)' : 'rgba(240,220,180,0.6)';
      g.beginPath(); g.arc(rng() * w, rng() * h, 1 + rng() * 3.5, 0, Math.PI * 2); g.fill();
    }
  });
}

// Street floor: warm terracotta tiles with grout and worn variation.
export function tileTexture() {
  const rng = makeRng(90210);
  return paintTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3a3230'; g.fillRect(0, 0, w, h);
    const tile = 64;
    for (let ty = 0; ty < h / tile; ty++) {
      for (let tx = 0; tx < w / tile; tx++) {
        const shade = 0.82 + rng() * 0.36;
        const base = Math.floor(168 * shade);
        g.fillStyle = `rgb(${base},${Math.floor(120 * shade)},${Math.floor(92 * shade)})`;
        g.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, tile - 4);
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, 6);
      }
    }
  });
}

// ---------- Indonesian Fried Rice: visible grains + kecap glaze ----------

export function riceMound(scale) {
  const g = new THREE.Group();
  // Warm golden dome underneath so no gap shows between grains.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 20, 14),
    std(0xe0b968, { roughness: 0.55 }),
  );
  dome.scale.set(1, 0.52, 1);
  dome.position.y = 0.1;
  dome.castShadow = true;
  g.add(dome);
  // Visible individual grains: instanced ellipsoids over the dome, each
  // tinted a slightly different fried-rice shade. Grains are deliberately
  // chunky so they still read as separate grains at screenshot size.
  const grainGeo = new THREE.SphereGeometry(0.052, 6, 5);
  grainGeo.scale(1, 0.55, 1.7);
  const grains = new THREE.InstancedMesh(
    grainGeo, std(0xffffff, { roughness: 0.5 }), 130,
  );
  const rng = makeRng(777001);
  const shades = [0xf7ead0, 0xeed9a8, 0xe3c078, 0xf2ddb4, 0xd9b06a, 0xcaa05e, 0xf5e6c0];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < 130; i++) {
    const a = rng() * Math.PI * 2;
    const t = Math.pow(rng(), 0.6);
    const r = 0.31 * t;
    const domeH = 0.1 + Math.sqrt(Math.max(0, 1 - (r / 0.34) ** 2)) * 0.18;
    v.set(Math.cos(a) * r, domeH + 0.005, Math.sin(a) * r);
    e.set((rng() - 0.5) * 0.7, rng() * Math.PI, (rng() - 0.5) * 0.7);
    q.setFromEuler(e);
    const s = 0.85 + rng() * 0.5;
    s3.set(s, s, s);
    m4.compose(v, q, s3);
    grains.setMatrixAt(i, m4);
    col.setHex(shades[Math.floor(rng() * shades.length)]);
    grains.setColorAt(i, col);
  }
  grains.castShadow = true;
  g.add(grains);
  // Kecap glaze: a thin glossy veil over the top of the mound plus a few
  // dark glossy drips running down the sides.
  const glaze = new THREE.Mesh(
    new THREE.SphereGeometry(0.315, 18, 10, 0, Math.PI * 2, 0, 1.05),
    std(0x4a2410, { roughness: 0.12, transparent: true, opacity: 0.32 }),
  );
  glaze.scale.set(1, 0.55, 1);
  glaze.position.y = 0.115;
  g.add(glaze);
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const drip = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      std(0x3a1c08, { roughness: 0.15 }),
    );
    drip.scale.set(1, 1.6, 1);
    drip.position.set(Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3);
    g.add(drip);
  }
  // A few fried shallot crisps and chopped spring onion on top.
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const flake = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 6, 5),
      std(0x8a5a20, { roughness: 0.4 }),
    );
    flake.scale.set(1, 0.3, 1.4);
    flake.position.set(Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16);
    flake.rotation.y = rng() * Math.PI;
    g.add(flake);
  }
  g.scale.setScalar(scale || 1);
  return g;
}

// ---------- fried egg: lacy white, glossy yolk ----------

export function friedEgg() {
  const g = new THREE.Group();
  const rng = makeRng(888002);
  // White: a disc with a wavy, hand-fried rim.
  const whiteGeo = new THREE.CylinderGeometry(0.3, 0.32, 0.05, 26);
  const pos = whiteGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    if (Math.hypot(x, z) > 0.28) {
      const f = 1 + (rng() - 0.5) * 0.24;
      pos.setX(i, x * f);
      pos.setZ(i, z * f);
    }
  }
  whiteGeo.computeVertexNormals();
  const white = new THREE.Mesh(whiteGeo, std(0xfff8ea, { roughness: 0.45 }));
  white.position.y = 0.05;
  white.castShadow = true;
  g.add(white);
  // Crispy lace edge: golden bubbles around the rim.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng() * 0.2;
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.026 + rng() * 0.012, 6, 5),
      std(0xd98a2e, { roughness: 0.3 }),
    );
    bubble.scale.set(1, 0.4, 1);
    bubble.position.set(Math.cos(a) * 0.3, 0.065, Math.sin(a) * 0.3);
    g.add(bubble);
  }
  // Yolk: a glossy dome, deep orange, with a bright specular dot.
  const yolk = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 18, 12),
    std(0xff9d00, { roughness: 0.08, metalness: 0.05 }),
  );
  yolk.scale.set(1, 0.55, 1);
  yolk.position.y = 0.11;
  yolk.castShadow = true;
  g.add(yolk);
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff2cc }),
  );
  shine.position.set(-0.05, 0.17, 0.05);
  g.add(shine);
  return g;
}

// ---------- boiled egg half: white + firm yolk ----------

export function boiledEggHalf() {
  const g = new THREE.Group();
  // White: dome-down half, so the flat cut face points up like a real
  // halved boiled egg served cut-side up.
  const white = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    std(0xfdf6e8, { roughness: 0.35 }),
  );
  white.scale.set(1, 0.75, 1);
  white.position.y = 0.12;
  white.castShadow = true;
  g.add(white);
  // Yolk: a firm golden disc set into the cut face, fully visible.
  const yolk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14),
    std(0xffc21c, { roughness: 0.5 }),
  );
  yolk.position.y = 0.125;
  g.add(yolk);
  return g;
}

// ---------- Stir-Fried Noodles: glossy curved strands + toppings ----------

export function noodleNest() {
  const g = new THREE.Group();
  const rng = makeRng(999003);
  // Seven sauce-coated strands, each a tube following a loose spiral so
  // the nest reads as real tossed noodles, not a torus.
  const sauceMat = std(0xd98a2e, { roughness: 0.22 });
  const paleMat = std(0xe8b45a, { roughness: 0.3 });
  for (let s = 0; s < 9; s++) {
    const pts = [];
    const turns = 2.1 + rng() * 0.9;
    const rad = 0.12 + rng() * 0.2;
    const cy = 0.1 + rng() * 0.08;
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * Math.PI * 2 * turns + s * 0.9;
      const r = rad * (0.72 + 0.28 * Math.sin(i * 0.9 + s));
      pts.push(new THREE.Vector3(
        Math.cos(a) * r, cy + Math.sin(i * 1.3 + s) * 0.03, Math.sin(a) * r,
      ));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.045, 6, false),
      s % 3 === 0 ? paleMat : sauceMat,
    );
    tube.castShadow = true;
    g.add(tube);
  }
  // Bean sprouts: pale curved shoots poking out of the nest.
  const sproutMat = std(0xfdf6e0, { roughness: 0.4 });
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const sprout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.3, 5), sproutMat);
    sprout.position.set(Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2);
    sprout.rotation.set((rng() - 0.5) * 1.2, 0, (rng() - 0.5) * 1.2 + 1.1);
    g.add(sprout);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), std(0xf2d13c, { roughness: 0.4 }));
    tip.position.copy(sprout.position).y += 0.12;
    g.add(tip);
  }
  // Shredded chicken strips.
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), std(0xc97a35, { roughness: 0.45 }));
    strip.position.set(Math.cos(a) * 0.18, 0.16, Math.sin(a) * 0.18);
    strip.rotation.y = rng() * Math.PI;
    strip.castShadow = true;
    g.add(strip);
  }
  // Egg strips: thin golden ribbons.
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2;
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.045), std(0xffd23f, { roughness: 0.35 }));
    ribbon.position.set(Math.cos(a) * 0.15, 0.17, Math.sin(a) * 0.15);
    ribbon.rotation.y = rng() * Math.PI;
    g.add(ribbon);
  }
  // Chopped greens.
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, 0.05), std(0x3d9b3d, { roughness: 0.6 }));
    leaf.position.set(Math.cos(a) * 0.22, 0.15, Math.sin(a) * 0.22);
    leaf.rotation.y = rng() * Math.PI;
    g.add(leaf);
  }
  return g;
}

// ---------- Chicken Satay: charred cubes on bamboo skewers ----------

export function sataySkewer() {
  const g = new THREE.Group();
  const rng = makeRng(121212);
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 1.15, 6),
    std(0xc9a06a, { roughness: 0.8 }),
  );
  stick.rotation.z = Math.PI / 2;
  stick.position.y = 0.1;
  stick.castShadow = true;
  g.add(stick);
  // Four chicken cubes with the charred, caramelised look: a canvas
  // texture with grill stripes, plus a darker edge cube behind each one.
  const charMat = new THREE.MeshStandardMaterial({
    map: charTexture(), roughness: 0.45, metalness: 0.05,
  });
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + i * 0.24;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), charMat);
    cube.position.set(x, 0.12, 0);
    cube.rotation.y = rng() * 0.6;
    cube.castShadow = true;
    g.add(cube);
    // Caramelised gloss: a thin shiny cap on the top face.
    const gloss = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.02, 0.15),
      std(0x5a2c08, { roughness: 0.12, transparent: true, opacity: 0.7 }),
    );
    gloss.position.set(x, 0.21, 0);
    g.add(gloss);
  }
  return g;
}

export function peanutSaucePool(scale) {
  const g = new THREE.Group();
  // A glossy pool of peanut sauce with crushed-peanut texture.
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20),
    new THREE.MeshStandardMaterial({ map: peanutTexture(), roughness: 0.18, metalness: 0.02 }),
  );
  pool.position.y = 0.05;
  pool.castShadow = true;
  g.add(pool);
  const rng = makeRng(60606);
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const bit = new THREE.Mesh(new THREE.SphereGeometry(0.028 + rng() * 0.02, 6, 5), std(0xe0b183, { roughness: 0.6 }));
    bit.scale.set(1, 0.5, 1);
    bit.position.set(Math.cos(a) * 0.2 * rng(), 0.085, Math.sin(a) * 0.2 * rng());
    g.add(bit);
  }
  g.scale.setScalar(scale || 1);
  return g;
}

// Lontong: compressed rice-cake cubes, pale and smooth.
export function lontongCubes() {
  const g = new THREE.Group();
  const rng = makeRng(20202);
  for (let i = 0; i < 4; i++) {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.14),
      std(0xf5f0dc, { roughness: 0.35 }),
    );
    cube.position.set(-0.12 + (i % 2) * 0.24, 0.09, Math.floor(i / 2) * 0.2 - 0.1);
    cube.rotation.y = rng() * 0.8;
    cube.castShadow = true;
    g.add(cube);
  }
  return g;
}

// ---------- Vegetable Peanut Salad (Gado-Gado) ----------

export function gadoGado() {
  const g = new THREE.Group();
  const rng = makeRng(30303);
  // Heaped salad base: a low mound of shredded cabbage so the dish has
  // real volume on the plate instead of lying flat.
  const mound = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 20, 12),
    std(0x9cc46a, { roughness: 0.7 }),
  );
  mound.scale.set(1, 0.42, 1);
  mound.position.y = 0.06;
  mound.castShadow = true;
  g.add(mound);
  // Shredded cabbage base: pale green ribbons.
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2;
    const shred = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.015, 0.05),
      std(i % 2 ? 0xcfe8b0 : 0xe8f0c8, { roughness: 0.6 }),
    );
    shred.position.set(Math.cos(a) * 0.2, 0.21 + rng() * 0.05, Math.sin(a) * 0.2);
    shred.rotation.y = rng() * Math.PI;
    g.add(shred);
  }
  // Green beans: long thin pods.
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const bean = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), std(0x3f9142, { roughness: 0.5 }));
    bean.position.set(Math.cos(a) * 0.18, 0.21, Math.sin(a) * 0.18);
    bean.rotation.set(Math.PI / 2, 0, rng() * Math.PI);
    bean.castShadow = true;
    g.add(bean);
  }
  // Bean sprouts.
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const sprout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.24, 5), std(0xfdf6e0, { roughness: 0.4 }));
    sprout.position.set(Math.cos(a) * 0.22, 0.22, Math.sin(a) * 0.22);
    sprout.rotation.set((rng() - 0.5) * 1.4, 0, (rng() - 0.5) * 1.4 + 1.2);
    g.add(sprout);
  }
  // Potato chunks: pale yellow, slightly glossy.
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2;
    const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.13), std(0xf2d98c, { roughness: 0.4 }));
    chunk.position.set(Math.cos(a) * 0.2, 0.19, Math.sin(a) * 0.2);
    chunk.rotation.y = rng() * Math.PI;
    chunk.castShadow = true;
    g.add(chunk);
  }
  // Tofu and tempeh cubes.
  const tempehMat = new THREE.MeshStandardMaterial({ map: tempehTexture(), roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), i === 2 ? tempehMat : std(0xf5e6c8, { roughness: 0.5 }));
    cube.position.set(Math.cos(a) * 0.24, 0.2, Math.sin(a) * 0.24);
    cube.rotation.y = rng() * Math.PI;
    cube.castShadow = true;
    g.add(cube);
  }
  // Boiled egg halves on top of the mound.
  const egg1 = boiledEggHalf();
  egg1.position.set(-0.16, 0.2, 0.1);
  egg1.rotation.y = 0.6;
  egg1.scale.setScalar(1.25);
  g.add(egg1);
  const egg2 = boiledEggHalf();
  egg2.position.set(0.18, 0.2, -0.1);
  egg2.rotation.y = -0.9;
  egg2.scale.setScalar(1.25);
  g.add(egg2);
  // Peanut-sauce drizzle: glossy brown tubes snaking over the mound.
  const drizzleMat = std(0x8a5a24, { roughness: 0.15 });
  for (let s = 0; s < 3; s++) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(new THREE.Vector3(
        -0.32 + t * 0.64,
        0.26 + Math.sin(t * Math.PI) * 0.04 + s * 0.015,
        -0.18 + s * 0.18 + Math.sin(t * 6 + s * 2) * 0.05,
      ));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.042, 6, false),
      drizzleMat,
    );
    tube.castShadow = true;
    g.add(tube);
  }
  return g;
}

// ---------- Sweet Iced Tea: amber glass, ice, condensation, straw ----------

export function icedTeaGlass() {
  const g = new THREE.Group();
  const rng = makeRng(80808);
  // Tall glass: transparent walls with a rim.
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd6e8ec, transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.62, 18, 1, true), glassMat);
  glass.position.y = 0.31;
  g.add(glass);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.015, 8, 22),
    std(0xeef6f8, { roughness: 0.1, transparent: true, opacity: 0.6 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.62;
  g.add(rim);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18),
    std(0xd6e8ec, { roughness: 0.1, transparent: true, opacity: 0.4 }),
  );
  base.position.y = 0.01;
  g.add(base);
  // Amber tea: slightly narrower, glossy surface, seen through the glass.
  const tea = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.19, 0.52, 18),
    std(0x9a5a14, { roughness: 0.05, transparent: true, opacity: 0.88 }),
  );
  tea.position.y = 0.3;
  g.add(tea);
  const teaTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.235, 18),
    std(0xb96a1e, { roughness: 0.03, metalness: 0.05 }),
  );
  teaTop.rotation.x = -Math.PI / 2;
  teaTop.position.y = 0.56;
  g.add(teaTop);
  // Ice cubes: pale blue-white, very glossy, with bright highlights.
  const iceMat = std(0xd6f0ff, { roughness: 0.06, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 3; i++) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), iceMat);
    cube.position.set(-0.08 + i * 0.09, 0.5 + (i % 2) * 0.05, (i % 2 ? -0.05 : 0.06));
    cube.rotation.set(rng() * 0.8, rng() * 1.2, rng() * 0.8);
    cube.castShadow = true;
    g.add(cube);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    glint.position.set(cube.position.x - 0.04, cube.position.y + 0.05, cube.position.z + 0.05);
    g.add(glint);
  }
  // Condensation droplets beading on the outside of the glass.
  const dropMat = std(0xeaf7ff, { roughness: 0.02, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.012 + rng() * 0.01, 6, 5), dropMat);
    drop.scale.set(1, 1.4, 0.6);
    drop.position.set(Math.cos(a) * 0.245, 0.1 + rng() * 0.42, Math.sin(a) * 0.245);
    g.add(drop);
  }
  // Striped straw leaning out of the glass.
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.55, 8),
    std(0xe53935, { roughness: 0.3 }),
  );
  straw.position.set(0.12, 0.72, -0.04);
  straw.rotation.z = -0.28;
  g.add(straw);
  return g;
}

// ---------- Chicken Soup (Soto Ayam): golden turmeric broth ----------

export function sotoBowl() {
  const g = new THREE.Group();
  const rng = makeRng(90909);
  // Clay bowl with a glazed rim. Open-ended so the broth shows: a closed
  // top cap would hide the soup.
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.3, 0.3, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x7a4a28, roughness: 0.55, side: THREE.DoubleSide }),
  );
  bowl.position.y = 0.15;
  bowl.castShadow = true;
  g.add(bowl);
  const bowlBottom = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 22),
    std(0x5e3a20, { roughness: 0.6 }),
  );
  bowlBottom.rotation.x = -Math.PI / 2;
  bowlBottom.position.y = 0.015;
  g.add(bowlBottom);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.035, 8, 24),
    std(0x3d6e4a, { roughness: 0.3 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.3;
  g.add(rim);
  // Broth: a golden, slightly glossy disc with a warm sheen.
  const broth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.03, 22),
    new THREE.MeshStandardMaterial({
      color: 0xf2c230, roughness: 0.08, metalness: 0.05,
      emissive: 0x332200, emissiveIntensity: 0.35,
    }),
  );
  broth.position.y = 0.27;
  g.add(broth);
  // Shredded chicken strips floating on the broth.
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.05), std(0xe8c080, { roughness: 0.5 }));
    strip.position.set(Math.cos(a) * 0.2, 0.29, Math.sin(a) * 0.2);
    strip.rotation.y = rng() * Math.PI;
    g.add(strip);
  }
  // Vermicelli: thin white arcs.
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const noodle = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.014, 5, 12, Math.PI * 1.2),
      std(0xfdf8ec, { roughness: 0.35 }),
    );
    noodle.position.set(Math.cos(a) * 0.22, 0.29, Math.sin(a) * 0.22);
    noodle.rotation.set(Math.PI / 2, 0, rng() * Math.PI);
    g.add(noodle);
  }
  // Bean sprouts and fried shallot flakes.
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const sprout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.18, 5), std(0xfdf6e0, { roughness: 0.4 }));
    sprout.position.set(Math.cos(a) * 0.24, 0.3, Math.sin(a) * 0.24);
    sprout.rotation.set(Math.PI / 2, 0, rng() * Math.PI);
    g.add(sprout);
  }
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const flake = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), std(0x8a5a20, { roughness: 0.4 }));
    flake.scale.set(1, 0.3, 1.3);
    flake.position.set(Math.cos(a) * 0.26, 0.29, Math.sin(a) * 0.26);
    flake.rotation.y = rng() * Math.PI;
    g.add(flake);
  }
  // Boiled egg half and a lime wedge on the rim.
  const egg = boiledEggHalf();
  egg.position.set(-0.2, 0.26, 0.12);
  egg.rotation.y = 0.4;
  g.add(egg);
  const lime = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12, 1, false, 0, Math.PI),
    std(0x7cb342, { roughness: 0.35 }),
  );
  lime.position.set(0.3, 0.3, -0.28);
  lime.rotation.set(0.3, 0.7, 0.5);
  g.add(lime);
  return g;
}

// ---------- Grilled Corn: kernel rows, char, butter gloss ----------

export function grilledCorn() {
  const g = new THREE.Group();
  const rng = makeRng(11111);
  // Cob core.
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.62, 12),
    std(0xf2d13c, { roughness: 0.5 }),
  );
  core.rotation.z = Math.PI / 2;
  core.position.y = 0.14;
  core.castShadow = true;
  g.add(core);
  // Kernels in neat rows around the cob: instanced rounded boxes, most
  // golden yellow, a few charred dark for the grilled look.
  const kernelGeo = new THREE.BoxGeometry(0.045, 0.035, 0.045);
  const kernels = new THREE.InstancedMesh(kernelGeo, std(0xffffff, { roughness: 0.3 }), 176);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s3 = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();
  const golds = [0xffe14d, 0xffd21c, 0xf7c948, 0xffe97a];
  let k = 0;
  for (let row = 0; row < 16; row++) {
    const x = -0.29 + row * 0.0387;
    for (let around = 0; around < 11; around++) {
      const a = (around / 11) * Math.PI * 2 + (row % 2) * 0.28;
      v.set(x, 0.14 + Math.cos(a) * 0.135, Math.sin(a) * 0.135);
      e.set(0, 0, a + Math.PI / 2);
      q.setFromEuler(e);
      m4.compose(v, q, s3);
      kernels.setMatrixAt(k, m4);
      // Charred patches: a few kernels go dark brown-black.
      col.setHex(rng() < 0.1 ? 0x3a1c08 : golds[Math.floor(rng() * golds.length)]);
      kernels.setColorAt(k, col);
      k++;
    }
  }
  kernels.castShadow = true;
  g.add(kernels);
  // Melted-butter gloss: a few shiny golden drips along the cob.
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2;
    const drip = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 8, 6),
      std(0xffdf5e, { roughness: 0.05, transparent: true, opacity: 0.85 }),
    );
    drip.scale.set(1.6, 0.5, 0.8);
    drip.position.set(-0.2 + i * 0.13, 0.14 + Math.cos(a) * 0.15, Math.sin(a) * 0.15);
    g.add(drip);
  }
  // Wooden skewer stick at one end.
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6),
    std(0x8d6e63, { roughness: 0.8 }),
  );
  stick.rotation.z = Math.PI / 2;
  stick.position.set(0.42, 0.14, 0);
  g.add(stick);
  return g;
}

// ---------- garnishes shared by finished dishes ----------

// Cucumber slices: green rind ring, pale flesh, seeds.
export function cucumberSlices() {
  const g = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const slice = new THREE.Group();
    const rind = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.03, 16),
      std(0x2e7d32, { roughness: 0.4 }),
    );
    slice.add(rind);
    const flesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.032, 16),
      std(0xd8ecc8, { roughness: 0.5 }),
    );
    slice.add(flesh);
    slice.position.set(-0.28 + i * 0.18, 0.05, 0.32);
    slice.rotation.set(0.5, 0.3 + i * 0.5, 0);
    slice.children.forEach((c) => { c.castShadow = true; });
    g.add(slice);
  }
  return g;
}

// Prawn crackers with the bubbled texture, leaning on the mound.
export function krupukPair() {
  const g = new THREE.Group();
  const crackerMat = new THREE.MeshStandardMaterial({ map: crackerTexture(), roughness: 0.55 });
  for (let i = 0; i < 2; i++) {
    const cracker = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), crackerMat);
    cracker.position.set(0.3 - i * 0.06, 0.22, -0.18 + i * 0.1);
    cracker.rotation.set(-0.5, 0.2 + i * 0.4, 0.4);
    cracker.castShadow = true;
    g.add(cracker);
  }
  return g;
}

// Crispy fried shallot flakes scattered over a dish.
export function shallotCrisps() {
  const g = new THREE.Group();
  const rng = makeRng(141414);
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2;
    const flake = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 6, 5),
      std(0x9a6a28, { roughness: 0.35 }),
    );
    flake.scale.set(1, 0.25, 1.5);
    flake.position.set(Math.cos(a) * 0.22, 0.3, Math.sin(a) * 0.22);
    flake.rotation.y = rng() * Math.PI;
    g.add(flake);
  }
  return g;
}

// ---------- per-ingredient mesh (mid-assembly, wok, grill, bowls) ----------

export function makeRealFoodMesh(ingId) {
  const group = new THREE.Group();
  const add = (mesh, x, y, z, rx, ry, rz) => {
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  switch (ingId) {
    case 'rice': group.add(riceMound(0.95)); break;
    case 'noodles': {
      const nest = noodleNest();
      nest.scale.setScalar(0.9);
      group.add(nest);
      break;
    }
    case 'chicken': {
      // Golden glazed thigh pieces, glossy from the wok.
      add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.26), std(0xc97a35, { roughness: 0.35 })), 0, 0.09, 0, 0, 0.4, 0);
      const glaze = add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.22), std(0x8a4a12, { roughness: 0.12, transparent: true, opacity: 0.6 })), 0, 0.18, 0, 0, 0.4, 0);
      glaze.castShadow = false;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), std(0xa8642a, { roughness: 0.4 })), 0.18, 0.14, 0.08);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), std(0xb96a2e, { roughness: 0.4 })), -0.16, 0.13, -0.06);
      break;
    }
    case 'egg': group.add(friedEgg()); break;
    case 'greens': {
      // Mixed salad greens: cabbage shreds, beans, sprouts.
      const rng = makeRng(50505);
      for (let i = 0; i < 8; i++) {
        const a = rng() * Math.PI * 2;
        add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.05), std(i % 2 ? 0x4caf50 : 0xcfe8b0, { roughness: 0.6 })),
          Math.cos(a) * 0.16, 0.08 + rng() * 0.06, Math.sin(a) * 0.16, 0, rng() * Math.PI, 0);
      }
      for (let i = 0; i < 3; i++) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 6), std(0x3f9142, { roughness: 0.5 })),
          -0.12 + i * 0.12, 0.1, (i % 2) * 0.1 - 0.05, Math.PI / 2, 0, i * 0.7);
      }
      break;
    }
    case 'soy': {
      // Kecap drizzle: glossy dark swirl with droplets.
      const swirl = add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 22), std(0x2a1608, { roughness: 0.12 })), 0, 0.08, 0, Math.PI / 2, 0, 0);
      swirl.castShadow = false;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), std(0x2a1608, { roughness: 0.12 })), 0.12, 0.08, 0.1);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(0x3a2010, { roughness: 0.15 })), -0.14, 0.07, -0.08);
      break;
    }
    case 'chili': {
      // Whole red chilies with green stems, glossy, plus sliced rings.
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.4, 8), std(0xe53935, { roughness: 0.25 })), 0, 0.1, 0, 0, 0, 1.1);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.34, 8), std(0xc62828, { roughness: 0.25 })), 0.08, 0.09, 0.12, 0.4, 0, 1.4);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6), std(0x3d7d32, { roughness: 0.5 })), -0.19, 0.16, 0.02, 0, 0, 1.1);
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 12), std(0xd32f2f, { roughness: 0.3 })), 0.14, 0.06, -0.14, Math.PI / 2, 0, 0);
      ring.castShadow = false;
      break;
    }
    case 'shallots': {
      group.add(shallotCrisps());
      break;
    }
    case 'crackers': {
      group.add(krupukPair());
      break;
    }
    case 'tea': {
      // Small glass of brewed amber tea.
      const glass = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 14),
        std(0xcfd8dc, { roughness: 0.1, transparent: true, opacity: 0.35 })), 0, 0.17, 0);
      glass.castShadow = false;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 14), std(0x9a5a14, { roughness: 0.08, transparent: true, opacity: 0.9 })), 0, 0.15, 0);
      break;
    }
    case 'sugar': {
      // Palm-sugar cubes: warm amber, slightly translucent.
      add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), std(0xc98a3a, { roughness: 0.35, transparent: true, opacity: 0.95 })), -0.08, 0.09, 0, 0, 0.4, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), std(0xb57728, { roughness: 0.35 })), 0.1, 0.08, 0.06, 0, 0.9, 0);
      break;
    }
    case 'ice': {
      const iceMat = std(0x9fd8ef, { roughness: 0.08, transparent: true, opacity: 0.9 });
      add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), iceMat), -0.07, 0.1, 0, 0, 0.5, 0.3);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), iceMat), 0.09, 0.09, -0.05, 0, 1.1, -0.2);
      const glint = add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })), -0.1, 0.18, 0.04);
      glint.castShadow = false;
      break;
    }
    case 'peanuts': group.add(peanutSaucePool(1)); break;
    case 'corn': {
      const cob = grilledCorn();
      cob.scale.setScalar(0.85);
      group.add(cob);
      break;
    }
    default: {
      add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), std(0xcccccc)), 0, 0.1, 0);
    }
  }
  return group;
}

// ---------- finished dish: the plate when an order is ready to serve ----------

export function buildFinishedDish(dishId) {
  const g = new THREE.Group();
  switch (dishId) {
    case 'fried-rice': {
      g.add(riceMound(1));
      const egg = friedEgg();
      egg.position.set(0.08, 0.22, 0.05);
      egg.scale.setScalar(0.95);
      g.add(egg);
      g.add(shallotCrisps());
      g.add(cucumberSlices());
      g.add(krupukPair());
      break;
    }
    case 'noodles': {
      g.add(noodleNest());
      const egg = friedEgg();
      egg.position.set(0.32, 0.04, 0.26);
      egg.scale.setScalar(0.8);
      g.add(egg);
      break;
    }
    case 'satay': {
      for (let i = 0; i < 3; i++) {
        const skewer = sataySkewer();
        skewer.position.set(0, 0.02 + i * 0.07, -0.28 + i * 0.26);
        skewer.rotation.y = (i - 1) * 0.14;
        g.add(skewer);
      }
      const sauce = peanutSaucePool(0.85);
      sauce.position.set(0.42, 0.02, 0.28);
      g.add(sauce);
      const lontong = lontongCubes();
      lontong.position.set(-0.42, 0.02, 0.3);
      g.add(lontong);
      // Shallot and chili garnish on the side.
      const rng = makeRng(21212);
      for (let i = 0; i < 4; i++) {
        const flake = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), std(0xba68c8, { roughness: 0.5 }));
        flake.scale.set(1, 0.4, 1);
        flake.position.set(0.3 + rng() * 0.2, 0.06, -0.3 + rng() * 0.15);
        g.add(flake);
      }
      break;
    }
    case 'gado': {
      g.add(gadoGado());
      break;
    }
    case 'iced-tea': {
      const glass = icedTeaGlass();
      glass.scale.setScalar(1.15);
      g.add(glass);
      break;
    }
    case 'soto': {
      g.add(sotoBowl());
      break;
    }
    case 'corn': {
      const cob1 = grilledCorn();
      cob1.position.set(-0.14, 0.02, -0.2);
      cob1.rotation.y = 0.45;
      g.add(cob1);
      const cob2 = grilledCorn();
      cob2.position.set(0.14, 0.02, 0.22);
      cob2.rotation.y = -0.45;
      g.add(cob2);
      g.scale.setScalar(1.12);
      break;
    }
    default: {
      g.add(riceMound(1));
    }
  }
  return g;
}
