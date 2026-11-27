import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getAttackHitbox, getFighterHurtbox } from './collisionSystem';
import { ARENA_RADIUS, ARENAS, FIGHTER_PUSH_RADIUS } from './gameConfig';
import {
  ArenaDefinition,
  ArenaId,
  Box3D,
  FighterRuntime,
  GraphicsQuality,
  ImpactEffectRuntime,
  ProjectileRuntime,
  WeatherType,
} from './types';

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createArenaRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'high',
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && quality !== 'low',
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr),
  );
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = !isSoftwareGl && quality !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}

function makeDeckTexture(
  deckHex: string,
  trimHex: string,
  motif: ArenaDefinition['motif'],
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = deckHex;
  ctx.fillRect(0, 0, size, size);

  if (motif === 'dojo') {
    // Tatami / wooden plank lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = 3;
    for (let y = 0; y <= size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 3, 3);
  }

  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([28, 18]);
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = trimHex;
  ctx.fillStyle = trimHex;
  ctx.globalAlpha = 0.42;
  if (motif === 'helipad' || motif === 'rooftop') {
    ctx.fillRect(cx - 82, cy - 110, 28, 220);
    ctx.fillRect(cx + 54, cy - 110, 28, 220);
    ctx.fillRect(cx - 54, cy - 15, 108, 30);
  } else if (motif === 'dojo' || motif === 'temple') {
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 115, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 150, cy);
    ctx.lineTo(cx + 150, cy);
    ctx.moveTo(cx, cy - 150);
    ctx.lineTo(cx, cy + 150);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export interface ArenaWorld3D {
  scene: THREE.Scene;
  p1Shadow: THREE.Mesh;
  p2Shadow: THREE.Mesh;
  applyArenaTheme: (arenaId: ArenaId) => void;
  applyGraphicsQuality: (renderer: THREE.WebGLRenderer, quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  syncWeather: (weather: WeatherType, dt: number, reduceVfx: boolean) => void;
  syncVfx: (
    projectiles: ProjectileRuntime[],
    effects: ImpactEffectRuntime[],
  ) => void;
  syncDebugVisuals: (
    enabled: boolean,
    p1?: FighterRuntime,
    p2?: FighterRuntime,
    p1Root?: THREE.Object3D,
    p2Root?: THREE.Object3D,
  ) => void;
  dispose: () => void;
}

export function createArenaWorld3D(
  renderer: THREE.WebGLRenderer,
  initialArena: ArenaId,
): ArenaWorld3D {
  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const disposables: {
    geo: THREE.BufferGeometry[];
    mat: THREE.Material[];
    tex: THREE.Texture[];
  } = { geo: [], mat: [], tex: [] };

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 3-Point Lighting Rig
  const keyLight = new THREE.DirectionalLight('#FDBA74', 2.2);
  keyLight.position.set(7, 13, 9);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  const d = 10;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight('#60A5FA', '#1E293B', 0.9);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#38BDF8', 1.25);
  rimLight.position.set(-6, 7, -9);
  scene.add(rimLight);

  // Extended Outer Ground
  const outerFloorGeo = new THREE.PlaneGeometry(110, 110);
  const outerFloorMat = new THREE.MeshStandardMaterial({
    color: '#0B1120',
    roughness: 0.9,
    metalness: 0.1,
  });
  const outerFloor = new THREE.Mesh(outerFloorGeo, outerFloorMat);
  outerFloor.rotation.x = -Math.PI * 0.5;
  outerFloor.position.y = -0.18;
  outerFloor.receiveShadow = true;
  scene.add(outerFloor);
  disposables.geo.push(outerFloorGeo);
  disposables.mat.push(outerFloorMat);

  // Main Octagonal Combat Deck
  const deckGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.55, 0.24, 8);
  const deckMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.68,
    metalness: 0.22,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.y = -0.12;
  deckMesh.receiveShadow = true;
  scene.add(deckMesh);

  // Glowing Perimeter Ring
  const rimGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.05, 0.06, 10, 8);
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: '#F59E0B',
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.6,
  });
  const rimRing = new THREE.Mesh(rimGeo, rimMat);
  rimRing.rotation.x = Math.PI * 0.5;
  rimRing.rotation.z = Math.PI / 8;
  rimRing.position.y = 0.01;
  scene.add(rimRing);

  disposables.geo.push(deckGeo, rimGeo);
  disposables.mat.push(deckMat, rimMat);

  // Shared Beacon Material
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#FEF3C7',
    emissive: '#F59E0B',
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  disposables.mat.push(beaconMat);

  // Motif-Specific Architectural Prop Groups
  const motifGroups: Record<ArenaDefinition['motif'], THREE.Group> = {
    helipad: new THREE.Group(),
    dojo: new THREE.Group(),
    temple: new THREE.Group(),
    rooftop: new THREE.Group(),
    mountain: new THREE.Group(),
    club: new THREE.Group(),
    forest: new THREE.Group(),
    reactor: new THREE.Group(),
  };

  // Helper geometries/materials for props
  const crateGeo = new THREE.BoxGeometry(1.15, 0.85, 0.9);
  const crateMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, metalness: 0.28 });
  const crateTrimGeo = new THREE.BoxGeometry(1.18, 0.14, 0.93);
  const crateTrimMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.5, metalness: 0.35 });
  const towerGeo = new THREE.CylinderGeometry(0.16, 0.24, 6.2, 8);
  const beaconGeo = new THREE.BoxGeometry(0.7, 0.32, 0.22);
  disposables.geo.push(crateGeo, crateTrimGeo, towerGeo, beaconGeo);
  disposables.mat.push(crateMat, crateTrimMat);

  // 1) Helipad Props (crates & floodlights)
  for (const [px, pz, rotY] of [
    [-6.6, -4.6, 0.4],
    [6.6, -4.6, -0.4],
    [-8.4, 0.2, 0.2],
    [8.4, 0.2, -0.2],
  ] as [number, number, number][]) {
    const grp = new THREE.Group();
    grp.position.set(px, -0.18, pz);
    grp.rotation.y = rotY;
    const crate = new THREE.Mesh(crateGeo, crateMat);
    crate.position.y = 0.42;
    crate.castShadow = true;
    const trim = new THREE.Mesh(crateTrimGeo, crateTrimMat);
    trim.position.y = 0.7;
    grp.add(crate, trim);
    motifGroups.helipad.add(grp);
  }
  for (const [tx, tz] of [[-7.5, -5.8], [7.5, -5.8], [-8.2, 4.4], [8.2, 4.4]]) {
    const pylon = new THREE.Mesh(towerGeo, crateMat);
    pylon.position.set(tx, 2.9, tz);
    pylon.castShadow = true;
    const head = new THREE.Mesh(beaconGeo, beaconMat);
    head.position.set(tx, 6.0, tz);
    head.lookAt(0, 1, 0);
    motifGroups.helipad.add(pylon, head);
  }

  // 2) Dojo & Temple Props (Torii Pillars + Paper Lanterns)
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7F1D1D', roughness: 0.65, metalness: 0.1 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#44403C', roughness: 0.9, metalness: 0.05 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#FEF3C7',
    emissive: '#F43F5E',
    emissiveIntensity: 1.8,
    roughness: 0.4,
  });
  const pillarGeo = new THREE.CylinderGeometry(0.22, 0.26, 5.2, 10);
  const beamGeo = new THREE.BoxGeometry(6.8, 0.34, 0.38);
  const lanternGeo = new THREE.CylinderGeometry(0.26, 0.22, 0.55, 8);
  disposables.mat.push(woodMat, stoneMat, lanternMat);
  disposables.geo.push(pillarGeo, beamGeo, lanternGeo);

  const buildToriiGate = (targetGroup: THREE.Group, mat: THREE.Material) => {
    const lp = new THREE.Mesh(pillarGeo, mat);
    lp.position.set(-2.8, 2.4, -7.2);
    lp.castShadow = true;
    const rp = new THREE.Mesh(pillarGeo, mat);
    rp.position.set(2.8, 2.4, -7.2);
    rp.castShadow = true;
    const topBeam = new THREE.Mesh(beamGeo, mat);
    topBeam.position.set(0, 4.9, -7.2);
    const subBeam = new THREE.Mesh(beamGeo, mat);
    subBeam.scale.set(0.84, 0.72, 0.8);
    subBeam.position.set(0, 4.15, -7.2);
    targetGroup.add(lp, rp, topBeam, subBeam);

    for (const [lx, lz] of [[-7.0, -3.5], [7.0, -3.5], [-7.0, 3.5], [7.0, 3.5]]) {
      const post = new THREE.Mesh(pillarGeo, stoneMat);
      post.scale.set(0.5, 0.38, 0.5);
      post.position.set(lx, 0.9, lz);
      const lant = new THREE.Mesh(lanternGeo, lanternMat);
      lant.position.set(lx, 2.1, lz);
      targetGroup.add(post, lant);
    }
  };
  buildToriiGate(motifGroups.dojo, woodMat);
  buildToriiGate(motifGroups.temple, stoneMat);

  // 3) Rooftop & Club Props (Neon Monoliths / Fight Cage Corners)
  const neonStripGeo = new THREE.BoxGeometry(0.18, 5.5, 0.18);
  disposables.geo.push(neonStripGeo);
  for (const [nx, nz] of [[-7.4, -4.5], [7.4, -4.5], [-7.4, 4.5], [7.4, 4.5]]) {
    const post = new THREE.Mesh(towerGeo, crateMat);
    post.position.set(nx, 2.6, nz);
    const strip = new THREE.Mesh(neonStripGeo, beaconMat);
    strip.position.set(nx * 0.97, 2.8, nz * 0.97);
    motifGroups.rooftop.add(post, strip);

    const cagePost = new THREE.Mesh(pillarGeo, crateMat);
    cagePost.scale.set(0.8, 0.55, 0.8);
    cagePost.position.set(nx * 0.92, 1.3, nz * 0.92);
    const cageCap = new THREE.Mesh(beaconGeo, beaconMat);
    cageCap.position.set(nx * 0.92, 2.8, nz * 0.92);
    motifGroups.club.add(cagePost, cageCap);
  }

  // 4) Snow Mountain Props (Crystalline Ice Spires & Snow Boulders)
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const spireGeo = new THREE.ConeGeometry(0.95, 4.6, 5);
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#BAE6FD',
    roughness: 0.2,
    metalness: 0.45,
  });
  disposables.geo.push(rockGeo, spireGeo);
  disposables.mat.push(iceMat);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.3;
    const rad = 9.4 + (i % 2) * 1.5;
    const spire = new THREE.Mesh(spireGeo, i % 2 === 0 ? iceMat : stoneMat);
    spire.position.set(Math.cos(ang) * rad, 1.8, Math.sin(ang) * rad);
    spire.rotation.y = ang;
    spire.castShadow = true;
    motifGroups.mountain.add(spire);
  }

  // 5) Forest Battlefield Props (Bamboo Stalks)
  const bambooGeo = new THREE.CylinderGeometry(0.11, 0.14, 7.2, 6);
  const bambooMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.6 });
  disposables.geo.push(bambooGeo);
  disposables.mat.push(bambooMat);
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const rad = 8.8 + (i % 3) * 1.3;
    const stalk = new THREE.Mesh(bambooGeo, bambooMat);
    stalk.position.set(Math.cos(ang) * rad, 3.2, Math.sin(ang) * rad);
    stalk.rotation.z = ((i % 5) - 2) * 0.03;
    stalk.castShadow = true;
    motifGroups.forest.add(stalk);
  }

  // 6) Volcanic Reactor Props (Obsidian Spikes & Lava Glow Beacons)
  const lavaMat = new THREE.MeshStandardMaterial({
    color: '#F97316',
    emissive: '#EA580C',
    emissiveIntensity: 2.0,
    roughness: 0.3,
  });
  disposables.mat.push(lavaMat);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.25;
    const rad = 9.2;
    const spire = new THREE.Mesh(spireGeo, crateMat);
    spire.position.set(Math.cos(ang) * rad, 2.0, Math.sin(ang) * rad);
    spire.castShadow = true;
    const core = new THREE.Mesh(beaconGeo, lavaMat);
    core.position.set(Math.cos(ang) * (rad - 0.8), 1.4, Math.sin(ang) * (rad - 0.8));
    core.lookAt(0, 1, 0);
    motifGroups.reactor.add(spire, core);
  }

  Object.values(motifGroups).forEach((g) => {
    g.visible = false;
    scene.add(g);
  });

  // Distant Skyline Towers (InstancedMesh for low draw-call performance)
  const buildingCount = 44;
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const bMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.85,
    metalness: 0.25,
  });
  const skyline = new THREE.InstancedMesh(bGeo, bMat, buildingCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < buildingCount; i++) {
    const angle = (i / buildingCount) * Math.PI * 2;
    const radius = 25 + (i % 4) * 6;
    const h = 8 + ((i * 7) % 18);
    const w = 2.6 + (i % 3) * 1.4;
    dummy.position.set(Math.cos(angle) * radius, h * 0.5 - 2, Math.sin(angle) * radius);
    dummy.scale.set(w, h, w);
    dummy.rotation.y = angle;
    dummy.updateMatrix();
    skyline.setMatrixAt(i, dummy.matrix);
    const shade = 0.08 + (i % 5) * 0.02;
    color.setRGB(shade, shade * 1.15, shade * 1.45);
    skyline.setColorAt(i, color);
  }
  skyline.computeBoundingSphere();
  scene.add(skyline);
  disposables.geo.push(bGeo);
  disposables.mat.push(bMat);

  // Weather Particle System (Rain / Snow)
  const weatherCount = 260;
  const weatherPositions = new Float32Array(weatherCount * 3);
  for (let i = 0; i < weatherCount; i++) {
    weatherPositions[i * 3] = (Math.random() - 0.5) * 18;
    weatherPositions[i * 3 + 1] = Math.random() * 10;
    weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: '#BAE6FD',
    size: 0.09,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.visible = false;
  scene.add(weatherPoints);
  disposables.geo.push(weatherGeo);
  disposables.mat.push(weatherMat);

  // Contact Shadows under P1 & P2
  const shadowTex = makeContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.35, 1.35);
  const p1ShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const p2ShadowMat = p1ShadowMat.clone();
  const p1Shadow = new THREE.Mesh(shadowGeo, p1ShadowMat);
  const p2Shadow = new THREE.Mesh(shadowGeo, p2ShadowMat);
  p1Shadow.rotation.x = -Math.PI * 0.5;
  p2Shadow.rotation.x = -Math.PI * 0.5;
  p1Shadow.position.y = 0.015;
  p2Shadow.position.y = 0.015;
  scene.add(p1Shadow, p2Shadow);
  disposables.geo.push(shadowGeo);
  disposables.mat.push(p1ShadowMat, p2ShadowMat);
  disposables.tex.push(shadowTex);

  // Dynamic VFX Group
  const vfxGroup = new THREE.Group();
  scene.add(vfxGroup);
  const projGeo = new THREE.OctahedronGeometry(0.32, 1);
  const sparkGeo = new THREE.SphereGeometry(1, 6, 6);
  disposables.geo.push(projGeo, sparkGeo);

  // Explicit Developer Debug Group (hidden and unpopulated in normal gameplay)
  const debugGroup = new THREE.Group();
  debugGroup.visible = false;
  scene.add(debugGroup);

  const unitBoxEdgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const hurtboxMat = new THREE.LineBasicMaterial({ color: '#22C55E' });
  const hitboxMat = new THREE.LineBasicMaterial({ color: '#EF4444' });
  const pushMat = new THREE.LineBasicMaterial({ color: '#FACC15' });
  const pushPts: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pushPts.push(
      new THREE.Vector3(
        Math.cos(a) * FIGHTER_PUSH_RADIUS,
        0.04,
        Math.sin(a) * FIGHTER_PUSH_RADIUS,
      ),
    );
  }
  const pushRingGeo = new THREE.BufferGeometry().setFromPoints(pushPts);
  disposables.geo.push(unitBoxEdgesGeo, pushRingGeo);
  disposables.mat.push(hurtboxMat, hitboxMat, pushMat);

  const p1HurtWire = new THREE.LineSegments(unitBoxEdgesGeo, hurtboxMat);
  const p2HurtWire = new THREE.LineSegments(unitBoxEdgesGeo, hurtboxMat);
  const p1HitWire = new THREE.LineSegments(unitBoxEdgesGeo, hitboxMat);
  const p2HitWire = new THREE.LineSegments(unitBoxEdgesGeo, hitboxMat);
  const p1PushWire = new THREE.LineLoop(pushRingGeo, pushMat);
  const p2PushWire = new THREE.LineLoop(pushRingGeo, pushMat);
  debugGroup.add(p1HurtWire, p2HurtWire, p1HitWire, p2HitWire, p1PushWire, p2PushWire);

  let debugSkelP1: THREE.SkeletonHelper | null = null;
  let debugSkelP2: THREE.SkeletonHelper | null = null;
  let debugSkelP1Root: THREE.Object3D | undefined;
  let debugSkelP2Root: THREE.Object3D | undefined;

  const vfxMatCache = new Map<string, THREE.MeshBasicMaterial>();
  const getVfxMat = (hex: string, opacity = 1): THREE.MeshBasicMaterial => {
    const key = `${hex}_${opacity.toFixed(1)}`;
    let m = vfxMatCache.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: opacity < 1,
        opacity,
        side: THREE.DoubleSide,
      });
      vfxMatCache.set(key, m);
      disposables.mat.push(m);
    }
    return m;
  };

  let currentDeckTex: THREE.CanvasTexture | null = null;
  let currentArenaId: ArenaId = initialArena;
  let lightningTimer = 2.4;
  let lightningFlash = 0;

  const applyArenaTheme = (arenaId: ArenaId) => {
    currentArenaId = arenaId;
    const def = ARENAS[arenaId];
    scene.background = new THREE.Color(def.skyTop);
    scene.fog = new THREE.FogExp2(def.fogColor, 0.022);
    keyLight.color.set(def.sunColor);
    keyLight.intensity = 2.2;
    hemiLight.color.set(def.fillColor);
    hemiLight.groundColor.set(def.deckColor);
    rimLight.color.set(def.trimColor);
    rimMat.color.set(def.trimColor);
    rimMat.emissive.set(def.trimColor);
    beaconMat.emissive.set(def.trimColor);

    (Object.keys(motifGroups) as ArenaDefinition['motif'][]).forEach((m) => {
      motifGroups[m].visible = m === def.motif;
    });

    if (currentDeckTex) currentDeckTex.dispose();
    currentDeckTex = makeDeckTexture(
      def.deckColor,
      def.trimColor,
      def.motif,
      maxAniso,
    );
    deckMat.map = currentDeckTex;
    deckMat.needsUpdate = true;
  };

  applyArenaTheme(initialArena);

  const applyGraphicsQuality = (
    targetRenderer: THREE.WebGLRenderer,
    quality: GraphicsQuality,
    isSoftwareGl: boolean,
  ) => {
    const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
    targetRenderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr),
    );
    targetRenderer.shadowMap.enabled = !isSoftwareGl && quality !== 'low';
  };

  const syncWeather = (weather: WeatherType, dt: number, reduceVfx: boolean) => {
    const resolved: WeatherType =
      weather === 'auto' ? ARENAS[currentArenaId].defaultWeather : weather;
    const fogExp = scene.fog as THREE.FogExp2 | null;
    if (fogExp) {
      fogExp.density = resolved === 'fog' ? 0.044 : 0.021;
    }

    if (resolved === 'lightning' && !reduceVfx) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 1;
        lightningTimer = 2.6 + Math.random() * 3.8;
      }
      if (lightningFlash > 0) {
        lightningFlash = Math.max(0, lightningFlash - dt * 5.5);
        keyLight.intensity = 2.2 + lightningFlash * 2.8;
      } else {
        keyLight.intensity = 2.2;
      }
    } else {
      keyLight.intensity = 2.2;
    }

    if (reduceVfx || (resolved !== 'rain' && resolved !== 'snow' && resolved !== 'lightning')) {
      weatherPoints.visible = false;
      return;
    }

    weatherPoints.visible = true;
    const isSnow = resolved === 'snow';
    weatherMat.color.set(isSnow ? '#F8FAFC' : '#7DD3FC');
    weatherMat.size = isSnow ? 0.12 : 0.075;
    weatherMat.opacity = isSnow ? 0.85 : 0.65;

    const posAttr = weatherGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const fallSpeed = isSnow ? 2.1 : 14.0;
    for (let i = 0; i < weatherCount; i++) {
      const idx = i * 3;
      arr[idx + 1] -= fallSpeed * dt;
      if (isSnow) {
        arr[idx] += Math.sin(arr[idx + 1] * 1.4 + i) * 0.45 * dt;
      }
      if (arr[idx + 1] < 0) {
        arr[idx + 1] = 10;
        arr[idx] = (Math.random() - 0.5) * 18;
      }
    }
    posAttr.needsUpdate = true;
  };

  const syncVfx = (
    projectiles: ProjectileRuntime[],
    effects: ImpactEffectRuntime[],
  ) => {
    while (vfxGroup.children.length > 0) {
      vfxGroup.remove(vfxGroup.children[0]);
    }

    for (const p of projectiles) {
      const mesh = new THREE.Mesh(projGeo, getVfxMat(p.color, 0.9));
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(p.radius * 2.2);
      mesh.rotation.y = p.life * 14;
      mesh.rotation.x = p.life * 9;
      vfxGroup.add(mesh);
    }

    for (const ef of effects) {
      if (ef.kind === 'slash' || ef.kind === 'ring') continue;
      const t = Math.min(1, ef.age / ef.life);
      const opacity = Math.max(0.1, 1 - t);
      const mesh = new THREE.Mesh(sparkGeo, getVfxMat(ef.color, opacity));
      mesh.position.set(ef.x, ef.y, ef.z);
      mesh.scale.setScalar(ef.scale * (1 - t * 0.55));
      vfxGroup.add(mesh);
    }
  };

  const positionWireBox = (wire: THREE.LineSegments, box: Box3D | null) => {
    if (!box) {
      wire.visible = false;
      return;
    }
    wire.visible = true;
    wire.position.set(
      (box.minX + box.maxX) * 0.5,
      (box.minY + box.maxY) * 0.5,
      (box.minZ + box.maxZ) * 0.5,
    );
    wire.scale.set(
      Math.max(0.01, box.maxX - box.minX),
      Math.max(0.01, box.maxY - box.minY),
      Math.max(0.01, box.maxZ - box.minZ),
    );
  };

  const syncDebugVisuals = (
    enabled: boolean,
    p1?: FighterRuntime,
    p2?: FighterRuntime,
    p1Root?: THREE.Object3D,
    p2Root?: THREE.Object3D,
  ) => {
    if (!enabled || !p1 || !p2) {
      debugGroup.visible = false;
      if (debugSkelP1) {
        debugGroup.remove(debugSkelP1);
        debugSkelP1.dispose();
        debugSkelP1 = null;
        debugSkelP1Root = undefined;
      }
      if (debugSkelP2) {
        debugGroup.remove(debugSkelP2);
        debugSkelP2.dispose();
        debugSkelP2 = null;
        debugSkelP2Root = undefined;
      }
      return;
    }

    debugGroup.visible = true;
    positionWireBox(p1HurtWire, getFighterHurtbox(p1));
    positionWireBox(p2HurtWire, getFighterHurtbox(p2));
    positionWireBox(p1HitWire, p1.attackKind ? getAttackHitbox(p1, p1.attackKind) : null);
    positionWireBox(p2HitWire, p2.attackKind ? getAttackHitbox(p2, p2.attackKind) : null);
    p1PushWire.position.set(p1.x, p1.y, p1.z);
    p2PushWire.position.set(p2.x, p2.y, p2.z);

    if (p1Root && p1Root !== debugSkelP1Root) {
      if (debugSkelP1) {
        debugGroup.remove(debugSkelP1);
        debugSkelP1.dispose();
      }
      debugSkelP1 = new THREE.SkeletonHelper(p1Root);
      debugGroup.add(debugSkelP1);
      debugSkelP1Root = p1Root;
    }
    if (p2Root && p2Root !== debugSkelP2Root) {
      if (debugSkelP2) {
        debugGroup.remove(debugSkelP2);
        debugSkelP2.dispose();
      }
      debugSkelP2 = new THREE.SkeletonHelper(p2Root);
      debugGroup.add(debugSkelP2);
      debugSkelP2Root = p2Root;
    }
  };

  return {
    scene,
    p1Shadow,
    p2Shadow,
    applyArenaTheme,
    applyGraphicsQuality,
    syncWeather,
    syncVfx,
    syncDebugVisuals,
    dispose: () => {
      if (debugSkelP1) debugSkelP1.dispose();
      if (debugSkelP2) debugSkelP2.dispose();
      if (currentDeckTex) currentDeckTex.dispose();
      envTex.dispose();
      disposables.geo.forEach((g) => g.dispose());
      disposables.mat.forEach((m) => m.dispose());
      disposables.tex.forEach((t) => t.dispose());
    },
  };
}
