import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const perlin = new ImprovedNoise();

function fbm2(x, z, octaves = 4) {
  let v = 0, amp = 0.5, freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    v += amp * perlin.noise(x * freq, z * freq, 1.37 + i * 7.1);
    freq *= 2.05;
    amp *= 0.5;
  }
  return v;
}

function ridge2(x, z, octaves = 4) {
  let v = 0, amp = 0.55, freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(perlin.noise(x * freq, z * freq, 4.13 + i * 5.7));
    v += amp * n * n;
    freq *= 2.1;
    amp *= 0.5;
  }
  return v;
}

function makePrng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(e0, e1, x) {
  const c = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return c * c * (3 - 2 * c);
}

// =========================================================================
// SHARED PROCEDURAL TEXTURES & POSTPROCESSING HELPERS
// =========================================================================
function makeWaterNormalsTex(size = 256) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 2 + v * 1) * 0.40 +
        Math.cos(u * 5 - v * 3 + 1.1) * 0.25 +
        Math.cos(u * 9 + v * 7 + 2.4) * 0.14 +
        Math.sin(u * 13 - v * 11) * 0.08;
      const dy =
        Math.sin(v * 3 - u * 1 + 0.5) * 0.38 +
        Math.sin(v * 6 + u * 4 + 1.9) * 0.24 +
        Math.cos(v * 10 - u * 8) * 0.14 +
        Math.cos(v * 15 + u * 12) * 0.07;
      const len = Math.hypot(dx, dy, 1.8);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((1.8 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRadialTex(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [off, col] of stops) g.addColorStop(off, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makePetalTex(size = 64) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(0.4);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.44);
  g.addColorStop(0, 'rgba(255, 240, 246, 0.98)');
  g.addColorStop(0.55, 'rgba(249, 168, 212, 0.88)');
  g.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.38, size * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return new THREE.CanvasTexture(c);
}

function makeNebulaTex(seed, colInner, colOuter, size = 256) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const rng = makePrng(seed);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = rng() * size * 0.22;
    const cx = size * 0.5 + Math.cos(angle) * dist;
    const cy = size * 0.5 + Math.sin(angle) * dist * 0.72;
    const rad = size * (0.14 + rng() * 0.22);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const col = i < 9 ? colInner : colOuter;
    g.addColorStop(0, `rgba(${col}, 0.11)`);
    g.addColorStop(0.5, `rgba(${colOuter}, 0.04)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function makeBuildingTex(seed = 404) {
  const W = 256, H = 512;
  const diff = document.createElement('canvas');
  diff.width = W; diff.height = H;
  const dctx = diff.getContext('2d');
  const emis = document.createElement('canvas');
  emis.width = W; emis.height = H;
  const ectx = emis.getContext('2d');

  dctx.fillStyle = '#070b14'; dctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, W, H);

  const rng = makePrng(seed);
  const cols = 16, rows = 44;
  const cw = W / cols, rh = H / rows;
  const palette = ['#38bdf8', '#f472b6', '#fbbf24', '#e0f2fe', '#a78bfa', '#fb7185'];

  for (let r = 1; r < rows - 1; r++) {
    const floorLitProb = 0.20 + rng() * 0.42;
    const bandColor = palette[Math.floor(rng() * palette.length)];
    for (let c = 1; c < cols - 1; c++) {
      const lit = rng() < floorLitProb;
      const wx = c * cw + 2, wy = r * rh + 2;
      const ww = cw - 4, wh = rh - 4;
      dctx.fillStyle = lit ? '#16243d' : '#0b1220';
      dctx.fillRect(wx, wy, ww, wh);
      if (lit) {
        const useAccent = rng() < 0.26;
        ectx.fillStyle = useAccent ? bandColor : (rng() < 0.5 ? '#fde68a' : '#bae6fd');
        ectx.globalAlpha = 0.55 + rng() * 0.45;
        ectx.fillRect(wx, wy, ww, wh);
      }
    }
  }
  ectx.globalAlpha = 1;
  const map = new THREE.CanvasTexture(diff);
  const emissiveMap = new THREE.CanvasTexture(emis);
  map.wrapS = map.wrapT = emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

function makeCanyonStrataTex() {
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rng = makePrng(712);
  let y = 0;
  const tones = ['#9a3412', '#c2410c', '#ea580c', '#7c2d12', '#d97706', '#6b2414', '#b45309', '#4a180a'];
  while (y < H) {
    const h = 6 + Math.floor(rng() * 20);
    ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
    ctx.fillRect(0, y, W, h);
    y += h;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSandNormalTex(size = 256) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const dx = Math.cos(u * 8 + Math.sin(v * 2) * 1.1) * 0.22 + Math.cos(u * 18 - v * 2) * 0.08;
      const dy = Math.sin(v * 3 + u * 2) * 0.09;
      const len = Math.hypot(dx, dy, 1.8);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((1.8 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function makeStarDome(count = 2200, radius = 900, minSize = 2.0, maxSize = 5.5) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const siz = new Float32Array(count);
  const rng = makePrng(4242 + count);
  for (let i = 0; i < count; i++) {
    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(1 - v * 0.94);
    const r = radius * (0.88 + rng() * 0.24);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi);
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const temp = rng();
    col[i * 3] = temp < 0.25 ? 1.0 : (temp < 0.65 ? 0.88 : 0.72);
    col[i * 3 + 1] = temp < 0.25 ? 0.86 : 0.93;
    col[i * 3 + 2] = temp < 0.25 ? 0.72 : 1.0;
    siz[i] = minSize + Math.pow(rng(), 2.2) * (maxSize - minSize);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1.0 }, uTime: { value: 0.0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; uniform float uTime;
      varying vec3 vColor; varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 1.4 + position.x * 0.13 + position.z * 0.17);
        gl_PointSize = aSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity; varying vec3 vColor; varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.04, d) * uOpacity * vTwinkle;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

function makeComposer(renderer, scene, camera, W, H, strength = 0.24, radius = 0.45, threshold = 0.85) {
  const comp = new EffectComposer(renderer);
  comp.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), strength, radius, threshold);
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  return { comp, bloom };
}

function apply3DCamera(camera, shots, t, arcName, ctx, terrainFloorFn = null, baseFov = 46) {
  const shot = ctx.getDirectorShot(t);
  const pair = shots[shot.styleIdx % shots.length];
  const u = arcName === 'reverse_arc' ? 1 - shot.localU : shot.localU;
  let [px, py, pz, lx, ly, lz, fov, roll] = ctx.lerpPose(pair[0], pair[1], u);

  const alt = (shot.idx % 4 >= 2) ? -1 : 1;
  px *= alt; lx *= alt; roll *= alt;

  if (arcName === 'reverse_arc') {
    px = -px; lx = -lx; roll = -roll;
  } else if (arcName === 'aerial_sweep') {
    py += 2.2; fov = (fov || baseFov) + 3;
  } else if (arcName === 'intimate_drift') {
    py = Math.max(1.6, py - 1.2); fov = (fov || baseFov) - 3;
  }

  px += Math.sin(t * 0.13) * 0.4;
  py += Math.cos(t * 0.10) * 0.18;
  if (terrainFloorFn) {
    py = Math.max(py, terrainFloorFn(px, pz) + 2.0);
  }

  camera.position.set(px, py, pz);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(lx, ly, lz);
  const targetFov = fov || baseFov;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }
}

function createDisposer(scene, composer) {
  return () => {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          for (const k of Object.keys(m)) {
            if (m[k] && m[k].isTexture) m[k].dispose();
          }
          m.dispose();
        }
      }
    });
    composer?.dispose?.();
  };
}

function createSunbeamMesh(colorHex = 0xffe4a0) {
  const geo = new THREE.PlaneGeometry(14, 72);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(colorHex) }, uOpacity: { value: 0.20 }, uPhase: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uPhase; varying vec2 vUv;
      void main() {
        float horiz = pow(max(0.0, sin(vUv.x * 3.1415926)), 1.8);
        float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float streak = 0.72 + 0.28 * sin(vUv.x * 11.0 + uPhase);
        gl_FragColor = vec4(uColor, horiz * vert * streak * uOpacity);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// =========================================================================
// 1. MISTY FOREST — Mountain Pine Valley, Winding River & Sunbeams
// =========================================================================
function createMistyForestWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.2, 2500);
  scene.fog = new THREE.FogExp2(0x1f2f38, 0.0068);

  const sky = new Sky(); sky.scale.setScalar(2000); sky.renderOrder = -10; scene.add(sky);
  const stars = makeStarDome(1800, 820); scene.add(stars);

  function riverCenter(z) { return Math.sin(z * 0.032) * 11.0 + Math.cos(z * 0.014) * 5.0; }
  function valleyHeight(x, z) {
    const dx = Math.abs(x - riverCenter(z));
    const channel = smoothstep(6.5, 21.0, dx);
    const valleySlope = Math.pow(Math.max(0, dx - 6.0) * 0.04, 1.35) * 9.5;
    const ridge = (fbm2(x * 0.022 + 3.1, z * 0.022 - 1.7, 4) * 0.5 + 0.5) * 19.0 * channel;
    return -1.4 + valleySlope + ridge + fbm2(x * 0.07, z * 0.07, 2) * 1.2;
  }

  const terrainGeo = new THREE.PlaneGeometry(240, 260, 160, 160);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tCol = new Float32Array(tPos.count * 3);
  const cMoss = new THREE.Color(0x213a23), cBank = new THREE.Color(0x3f362a), cPeak = new THREE.Color(0x132217), tmpC = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i) - 45;
    const y = valleyHeight(x, z);
    tPos.setZ(i, z); tPos.setY(i, y);
    tmpC.copy(y < 1.3 ? cBank : cMoss).lerp(cPeak, smoothstep(2.0, 18.0, y));
    tCol[i * 3] = tmpC.r; tCol[i * 3 + 1] = tmpC.g; tCol[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  terrainGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 })));

  const water = new Water(new THREE.PlaneGeometry(240, 260), {
    textureWidth: 512, textureHeight: 512, waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.2, 0.3, -0.9),
    sunColor: 0xffd28e, waterColor: 0x0a252e, distortionScale: 1.5, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.0, -45); scene.add(water);

  // 2,100 Multi-tier 3D Pines strictly kept outside the central river/camera fly corridor
  const treeCount = 2100;
  const rng = makePrng(3105);
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.22, 2.2, 7); trunkGeo.translate(0, 1.1, 0);
  const cone1Geo = new THREE.ConeGeometry(1.45, 3.0, 10); cone1Geo.translate(0, 3.0, 0);
  const cone2Geo = new THREE.ConeGeometry(1.12, 2.6, 10); cone2Geo.translate(0, 4.6, 0);
  const cone3Geo = new THREE.ConeGeometry(0.75, 2.2, 10); cone3Geo.translate(0, 6.0, 0);

  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.95 }), treeCount);
  const fMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const cones1 = new THREE.InstancedMesh(cone1Geo, fMat, treeCount);
  const cones2 = new THREE.InstancedMesh(cone2Geo, fMat, treeCount);
  const cones3 = new THREE.InstancedMesh(cone3Geo, fMat, treeCount);

  const dummy = new THREE.Object3D();
  const cGreen = new THREE.Color();
  let placed = 0, tries = 0;
  while (placed < treeCount && tries < 28000) {
    tries++;
    const x = (rng() - 0.5) * 205;
    const z = -155 + rng() * 215;
    if (Math.abs(x - riverCenter(z)) < 11.5) continue; // Keep camera fly corridor crystal clear
    if (z > -2 && Math.abs(x) < 16) continue;
    const h = valleyHeight(x, z);
    if (h < 1.1 || h > 22) continue;
    const s = 0.72 + rng() * 0.92;
    dummy.position.set(x, h - 0.15, z);
    dummy.rotation.set((rng() - 0.5) * 0.05, rng() * 6.28, (rng() - 0.5) * 0.05);
    dummy.scale.set(s, s * (0.9 + rng() * 0.35), s);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    cones1.setMatrixAt(placed, dummy.matrix);
    cones2.setMatrixAt(placed, dummy.matrix);
    cones3.setMatrixAt(placed, dummy.matrix);
    cGreen.setHSL(0.35 + (rng() - 0.5) * 0.06, 0.36 + rng() * 0.18, 0.14 + rng() * 0.10);
    cones1.setColorAt(placed, cGreen);
    cones2.setColorAt(placed, cGreen.clone().offsetHSL(0, 0, 0.02));
    cones3.setColorAt(placed, cGreen.clone().offsetHSL(0, 0, 0.04));
    placed++;
  }
  [trunks, cones1, cones2, cones3].forEach((m) => {
    m.count = placed; m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    scene.add(m);
  });

  const beams = [];
  for (let i = 0; i < 12; i++) {
    const beam = createSunbeamMesh(0xffe19c);
    beam.position.set(-28 + i * 5.2, 18, -22 - (i % 4) * 24);
    beam.rotation.z = -0.44; beam.rotation.y = (i % 2 === 0 ? 0.25 : -0.25);
    beam.material.uniforms.uPhase.value = i * 0.9;
    scene.add(beam); beams.push(beam);
  }

  const mistTex = makeNebulaTex(88, '200,222,235', '135,170,190', 256);
  const mistGroup = [];
  for (let i = 0; i < 18; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.18, depthWrite: false }));
    const bx = (rng() - 0.5) * 85, bz = -130 + rng() * 140;
    sp.position.set(bx, 3.0 + rng() * 5.5, bz);
    const sc = 24 + rng() * 20;
    sp.scale.set(sc * 2.0, sc * 0.45, 1);
    scene.add(sp);
    mistGroup.push({ sp, bx, spd: 0.35 + rng() * 0.5, ph: rng() * 6.28 });
  }

  const hemi = new THREE.HemisphereLight(0xfde68a, 0x16261d, 0.95); scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffcf87, 2.3); scene.add(sunLight);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.18, 0.35, 0.90);
  const sunVec = new THREE.Vector3();
  const SHOTS = [
    [[ -3, 6.2, 22,   2, 4.2, -55, 45,  0.008], [  4, 8.8,  2,  -1, 4.8, -80, 42, -0.008]],
    [[  6, 11.5, 16, -2, 3.8, -55, 48, -0.010], [ -5, 6.5, 18,   2, 5.2, -65, 44,  0.010]],
    [[  0,  4.8, 12,  1, 4.0, -65, 40,  0.006], [  2, 14.0,-10,  0, 5.0, -90, 50, -0.008]],
    [[ -6,  8.5, -4,  3, 4.0, -70, 44,  0.010], [  5, 6.8, 14,  -2, 4.5, -55, 46, -0.010]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, valleyHeight);

    const elev = norm < 0.45 ? THREE.MathUtils.lerp(6.5, 0.4, norm / 0.45) : THREE.MathUtils.lerp(0.4, -1.4, (norm - 0.45) / 0.55);
    sunVec.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(165 + (norm - 0.5) * 20));
    sky.position.copy(camera.position); stars.position.copy(camera.position);
    const skyU = sky.material.uniforms;
    skyU.turbidity.value = THREE.MathUtils.lerp(5.5, 2.2, norm);
    skyU.rayleigh.value = THREE.MathUtils.lerp(2.2, 0.55, norm);
    skyU.mieCoefficient.value = 0.0018;
    skyU.sunPosition.value.copy(sunVec);

    const nightMix = smoothstep(0.32, 0.78, norm);
    stars.material.uniforms.uOpacity.value = nightMix * 0.90; stars.material.uniforms.uTime.value = t;
    scene.fog.color.setHex(0x2a3b3c).lerp(new THREE.Color(0x09131c), nightMix);
    hemi.intensity = THREE.MathUtils.lerp(1.05, 0.35, nightMix);
    sunLight.intensity = THREE.MathUtils.lerp(2.3, 0.65, nightMix);
    sunLight.position.copy(sunVec).multiplyScalar(120);

    water.material.uniforms.time.value = t * 0.45;
    water.material.uniforms.sunDirection.value.copy(sunVec).normalize();
    water.material.uniforms.sunColor.value.setHex(0xffd28e).lerp(new THREE.Color(0x7dd3fc), nightMix);

    beams.forEach((b, i) => { b.material.uniforms.uOpacity.value = (0.14 + 0.05 * Math.sin(t * 0.25 + i)) * (1.0 - nightMix * 0.85); });
    mistGroup.forEach((m) => { m.sp.position.x = m.bx + Math.sin(t * 0.04 * m.spd + m.ph) * 14; m.sp.material.opacity = 0.16 * (1.0 - nightMix * 0.35); });
    ctx.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.84, 1.05, norm);
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 2. CANYON DUSK — Terraced Sandstone Mesas & Winding Canyon River
// =========================================================================
function createCanyonDuskWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.2, 2600);
  scene.fog = new THREE.FogExp2(0x4b241c, 0.0046);

  const sky = new Sky(); sky.scale.setScalar(2200); sky.renderOrder = -10; scene.add(sky);
  const stars = makeStarDome(1800, 880); scene.add(stars);

  function canyonRiverX(z) { return Math.sin(z * 0.025) * 14.0 + Math.cos(z * 0.011) * 6.0; }
  function canyonHeight(x, z) {
    const dx = Math.abs(x - canyonRiverX(z));
    const wallMask = smoothstep(9.0, 26.0, dx);
    const mesaRaw = Math.max(0, fbm2(x * 0.015 + 1.2, z * 0.015 - 2.3, 4) * 0.5 + 0.52);
    const steps = 7.0;
    const q = Math.floor(mesaRaw * steps) / steps;
    const f = (mesaRaw * steps) - Math.floor(mesaRaw * steps);
    const terraced = q + smoothstep(0.76, 1.0, f) / steps;
    const cliff = terraced * 34.0 * wallMask;
    const farMesa = smoothstep(-55, -140, z) * smoothstep(22, 42, Math.abs(x)) * 18.0;
    return -1.5 + cliff + farMesa + fbm2(x * 0.08, z * 0.08, 2) * 0.9;
  }

  const strataTex = makeCanyonStrataTex(); strataTex.repeat.set(6, 10);
  const terrainGeo = new THREE.PlaneGeometry(300, 320, 170, 170); terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position, uv = terrainGeo.attributes.uv;
  const cols = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(0xc2713c), cRock = new THREE.Color(0xb84624), cDark = new THREE.Color(0x521d14), tc = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i) - 65, y = canyonHeight(x, z);
    pos.setZ(i, z); pos.setY(i, y);
    uv.setXY(i, (x + z) * 0.025, y * 0.085);
    tc.copy(y < 1.8 ? cSand : cRock).lerp(cDark, smoothstep(14, 34, y));
    cols[i * 3] = tc.r; cols[i * 3 + 1] = tc.g; cols[i * 3 + 2] = tc.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  terrainGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: strataTex, vertexColors: true, roughness: 0.90, metalness: 0.03 })));

  const water = new Water(new THREE.PlaneGeometry(300, 320), {
    textureWidth: 512, textureHeight: 512, waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.1, 0.2, -0.9),
    sunColor: 0xffa663, waterColor: 0x162433, distortionScale: 1.6, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.0, -65); scene.add(water);

  // Tapered Sandstone Mesas & Desert Spires (Cone/Cylinder stepped buttes instead of lumpy ovals)
  const rng = makePrng(9402);
  const butteGeo = new THREE.CylinderGeometry(0.62, 1.0, 1.0, 9);
  const rocks = new THREE.InstancedMesh(butteGeo, new THREE.MeshStandardMaterial({ map: strataTex, color: 0xb84c26, roughness: 0.92 }), 320);
  const dummy = new THREE.Object3D();
  let rp = 0, tries = 0;
  while (rp < 320 && tries < 10000) {
    tries++;
    const x = (rng() - 0.5) * 210, z = -170 + rng() * 200;
    const h = canyonHeight(x, z);
    if (h < 1.5 || h > 24) continue;
    const w = 1.6 + rng() * 3.8, sy = 2.0 + rng() * 9.0;
    dummy.position.set(x, h + sy * 0.35, z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    dummy.scale.set(w, sy, w * (0.75 + rng() * 0.5));
    dummy.updateMatrix();
    rocks.setMatrixAt(rp++, dummy.matrix);
  }
  rocks.count = rp; rocks.instanceMatrix.needsUpdate = true; scene.add(rocks);

  const hemi = new THREE.HemisphereLight(0xffb074, 0x3b1510, 0.95); scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xff9b52, 2.2); scene.add(sunLight);

  // Subtle bloom with high threshold so sky & sandstone never blow out to white!
  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.12, 0.3, 0.95);
  const sunVec = new THREE.Vector3();
  const SHOTS = [
    [[ -8, 12.0,  26,   2, 6.5, -55, 44,  0.012], [ 10, 16.0, -10,  -4, 7.0, -90, 48, -0.010]],
    [[  4,  6.2,  20,  -2, 7.5, -60, 40, -0.010], [ -6, 10.5,  14,   3, 6.0, -75, 45,  0.012]],
    [[ 16, 18.5,  10,  -6, 5.0, -65, 50, -0.014], [-12, 14.5,  22,   4, 6.0, -50, 42,  0.012]],
    [[ -4,  8.5, -10,   2, 8.5, -95, 38,  0.008], [  8,  6.8,  16,  -2, 7.5, -55, 46, -0.008]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'aerial_sweep', ctx, canyonHeight);

    const elev = THREE.MathUtils.lerp(4.0, -1.45, smoothstep(0.05, 0.85, norm));
    sunVec.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(148 + (norm - 0.5) * 28));
    sky.position.copy(camera.position); stars.position.copy(camera.position);
    const skyU = sky.material.uniforms;
    skyU.turbidity.value = THREE.MathUtils.lerp(5.5, 2.2, norm);
    skyU.rayleigh.value = THREE.MathUtils.lerp(2.4, 0.65, norm);
    skyU.mieCoefficient.value = 0.0012;
    skyU.mieDirectionalG.value = 0.72;
    skyU.sunPosition.value.copy(sunVec);

    const nightMix = smoothstep(0.35, 0.82, norm);
    stars.material.uniforms.uOpacity.value = nightMix * 0.92; stars.material.uniforms.uTime.value = t;
    scene.fog.color.setHex(0x4c2419).lerp(new THREE.Color(0x0b0e1e), nightMix);
    hemi.intensity = THREE.MathUtils.lerp(1.0, 0.32, nightMix);
    sunLight.intensity = THREE.MathUtils.lerp(2.1, 0.60, nightMix);
    sunLight.position.copy(sunVec).multiplyScalar(140);

    water.material.uniforms.time.value = t * 0.42;
    water.material.uniforms.sunDirection.value.copy(sunVec).normalize();
    water.material.uniforms.sunColor.value.setHex(0xff9e57).lerp(new THREE.Color(0x93c5fd), nightMix);
    ctx.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.68, 0.98, norm);
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 3. DESERT COSMOS — Sculpted Sahara Sand Dunes & Vivid 3D Milky Way Sky
// =========================================================================
function createDesertCosmosWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, ctx.W / ctx.H, 0.2, 2200);
  scene.fog = new THREE.FogExp2(0x101326, 0.0045);

  function duneHeight(x, z) {
    const r = ridge2(x * 0.014 + 0.8, z * 0.011 - 1.4, 3);
    const sweep = Math.sin(x * 0.028 + z * 0.015) * 4.2 + Math.cos(z * 0.022) * 2.8;
    return -2.5 + r * 15.0 + sweep;
  }

  const skyGeo = new THREE.SphereGeometry(1200, 48, 32);
  const skyUniforms = { uTime: { value: 0 }, uProgress: { value: 0 } };
  const skyDome = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uProgress; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){v+=a*noise(p);p*=2.05;a*=0.5;} return v; }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(0.0, d.y);
        float night = smoothstep(0.05, 0.40, uProgress);
        vec3 zenith = mix(vec3(0.05, 0.08, 0.20), vec3(0.01, 0.015, 0.05), night);
        vec3 horiz  = mix(vec3(0.75, 0.36, 0.18), vec3(0.04, 0.09, 0.20), night);
        vec3 col = mix(horiz, zenith, pow(h, 0.58));

        // Dramatic Diagonal Milky Way Galactic Core & Dark Dust Rift
        vec3 mwNormal = normalize(vec3(0.62, 0.52, -0.58));
        float bandDist = abs(dot(d, mwNormal));
        float band = exp(-bandDist * 4.2) * smoothstep(0.0, 0.22, d.y);
        vec2 gUv = vec2(dot(d, vec3(0.75, -0.66, 0.0)) * 3.8, dot(d, cross(mwNormal, vec3(0.75, -0.66, 0.0))) * 4.5);
        float cloud = fbm(gUv * 1.4 + uTime * 0.001);
        float fineDust = fbm(gUv * 3.8 + 4.2);
        float rift = smoothstep(0.42, 0.62, fineDust) * exp(-bandDist * 13.0);
        vec3 mwCol = mix(vec3(0.28, 0.42, 0.85), vec3(0.95, 0.68, 0.45), smoothstep(0.35, 0.72, cloud));
        col += mwCol * band * (0.55 + cloud * 1.35) * (1.0 - rift * 0.78) * (0.45 + 0.75 * night);

        // Crisp Moon placed on upper-left to balance Milky Way diagonal
        vec3 moonDir = normalize(vec3(-0.32, 0.38, -0.86));
        float mDot = max(0.0, dot(d, moonDir));
        col += vec3(0.95, 0.96, 1.0) * smoothstep(0.9988, 0.9994, mDot) * 1.8;
        col += vec3(0.22, 0.34, 0.62) * pow(mDot, 28.0) * 0.32;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }));
  scene.add(skyDome);

  const stars = makeStarDome(4200, 960, 1.6, 4.8);
  scene.add(stars);

  const duneGeo = new THREE.PlaneGeometry(340, 340, 190, 190); duneGeo.rotateX(-Math.PI / 2);
  const pos = duneGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i) - 55;
    pos.setZ(i, z); pos.setY(i, duneHeight(x, z));
  }
  duneGeo.computeVertexNormals();
  const duneMat = new THREE.MeshStandardMaterial({
    color: 0xc89668, normalMap: makeSandNormalTex(), normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.82, metalness: 0.04,
  });
  scene.add(new THREE.Mesh(duneGeo, duneMat));

  scene.add(new THREE.HemisphereLight(0x6488cc, 0x261812, 0.72));
  const moonLight = new THREE.DirectionalLight(0xbcd6ff, 1.8);
  moonLight.position.set(-28, 36, -86);
  scene.add(moonLight);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.22, 0.45, 0.85);
  const SHOTS = [
    [[ -12, 11.0, 26,   4, 17.0, -75, 48,  0.012], [ 14, 14.0,  -4,  -6, 19.0, -90, 44, -0.010]],
    [[   2, 16.5, 18,  -8, 22.0, -85, 52, -0.010], [-14,  8.5,  14,   8, 16.0, -68, 42,  0.012]],
    [[  18, 12.0, 20,  -4, 18.0, -80, 46,  0.010], [ -6, 18.0, -14,   6, 20.0, -95, 50, -0.012]],
    [[  -8,  9.0, -6,  10, 17.0, -92, 40, -0.008], [ 12, 13.0,  20,  -4, 16.0, -70, 48,  0.010]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, duneHeight);
    skyUniforms.uTime.value = t; skyUniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position); stars.position.copy(camera.position);
    stars.material.uniforms.uTime.value = t;
    const nightMix = smoothstep(0.05, 0.40, norm);
    duneMat.color.setHex(0xd4905c).lerp(new THREE.Color(0x63769a), nightMix);
    moonLight.color.setHex(0xffb470).lerp(new THREE.Color(0xa6c8ff), nightMix);
    moonLight.intensity = THREE.MathUtils.lerp(2.1, 1.5, nightMix);
    scene.fog.color.setHex(0x3a2420).lerp(new THREE.Color(0x091020), nightMix);
    ctx.renderer.toneMappingExposure = 1.02;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 4. NEBULA DRIFT — Deep Space Nebula Ring, Starfield & Ringed Exoplanet
// =========================================================================
function createNebulaDriftWorld(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02030a);
  scene.fog = new THREE.FogExp2(0x080416, 0.0038);
  const camera = new THREE.PerspectiveCamera(50, ctx.W / ctx.H, 0.2, 1800);

  const stars = makeStarDome(6500, 620, 1.6, 5.8);
  scene.add(stars);

  // Place 85 translucent volumetric nebula clouds in a HOLLOW CORRIDOR (radius 24..58)
  // with subtle NormalBlending + gentle Additive mix so center view stays crisp & un-blown-out!
  const texA = makeNebulaTex(11, '219,39,119', '91,33,182', 256);
  const texB = makeNebulaTex(29, '14,165,233', '30,64,175', 256);
  const texC = makeNebulaTex(47, '245,158,11', '147,51,234', 256);
  const texs = [texA, texB, texC];

  const rng = makePrng(7781);
  const nebSprites = [];
  for (let i = 0; i < 84; i++) {
    const tex = texs[i % 3];
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0.22 + rng() * 0.14,
      blending: i % 3 === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const angle = (i * 0.45) + rng() * 0.6;
    const radius = 25 + rng() * 34; // Always clear of central corridor
    const z = 18 - i * 2.4;
    sp.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.68, z);
    const sc = 22 + rng() * 26;
    sp.scale.set(sc * 1.45, sc, 1);
    mat.rotation = rng() * Math.PI * 2;
    scene.add(sp);
    nebSprites.push({ sp, baseRot: mat.rotation, spin: (rng() - 0.5) * 0.015 });
  }

  // Hero Banded Gas Giant Exoplanet + Tilted Translucent Rings
  const pCanvas = document.createElement('canvas'); pCanvas.width = 512; pCanvas.height = 256;
  const pctx = pCanvas.getContext('2d');
  const pg = pctx.createLinearGradient(0, 0, 0, 256);
  pg.addColorStop(0.0, '#1e1b4b'); pg.addColorStop(0.22, '#2563eb'); pg.addColorStop(0.38, '#06b6d4');
  pg.addColorStop(0.48, '#f0abfc'); pg.addColorStop(0.62, '#6366f1'); pg.addColorStop(0.80, '#1e3a8a'); pg.addColorStop(1.0, '#090d1f');
  pctx.fillStyle = pg; pctx.fillRect(0, 0, 512, 256);
  // Subtle storm bands
  for (let b = 0; b < 24; b++) {
    pctx.fillStyle = `rgba(255,255,255,${0.03 + (b % 3) * 0.03})`;
    pctx.fillRect(0, b * 10.6, 512, 4);
  }
  const planetTex = new THREE.CanvasTexture(pCanvas); planetTex.colorSpace = THREE.SRGBColorSpace;

  const planetGroup = new THREE.Group();
  planetGroup.position.set(14, 3, -72);
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(11.5, 48, 32),
    new THREE.MeshStandardMaterial({ map: planetTex, roughness: 0.55, metalness: 0.08 })
  );
  planetGroup.add(planet);

  const ringGeo = new THREE.RingGeometry(14.5, 25.5, 96);
  const rCanvas = document.createElement('canvas'); rCanvas.width = 256; rCanvas.height = 32;
  const rctx = rCanvas.getContext('2d');
  const rg = rctx.createLinearGradient(0, 0, 256, 0);
  rg.addColorStop(0.0, 'rgba(125,211,252,0)');
  rg.addColorStop(0.22, 'rgba(192,132,252,0.8)');
  rg.addColorStop(0.55, 'rgba(56,189,248,0.9)');
  rg.addColorStop(0.82, 'rgba(244,114,182,0.55)');
  rg.addColorStop(1.0, 'rgba(56,189,248,0)');
  rctx.fillStyle = rg; rctx.fillRect(0, 0, 256, 32);
  const rPos = ringGeo.attributes.position, rUv = ringGeo.attributes.uv;
  for (let i = 0; i < rPos.count; i++) {
    rUv.setXY(i, (Math.hypot(rPos.getX(i), rPos.getY(i)) - 14.5) / 11.0, 0.5);
  }
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(rCanvas), side: THREE.DoubleSide, transparent: true, opacity: 0.88,
  }));
  ring.rotation.x = Math.PI * 0.40; ring.rotation.y = 0.25;
  planetGroup.add(ring);
  scene.add(planetGroup);

  const keyLight = new THREE.DirectionalLight(0xffe0b2, 2.8); keyLight.position.set(-45, 28, 25); scene.add(keyLight);
  scene.add(new THREE.HemisphereLight(0x818cf8, 0x090514, 0.45));

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.24, 0.45, 0.88);
  const SHOTS = [
    [[ -8,  2, 26,   8,  2, -72, 48,  0.025], [  6, -3,  6,  10, 3, -76, 46, -0.022]],
    [[ 12,  7, 18,   4,  1, -72, 46, -0.020], [-10, -4, 14,  12, 4, -78, 52,  0.018]],
    [[  0, -5, 16,  14,  4, -74, 42,  0.018], [ -6,  7, 24,   8, 2, -72, 50, -0.020]],
    [[-10,  5,  8,  12,  3, -74, 52, -0.016], [ 10,  2, 24,   6, 1, -72, 44,  0.022]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'intimate_drift', ctx, null, 48);
    stars.material.uniforms.uTime.value = t;
    planet.rotation.y = t * 0.018; ring.rotation.z = t * 0.008;
    nebSprites.forEach((n) => { n.sp.material.rotation = n.baseRot + t * n.spin; });
    keyLight.color.setHex(0xffd6a5).lerp(new THREE.Color(0x67e8f9), Math.sin(norm * Math.PI) * 0.55);
    ctx.renderer.toneMappingExposure = 1.02;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 5. NEON TRANSIT — 3D Cyberpunk Harbor Skyline, Moving Traffic & Rain Streaks
// =========================================================================
function createNeonTransitWorld(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040712);
  scene.fog = new THREE.FogExp2(0x080d1d, 0.0072);
  const camera = new THREE.PerspectiveCamera(48, ctx.W / ctx.H, 0.2, 2000);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vD; void main() { float h = max(0.0, vD.y); gl_FragColor = vec4(mix(vec3(0.10, 0.06, 0.18), vec3(0.012, 0.02, 0.055), pow(h, 0.5)), 1.0); }`,
    })
  );
  scene.add(skyDome);

  const water = new Water(new THREE.PlaneGeometry(420, 420), {
    textureWidth: 512, textureHeight: 512, waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0, 0.2, -1),
    sunColor: 0x38bdf8, waterColor: 0x050c18, distortionScale: 2.0, fog: true,
  });
  water.rotation.x = -Math.PI / 2; scene.add(water);

  const { map: bMap, emissiveMap: bEmis } = makeBuildingTex(808);
  bMap.repeat.set(1, 2); bEmis.repeat.set(1, 2);
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
  const bMat = new THREE.MeshStandardMaterial({
    map: bMap, emissive: new THREE.Color(0xffffff), emissiveMap: bEmis, emissiveIntensity: 1.45,
    roughness: 0.35, metalness: 0.65,
  });
  const bCount = 380;
  const buildings = new THREE.InstancedMesh(bGeo, bMat, bCount);
  const stripGeo = new THREE.BoxGeometry(1.02, 0.04, 1.02);
  const strips = new THREE.InstancedMesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), bCount);

  const rng = makePrng(2077);
  const dummy = new THREE.Object3D(), sDummy = new THREE.Object3D();
  const neonCols = [new THREE.Color(0x22d3ee), new THREE.Color(0xf43f5e), new THREE.Color(0xf59e0b), new THREE.Color(0xa855f7)];

  for (let i = 0; i < bCount; i++) {
    const lane = i < 260 ? -52 - (i % 6) * 14 : (i < 320 ? -24 : 24);
    const bx = i < 260 ? ((rng() - 0.5) * 260) : (lane < 0 ? -48 - rng() * 55 : 48 + rng() * 55);
    const bz = i < 260 ? (lane - rng() * 75) : (-105 + rng() * 95);
    const w = 5.5 + rng() * 9.5, d = 5.5 + rng() * 9.5;
    const h = (14 + Math.pow(rng(), 1.3) * 62) * (Math.abs(bx) < 60 ? 1.25 : 0.9);
    dummy.position.set(bx, 0, bz); dummy.rotation.set(0, (rng() < 0.2 ? 0.35 : 0), 0);
    dummy.scale.set(w, h, d); dummy.updateMatrix();
    buildings.setMatrixAt(i, dummy.matrix);

    sDummy.position.set(bx, h + 0.25, bz); sDummy.rotation.copy(dummy.rotation);
    sDummy.scale.set(w * 0.85, 10, d * 0.85); sDummy.updateMatrix();
    strips.setMatrixAt(i, sDummy.matrix);
    strips.setColorAt(i, neonCols[i % neonCols.length]);
  }
  buildings.instanceMatrix.needsUpdate = true; strips.instanceMatrix.needsUpdate = true;
  if (strips.instanceColor) strips.instanceColor.needsUpdate = true;
  scene.add(buildings); scene.add(strips);

  // Bridge & Traffic
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(280, 1.2, 5.5), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.7 }));
  bridgeDeck.position.set(0, 7.5, -36); scene.add(bridgeDeck);
  for (let px = -100; px <= 100; px += 40) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.2, 22, 6.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }));
    pylon.position.set(px, 11, -36); scene.add(pylon);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 6.4), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    beacon.position.set(px, 22, -36); scene.add(beacon);
  }

  const carCount = 36;
  const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(3.8, 0.38, 0.7), new THREE.MeshBasicMaterial({ color: 0xffffff }), carCount);
  const carSeeds = [];
  for (let i = 0; i < carCount; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    carSeeds.push({ x0: (rng() - 0.5) * 260, spd: (10 + rng() * 12) * dir, z: -36 + dir * 1.4 });
    cars.setColorAt(i, new THREE.Color(dir > 0 ? 0xfde68a : 0xf43f5e));
  }
  cars.instanceColor.needsUpdate = true; scene.add(cars);

  // Diagonal 3D Falling Rain Streaks (LineSegments instead of blocky Points!)
  const rainCount = 1600;
  const rPos = new Float32Array(rainCount * 6);
  const rSeeds = [];
  for (let i = 0; i < rainCount; i++) {
    const x = (rng() - 0.5) * 85, y = rng() * 44, z = -55 + rng() * 82;
    rSeeds.push({ x, y0: y, z, spd: 26 + rng() * 14, len: 1.4 + rng() * 1.0 });
    rPos[i * 6] = x; rPos[i * 6 + 1] = y; rPos[i * 6 + 2] = z;
    rPos[i * 6 + 3] = x - 0.14; rPos[i * 6 + 4] = y - 1.5; rPos[i * 6 + 5] = z;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  scene.add(new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.20 })));

  scene.add(new THREE.HemisphereLight(0x38bdf8, 0x1e1b4b, 0.9));
  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.48, 0.55, 0.56);
  const SHOTS = [
    [[-18, 12.0, 28,   8, 18.0, -58, 48,  0.014], [ 16, 15.0, 14, -10, 20.0, -64, 44, -0.012]],
    [[  8,  5.5, 22, -12, 16.0, -52, 42, -0.012], [-12, 18.5, 20,  10, 14.0, -62, 52,  0.010]],
    [[ 22, 19.0,  6, -10, 13.0, -56, 50,  0.012], [-20,  9.5, 26,   8, 19.0, -58, 42, -0.010]],
    [[ -6, 11.0, 12,  14, 21.0, -60, 44, -0.010], [ 10,  7.0, 28,  -8, 15.0, -54, 48,  0.012]],
  ];

  const cDummy = new THREE.Object3D();
  const render = (t) => {
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx);
    water.material.uniforms.time.value = t * 0.65;
    for (let i = 0; i < carCount; i++) {
      const s = carSeeds[i];
      const cx = ((((s.x0 + t * s.spd) + 130) % 260) + 260) % 260 - 130;
      cDummy.position.set(cx, 8.45, s.z); cDummy.updateMatrix();
      cars.setMatrixAt(i, cDummy.matrix);
    }
    cars.instanceMatrix.needsUpdate = true;

    const arr = rainGeo.attributes.position.array;
    for (let i = 0; i < rainCount; i++) {
      const s = rSeeds[i];
      const y = 44 - ((t * s.spd + s.y0) % 44);
      arr[i * 6] = s.x; arr[i * 6 + 1] = y; arr[i * 6 + 2] = s.z;
      arr[i * 6 + 3] = s.x - 0.14; arr[i * 6 + 4] = y - s.len; arr[i * 6 + 5] = s.z;
    }
    rainGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.06;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 6. SNOW CABIN — Alpine Peaks, Frozen Reflective Lake & Warm Timber Cabin
// =========================================================================
function createSnowCabinWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.2, 2400);
  scene.fog = new THREE.FogExp2(0x16243d, 0.0068);

  const sky = new Sky(); sky.scale.setScalar(2000); sky.renderOrder = -10; scene.add(sky);
  const stars = makeStarDome(2400, 860); scene.add(stars);

  function alpineHeight(x, z) {
    const distLake = Math.hypot((x - 4) * 0.88, z + 24);
    const bank = smoothstep(15.0, 34.0, distLake);
    const farPeak = smoothstep(42.0, 92.0, distLake);
    const cabinFlat = 1.0 - smoothstep(5.0, 12.0, Math.hypot(x + 15, z + 21));
    const hill = (fbm2(x * 0.03 + 1.2, z * 0.03 - 0.8, 3) * 0.5 + 0.5) * 4.5 * bank;
    const ridge = ridge2(x * 0.015 + 2.1, z * 0.015 + 4.3, 4) * 28.0 * farPeak;
    const ground = -1.6 + bank * 2.2 + hill + ridge;
    return THREE.MathUtils.lerp(ground, 1.35, cabinFlat);
  }

  const terrainGeo = new THREE.PlaneGeometry(250, 250, 160, 160); terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position, tCol = new Float32Array(tPos.count * 3);
  const cSnow = new THREE.Color(0xcbdcf0), cSlate = new THREE.Color(0x0f172a), tmp = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i) - 45, y = alpineHeight(x, z);
    tPos.setZ(i, z); tPos.setY(i, y);
    const rockPatch = smoothstep(0.18, 0.55, Math.abs(fbm2(x * 0.08, z * 0.08, 2)));
    const ridgeSnow = smoothstep(0.55, 0.88, fbm2(x * 0.035 + 5, z * 0.035, 3) * 0.5 + 0.5);
    tmp.copy(cSnow).lerp(cSlate, smoothstep(1.8, 12.0, y) * 0.58 + rockPatch * 0.42 - ridgeSnow * 0.25);
    tCol[i * 3] = Math.max(0.05, tmp.r); tCol[i * 3 + 1] = Math.max(0.08, tmp.g); tCol[i * 3 + 2] = Math.max(0.14, tmp.b);
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  terrainGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
    vertexColors: true, normalMap: makeSandNormalTex(), normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.88,
  })));

  const water = new Water(new THREE.PlaneGeometry(96, 96), {
    textureWidth: 512, textureHeight: 512, waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0, 0.2, -1),
    sunColor: 0xbae6fd, waterColor: 0x0a1c2e, distortionScale: 0.9, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(4, 0.0, -24); scene.add(water);

  // Detailed Cozy 3D Timber Cabin on Peninsula (-15, 1.35, -21) facing lake
  const cabin = new THREE.Group();
  cabin.position.set(-15, 1.35, -21); cabin.rotation.y = 0.55;
  const logMat = new THREE.MeshStandardMaterial({ color: 0x4e2d1a, roughness: 0.9 });
  const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
  const glowWinMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const baseBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.0, 4.4), logMat);
  baseBody.position.y = 1.5; cabin.add(baseBody);
  // Gable attic wall
  const gable = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.3, 4), logMat);
  gable.rotation.y = Math.PI / 4; gable.scale.set(1.25, 1.0, 0.96); gable.position.y = 3.85; cabin.add(gable);

  for (const side of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.36, 5.4), snowRoofMat);
    roof.position.set(side * 1.5, 3.8, 0); roof.rotation.z = -side * 0.68; cabin.add(roof);
  }
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.5, 0.75), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }));
  chimney.position.set(-1.3, 4.4, -0.8); cabin.add(chimney);

  const wPos = [
    [1.3, 1.5, 2.22, 0, 1.2, 1.1], [-1.3, 1.5, 2.22, 0, 1.1, 1.1],
    [2.82, 1.5, 0, Math.PI / 2, 1.4, 1.1], [0, 3.3, 2.22, 0, 0.95, 0.85],
  ];
  for (const [wx, wy, wz, ry, ww, wh] of wPos) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.18, wh + 0.18, 0.08), logMat);
    frame.position.set(wx, wy, wz); frame.rotation.y = ry; cabin.add(frame);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), glowWinMat);
    pane.position.set(wx + (ry ? 0.05 : 0), wy, wz + (ry ? 0 : 0.05)); pane.rotation.y = ry; cabin.add(pane);
  }

  const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 6.8), logMat);
  pier.position.set(4.6, -0.85, 5.4); cabin.add(pier);
  const cabinGlow = new THREE.PointLight(0xff9e3d, 55, 34, 1.3);
  cabinGlow.position.set(2.5, 2.5, 2.8); cabin.add(cabinGlow);
  scene.add(cabin);

  const smokeTex = makeRadialTex([[0, 'rgba(226,232,240,0.45)'], [1, 'rgba(226,232,240,0)']], 64);
  const smokes = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.35, depthWrite: false }));
    scene.add(sp); smokes.push({ sp, phase: i / 16 });
  }

  // Snow-Dusted Pine Trees strictly OUTSIDE lake + camera viewing corridor!
  const rng = makePrng(1225);
  const treeCount = 1300;
  const pTrunk = new THREE.CylinderGeometry(0.11, 0.20, 1.0, 7); pTrunk.translate(0, 0.5, 0);
  const pCone1 = new THREE.ConeGeometry(1.35, 2.8, 10); pCone1.translate(0, 1.85, 0);
  const pCone2 = new THREE.ConeGeometry(0.96, 2.3, 10); pCone2.translate(0, 3.35, 0);
  const pSnowTop = new THREE.ConeGeometry(0.65, 1.4, 10); pSnowTop.translate(0, 4.10, 0);

  const mTr = new THREE.InstancedMesh(pTrunk, logMat, treeCount);
  const mC1 = new THREE.InstancedMesh(pCone1, new THREE.MeshStandardMaterial({ color: 0x16302b, roughness: 0.9 }), treeCount);
  const mC2 = new THREE.InstancedMesh(pCone2, new THREE.MeshStandardMaterial({ color: 0x1e3f37, roughness: 0.9 }), treeCount);
  const mSn = new THREE.InstancedMesh(pSnowTop, snowRoofMat, treeCount);
  const dummy = new THREE.Object3D();
  let tp = 0, tries = 0;
  while (tp < treeCount && tries < 24000) {
    tries++;
    const x = (rng() - 0.5) * 210, z = -140 + rng() * 185;
    if (Math.hypot(x + 15, z + 21) < 10.0) continue; // Keep cabin clear
    if (z > -18 && Math.abs(x) < 22) continue;        // Keep camera corridor clear of trees!
    const h = alpineHeight(x, z);
    if (h < 0.45 || h > 6.5) continue;
    const s = 0.7 + rng() * 0.85;
    dummy.position.set(x, h - 0.1, z); dummy.rotation.set(0, rng() * 6.28, 0);
    dummy.scale.set(s, s * (0.9 + rng() * 0.3), s); dummy.updateMatrix();
    mTr.setMatrixAt(tp, dummy.matrix); mC1.setMatrixAt(tp, dummy.matrix);
    mC2.setMatrixAt(tp, dummy.matrix); mSn.setMatrixAt(tp, dummy.matrix);
    tp++;
  }
  [mTr, mC1, mC2, mSn].forEach((m) => { m.count = tp; m.instanceMatrix.needsUpdate = true; scene.add(m); });

  const sCount = 3400;
  const sPos = new Float32Array(sCount * 3);
  for (let i = 0; i < sCount; i++) { sPos[i * 3] = (rng() - 0.5) * 90; sPos[i * 3 + 1] = rng() * 38; sPos[i * 3 + 2] = -60 + rng() * 85; }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({
    size: 0.38, map: makeRadialTex([[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']], 32),
    transparent: true, opacity: 0.82, depthWrite: false,
  })));

  scene.add(new THREE.HemisphereLight(0x6488c4, 0x162033, 0.78));
  const moonBounce = new THREE.DirectionalLight(0x7aa2e3, 0.42);
  moonBounce.position.set(22, 28, 45);
  scene.add(moonBounce);
  const sunLight = new THREE.DirectionalLight(0xcbe5ff, 1.35); scene.add(sunLight);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.32, 0.45, 0.80);
  const sunVec = new THREE.Vector3();
  const SHOTS = [
    [[ 10,  2.6,  -2, -13, 3.8, -22, 46,  0.006], [  2,  3.6,  -6, -15, 4.2, -23, 42, -0.006]],
    [[ -2,  2.8,   0, -14, 4.0, -24, 44, -0.008], [ 14,  4.2,  -6, -12, 3.6, -24, 48,  0.008]],
    [[  6,  4.8,   2, -12, 3.5, -24, 48,  0.008], [ -4,  2.4,  -6, -15, 4.0, -22, 40, -0.006]],
    [[ 15,  3.0,  -4, -13, 3.8, -23, 42, -0.006], [  0,  3.8,   2, -11, 3.6, -26, 46,  0.008]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'reverse_arc', ctx, alpineHeight);
    const elev = THREE.MathUtils.lerp(2.2, -1.45, smoothstep(0.05, 0.78, norm));
    sunVec.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(165));
    sky.position.copy(camera.position); stars.position.copy(camera.position);
    const skyU = sky.material.uniforms;
    skyU.turbidity.value = 1.8; skyU.rayleigh.value = THREE.MathUtils.lerp(1.1, 0.35, norm);
    skyU.mieCoefficient.value = 0.0005;
    skyU.sunPosition.value.copy(sunVec);
    const nightMix = smoothstep(0.12, 0.65, norm);
    stars.material.uniforms.uOpacity.value = nightMix * 0.90; stars.material.uniforms.uTime.value = t;
    scene.fog.color.setHex(0x1b2740).lerp(new THREE.Color(0x070f20), nightMix);
    water.material.uniforms.time.value = t * 0.28;
    water.material.uniforms.sunDirection.value.copy(sunVec).normalize();
    sunLight.position.copy(sunVec).multiplyScalar(120);

    smokes.forEach((s) => {
      const p = (t * 0.16 + s.phase) % 1;
      s.sp.position.set(-16.0 + p * 3.5 + Math.sin(t + s.phase * 6) * 0.35, 6.7 + p * 9.5, -21.5 - p * 1.2);
      const sc = 0.8 + p * 3.2; s.sp.scale.set(sc, sc, 1); s.sp.material.opacity = Math.sin(p * Math.PI) * 0.42;
    });
    const arr = sGeo.attributes.position.array;
    for (let i = 0; i < sCount; i++) {
      arr[i * 3 + 1] = 38 - ((t * (1.8 + (i % 5) * 0.35) + i * 0.9) % 38);
      arr[i * 3] += Math.sin(t * 0.8 + i) * 0.008;
    }
    sGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.80, 0.94, norm);
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 7. DEEP CAUSTICS — Underwater Reef, Tapered Kelp, Snells Surface & Rays
// =========================================================================
function createDeepCausticsWorld(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x021d2d);
  scene.fog = new THREE.FogExp2(0x03263a, 0.0155);
  const camera = new THREE.PerspectiveCamera(50, ctx.W / ctx.H, 0.2, 600);

  function seabedY(x, z) {
    return -11.0 + fbm2(x * 0.035 + 1.5, z * 0.035 - 2.2, 3) * 6.5 + Math.sin(x * 0.15) * 0.7;
  }

  const floorGeo = new THREE.PlaneGeometry(240, 240, 140, 140); floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i), z = fPos.getZ(i) - 45;
    fPos.setZ(i, z); fPos.setY(i, seabedY(x, z));
  }
  floorGeo.computeVertexNormals();

  const causticUniforms = { uTime: { value: 0 }, uDepthMix: { value: 0 } };
  const floorMat = new THREE.ShaderMaterial({
    uniforms: causticUniforms,
    vertexShader: `
      varying vec3 vWorldPos; varying vec3 vNormalW;
      void main() {
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vNormalW = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform float uDepthMix; varying vec3 vWorldPos; varying vec3 vNormalW;
      vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))))*43758.5453); }
      float voronoi(vec2 x, float t){
        vec2 n=floor(x), f=fract(x); float md=8.0;
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
          vec2 g=vec2(float(i),float(j));
          vec2 o=0.5+0.45*sin(t+6.2831*hash2(n+g));
          vec2 r=g+o-f; md=min(md, dot(r,r));
        }
        return sqrt(md);
      }
      void main() {
        vec2 uv = vWorldPos.xz * 0.14;
        float c1 = pow(voronoi(uv, uTime * 0.65), 3.2);
        float c2 = pow(voronoi(uv * 1.45 + 3.1, -uTime * 0.52), 3.0);
        float caustic = clamp((c1 + c2) * 1.35, 0.0, 1.8) * max(0.2, vNormalW.y);
        vec3 sand = mix(vec3(0.08, 0.24, 0.30), vec3(0.14, 0.36, 0.42), clamp((vWorldPos.y + 14.0) / 10.0, 0.0, 1.0));
        vec3 light = mix(vec3(0.28, 0.92, 1.0), vec3(0.16, 0.52, 0.85), uDepthMix);
        vec3 col = sand + light * caustic * (0.95 - uDepthMix * 0.45);
        float dist = length(vWorldPos - cameraPosition);
        float fog = 1.0 - exp(-pow(dist * 0.0155, 2.0));
        vec3 fogCol = mix(vec3(0.015, 0.16, 0.25), vec3(0.008, 0.06, 0.14), uDepthMix);
        gl_FragColor = vec4(mix(col, fogCol, fog), 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(floorGeo, floorMat));

  // Organic Snell's-Window Overhead Shimmering Ocean Surface (no grid polka dots!)
  const surfMat = new THREE.ShaderMaterial({
    uniforms: causticUniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uDepthMix; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main() {
        vec2 p = vW.xz * 0.11;
        float w = n2(p + vec2(uTime*0.35, -uTime*0.25)) * 0.6 + n2(p*2.3 - uTime*0.45) * 0.4;
        float dist = length(vW.xz - vec2(0.0, -25.0));
        float snell = exp(-dist * 0.016);
        vec3 deep = mix(vec3(0.02, 0.22, 0.34), vec3(0.01, 0.10, 0.20), uDepthMix);
        vec3 bright = mix(vec3(0.32, 0.90, 1.0), vec3(0.14, 0.45, 0.72), uDepthMix);
        vec3 col = mix(deep, bright, smoothstep(0.45, 0.85, w) * snell);
        float alpha = smoothstep(140.0, 18.0, length(vW - cameraPosition)) * 0.78;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), surfMat);
  surf.rotation.x = -Math.PI / 2; surf.position.set(0, 16, -45); scene.add(surf);

  const rays = [];
  for (let i = 0; i < 16; i++) {
    const ray = createSunbeamMesh(0x38bdf8);
    ray.position.set(-34 + i * 4.8, 3, -20 - (i % 4) * 18);
    ray.rotation.z = -0.26; ray.rotation.y = (i % 3 - 1) * 0.3;
    ray.material.uniforms.uPhase.value = i * 1.2;
    scene.add(ray); rays.push(ray);
  }

  // Tapered Natural Leaf Kelp Fronds (narrowed progressively toward the tip + ruffled edges!)
  const rng = makePrng(3030);
  const kelpGeo = new THREE.PlaneGeometry(0.55, 7.2, 2, 10); kelpGeo.translate(0, 3.6, 0);
  const kPos = kelpGeo.attributes.position;
  for (let i = 0; i < kPos.count; i++) {
    const yNorm = kPos.getY(i) / 7.2;
    const taper = Math.sin(yNorm * Math.PI * 0.88 + 0.12) * (1.0 - yNorm * 0.65);
    kPos.setX(i, kPos.getX(i) * taper + Math.sin(yNorm * 14.0) * 0.08 * (1 - yNorm));
  }
  kelpGeo.computeVertexNormals();
  const kelpMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime; varying float vY;
      void main() {
        vec3 p = position; vY = p.y / 7.2;
        float bend = pow(max(0.0, vY), 1.45);
        p.x += sin(uTime * 1.3 + instanceMatrix[3][0] * 0.3 + p.y * 0.55) * 0.72 * bend;
        p.z += cos(uTime * 1.0 + instanceMatrix[3][2] * 0.25 + p.y * 0.4) * 0.45 * bend;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `varying float vY; void main() { vec3 c = mix(vec3(0.03, 0.16, 0.14), vec3(0.11, 0.44, 0.32), vY); gl_FragColor = vec4(c, 1.0); }`,
  });
  const kelpCount = 340;
  const kelps = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < kelpCount; i++) {
    const x = (rng() - 0.5) * 120, z = -95 + rng() * 110;
    dummy.position.set(x, seabedY(x, z) - 0.2, z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    const s = 0.7 + rng() * 1.3; dummy.scale.set(s, s, s); dummy.updateMatrix();
    kelps.setMatrixAt(i, dummy.matrix);
  }
  kelps.instanceMatrix.needsUpdate = true; scene.add(kelps);

  // Branching Staghorn Coral Spires & Smooth Reef Boulders (no glossy low-poly blue balls)
  const reefRockGeo = new THREE.DodecahedronGeometry(1.0, 2);
  const reefs = new THREE.InstancedMesh(reefRockGeo, new THREE.MeshStandardMaterial({ color: 0x0f3b4a, roughness: 0.92 }), 110);
  const coralSpireGeo = new THREE.CylinderGeometry(0.08, 0.28, 2.2, 6); coralSpireGeo.translate(0, 1.1, 0);
  const corals = new THREE.InstancedMesh(coralSpireGeo, new THREE.MeshStandardMaterial({ roughness: 0.75, emissive: 0x164e63, emissiveIntensity: 0.3 }), 220);
  const coralCols = [new THREE.Color(0xf472b6), new THREE.Color(0xfb7185), new THREE.Color(0x2dd4bf), new THREE.Color(0xc084fc)];

  for (let i = 0; i < 110; i++) {
    const x = (rng() - 0.5) * 105, z = -85 + rng() * 100, s = 0.9 + rng() * 2.4;
    dummy.position.set(x, seabedY(x, z) + s * 0.2, z);
    dummy.rotation.set(rng() * 0.3, rng() * 6.28, rng() * 0.3);
    dummy.scale.set(s * 1.4, s * 0.75, s * 1.1); dummy.updateMatrix();
    reefs.setMatrixAt(i, dummy.matrix);
  }
  reefs.instanceMatrix.needsUpdate = true; scene.add(reefs);

  for (let i = 0; i < 220; i++) {
    const x = (rng() - 0.5) * 95, z = -80 + rng() * 95, s = 0.6 + rng() * 1.2;
    dummy.position.set(x, seabedY(x, z) - 0.1, z);
    dummy.rotation.set((rng() - 0.5) * 0.5, rng() * 6.28, (rng() - 0.5) * 0.5);
    dummy.scale.set(s, s * (0.8 + rng() * 0.9), s); dummy.updateMatrix();
    corals.setMatrixAt(i, dummy.matrix);
    corals.setColorAt(i, coralCols[i % coralCols.length]);
  }
  corals.instanceMatrix.needsUpdate = true; corals.instanceColor.needsUpdate = true; scene.add(corals);

  // Sleek Tapered 3D Schooling Fish oriented cleanly along velocity tangent
  const fishGeo = new THREE.ConeGeometry(0.11, 0.65, 5); fishGeo.rotateX(Math.PI / 2); fishGeo.scale(0.6, 1.0, 1.0);
  const fishCount = 160;
  const fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.35 }), fishCount);
  const fSeeds = [];
  for (let i = 0; i < fishCount; i++) fSeeds.push({ r: 10 + (i % 14) * 1.4, ph: (i / fishCount) * 6.28 + rng() * 0.5, y: -2 + (rng() - 0.5) * 7, spd: 0.14 + rng() * 0.12 });
  scene.add(fish);

  const pCount = 500;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) { pPos[i * 3] = (rng() - 0.5) * 85; pPos[i * 3 + 1] = -8 + rng() * 22; pPos[i * 3 + 2] = -75 + rng() * 90; }
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  scene.add(new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.38, map: makeRadialTex([[0, 'rgba(103,232,249,1)'], [1, 'rgba(56,189,248,0)']], 48),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.70,
  })));

  scene.add(new THREE.HemisphereLight(0x67e8f9, 0x082f49, 1.25));
  const sunD = new THREE.DirectionalLight(0x38bdf8, 1.4); sunD.position.set(10, 40, -10); scene.add(sunD);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.28, 0.45, 0.80);
  const SHOTS = [
    [[ -8, -1.5, 16,   4, -4.0, -35, 50,  0.012], [ 10,  2.5,  2,  -4, -3.5, -45, 46, -0.010]],
    [[ 14, -4.0, 12,  -6, -2.0, -40, 44, -0.012], [-10,  1.0, 14,   6, -5.0, -36, 52,  0.010]],
    [[  0,  4.0, 14,   0, -5.5, -38, 52,  0.008], [  6, -3.5, -2,  -2, -2.5, -48, 44, -0.010]],
    [[-12, -2.5,  4,   8, -3.5, -42, 46, -0.010], [ 12,  1.5, 18,  -4, -4.0, -34, 50,  0.012]],
  ];

  const fDummy = new THREE.Object3D();
  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'intimate_drift', ctx, seabedY, 50);
    const depthMix = smoothstep(0.25, 0.85, norm);
    causticUniforms.uTime.value = t; causticUniforms.uDepthMix.value = depthMix; kelpMat.uniforms.uTime.value = t;
    const fogHex = new THREE.Color(0x03263a).lerp(new THREE.Color(0x02101e), depthMix);
    scene.background.copy(fogHex); scene.fog.color.copy(fogHex);
    rays.forEach((r, i) => { r.material.uniforms.uOpacity.value = (0.17 + 0.05 * Math.sin(t * 0.3 + i)) * (1.0 - depthMix * 0.65); });
    for (let i = 0; i < fishCount; i++) {
      const f = fSeeds[i]; const ang = f.ph + t * f.spd;
      fDummy.position.set(Math.cos(ang) * f.r, f.y + Math.sin(t * 0.9 + i) * 0.4, -28 + Math.sin(ang) * f.r * 0.7);
      fDummy.rotation.set(0, Math.atan2(-Math.sin(ang), Math.cos(ang) * 0.7), 0); fDummy.updateMatrix();
      fish.setMatrixAt(i, fDummy.matrix);
    }
    fish.instanceMatrix.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.02;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 8. SAKURA LANTERN — Kyoto Pond, Torii Gate, Fluffy Sakura Canopies & Lanterns
// =========================================================================
function createSakuraLanternWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.2, 2200);
  scene.fog = new THREE.FogExp2(0x16142c, 0.0062);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 } }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD); float h = max(0.0, d.y);
          float night = smoothstep(0.15, 0.65, uProgress);
          vec3 top = mix(vec3(0.06, 0.07, 0.20), vec3(0.018, 0.025, 0.085), night);
          vec3 hor = mix(vec3(0.42, 0.22, 0.40), vec3(0.14, 0.12, 0.28), night);
          vec3 col = mix(hor, top, pow(h, 0.55));
          vec3 moonDir = normalize(vec3(0.18, 0.28, -0.94));
          float m = max(0.0, dot(d, moonDir));
          col += vec3(1.0, 0.94, 0.88) * smoothstep(0.9985, 0.9992, m) * 1.9;
          col += vec3(0.48, 0.42, 0.72) * pow(m, 26.0) * 0.42;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);
  const stars = makeStarDome(1800, 840, 1.5, 4.2); scene.add(stars);

  function pondBankHeight(x, z) {
    const distCenter = Math.hypot(x * 0.68, (z + 26) * 0.80);
    const bank = smoothstep(16.0, 32.0, distCenter);
    return -1.8 + bank * 5.2 + fbm2(x * 0.04, z * 0.04, 3) * 1.5 * bank;
  }
  const groundGeo = new THREE.PlaneGeometry(220, 220, 130, 130); groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 32;
    gPos.setZ(i, z); gPos.setY(i, pondBankHeight(x, z));
  }
  groundGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x1c2c24, roughness: 0.92 })));

  const water = new Water(new THREE.PlaneGeometry(220, 220), {
    textureWidth: 512, textureHeight: 512, waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.18, 0.28, -0.94),
    sunColor: 0xffd6a5, waterColor: 0x0a1024, distortionScale: 0.75, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -32); scene.add(water);

  // Vermilion Shrine Torii Gate standing serenely in the water
  const torii = new THREE.Group(); torii.position.set(0, 0, -28);
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc21e1e, roughness: 0.45 });
  const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  for (const sx of [-4.2, 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 9.5, 16), redMat); col.position.set(sx, 4.4, 0); torii.add(col);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 1.4, 16), darkCapMat); base.position.set(sx, 0.5, 0); torii.add(base);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.45, 0.42), redMat); nuki.position.set(0, 7.1, 0); torii.add(nuki);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.62, 0.78), redMat); kasagi.position.set(0, 8.9, 0); torii.add(kasagi);
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.30, 0.88), darkCapMat); topCap.position.set(0, 9.32, 0); torii.add(topCap);
  const gakuzuka = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.48), darkCapMat); gakuzuka.position.set(0, 8.0, 0); torii.add(gakuzuka);
  scene.add(torii);

  // Forked 3D Sakura Trees + Crisp Dotted Blossom Cluster Sprites (flowers instead of blurry fog blobs)
  const rng = makePrng(8810);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x2a1816, roughness: 0.92 });
  const blossomCanvas = document.createElement('canvas'); blossomCanvas.width = 128; blossomCanvas.height = 128;
  const bctx = blossomCanvas.getContext('2d');
  for (let i = 0; i < 65; i++) {
    const a = rng() * 6.28, d = Math.pow(rng(), 0.7) * 46;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.85, r = 3.5 + rng() * 5.5;
    bctx.fillStyle = i % 3 === 0 ? 'rgba(255,236,244,0.92)' : (i % 2 === 0 ? 'rgba(249,168,212,0.88)' : 'rgba(244,114,182,0.78)');
    bctx.beginPath(); bctx.arc(x, y, r, 0, Math.PI * 2); bctx.fill();
  }
  const blossomTex = new THREE.CanvasTexture(blossomCanvas);
  const treeCoords = [
    [-20, -14], [-24, -26], [-21, -38], [20, -14], [24, -26], [21, -38],
    [-15, -48], [15, -48], [-27, -18], [27, -18],
  ];
  for (const [tx, tz] of treeCoords) {
    const ty = pondBankHeight(tx, tz) - 0.2;
    const tg = new THREE.Group(); tg.position.set(tx, ty, tz);
    tg.rotation.y = Math.atan2(-tx, -24 - tz) + (rng() - 0.5) * 0.4;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 5.8, 8), barkMat);
    trunk.position.set(0, 2.6, 0); trunk.rotation.x = 0.28; tg.add(trunk);
    for (const bx of [-1.2, 1.1]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 3.8, 6), barkMat);
      br.position.set(bx, 5.2, 1.8); br.rotation.z = -bx * 0.35; br.rotation.x = 0.45; tg.add(br);
    }
    for (let c = 0; c < 14; c++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: blossomTex, transparent: true, opacity: 0.94, depthWrite: false,
      }));
      sp.position.set((rng() - 0.5) * 6.5, 4.9 + rng() * 3.2, 0.8 + rng() * 4.5);
      const sc = 3.2 + rng() * 2.0;
      sp.scale.set(sc * 1.2, sc * 0.9, 1);
      tg.add(sp);
    }
    scene.add(tg);
  }

  // Soft Textured Glow Lanterns (Cylinder paper body + Wooden cap) scattered gently, keeping center clear
  const lanGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.72, 10);
  const lanMat = new THREE.MeshBasicMaterial({ color: 0xffb85c });
  const wLanCount = 48, sLanCount = 34;
  const wLans = new THREE.InstancedMesh(lanGeo, lanMat, wLanCount);
  const sLans = new THREE.InstancedMesh(lanGeo, lanMat, sLanCount);
  const wSeeds = [], sSeeds = [];
  for (let i = 0; i < wLanCount; i++) {
    let lx = (rng() - 0.5) * 34;
    if (Math.abs(lx) < 5.5) lx += (lx >= 0 ? 5.5 : -5.5); // Frame left/right of Torii mirror!
    wSeeds.push({ x: lx, z: -6 - rng() * 38, ph: rng() * 6.28 });
  }
  for (let i = 0; i < sLanCount; i++) {
    sSeeds.push({ x: (rng() - 0.5) * 62, z: -18 - rng() * 55, y0: rng() * 32, spd: 0.32 + rng() * 0.42, ph: rng() * 6.28 });
  }
  scene.add(wLans); scene.add(sLans);

  // Rounded Pink Sakura Petals (with oval petal texture instead of squares!)
  const pCount = 1600;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) { pPos[i * 3] = (rng() - 0.5) * 60; pPos[i * 3 + 1] = rng() * 22; pPos[i * 3 + 2] = -48 + rng() * 65; }
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  scene.add(new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.42, map: makePetalTex(64), transparent: true, opacity: 0.88, depthWrite: false,
  })));

  scene.add(new THREE.HemisphereLight(0xd8b4fe, 0x26213e, 1.25));
  const moonDirLight = new THREE.DirectionalLight(0xe2d4ff, 1.35);
  moonDirLight.position.set(18, 28, -94); scene.add(moonDirLight);
  const lanternAmb = new THREE.PointLight(0xffa94d, 48, 60, 1.3);
  lanternAmb.position.set(0, 4.0, -24); scene.add(lanternAmb);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.32, 0.48, 0.78);
  const SHOTS = [
    [[ -6,  3.4, 12,   0, 3.8, -28, 46,  0.008], [  8,  5.0,  6,  -1, 4.2, -28, 42, -0.008]],
    [[ 10,  4.8, 10,   0, 3.5, -28, 44, -0.010], [-10,  2.8,  8,   1, 4.5, -28, 48,  0.010]],
    [[  0,  7.5, 14,   0, 3.2, -28, 50,  0.006], [  6,  2.6,  2,  -1, 4.8, -28, 40, -0.008]],
    [[-11,  3.8,  2,   1, 4.2, -28, 44, -0.008], [ 11,  6.2, 12,   0, 3.6, -28, 48,  0.008]],
  ];

  const dummy = new THREE.Object3D();
  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, pondBankHeight);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position); stars.position.copy(camera.position);
    stars.material.uniforms.uOpacity.value = 0.45 + 0.50 * smoothstep(0.1, 0.65, norm);
    stars.material.uniforms.uTime.value = t;
    water.material.uniforms.time.value = t * 0.25;

    for (let i = 0; i < wLanCount; i++) {
      const s = wSeeds[i];
      dummy.position.set(s.x + Math.sin(t * 0.08 + s.ph) * 1.2, 0.34 + Math.sin(t * 1.2 + s.ph) * 0.05, s.z);
      dummy.rotation.set(0, s.ph + t * 0.05, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      wLans.setMatrixAt(i, dummy.matrix);
    }
    wLans.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < sLanCount; i++) {
      const s = sSeeds[i];
      dummy.position.set(s.x + Math.sin(t * 0.2 + s.ph) * 1.8, 4.0 + ((s.y0 + t * s.spd) % 32), s.z);
      dummy.rotation.set(0, s.ph + t * 0.08, 0); dummy.scale.set(1.1, 1.4, 1.1); dummy.updateMatrix();
      sLans.setMatrixAt(i, dummy.matrix);
    }
    sLans.instanceMatrix.needsUpdate = true;

    const pArr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) { pArr[i * 3 + 1] = 22 - ((t * 0.85 + i * 0.5) % 21.8); pArr[i * 3] += Math.sin(t * 0.7 + i) * 0.012; }
    pGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.04;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

function createBambooMistWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.2, 1600);
  scene.fog = new THREE.FogExp2(0x10221c, 0.0155);
  const rand = makePrng(7101);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 28, 20),
    new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 } }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD); float h = max(0.0, d.y);
          float dusk = smoothstep(0.25, 0.85, uProgress);
          vec3 top = mix(vec3(0.07, 0.22, 0.17), vec3(0.02, 0.06, 0.07), dusk);
          vec3 hor = mix(vec3(0.45, 0.62, 0.42), vec3(0.10, 0.20, 0.18), dusk);
          vec3 col = mix(hor, top, pow(h, 0.55));
          vec3 sunDir = normalize(vec3(0.25, 0.38, -0.89));
          float s = max(0.0, dot(d, sunDir));
          col += mix(vec3(1.0, 0.92, 0.65), vec3(0.45, 0.72, 0.62), dusk) * pow(s, 14.0) * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  function forestHeight(x, z) {
    const pathMask = smoothstep(2.4, 7.5, Math.abs(x - Math.sin(z * 0.08) * 3.5));
    return fbm2(x * 0.035, z * 0.035, 3) * 2.4 * pathMask;
  }
  const groundGeo = new THREE.PlaneGeometry(180, 180, 110, 110); groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 28;
    gPos.setZ(i, z); gPos.setY(i, forestHeight(x, z));
  }
  groundGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x1a3022, roughness: 0.94 })));

  // Stepping stones along winding path
  const stoneGeo = new THREE.CylinderGeometry(0.65, 0.72, 0.18, 12);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b5550, roughness: 0.9 });
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, 36);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    const z = 14 - i * 2.1;
    const x = Math.sin(z * 0.08) * 3.5 + (rand() - 0.5) * 0.45;
    dummy.position.set(x, forestHeight(x, z) + 0.07, z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(0.9 + rand() * 0.4, 1, 0.75 + rand() * 0.35);
    dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
  }
  stones.instanceMatrix.needsUpdate = true;
  scene.add(stones);

  // Segmented Bamboo Stalks (Instanced)
  const stalkCount = 340;
  const stalkGeo = new THREE.CylinderGeometry(0.11, 0.16, 18, 8, 6);
  stalkGeo.translate(0, 9, 0);
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x3b7a48, roughness: 0.58 });
  const stalks = new THREE.InstancedMesh(stalkGeo, stalkMat, stalkCount);
  const stalkSeeds = [];
  for (let i = 0; i < stalkCount; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const z = 20 - rand() * 100;
    const pathX = Math.sin(z * 0.08) * 3.5;
    const x = pathX + side * (3.2 + Math.pow(rand(), 0.7) * 36);
    const y = forestHeight(x, z) - 0.2;
    const sc = 0.75 + rand() * 0.75;
    stalkSeeds.push({ x, y, z, sc, ph: rand() * 6.28, lean: (rand() - 0.5) * 0.08 });
  }
  scene.add(stalks);

  // Canopy leaf clusters
  const leafGeo = new THREE.DodecahedronGeometry(1.6, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d683b, roughness: 0.85, transparent: true, opacity: 0.88 });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, 160);
  for (let i = 0; i < 160; i++) {
    const s = stalkSeeds[i % stalkCount];
    dummy.position.set(s.x + (rand() - 0.5) * 2.2, s.y + 11 + rand() * 5, s.z + (rand() - 0.5) * 2.2);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(1.3 + rand(), 0.55, 1.3 + rand());
    dummy.updateMatrix(); leaves.setMatrixAt(i, dummy.matrix);
  }
  leaves.instanceMatrix.needsUpdate = true;
  scene.add(leaves);

  // Stone Lanterns (Toro) along path
  const lanPostGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.3, 6);
  const lanGlowGeo = new THREE.BoxGeometry(0.32, 0.34, 0.32);
  const lanCapGeo = new THREE.ConeGeometry(0.46, 0.32, 6);
  const stoneLanMat = new THREE.MeshStandardMaterial({ color: 0x474f4a, roughness: 0.9 });
  const glowLanMat = new THREE.MeshBasicMaterial({ color: 0xffc864 });
  for (let i = 0; i < 7; i++) {
    const z = 4 - i * 9;
    const x = Math.sin(z * 0.08) * 3.5 + (i % 2 === 0 ? 2.4 : -2.4);
    const y = forestHeight(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const p = new THREE.Mesh(lanPostGeo, stoneLanMat); p.position.y = 0.65;
    const b = new THREE.Mesh(lanGlowGeo, glowLanMat); b.position.y = 1.45;
    const c = new THREE.Mesh(lanCapGeo, stoneLanMat); c.position.y = 1.78;
    const pl = new THREE.PointLight(0xffb347, 8, 16, 1.5); pl.position.y = 1.5;
    g.add(p, b, c, pl); scene.add(g);
  }

  // Sunbeams
  for (let i = 0; i < 6; i++) {
    const beam = createSunbeamMesh(0xd8ffba);
    beam.position.set(-10 + i * 4.5, 14, -10 - i * 9);
    beam.rotation.z = -0.35 + (rand() - 0.5) * 0.1;
    beam.scale.set(2.2, 22, 2.2);
    scene.add(beam);
  }

  // Fireflies
  const fCount = 320;
  const fGeo = new THREE.BufferGeometry();
  const fPos = new Float32Array(fCount * 3);
  const fCol = new Float32Array(fCount * 3);
  for (let i = 0; i < fCount; i++) {
    fPos[i * 3] = (rand() - 0.5) * 44;
    fPos[i * 3 + 1] = 0.6 + rand() * 8;
    fPos[i * 3 + 2] = 14 - rand() * 75;
    fCol[i * 3] = 0.85; fCol[i * 3 + 1] = 1.0; fCol[i * 3 + 2] = 0.55;
  }
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute('color', new THREE.BufferAttribute(fCol, 3));
  const fMat = new THREE.PointsMaterial({
    size: 0.42, map: makeRadialTex([[0, 'rgba(255,255,200,1)'], [0.4, 'rgba(180,255,120,0.6)'], [1, 'rgba(0,0,0,0)']]),
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(fGeo, fMat));

  scene.add(new THREE.HemisphereLight(0xa7f3d0, 0x102016, 1.15));
  const dir = new THREE.DirectionalLight(0xfff1c9, 1.5); dir.position.set(14, 24, -40); scene.add(dir);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.28, 0.45, 0.82);
  const SHOTS = [
    [[ -2.2, 2.2, 12,  0, 3.4, -22, 46,  0.008], [  2.2, 2.8,  5,  0, 3.6, -24, 44, -0.008]],
    [[  3.0, 4.2,  8, -1, 3.0, -24, 45, -0.010], [ -2.6, 2.0,  2,  1, 3.8, -26, 48,  0.009]],
    [[  0.0, 5.8, 13,  0, 2.8, -24, 48,  0.006], [  2.4, 2.2, -2,  0, 4.0, -28, 42, -0.008]],
    [[ -2.8, 2.6,  0,  1, 3.6, -24, 44, -0.007], [  2.8, 4.8, 10,  0, 3.2, -22, 47,  0.007]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, forestHeight);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);

    for (let i = 0; i < stalkCount; i++) {
      const s = stalkSeeds[i];
      const sway = Math.sin(t * 0.9 + s.ph) * 0.028;
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(sway, 0, s.lean + sway * 0.7);
      dummy.scale.set(s.sc, s.sc, s.sc);
      dummy.updateMatrix(); stalks.setMatrixAt(i, dummy.matrix);
    }
    stalks.instanceMatrix.needsUpdate = true;

    const arr = fGeo.attributes.position.array;
    for (let i = 0; i < fCount; i++) {
      arr[i * 3 + 1] += Math.sin(t * 1.4 + i) * 0.006;
      arr[i * 3] += Math.cos(t * 0.8 + i) * 0.005;
    }
    fGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.02;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

function createBiolumShoreWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, ctx.W / ctx.H, 0.2, 2200);
  scene.fog = new THREE.FogExp2(0x040b18, 0.0055);
  const rand = makePrng(8204);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 } }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD); float h = max(0.0, d.y);
          vec3 top = vec3(0.01, 0.025, 0.07);
          vec3 hor = mix(vec3(0.04, 0.16, 0.24), vec3(0.02, 0.10, 0.18), uProgress);
          vec3 col = mix(hor, top, pow(h, 0.55));
          vec3 moonDir = normalize(vec3(-0.22, 0.30, -0.92));
          float m = max(0.0, dot(d, moonDir));
          col += vec3(0.82, 0.96, 1.0) * smoothstep(0.9986, 0.9993, m) * 2.0;
          col += vec3(0.15, 0.55, 0.72) * pow(m, 20.0) * 0.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);
  const stars = makeStarDome(2400, 860, 1.6, 4.8); scene.add(stars);

  function coveHeight(x, z) {
    const shore = smoothstep(-8, 18, Math.abs(x) - 10 + Math.sin(z * 0.04) * 5);
    const cliff = ridge2(x * 0.03, z * 0.03, 4) * 16 * shore;
    return -1.4 + cliff;
  }
  const terGeo = new THREE.PlaneGeometry(240, 240, 130, 130); terGeo.rotateX(-Math.PI / 2);
  const tPos = terGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i) - 40;
    tPos.setZ(i, z); tPos.setY(i, coveHeight(x, z));
  }
  terGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(terGeo, new THREE.MeshStandardMaterial({ color: 0x0c141d, roughness: 0.88 })));

  const water = new Water(new THREE.PlaneGeometry(260, 260), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(-0.22, 0.30, -0.92).normalize(),
    sunColor: 0x38bdf8, waterColor: 0x021322, distortionScale: 2.2, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -40);
  scene.add(water);

  // Bioluminescent plankton glow strip + floating particles
  const pCount = 700;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    pPos[i * 3] = side * (8 + rand() * 18) + (rand() - 0.5) * 4;
    pPos[i * 3 + 1] = 0.08 + rand() * 0.45;
    pPos[i * 3 + 2] = 16 - rand() * 110;
    pCol[i * 3] = 0.05; pCol[i * 3 + 1] = 0.85 + rand() * 0.15; pCol[i * 3 + 2] = 1.0;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.72, map: makeRadialTex([[0, 'rgba(180,255,255,1)'], [0.35, 'rgba(0,220,255,0.75)'], [1, 'rgba(0,0,0,0)']]),
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(pGeo, pMat));

  scene.add(new THREE.HemisphereLight(0x38bdf8, 0x050b16, 0.9));
  const moonLight = new THREE.DirectionalLight(0x93c5fd, 1.35); moonLight.position.set(-22, 30, -92); scene.add(moonLight);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.36, 0.55, 0.75);
  const SHOTS = [
    [[ -4, 3.2, 16,  0, 1.8, -32, 48,  0.008], [  4, 4.4,  8, -1, 2.0, -34, 45, -0.008]],
    [[  6, 5.2, 12,  0, 1.5, -30, 46, -0.010], [ -5, 2.6,  6,  1, 2.2, -32, 48,  0.010]],
    [[  0, 7.8, 18,  0, 1.4, -36, 50,  0.006], [  3, 2.2,  2,  0, 2.4, -38, 42, -0.008]],
    [[ -6, 3.6,  4,  1, 2.0, -30, 44, -0.008], [  6, 5.8, 14,  0, 1.8, -32, 48,  0.008]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, coveHeight);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position); stars.position.copy(camera.position);
    stars.material.uniforms.uTime.value = t;
    water.material.uniforms.time.value = t * 0.35;

    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      arr[i * 3 + 1] = 0.08 + Math.abs(Math.sin(t * 0.9 + i * 0.3)) * 0.35;
      arr[i * 3] += Math.sin(t * 0.6 + i) * 0.008;
    }
    pGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.05;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

function createAutumnTempleWorld(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.2, 2000);
  scene.fog = new THREE.FogExp2(0x281418, 0.0068);
  const rand = makePrng(9307);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 } }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD); float h = max(0.0, d.y);
          float dusk = smoothstep(0.18, 0.75, uProgress);
          vec3 top = mix(vec3(0.14, 0.07, 0.16), vec3(0.03, 0.02, 0.07), dusk);
          vec3 hor = mix(vec3(0.75, 0.34, 0.18), vec3(0.28, 0.12, 0.18), dusk);
          vec3 col = mix(hor, top, pow(h, 0.55));
          vec3 sunDir = normalize(vec3(0.12, 0.24, -0.96));
          float s = max(0.0, dot(d, sunDir));
          col += vec3(1.0, 0.75, 0.42) * pow(s, 18.0) * 0.6;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  function lakeBankHeight(x, z) {
    const dist = Math.hypot(x * 0.65, (z + 28) * 0.78);
    const bank = smoothstep(17, 34, dist);
    return -1.6 + bank * 5.6 + fbm2(x * 0.04, z * 0.04, 3) * 1.4 * bank;
  }
  const gGeo = new THREE.PlaneGeometry(220, 220, 120, 120); gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 32;
    gPos.setZ(i, z); gPos.setY(i, lakeBankHeight(x, z));
  }
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color: 0x2d1a14, roughness: 0.92 })));

  const water = new Water(new THREE.PlaneGeometry(240, 240), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.12, 0.24, -0.96).normalize(),
    sunColor: 0xff9a44, waterColor: 0x160a0c, distortionScale: 1.8, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -32);
  scene.add(water);

  // Floating Vermilion Torii Gate
  const torii = new THREE.Group(); torii.position.set(0, 0, -24);
  const vermMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.48 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.6 });
  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 7.6, 12), vermMat); pL.position.set(-2.9, 3.4, 0);
  const pR = pL.clone(); pR.position.x = 2.9;
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.38, 0.34), vermMat); nuki.position.set(0, 5.5, 0);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.48, 0.56), darkMat); kasagi.position.set(0, 7.2, 0);
  const shimaki = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.36, 0.44), vermMat); shimaki.position.set(0, 6.85, 0);
  torii.add(pL, pR, nuki, kasagi, shimaki);
  scene.add(torii);

  // Autumn Maple Trees around bank
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x38241c, roughness: 0.9 });
  const mapleColors = [0xd9480f, 0xe8590c, 0xf08c00, 0xc92a2a];
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + rand() * 0.15;
    const rad = 22 + rand() * 18;
    const x = Math.cos(ang) * rad * 1.25;
    const z = -28 + Math.sin(ang) * rad * 1.05;
    const y = lakeBankHeight(x, z);
    if (y < 0.2) continue;
    const grp = new THREE.Group(); grp.position.set(x, y, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 3.6, 7), trunkMat); tr.position.y = 1.8;
    const fol = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.2 + rand() * 1.1, 1),
      new THREE.MeshStandardMaterial({ color: mapleColors[i % mapleColors.length], roughness: 0.85 })
    );
    fol.position.y = 4.0; fol.scale.set(1.2, 0.72, 1.2);
    grp.add(tr, fol); scene.add(grp);
  }

  // Falling Maple Leaves
  const lCount = 460;
  const lGeo = new THREE.BufferGeometry();
  const lPos = new Float32Array(lCount * 3);
  for (let i = 0; i < lCount; i++) {
    lPos[i * 3] = (rand() - 0.5) * 60;
    lPos[i * 3 + 1] = 1 + rand() * 18;
    lPos[i * 3 + 2] = 12 - rand() * 68;
  }
  lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  const lMat = new THREE.PointsMaterial({
    size: 0.55, color: 0xff6b2b, map: makePetalTex(64), transparent: true, opacity: 0.9, depthWrite: false,
  });
  scene.add(new THREE.Points(lGeo, lMat));

  scene.add(new THREE.HemisphereLight(0xffb38a, 0x241214, 1.2));
  const sun = new THREE.DirectionalLight(0xff9e54, 1.55); sun.position.set(12, 24, -90); scene.add(sun);
  const toriiGlow = new THREE.PointLight(0xff922b, 28, 36, 1.4); toriiGlow.position.set(0, 3.8, -22); scene.add(toriiGlow);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.30, 0.45, 0.80);
  const SHOTS = [
    [[ -5, 3.2, 12,  0, 3.2, -24, 46,  0.008], [  6, 4.4,  6,  0, 3.5, -24, 43, -0.008]],
    [[  8, 4.6, 10,  0, 3.0, -24, 45, -0.010], [ -7, 2.8,  4,  0, 3.8, -24, 47,  0.009]],
    [[  0, 7.2, 14,  0, 2.8, -24, 49,  0.006], [  4, 2.4,  0,  0, 4.0, -24, 41, -0.008]],
    [[ -8, 3.6,  2,  0, 3.5, -24, 44, -0.007], [  8, 5.6, 11,  0, 3.2, -24, 47,  0.007]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, lakeBankHeight);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.25;

    const arr = lGeo.attributes.position.array;
    for (let i = 0; i < lCount; i++) {
      arr[i * 3 + 1] = 19 - ((t * 0.75 + i * 0.45) % 18.5);
      arr[i * 3] += Math.sin(t * 0.9 + i) * 0.014;
    }
    lGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.03;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// SHARED GRADIENT SKY DOME FOR WORLDS 16-21
// =========================================================================
function makeGradSkyDome(topA, horA, topB, horB, sunDirArr, sunColArr, sunPow = 18.0, sunGain = 0.55) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 } },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD); float h = max(0.0, d.y);
          float dusk = smoothstep(0.15, 0.80, uProgress);
          vec3 top = mix(vec3(${topA.join(',')}), vec3(${topB.join(',')}), dusk);
          vec3 hor = mix(vec3(${horA.join(',')}), vec3(${horB.join(',')}), dusk);
          vec3 col = mix(hor, top, pow(h, 0.55));
          vec3 sunDir = normalize(vec3(${sunDirArr.join(',')}));
          float s = max(0.0, dot(d, sunDir));
          col += vec3(${sunColArr.join(',')}) * pow(s, ${sunPow.toFixed(1)}) * ${sunGain.toFixed(2)};
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
}

// =========================================================================
// 16. GOLDEN LIGHTHOUSE COAST (CH-E v4)
// =========================================================================
function createGoldenLighthouseWorld(ctx) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1f1924, 0.0042);
  const camera = new THREE.PerspectiveCamera(45, ctx.W / ctx.H, 0.5, 2200);
  const rand = makePrng(1616);

  const skyDome = makeGradSkyDome(
    [0.10, 0.16, 0.30], [0.86, 0.48, 0.24],
    [0.02, 0.04, 0.11], [0.22, 0.14, 0.24],
    [-0.35, 0.18, -0.92], [1.0, 0.78, 0.42], 22.0, 0.75
  );
  scene.add(skyDome);

  const water = new Water(new THREE.PlaneGeometry(360, 360), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(-0.35, 0.18, -0.92).normalize(),
    sunColor: 0xffb266, waterColor: 0x0b1c2c, distortionScale: 2.6, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -40);
  scene.add(water);

  // Rocky headland cliff
  function cliffH(x, z) {
    const d = Math.hypot((x - 10) * 0.75, (z + 28) * 0.85);
    const island = (1 - smoothstep(6, 20, d)) * 6.8;
    return -1.8 + island + fbm2(x * 0.08, z * 0.08, 3) * 1.4;
  }
  const gGeo = new THREE.PlaneGeometry(110, 110, 72, 72); gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i) + 10, z = gPos.getZ(i) - 28;
    gPos.setX(i, x); gPos.setZ(i, z); gPos.setY(i, cliffH(x, z));
  }
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color: 0x2c2a30, roughness: 0.94 })));

  // Lighthouse tower
  const lh = new THREE.Group(); lh.position.set(10, cliffH(10, -28) - 0.3, -28);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1ece4, roughness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const rBot = 1.65 - i * 0.16, rTop = 1.65 - (i + 1) * 0.16;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 2.5, 16), i % 2 === 0 ? whiteMat : redMat);
    seg.position.y = 1.25 + i * 2.5; lh.add(seg);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.2, 0.45, 16), darkMat); gallery.position.y = 10.2;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); lamp.position.y = 11.1;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.3, 16), redMat); roof.position.y = 12.45;
  lh.add(gallery, lamp, roof);

  // Rotating volumetric light beams
  const beamGroup = new THREE.Group(); beamGroup.position.y = 11.1;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const bGeo = new THREE.ConeGeometry(7.5, 62, 20, 1, true); bGeo.translate(0, -31, 0); bGeo.rotateZ(Math.PI / 2);
  const beam1 = new THREE.Mesh(bGeo, beamMat);
  const beam2 = beam1.clone(); beam2.rotation.y = Math.PI;
  beamGroup.add(beam1, beam2);
  lh.add(beamGroup);
  scene.add(lh);

  // Golden sea spray / firefly dust
  const pCount = 260; const pGeo = new THREE.BufferGeometry(); const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (rand() - 0.5) * 65; pPos[i * 3 + 1] = 0.8 + rand() * 14; pPos[i * 3 + 2] = 10 - rand() * 65;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pTex = makeRadialTex([[0, 'rgba(255,230,175,0.9)'], [0.4, 'rgba(255,190,110,0.4)'], [1, 'rgba(0,0,0,0)']]);
  scene.add(new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.5, map: pTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

  scene.add(new THREE.HemisphereLight(0xffcf9e, 0x162234, 1.15));
  const sun = new THREE.DirectionalLight(0xffa95c, 1.6); sun.position.set(-35, 18, -90); scene.add(sun);
  const beaconLight = new THREE.PointLight(0xffe099, 45, 50, 1.4); beaconLight.position.set(10, cliffH(10, -28) + 11.1, -28); scene.add(beaconLight);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.34, 0.45, 0.82);
  const SHOTS = [
    [[ -12, 5.2, 12,  8, 7.5, -28, 45,  0.007], [  -4, 7.5,  6,  8, 8.5, -28, 42, -0.006]],
    [[  -6, 4.0, 14,  9, 8.0, -28, 47, -0.008], [ -16, 9.0,  2,  8, 7.2, -28, 44,  0.007]],
    [[ -18, 6.4,  8, 10, 8.8, -28, 44,  0.006], [  -2, 4.2, 10,  9, 7.4, -28, 46, -0.007]],
    [[  -8, 8.5, 14,  8, 7.8, -28, 46, -0.006], [ -14, 4.8,  8, 10, 8.2, -28, 43,  0.006]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, cliffH);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.42;
    beamGroup.rotation.y = t * 0.45;
    ctx.renderer.toneMappingExposure = 1.05;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 17. MISTY EMERALD RICE TERRACES (CH-E v5)
// =========================================================================
function createMistyTerracesWorld(ctx) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1d2e26, 0.0058);
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.5, 2200);
  const rand = makePrng(1717);

  const skyDome = makeGradSkyDome(
    [0.14, 0.34, 0.42], [0.95, 0.72, 0.44],
    [0.04, 0.10, 0.16], [0.34, 0.28, 0.24],
    [0.25, 0.22, -0.94], [1.0, 0.88, 0.56], 16.0, 0.7
  );
  scene.add(skyDome);

  // Stepped terraced valley height
  function terraceH(x, z) {
    const valley = Math.abs(x * 0.032) + Math.max(0, (-z - 8) * 0.014);
    const raw = (valley * 9.5) + fbm2(x * 0.035, z * 0.035, 3) * 3.2;
    const step = Math.floor(raw * 0.85) / 0.85 + smoothstep(0.72, 1.0, (raw * 0.85) % 1) / 0.85;
    return step - 1.2;
  }
  const gGeo = new THREE.PlaneGeometry(210, 210, 128, 128); gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  const cols = new Float32Array(gPos.count * 3);
  const c1 = new THREE.Color(0x2d6a3e), c2 = new THREE.Color(0x529b4a), c3 = new THREE.Color(0x1b4228);
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 36;
    const y = terraceH(x, z);
    gPos.setZ(i, z); gPos.setY(i, y);
    const k = Math.max(0, Math.min(1, (y + 1.5) / 14));
    const col = c3.clone().lerp(c1, smoothstep(0, 0.5, k)).lerp(c2, smoothstep(0.4, 1, k));
    cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.08 })));

  // Mirror water pool at valley bottom
  const water = new Water(new THREE.PlaneGeometry(180, 180), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.25, 0.22, -0.94).normalize(),
    sunColor: 0xffd58a, waterColor: 0x16382b, distortionScale: 0.9, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.1, -36);
  scene.add(water);

  // Palm / tropical ridge silhouettes
  const trMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.92 });
  const lfMat = new THREE.MeshStandardMaterial({ color: 0x265c32, roughness: 0.85 });
  for (let i = 0; i < 36; i++) {
    const x = (rand() - 0.5) * 95;
    const z = -12 - rand() * 72;
    if (Math.abs(x) < 10 && z > -42) continue;
    const y = terraceH(x, z);
    const grp = new THREE.Group(); grp.position.set(x, y, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 5.2, 6), trMat); tr.position.y = 2.6;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 + rand() * 0.8, 1), lfMat);
    crown.position.y = 5.4; crown.scale.set(1.3, 0.55, 1.3);
    grp.add(tr, crown); scene.add(grp);
  }

  // Soft morning mist sprites & golden pollen
  const mistTex = makeRadialTex([[0, 'rgba(235,248,238,0.22)'], [0.6, 'rgba(210,235,220,0.08)'], [1, 'rgba(0,0,0,0)']]);
  const mists = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false }));
    sp.position.set((rand() - 0.5) * 60, 2.5 + rand() * 6, -16 - rand() * 56);
    sp.scale.set(24 + rand() * 14, 8 + rand() * 4, 1);
    scene.add(sp); mists.push({ sp, bx: sp.position.x, ph: rand() * 6.28 });
  }

  const fCount = 300; const fGeo = new THREE.BufferGeometry(); const fPos = new Float32Array(fCount * 3);
  for (let i = 0; i < fCount; i++) {
    fPos[i * 3] = (rand() - 0.5) * 65; fPos[i * 3 + 1] = 1.5 + rand() * 12; fPos[i * 3 + 2] = 6 - rand() * 64;
  }
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  const fTex = makeRadialTex([[0, 'rgba(255,244,170,0.95)'], [0.45, 'rgba(230,210,110,0.35)'], [1, 'rgba(0,0,0,0)']]);
  scene.add(new THREE.Points(fGeo, new THREE.PointsMaterial({ size: 0.42, map: fTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

  scene.add(new THREE.HemisphereLight(0xdff5e3, 0x1e3522, 1.25));
  const sun = new THREE.DirectionalLight(0xffd28a, 1.65); sun.position.set(25, 22, -90); scene.add(sun);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.26, 0.42, 0.84);
  const SHOTS = [
    [[ -8, 8.2, 14,  0, 3.2, -32, 46,  0.006], [  8, 10.0,  6,  0, 3.8, -36, 44, -0.006]],
    [[ 10, 7.6, 12, -2, 3.0, -34, 45, -0.007], [ -9, 11.2,  4,  2, 3.5, -34, 47,  0.007]],
    [[  0, 12.5, 16,  0, 2.8, -36, 48,  0.005], [  6, 6.8,  2, -2, 3.6, -34, 43, -0.006]],
    [[ -10, 9.0,  8,  2, 3.4, -34, 45, -0.006], [ 10, 8.4, 14,  0, 3.2, -32, 46,  0.006]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, terraceH);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.22;
    for (const m of mists) m.sp.position.x = m.bx + Math.sin(t * 0.08 + m.ph) * 4.5;
    ctx.renderer.toneMappingExposure = 1.04;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 18. FLOATING LANTERN RIVER (CH-E v6)
// =========================================================================
function createLanternRiverWorld(ctx) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c0e1d, 0.0052);
  const camera = new THREE.PerspectiveCamera(45, ctx.W / ctx.H, 0.5, 2200);
  const rand = makePrng(1818);

  const skyDome = makeGradSkyDome(
    [0.04, 0.05, 0.16], [0.28, 0.18, 0.34],
    [0.01, 0.02, 0.07], [0.10, 0.09, 0.20],
    [0.0, 0.32, -0.95], [0.65, 0.72, 1.0], 28.0, 0.45
  );
  scene.add(skyDome);

  function riverBankH(x, z) {
    const bend = Math.sin(z * 0.045) * 6.0;
    const d = Math.abs(x - bend);
    return -1.5 + smoothstep(9, 24, d) * 6.8 + fbm2(x * 0.05, z * 0.05, 3) * 1.6;
  }
  const gGeo = new THREE.PlaneGeometry(180, 220, 96, 110); gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 42;
    gPos.setZ(i, z); gPos.setY(i, riverBankH(x, z));
  }
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.95 })));

  const water = new Water(new THREE.PlaneGeometry(200, 240), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.0, 0.25, -0.97).normalize(),
    sunColor: 0xffb35c, waterColor: 0x070c18, distortionScale: 1.5, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -42);
  scene.add(water);

  // Water & rising sky lanterns
  const lanternGeo = new THREE.CylinderGeometry(0.36, 0.28, 0.68, 10);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffb44d });
  const glowTex = makeRadialTex([[0, 'rgba(255,205,115,0.85)'], [0.45, 'rgba(255,140,45,0.30)'], [1, 'rgba(0,0,0,0)']]);
  const lanterns = [];
  for (let i = 0; i < 58; i++) {
    const isSky = i >= 26;
    const z = 8 - rand() * 88;
    const bend = Math.sin(z * 0.045) * 6.0;
    const x = bend + (rand() - 0.5) * (isSky ? 34 : 13);
    const y = isSky ? (2.2 + rand() * 24) : 0.36;
    const grp = new THREE.Group(); grp.position.set(x, y, z);
    grp.add(new THREE.Mesh(lanternGeo, lanternMat));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(2.4, 2.4, 1); grp.add(halo);
    scene.add(grp);
    lanterns.push({ grp, isSky, bx: x, by: y, bz: z, spd: 0.22 + rand() * 0.35, ph: rand() * 6.28 });
  }

  scene.add(new THREE.HemisphereLight(0x6e7fc4, 0x101220, 0.95));
  const key = new THREE.PointLight(0xffa94d, 38, 48, 1.3); key.position.set(0, 5, -24); scene.add(key);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.52, 0.55, 0.72);
  const SHOTS = [
    [[ -3, 3.2, 14,  0, 3.8, -32, 46,  0.007], [  4, 4.4,  6, -1, 4.2, -36, 44, -0.007]],
    [[  6, 4.0, 12,  0, 4.5, -34, 45, -0.008], [ -5, 2.8,  4,  1, 4.0, -34, 47,  0.007]],
    [[  0, 6.8, 16,  0, 3.6, -34, 48,  0.006], [  3, 2.6,  2,  0, 4.4, -36, 42, -0.006]],
    [[ -6, 3.8,  6,  1, 4.2, -34, 44, -0.006], [  6, 5.2, 12,  0, 3.8, -32, 46,  0.006]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, riverBankH);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.28;
    for (const l of lanterns) {
      if (l.isSky) {
        l.grp.position.y = 2.0 + ((l.by + t * l.spd) % 26);
        l.grp.position.x = l.bx + Math.sin(t * 0.35 + l.ph) * 1.4;
      } else {
        l.grp.position.y = 0.36 + Math.sin(t * 1.2 + l.ph) * 0.08;
        l.grp.position.z = -78 + (((l.bz + 78) + t * l.spd * 1.4) % 88);
      }
    }
    ctx.renderer.toneMappingExposure = 1.06;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 19. MIDNIGHT RAINY PIER (CH-D v4)
// =========================================================================
function createMidnightPierWorld(ctx) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b1220, 0.0055);
  const camera = new THREE.PerspectiveCamera(45, ctx.W / ctx.H, 0.5, 2200);
  const rand = makePrng(1919);

  const skyDome = makeGradSkyDome(
    [0.03, 0.07, 0.16], [0.12, 0.22, 0.34],
    [0.01, 0.03, 0.09], [0.06, 0.11, 0.20],
    [0.18, 0.28, -0.94], [0.55, 0.78, 1.0], 24.0, 0.42
  );
  scene.add(skyDome);

  const water = new Water(new THREE.PlaneGeometry(320, 320), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.18, 0.28, -0.94).normalize(),
    sunColor: 0xffc06b, waterColor: 0x06101c, distortionScale: 2.2, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -40);
  scene.add(water);

  // Wooden pier stretching into the dark lake
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.85 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x261c16, roughness: 0.9 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const glowTex = makeRadialTex([[0, 'rgba(255,212,130,0.88)'], [0.45, 'rgba(255,155,65,0.28)'], [1, 'rgba(0,0,0,0)']]);

  for (let i = 0; i < 48; i++) {
    const z = 12 - i * 1.15;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.92), woodMat);
    plank.position.set(0, 1.15, z); scene.add(plank);
    if (i % 6 === 0) {
      for (const sx of [-2.55, 2.55]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), postMat);
        post.position.set(sx, 0.7, z); scene.add(post);
      }
      if (i % 12 === 0 && i > 0) {
        const sx = (i / 12) % 2 === 0 ? -2.55 : 2.55;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), postMat);
        pole.position.set(sx, 2.8, z); scene.add(pole);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), lampBulbMat);
        bulb.position.set(sx, 4.4, z); scene.add(bulb);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        halo.position.set(sx, 4.4, z); halo.scale.set(3.4, 3.4, 1); scene.add(halo);
        const pl = new THREE.PointLight(0xffb85c, 22, 24, 1.5); pl.position.set(sx, 4.2, z); scene.add(pl);
      }
    }
  }

  // Gentle falling rain streaks
  const rCount = 900; const rGeo = new THREE.BufferGeometry(); const rPos = new Float32Array(rCount * 3);
  for (let i = 0; i < rCount; i++) {
    rPos[i * 3] = (rand() - 0.5) * 44; rPos[i * 3 + 1] = rand() * 24; rPos[i * 3 + 2] = 16 - rand() * 64;
  }
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  const rMat = new THREE.PointsMaterial({ color: 0x9ec5e8, size: 0.18, transparent: true, opacity: 0.55, depthWrite: false });
  scene.add(new THREE.Points(rGeo, rMat));

  scene.add(new THREE.HemisphereLight(0x5274a8, 0x0c1420, 0.95));

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.45, 0.50, 0.76);
  const SHOTS = [
    [[ -2.2, 3.2, 15,  0, 2.4, -34, 44,  0.005], [  2.4, 3.6,  8,  0, 2.6, -38, 42, -0.005]],
    [[  4.5, 4.2, 12,  0, 2.2, -32, 46, -0.007], [ -4.2, 2.9,  6,  0, 2.5, -36, 44,  0.006]],
    [[  0.0, 5.2, 16,  0, 2.2, -36, 47,  0.004], [  1.8, 2.7,  4,  0, 2.6, -40, 41, -0.005]],
    [[ -4.8, 3.5,  8,  0, 2.5, -34, 45, -0.006], [  4.6, 4.4, 14,  0, 2.3, -34, 46,  0.006]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.45;
    const arr = rGeo.attributes.position.array;
    for (let i = 0; i < rCount; i++) arr[i * 3 + 1] = 24 - ((t * 14 + i * 0.73) % 24);
    rGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.05;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 20. STARRY ALPINE MEADOW VALLEY (CH-D v5)
// =========================================================================
function createAlpineStarlightWorld(ctx) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b1122, 0.0038);
  const camera = new THREE.PerspectiveCamera(46, ctx.W / ctx.H, 0.5, 2400);
  const rand = makePrng(2020);

  const skyDome = makeGradSkyDome(
    [0.03, 0.06, 0.18], [0.16, 0.28, 0.44],
    [0.01, 0.02, 0.08], [0.09, 0.14, 0.28],
    [-0.2, 0.45, -0.87], [0.65, 0.85, 1.0], 20.0, 0.4
  );
  scene.add(skyDome);

  function alpineH(x, z) {
    const d = Math.hypot(x * 0.55, (z + 24) * 0.72);
    const bowl = smoothstep(14, 48, d);
    return -1.4 + bowl * (16.5 + ridge2(x * 0.028, z * 0.028, 4) * 14.0);
  }
  const gGeo = new THREE.PlaneGeometry(240, 240, 120, 120); gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  const cols = new Float32Array(gPos.count * 3);
  const cLow = new THREE.Color(0x1b2b2c), cRock = new THREE.Color(0x2d3a4b), cSnow = new THREE.Color(0xdbe8f7);
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 34;
    const y = alpineH(x, z);
    gPos.setZ(i, z); gPos.setY(i, y);
    const col = cLow.clone().lerp(cRock, smoothstep(2, 10, y)).lerp(cSnow, smoothstep(13, 21, y));
    cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  const water = new Water(new THREE.PlaneGeometry(180, 180), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(-0.2, 0.45, -0.87).normalize(),
    sunColor: 0x99d0ff, waterColor: 0x071324, distortionScale: 1.1, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -28);
  scene.add(water);

  // Starfield dome
  const sCount = 1400; const sGeo = new THREE.BufferGeometry(); const sPos = new Float32Array(sCount * 3);
  for (let i = 0; i < sCount; i++) {
    const th = rand() * Math.PI * 2, ph = rand() * Math.PI * 0.44;
    const R = 480;
    sPos[i * 3] = R * Math.sin(ph) * Math.cos(th);
    sPos[i * 3 + 1] = R * Math.cos(ph) + 20;
    sPos[i * 3 + 2] = R * Math.sin(ph) * Math.sin(th) - 60;
  }
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const starTex = makeRadialTex([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(180,220,255,0.5)'], [1, 'rgba(0,0,0,0)']]);
  scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 3.8, map: starTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));

  // Warm shoreline campfire embers
  const fireLight = new THREE.PointLight(0xff8c3a, 34, 34, 1.4); fireLight.position.set(3.5, 1.8, -12); scene.add(fireLight);
  const fireHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTex([[0, 'rgba(255,210,120,0.95)'], [0.4, 'rgba(255,120,35,0.45)'], [1, 'rgba(0,0,0,0)']]),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fireHalo.position.set(3.5, 1.4, -12); fireHalo.scale.set(2.4, 2.4, 1); scene.add(fireHalo);

  scene.add(new THREE.HemisphereLight(0x88b4e8, 0x101824, 1.1));
  const moon = new THREE.DirectionalLight(0xaad0ff, 1.15); moon.position.set(-20, 45, -85); scene.add(moon);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.38, 0.48, 0.78);
  const SHOTS = [
    [[ -6, 4.2, 14,  0, 5.5, -36, 46,  0.006], [  6, 5.4,  8, -2, 6.2, -40, 44, -0.006]],
    [[  8, 4.8, 12, -2, 5.2, -38, 45, -0.007], [ -8, 3.6,  6,  2, 6.0, -38, 47,  0.007]],
    [[  0, 8.2, 16,  0, 4.8, -38, 48,  0.005], [  4, 3.4,  4,  0, 6.4, -40, 43, -0.006]],
    [[ -8, 5.0,  6,  2, 5.8, -38, 44, -0.006], [  8, 6.0, 12,  0, 5.2, -36, 46,  0.006]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'intimate_drift', ctx, alpineH);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.24;
    fireLight.intensity = 30 + Math.sin(t * 7.5) * 4.5 + Math.cos(t * 11.3) * 2.5;
    ctx.renderer.toneMappingExposure = 1.05;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

// =========================================================================
// 21. TWILIGHT CLIFF WATERFALL (CH-D v6)
// =========================================================================
function createCliffWaterfallWorld(ctx) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x191726, 0.0050);
  const camera = new THREE.PerspectiveCamera(45, ctx.W / ctx.H, 0.5, 2200);
  const rand = makePrng(2121);

  const skyDome = makeGradSkyDome(
    [0.14, 0.12, 0.28], [0.84, 0.44, 0.46],
    [0.03, 0.04, 0.12], [0.28, 0.16, 0.28],
    [0.08, 0.28, -0.95], [1.0, 0.72, 0.62], 18.0, 0.65
  );
  scene.add(skyDome);

  // Canyon amphitheater around plunge pool
  function gorgeH(x, z) {
    const backWall = smoothstep(-28, -42, z) * 24.0;
    const sideWalls = smoothstep(10, 28, Math.abs(x)) * 18.0;
    return -1.4 + Math.max(backWall, sideWalls) + fbm2(x * 0.06, z * 0.06, 3) * 2.6;
  }
  const gGeo = new THREE.PlaneGeometry(180, 180, 104, 104); gGeo.rotateX(-Math.PI / 2);
  const gPos = gGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), z = gPos.getZ(i) - 24;
    gPos.setZ(i, z); gPos.setY(i, gorgeH(x, z));
  }
  gGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ color: 0x262530, roughness: 0.92 })));

  // Plunge pool
  const water = new Water(new THREE.PlaneGeometry(180, 180), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: makeWaterNormalsTex(256),
    sunDirection: new THREE.Vector3(0.08, 0.28, -0.95).normalize(),
    sunColor: 0xffb3a0, waterColor: 0x0b2c36, distortionScale: 2.0, fog: true,
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -24);
  scene.add(water);

  // Animated luminous waterfall ribbon
  const wfMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv;
      void main() {
        float y = vUv.y + uTime * 0.85;
        float streak1 = sin(vUv.x * 26.0 + sin(y * 5.0)) * 0.5 + 0.5;
        float streak2 = sin(vUv.x * 48.0 - y * 9.0) * 0.5 + 0.5;
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float foam = (streak1 * 0.6 + streak2 * 0.4) * edge;
        vec3 col = mix(vec3(0.45, 0.82, 0.92), vec3(0.95, 0.98, 1.0), foam);
        gl_FragColor = vec4(col, (0.55 + foam * 0.42) * edge);
      }
    `,
  });
  const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 16.5, 16, 16), wfMat);
  wfMesh.position.set(0, 7.8, -33.5);
  scene.add(wfMesh);

  // Rising spray mist at base of waterfall
  const mCount = 120; const mGeo = new THREE.BufferGeometry(); const mPos = new Float32Array(mCount * 3);
  for (let i = 0; i < mCount; i++) {
    mPos[i * 3] = (rand() - 0.5) * 14; mPos[i * 3 + 1] = 0.2 + rand() * 3.8; mPos[i * 3 + 2] = -31.5 + (rand() - 0.5) * 7;
  }
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const sprayTex = makeRadialTex([[0, 'rgba(220,245,255,0.18)'], [0.55, 'rgba(170,225,245,0.07)'], [1, 'rgba(0,0,0,0)']]);
  scene.add(new THREE.Points(mGeo, new THREE.PointsMaterial({ size: 8.5, map: sprayTex, transparent: true, depthWrite: false })));

  scene.add(new THREE.HemisphereLight(0xffc8cf, 0x263544, 1.45));
  const sun = new THREE.DirectionalLight(0xffa68a, 1.75); sun.position.set(14, 24, 30); scene.add(sun);
  const poolGlow = new THREE.PointLight(0x56d4e0, 42, 46, 1.3); poolGlow.position.set(0, 4.0, -28); scene.add(poolGlow);

  const { comp } = makeComposer(ctx.renderer, scene, camera, ctx.W, ctx.H, 0.36, 0.45, 0.80);
  const SHOTS = [
    [[ -5, 4.0, 10,  0, 7.2, -33, 45,  0.006], [  5, 5.2,  4,  0, 8.0, -33, 43, -0.006]],
    [[  6, 4.6,  8,  0, 6.8, -33, 46, -0.007], [ -6, 3.2,  2,  0, 8.2, -33, 44,  0.007]],
    [[  0, 7.6, 12,  0, 6.6, -33, 47,  0.005], [  3, 3.0,  0,  0, 8.5, -33, 42, -0.006]],
    [[ -6, 4.2,  4,  0, 7.5, -33, 44, -0.006], [  6, 5.8,  9,  0, 7.0, -33, 46,  0.006]],
  ];

  const render = (t) => {
    const norm = Math.max(0, Math.min(1, t / 3600));
    apply3DCamera(camera, SHOTS, t, ctx.activeCfg?.cameraArc || 'cinematic_4act', ctx, gorgeH);
    skyDome.material.uniforms.uProgress.value = norm;
    skyDome.position.copy(camera.position);
    water.material.uniforms.time.value = t * 0.36;
    wfMat.uniforms.uTime.value = t;
    const arr = mGeo.attributes.position.array;
    for (let i = 0; i < mCount; i++) arr[i * 3 + 1] = 0.4 + ((t * 0.8 + i * 0.37) % 5.5);
    mGeo.attributes.position.needsUpdate = true;
    ctx.renderer.toneMappingExposure = 1.04;
    comp.render();
  };
  return { scene, camera, composer: comp, render, dispose: createDisposer(scene, comp) };
}

export const WORLD_3D_FACTORIES = {
  misty_forest: createMistyForestWorld,
  canyon_dusk: createCanyonDuskWorld,
  desert_cosmos: createDesertCosmosWorld,
  nebula_drift: createNebulaDriftWorld,
  neon_transit: createNeonTransitWorld,
  snow_cabin: createSnowCabinWorld,
  deep_caustics: createDeepCausticsWorld,
  sakura_lantern: createSakuraLanternWorld,
  bamboo_mist: createBambooMistWorld,
  biolum_shore: createBiolumShoreWorld,
  autumn_temple: createAutumnTempleWorld,
  golden_lighthouse: createGoldenLighthouseWorld,
  misty_terraces: createMistyTerracesWorld,
  lantern_river: createLanternRiverWorld,
  midnight_pier: createMidnightPierWorld,
  alpine_starlight: createAlpineStarlightWorld,
  cliff_waterfall: createCliffWaterfallWorld,
};
