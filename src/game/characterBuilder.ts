import * as THREE from 'three';
import { getFighterAnimationClips, HumanoidBoneKey } from './animations';
import { CHARACTERS, COMPANIONS } from './gameConfig';
import { applyBiomechanicalPostPass, createIkRigState } from './ikSolver';
import {
  AccessoryType,
  CompanionId,
  FighterAnimState,
  FighterCustomization,
  FighterId,
  HairVariant,
  WeaponType,
} from './types';

export interface IkPostOptions {
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  isGrounded: boolean;
  opponentX: number;
  opponentZ: number;
  fighterX: number;
  fighterZ: number;
}

export interface CharacterRigHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<FighterAnimState, THREE.AnimationAction>>;
  bones: Partial<Record<HumanoidBoneKey, THREE.Bone>>;
  currentState: FighterAnimState;
  bodyScale: number;
  materialsToFlash: THREE.MeshStandardMaterial[];
  playAnimation: (state: FighterAnimState, fadeSec?: number) => void;
  setHitFlash: (active: boolean) => void;
  update: (dt: number, ik?: IkPostOptions) => void;
  dispose: () => void;
}

const LOOP_ONCE_STATES = new Set<FighterAnimState>([
  'land',
  'punch',
  'heavyPunch',
  'comboPunch',
  'uppercut',
  'kick',
  'heavyKick',
  'kneeStrike',
  'lowSweep',
  'jumpPunch',
  'flyingKick',
  'special',
  'dodge',
  'backwardEscape',
  'hit',
  'hitHigh',
  'hitMid',
  'hitLow',
  'knockback',
  'knockdown',
  'getup',
  'defeat',
]);

function makeFabricTexture(baseHex: string, weaveHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = weaveHex;
  ctx.globalAlpha = 0.14;
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillRect(x, 0, 1, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeBrushedMetalTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, Math.random() * 128, 128, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates anatomically contoured limb geometry (muscle belly curve + joint overlap cap)
 * instead of flat uniform doll cylinders.
 */
function makeSculptedLimbGeometry(
  length: number,
  rTop: number,
  rBelly: number,
  rBottom: number,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.025),
    new THREE.Vector2(rTop * 0.92, 0.015),
    new THREE.Vector2(rTop, 0),
    new THREE.Vector2(rBelly, -length * 0.34),
    new THREE.Vector2((rBelly + rBottom) * 0.52, -length * 0.68),
    new THREE.Vector2(rBottom, -length * 0.96),
    new THREE.Vector2(rBottom * 0.78, -length - 0.015),
    new THREE.Vector2(0.001, -length - 0.02),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function makeSculptedTorsoGeometry(
  height: number,
  rBottom: number,
  rWaist: number,
  rChest: number,
  rShoulders: number,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.02),
    new THREE.Vector2(rBottom, 0),
    new THREE.Vector2(rWaist, height * 0.25),
    new THREE.Vector2(rChest, height * 0.68),
    new THREE.Vector2(rShoulders, height * 0.94),
    new THREE.Vector2(rShoulders * 0.5, height + 0.01),
    new THREE.Vector2(0.001, height + 0.015),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

function addSculptedLimb(
  parent: THREE.Object3D,
  length: number,
  rTop: number,
  rBelly: number,
  rBot: number,
  mat: THREE.Material,
  disposables: { geo: THREE.BufferGeometry[] },
  scaleZ = 1.0,
) {
  const geo = makeSculptedLimbGeometry(length, rTop, rBelly, rBot);
  disposables.geo.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1, 1, scaleZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function addRealisticFaceAndHead(
  headBone: THREE.Bone,
  skinMat: THREE.Material,
  accentHex: string,
  hairHex: string,
  disposables: { geo: THREE.BufferGeometry[]; mat: THREE.Material[] },
  showFace: boolean,
) {
  const craniumGeo = new THREE.SphereGeometry(0.112, 16, 14);
  disposables.geo.push(craniumGeo);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.set(0, 0.115, -0.006);
  cranium.scale.set(0.92, 1.04, 1.0);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headBone.add(cranium);

  // Tapered human jaw / chin contour
  const jawGeo = new THREE.CylinderGeometry(0.088, 0.056, 0.095, 12);
  disposables.geo.push(jawGeo);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, 0.052, 0.018);
  jaw.scale.set(0.94, 1, 0.95);
  jaw.castShadow = true;
  headBone.add(jaw);

  if (!showFace) return;

  // Nose bridge + focused realistic anime eyes (balanced human proportion)
  const noseGeo = new THREE.ConeGeometry(0.012, 0.036, 4);
  disposables.geo.push(noseGeo);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 0.088, 0.106);
  nose.rotation.x = Math.PI * 0.4;
  headBone.add(nose);

  const scleraMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
  const irisMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#090D16' });
  const browMat = new THREE.MeshBasicMaterial({ color: hairHex });
  disposables.mat.push(scleraMat, irisMat, pupilMat, browMat);

  const eyeGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const irisGeo = new THREE.SphereGeometry(0.01, 10, 8);
  const pupilGeo = new THREE.SphereGeometry(0.0055, 8, 8);
  const browGeo = new THREE.BoxGeometry(0.036, 0.0065, 0.01);
  disposables.geo.push(eyeGeo, irisGeo, pupilGeo, browGeo);

  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(eyeGeo, scleraMat);
    sclera.scale.set(1.1, 0.9, 0.45);
    sclera.position.set(side * 0.038, 0.102, 0.098);
    headBone.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1.0, 1.05, 0.45);
    iris.position.set(side * 0.038, 0.102, 0.103);
    headBone.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(side * 0.038, 0.102, 0.107);
    headBone.add(pupil);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * 0.038, 0.125, 0.102);
    brow.rotation.z = side * -0.15;
    headBone.add(brow);
  }
}

function attachHairVariant(
  head: THREE.Bone,
  variant: HairVariant,
  hairMat: THREE.Material,
  regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
) {
  const cap = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat,
  );
  cap.position.set(0, 0.12, -0.012);
  cap.castShadow = true;
  head.add(cap);

  if (variant === 'spiky') {
    const spikes: [number, number, number, number, number][] = [
      [0, 0.23, 0.01, 0.12, 0],
      [-0.07, 0.21, 0.04, 0.3, 0.4],
      [0.07, 0.21, 0.04, 0.3, -0.4],
      [-0.09, 0.18, -0.04, -0.35, 0.55],
      [0.09, 0.18, -0.04, -0.35, -0.55],
      [0, 0.19, -0.09, -0.55, 0],
      [-0.04, 0.16, 0.09, 0.65, 0.2],
      [0.04, 0.16, 0.09, 0.65, -0.2],
    ];
    for (const [sx, sy, sz, rx, rz] of spikes) {
      const s = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.034, 0.12, 6)), hairMat);
      s.position.set(sx, sy, sz);
      s.rotation.set(rx, 0, rz);
      s.castShadow = true;
      head.add(s);
    }
  } else if (variant === 'ponytail') {
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.036, 0.24, 8)), hairMat);
      lock.position.set(side * 0.095, 0.02, 0.03);
      lock.rotation.z = side * -0.14;
      lock.rotation.x = Math.PI;
      head.add(lock);
    }
    const tail = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.048, 0.36, 8)), hairMat);
    tail.position.set(0, 0.02, -0.13);
    tail.rotation.x = Math.PI + 0.28;
    tail.castShadow = true;
    head.add(tail);
  } else if (variant === 'dreads') {
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 1.45 + Math.PI * 0.78;
      const dread = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.015, 0.011, 0.24, 7)),
        hairMat,
      );
      dread.position.set(Math.sin(angle) * 0.1, 0.04, Math.cos(angle) * 0.1);
      dread.rotation.z = Math.sin(angle) * -0.24;
      dread.rotation.x = Math.cos(angle) * 0.22;
      dread.castShadow = true;
      head.add(dread);
    }
  } else if (variant === 'crowned') {
    const crown = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 8)),
      hairMat,
    );
    crown.position.set(0, 0.17, -0.01);
    head.add(crown);
  }
}

function attachWeaponToRig(
  weapon: WeaponType,
  bones: Record<HumanoidBoneKey, THREE.Bone>,
  mats: { metal: THREE.Material; accent: THREE.Material; leather: THREE.Material },
  regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
) {
  if (weapon === 'baton') {
    const baton = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.016, 0.019, 0.54, 10)),
      mats.metal,
    );
    baton.position.set(0, -0.02, 0.2);
    baton.rotation.x = Math.PI * 0.5;
    baton.castShadow = true;
    bones.RightHand.add(baton);
  } else if (weapon === 'katana') {
    const hilt = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8)),
      mats.leather,
    );
    hilt.position.set(0, -0.01, 0.04);
    hilt.rotation.x = Math.PI * 0.5;
    const blade = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.012, 0.028, 0.86)),
      mats.metal,
    );
    blade.position.set(0, 0.0, 0.52);
    blade.castShadow = true;
    const edge = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.008, 0.01, 0.84)),
      mats.accent,
    );
    edge.position.set(0, -0.012, 0.52);
    bones.RightHand.add(hilt, blade, edge);
  } else if (weapon === 'odachi') {
    const hilt = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8)),
      mats.leather,
    );
    hilt.position.set(0, -0.01, 0.04);
    hilt.rotation.x = Math.PI * 0.5;
    const blade = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.022, 0.052, 1.18)),
      mats.accent,
    );
    blade.position.set(0, 0, 0.72);
    blade.castShadow = true;
    bones.RightHand.add(hilt, blade);
  } else if (weapon === 'staff') {
    const pole = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.55, 10)),
      mats.metal,
    );
    pole.rotation.x = Math.PI * 0.5;
    pole.position.set(0, 0, 0.22);
    pole.castShadow = true;
    const orb = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.06, 0)), mats.accent);
    orb.position.set(0, 0, 1.0);
    bones.RightHand.add(pole, orb);
  } else if (weapon === 'daggers') {
    for (const hand of [bones.LeftHand, bones.RightHand]) {
      const blade = new THREE.Mesh(
        regGeo(new THREE.ConeGeometry(0.024, 0.4, 4)),
        mats.accent,
      );
      blade.position.set(0, -0.02, 0.2);
      blade.rotation.x = Math.PI * 0.5;
      blade.castShadow = true;
      hand.add(blade);
    }
  } else if (weapon === 'gauntlets') {
    for (const hand of [bones.LeftHand, bones.RightHand]) {
      const gauntlet = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.11, 0.12, 0.14)),
        mats.metal,
      );
      const knuckle = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.115, 0.03, 0.04)),
        mats.accent,
      );
      knuckle.position.set(0, 0, 0.06);
      gauntlet.castShadow = true;
      hand.add(gauntlet, knuckle);
    }
  }
}

function attachAccessory(
  acc: AccessoryType,
  bones: Record<HumanoidBoneKey, THREE.Bone>,
  mats: { accent: THREE.Material; metal: THREE.Material; visor: THREE.Material },
  regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
) {
  if (acc === 'headband') {
    const band = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.032, 16)),
      mats.accent,
    );
    band.position.set(0, 0.132, 0);
    bones.Head.add(band);
  } else if (acc === 'visor') {
    const visor = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.17, 0.035, 0.05)),
      mats.visor,
    );
    visor.position.set(0, 0.104, 0.1);
    bones.Head.add(visor);
  } else if (acc === 'scarf') {
    const scarf = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.11, 0.032, 8, 16)),
      mats.accent,
    );
    scarf.position.set(0, 0.23, 0);
    scarf.rotation.x = Math.PI * 0.5;
    bones.Chest.add(scarf);
  } else if (acc === 'oni-horns') {
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.025, 0.14, 7)), mats.accent);
      horn.position.set(s * 0.068, 0.21, 0.06);
      horn.rotation.set(0.28, 0, s * -0.35);
      bones.Head.add(horn);
    }
  } else if (acc === 'cyber-halo') {
    const halo = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.24, 0.015, 8, 24)),
      mats.accent,
    );
    halo.position.set(0, 0.22, -0.14);
    bones.Chest.add(halo);
  }
}

export function buildProceduralFighterRig(
  fighterId: FighterId,
  customization?: FighterCustomization,
): CharacterRigHandle {
  const def = CHARACTERS[fighterId];
  const root = new THREE.Group();
  root.scale.setScalar(def.bodyScale);

  const primaryHex = customization?.outfitColorOverride ?? def.primaryColor;
  const accentHex = customization?.accentColorOverride ?? def.accentColor;
  const hairHex = customization?.hairColorOverride ?? def.hairColor;
  const weaponToUse = customization?.weaponOverride ?? def.weaponType;

  const disposables: {
    geo: THREE.BufferGeometry[];
    mat: THREE.Material[];
    tex: THREE.Texture[];
  } = { geo: [], mat: [], tex: [] };

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geo.push(g);
    return g;
  };

  const shirtTex = makeFabricTexture(primaryHex, '#0F172A');
  const pantsTex = makeFabricTexture(def.secondaryColor, '#020617');
  const metalTex = makeBrushedMetalTexture('#475569');
  disposables.tex.push(shirtTex, pantsTex, metalTex);

  const primaryMat = new THREE.MeshStandardMaterial({
    map: shirtTex,
    roughness: 0.72,
    metalness: 0.1,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    map: pantsTex,
    roughness: 0.8,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.32,
    roughness: 0.35,
    metalness: 0.42,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: def.skinColor,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.64,
    metalness: 0.08,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#18181B',
    roughness: 0.46,
    metalness: 0.18,
  });
  const metalMat = new THREE.MeshPhysicalMaterial({
    map: metalTex,
    color: '#94A3B8',
    roughness: 0.26,
    metalness: 0.86,
    clearcoat: 0.35,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#090D16',
    roughness: 0.08,
    metalness: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  disposables.mat.push(
    primaryMat,
    secondaryMat,
    accentMat,
    skinMat,
    hairMat,
    leatherMat,
    metalMat,
    visorMat,
  );

  const makeBone = (name: HumanoidBoneKey, x: number, y: number, z: number) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    return b;
  };

  const sw = def.shoulderWidth;
  const Hips = makeBone('Hips', 0, 0.88, 0);
  const Spine = makeBone('Spine', 0, 0.13, 0);
  const Chest = makeBone('Chest', 0, 0.18, 0);
  const Neck = makeBone('Neck', 0, 0.25, 0);
  const Head = makeBone('Head', 0, 0.08, 0);

  const LeftShoulder = makeBone('LeftShoulder', 0.08 * sw, 0.2, 0);
  const LeftArm = makeBone('LeftArm', 0.095 * sw, 0, 0);
  const LeftForeArm = makeBone('LeftForeArm', 0, -0.26, 0);
  const LeftHand = makeBone('LeftHand', 0, -0.24, 0);

  const RightShoulder = makeBone('RightShoulder', -0.08 * sw, 0.2, 0);
  const RightArm = makeBone('RightArm', -0.095 * sw, 0, 0);
  const RightForeArm = makeBone('RightForeArm', 0, -0.26, 0);
  const RightHand = makeBone('RightHand', 0, -0.24, 0);

  const LeftUpLeg = makeBone('LeftUpLeg', 0.095, -0.05, 0);
  const LeftLeg = makeBone('LeftLeg', 0, -0.4, 0);
  const LeftFoot = makeBone('LeftFoot', 0, -0.39, 0);

  const RightUpLeg = makeBone('RightUpLeg', -0.095, -0.05, 0);
  const RightLeg = makeBone('RightLeg', 0, -0.4, 0);
  const RightFoot = makeBone('RightFoot', 0, -0.39, 0);

  root.add(Hips);
  Hips.add(Spine, LeftUpLeg, RightUpLeg);
  Spine.add(Chest);
  Chest.add(Neck, LeftShoulder, RightShoulder);
  Neck.add(Head);
  LeftShoulder.add(LeftArm);
  LeftArm.add(LeftForeArm);
  LeftForeArm.add(LeftHand);
  RightShoulder.add(RightArm);
  RightArm.add(RightForeArm);
  RightForeArm.add(RightHand);
  LeftUpLeg.add(LeftLeg);
  LeftLeg.add(LeftFoot);
  RightUpLeg.add(RightLeg);
  RightLeg.add(RightFoot);

  const bones: Record<HumanoidBoneKey, THREE.Bone> = {
    Hips,
    Spine,
    Chest,
    Neck,
    Head,
    LeftShoulder,
    LeftArm,
    LeftForeArm,
    LeftHand,
    RightShoulder,
    RightArm,
    RightForeArm,
    RightHand,
    LeftUpLeg,
    LeftLeg,
    LeftFoot,
    RightUpLeg,
    RightLeg,
    RightFoot,
  };

  // Sculpted Athletic Pelvis + Tapered Spine + Broad Chest
  const pelvisGeo = regGeo(makeSculptedLimbGeometry(0.16, 0.135, 0.142, 0.128));
  const pelvisMesh = new THREE.Mesh(pelvisGeo, secondaryMat);
  pelvisMesh.position.y = 0.07;
  pelvisMesh.scale.set(1.06, 1, 0.78);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  Hips.add(pelvisMesh);

  const torsoGeo = regGeo(
    makeSculptedTorsoGeometry(0.42, 0.125, 0.118, 0.158 * sw, 0.145 * sw),
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, primaryMat);
  torsoMesh.position.y = 0.02;
  torsoMesh.scale.set(1.05, 1, 0.76);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  Spine.add(torsoMesh);

  const neckGeo = regGeo(new THREE.CylinderGeometry(0.044, 0.056, 0.1, 10));
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.y = 0.045;
  neckMesh.castShadow = true;
  Neck.add(neckMesh);

  // Sculpted Deltoid Shoulder Caps (eliminates exposed joint seams)
  const deltGeo = regGeo(new THREE.SphereGeometry(0.062 * sw, 12, 10));
  for (const armBone of [LeftArm, RightArm]) {
    const delt = new THREE.Mesh(deltGeo, primaryMat);
    delt.scale.set(1, 1.15, 0.92);
    delt.castShadow = true;
    armBone.add(delt);
  }

  const forearmMat =
    def.outfitStyle === 'pubg-tactical' ||
    def.outfitStyle === 'anime-brawler' ||
    def.outfitStyle === 'volt-monk'
      ? skinMat
      : primaryMat;

  // Sculpted Muscle Arms & Forearms
  addSculptedLimb(LeftArm, 0.26, 0.052, 0.056, 0.041, primaryMat, disposables, 0.92);
  addSculptedLimb(LeftForeArm, 0.24, 0.043, 0.045, 0.032, forearmMat, disposables, 0.92);
  addSculptedLimb(RightArm, 0.26, 0.052, 0.056, 0.041, primaryMat, disposables, 0.92);
  addSculptedLimb(RightForeArm, 0.24, 0.043, 0.045, 0.032, forearmMat, disposables, 0.92);

  // Anatomical Fist Gloves with Thumb
  const palmGeo = regGeo(new THREE.SphereGeometry(0.045, 10, 10));
  const thumbGeo = regGeo(new THREE.CapsuleGeometry(0.012, 0.025, 4, 6));
  for (const [idx, handBone] of [LeftHand, RightHand].entries()) {
    const palm = new THREE.Mesh(palmGeo, leatherMat);
    palm.scale.set(0.85, 1.05, 0.95);
    palm.position.y = -0.025;
    palm.castShadow = true;
    const thumb = new THREE.Mesh(thumbGeo, leatherMat);
    thumb.position.set(idx === 0 ? -0.032 : 0.032, -0.02, 0.03);
    thumb.rotation.x = 0.6;
    handBone.add(palm, thumb);
  }

  // Sculpted Athletic Thighs & Calves
  const thighMat = def.outfitStyle === 'anime-striker' ? skinMat : secondaryMat;
  const shinMat = def.outfitStyle === 'anime-striker' ? leatherMat : secondaryMat;

  addSculptedLimb(LeftUpLeg, 0.4, 0.076, 0.082, 0.055, thighMat, disposables, 0.95);
  addSculptedLimb(LeftLeg, 0.39, 0.054, 0.06, 0.039, shinMat, disposables, 0.94);
  addSculptedLimb(RightUpLeg, 0.4, 0.076, 0.082, 0.055, thighMat, disposables, 0.95);
  addSculptedLimb(RightLeg, 0.39, 0.054, 0.06, 0.039, shinMat, disposables, 0.94);

  // Contoured Footwear (Heel + Toe Box + Tread Sole)
  const heelGeo = regGeo(new THREE.CylinderGeometry(0.046, 0.05, 0.065, 10));
  const toeGeo = regGeo(new THREE.SphereGeometry(0.05, 10, 8));
  const soleGeo = regGeo(new THREE.BoxGeometry(0.095, 0.02, 0.21));
  for (const foot of [LeftFoot, RightFoot]) {
    const heel = new THREE.Mesh(heelGeo, leatherMat);
    heel.position.set(0, -0.02, 0.0);
    heel.castShadow = true;
    const toe = new THREE.Mesh(toeGeo, leatherMat);
    toe.scale.set(0.95, 0.65, 1.55);
    toe.position.set(0, -0.028, 0.072);
    toe.castShadow = true;
    const sole = new THREE.Mesh(soleGeo, accentMat);
    sole.position.set(0, -0.052, 0.048);
    foot.add(heel, toe, sole);
  }

  // Head & Archetype Outfit Sculpting
  const isMaskedOrHelmeted =
    def.outfitStyle === 'pubg-tactical' || def.outfitStyle === 'heavy-juggernaut';
  addRealisticFaceAndHead(headBoneOr(Head), skinMat, accentHex, hairHex, disposables, !isMaskedOrHelmeted);

  const hairChoice: HairVariant =
    customization?.hairVariant && customization.hairVariant !== 'default'
      ? customization.hairVariant
      : def.outfitStyle === 'anime-striker'
        ? 'ponytail'
        : def.outfitStyle === 'anime-brawler' || def.outfitStyle === 'volt-monk'
          ? 'spiky'
          : def.outfitStyle === 'street-dread'
            ? 'dreads'
            : def.outfitStyle === 'frost-valkyrie'
              ? 'ponytail'
              : 'default';

  if (def.outfitStyle === 'pubg-tactical') {
    const helmet = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.145, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65)),
      metalMat,
    );
    helmet.position.set(0, 0.115, -0.008);
    helmet.castShadow = true;
    const visorShield = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.145, 0.147, 0.1, 18, 1, false, -1.05, 2.1)),
      metalMat,
    );
    visorShield.position.set(0, 0.105, 0.01);
    const visorGlass = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.17, 0.044, 0.05)), visorMat);
    visorGlass.position.set(0, 0.108, 0.128);
    const tie = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.04, 0.27, 0.018)), leatherMat);
    tie.position.set(0, 0.08, 0.116);
    Head.add(helmet, visorShield, visorGlass);
    Chest.add(tie);
  } else if (def.outfitStyle === 'oni-boss') {
    attachHairVariant(Head, 'spiky', hairMat, regGeo);
    const oniMask = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.15, 0.09, 0.06)),
      metalMat,
    );
    oniMask.position.set(0, 0.055, 0.085);
    Head.add(oniMask);
    attachAccessory('oni-horns', bones, { accent: accentMat, metal: metalMat, visor: visorMat }, regGeo);
    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.12, 0.18)), metalMat);
      pauldron.position.set(s * 0.22, 0.18, 0);
      pauldron.rotation.z = s * -0.25;
      pauldron.castShadow = true;
      Chest.add(pauldron);
    }
  } else if (def.outfitStyle === 'heavy-juggernaut') {
    const helm = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.14, 0.155, 0.24, 14)),
      metalMat,
    );
    helm.position.set(0, 0.11, 0);
    const slit = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.19, 0.032, 0.06)), accentMat);
    slit.position.set(0, 0.115, 0.13);
    Head.add(helm, slit);
    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 0.14, 0.21)), metalMat);
      pauldron.position.set(s * 0.24, 0.18, 0);
      pauldron.rotation.z = s * -0.22;
      pauldron.castShadow = true;
      Chest.add(pauldron);
    }
  } else if (def.outfitStyle === 'cyber-assassin') {
    const hood = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.138, 16, 14)), secondaryMat);
    hood.position.set(0, 0.115, -0.015);
    hood.scale.set(1.02, 1.06, 1.06);
    const visor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.18, 0.04, 0.05)), accentMat);
    visor.position.set(0, 0.102, 0.115);
    Head.add(hood, visor);
    attachAccessory('scarf', bones, { accent: accentMat, metal: metalMat, visor: visorMat }, regGeo);
  } else if (def.outfitStyle === 'shinobi-ninja') {
    attachHairVariant(Head, hairChoice, hairMat, regGeo);
    const mask = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.095, 0.088, 0.075, 12)), secondaryMat);
    mask.position.set(0, 0.052, 0.025);
    Head.add(mask);
    attachAccessory('scarf', bones, { accent: accentMat, metal: metalMat, visor: visorMat }, regGeo);
  } else {
    attachHairVariant(Head, hairChoice, hairMat, regGeo);
    if (def.outfitStyle === 'anime-striker' || def.outfitStyle === 'frost-valkyrie') {
      const skirt = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.132, 0.205, 0.24, 14)),
        secondaryMat,
      );
      skirt.position.y = -0.09;
      skirt.castShadow = true;
      Hips.add(skirt);
    }
  }

  if (customization?.accessory && customization.accessory !== 'none') {
    attachAccessory(
      customization.accessory,
      bones,
      { accent: accentMat, metal: metalMat, visor: visorMat },
      regGeo,
    );
  }

  attachWeaponToRig(
    weaponToUse,
    bones,
    { metal: metalMat, accent: accentMat, leather: leatherMat },
    regGeo,
  );

  const mixer = new THREE.AnimationMixer(root);
  const clips = getFighterAnimationClips();
  const actions: Partial<Record<FighterAnimState, THREE.AnimationAction>> = {};

  (Object.keys(clips) as FighterAnimState[]).forEach((state) => {
    const action = mixer.clipAction(clips[state]);
    if (LOOP_ONCE_STATES.has(state)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    actions[state] = action;
  });

  let currentState: FighterAnimState = 'idle';
  const ikState = createIkRigState(bones);
  actions.idle?.play();

  const playAnimation = (nextState: FighterAnimState, fadeSec = 0.1) => {
    if (nextState === currentState) return;
    const prevAction = actions[currentState];
    const nextAction = actions[nextState] ?? actions.idle;
    if (!nextAction) return;

    for (const act of Object.values(actions)) {
      if (act && act !== nextAction && act !== prevAction && act.isRunning()) {
        act.stop();
      }
    }

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, fadeSec, false);
    }
    currentState = nextState;
  };

  const setHitFlash = (active: boolean) => {
    for (const m of [primaryMat, secondaryMat]) {
      m.emissive.set(active ? '#FFFFFF' : '#000000');
      m.emissiveIntensity = active ? 0.45 : 0;
    }
  };

  const update = (dt: number, ik?: IkPostOptions) => {
    mixer.update(dt);
    if (ik) {
      const dx = ik.opponentX - ik.fighterX;
      const dz = ik.opponentZ - ik.fighterZ;
      const cosY = Math.cos(ik.yaw);
      const sinY = Math.sin(ik.yaw);
      const localOppX = dx * cosY - dz * sinY;
      const localOppZ = dx * sinY + dz * cosY;

      applyBiomechanicalPostPass(root, bones, mixer, {
        animState: currentState,
        vx: ik.vx,
        vy: ik.vy,
        vz: ik.vz,
        yaw: ik.yaw,
        isGrounded: ik.isGrounded,
        bodyScale: def.bodyScale,
        opponentDirLocalX: localOppX,
        opponentDirLocalZ: localOppZ,
        dt,
        state: ikState,
      });
    }
  };

  return {
    root,
    mixer,
    actions,
    bones,
    currentState,
    bodyScale: def.bodyScale,
    materialsToFlash: [primaryMat, secondaryMat],
    playAnimation,
    setHitFlash,
    update,
    dispose: () => {
      mixer.stopAllAction();
      disposables.geo.forEach((g) => g.dispose());
      disposables.mat.forEach((m) => m.dispose());
      disposables.tex.forEach((t) => t.dispose());
    },
  };
}

function headBoneOr(b: THREE.Bone): THREE.Bone {
  return b;
}

export interface CompanionVisualHandle {
  group: THREE.Group;
  update: (timeSec: number, ownerX: number, ownerY: number, ownerZ: number, ownerYaw: number, dt: number) => void;
  dispose: () => void;
}

export function buildCompanionVisual(companionId: CompanionId): CompanionVisualHandle | null {
  if (companionId === 'none') return null;
  const def = COMPANIONS[companionId];
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: 0.45,
    metalness: 0.35,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    emissive: def.accentColor,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  mats.push(bodyMat, glowMat);

  const torsoGeo = new THREE.CapsuleGeometry(0.11, 0.24, 6, 10);
  torsoGeo.rotateX(Math.PI * 0.5);
  const headGeo = new THREE.SphereGeometry(0.095, 10, 10);
  const earGeo = new THREE.ConeGeometry(0.03, 0.08, 4);
  const wingGeo = new THREE.BoxGeometry(0.28, 0.02, 0.14);
  geos.push(torsoGeo, headGeo, earGeo, wingGeo);

  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.castShadow = true;
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.position.set(0, 0.08, 0.18);
  head.castShadow = true;
  group.add(torso, head);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, glowMat);
    ear.position.set(s * 0.055, 0.16, 0.16);
    ear.rotation.z = s * -0.25;
    group.add(ear);

    const eye = new THREE.Mesh(earGeo, glowMat);
    eye.scale.set(0.4, 0.3, 0.4);
    eye.position.set(s * 0.04, 0.095, 0.26);
    group.add(eye);
  }

  let wings: THREE.Mesh[] = [];
  if (companionId === 'ember-dragon') {
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, glowMat);
      w.position.set(s * 0.18, 0.08, 0.02);
      w.rotation.z = s * 0.35;
      group.add(w);
      wings.push(w);
    }
  }

  const tail = new THREE.Mesh(earGeo, glowMat);
  tail.position.set(0, 0.08, -0.22);
  tail.rotation.x = -0.8;
  group.add(tail);

  return {
    group,
    update: (timeSec, ox, oy, oz, yaw, dt) => {
      const sideX = -Math.cos(yaw);
      const sideZ = Math.sin(yaw);
      const targetX = ox + sideX * 0.85 - Math.sin(yaw) * 0.45;
      const targetZ = oz + sideZ * 0.85 - Math.cos(yaw) * 0.45;
      const hoverY =
        companionId === 'ember-dragon'
          ? oy + 1.08 + Math.sin(timeSec * 4.5) * 0.14
          : oy + 0.24 + Math.abs(Math.sin(timeSec * 5)) * 0.06;

      const lerpAlpha = Math.min(1, dt * 8);
      group.position.x += (targetX - group.position.x) * lerpAlpha;
      group.position.y += (hoverY - group.position.y) * lerpAlpha;
      group.position.z += (targetZ - group.position.z) * lerpAlpha;
      group.rotation.y = yaw;

      wings.forEach((w, idx) => {
        const s = idx === 0 ? -1 : 1;
        w.rotation.z = s * (0.28 + Math.sin(timeSec * 11) * 0.38);
      });
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
