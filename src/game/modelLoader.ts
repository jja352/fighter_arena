import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  detectHumanoidBoneMap,
  getFighterAnimationClips,
  HumanoidBoneKey,
  retargetClipToRig,
} from './animations';
import { CharacterRigHandle, IkPostOptions } from './characterBuilder';
import { applyBiomechanicalPostPass, createIkRigState } from './ikSolver';
import { FighterAnimState, ModelInspectionReport } from './types';

export interface LoadedCustomModel {
  report: ModelInspectionReport;
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const customModelSlots: Record<'slot-1' | 'slot-2', LoadedCustomModel | null> = {
  'slot-1': null,
  'slot-2': null,
};

export function setCustomFighterModel(
  slot: 'slot-1' | 'slot-2',
  model: LoadedCustomModel | null,
) {
  customModelSlots[slot] = model;
}

export function getCustomFighterModel(
  slot: 'slot-1' | 'slot-2',
): LoadedCustomModel | null {
  return customModelSlots[slot];
}

const REQUIRED_BONES: HumanoidBoneKey[] = [
  'Hips',
  'Spine',
  'Chest',
  'Head',
  'LeftArm',
  'LeftForeArm',
  'RightArm',
  'RightForeArm',
  'LeftUpLeg',
  'LeftLeg',
  'RightUpLeg',
  'RightLeg',
];

export function inspectLoadedModel(
  fileName: string,
  format: 'glb' | 'gltf' | 'fbx',
  sceneRoot: THREE.Object3D,
  animations: THREE.AnimationClip[],
): ModelInspectionReport {
  let meshCount = 0;
  let skinnedMeshCount = 0;
  let boneCount = 0;

  sceneRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      skinnedMeshCount += 1;
    }
    if ((obj as THREE.Bone).isBone) {
      boneCount += 1;
    }
  });

  const boneMap = detectHumanoidBoneMap(sceneRoot);
  const missingBones = REQUIRED_BONES.filter((b) => !boneMap[b]);
  const isRigged = skinnedMeshCount > 0 && boneCount >= 8;

  const warnings: string[] = [];
  if (meshCount === 0) {
    warnings.push('No 3D meshes found inside this model file.');
  }
  if (!isRigged) {
    warnings.push(
      'Model has no SkinnedMesh skeleton. Rig it in Blender or Mixamo with standard humanoid bones before exporting.',
    );
  } else if (missingBones.length > 0) {
    warnings.push(
      `Missing standard humanoid bone names: ${missingBones.slice(0, 5).join(', ')}. Procedural retargeting will skip unmapped joints.`,
    );
  }
  if (animations.length === 0 && isRigged) {
    warnings.push(
      'No embedded clips found — automatically retargeted 30 built-in martial-arts skeletal clips onto the detected skeleton.',
    );
  }

  return {
    fileName,
    format,
    meshCount,
    skinnedMeshCount,
    boneCount,
    animationCount: animations.length,
    animationNames: animations.map((c) => c.name || 'UnnamedClip'),
    mappedBoneCount: Object.keys(boneMap).length,
    missingBones,
    isRigged,
    warnings,
  };
}

export async function parse3DModelFile(file: File): Promise<LoadedCustomModel> {
  const lower = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lower.endsWith('.fbx')) {
    const fbxLoader = new FBXLoader();
    const fbxGroup = fbxLoader.parse(buffer, '');
    const clips = fbxGroup.animations ?? [];
    const report = inspectLoadedModel(file.name, 'fbx', fbxGroup, clips);
    return { report, scene: fbxGroup, clips };
  }

  const format: 'glb' | 'gltf' = lower.endsWith('.gltf') ? 'gltf' : 'glb';
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf) => {
        const report = inspectLoadedModel(
          file.name,
          format,
          gltf.scene,
          gltf.animations ?? [],
        );
        resolve({
          report,
          scene: gltf.scene,
          clips: gltf.animations ?? [],
        });
      },
      (err) => reject(err),
    );
  });
}

function matchEmbeddedClip(
  clips: THREE.AnimationClip[],
  state: FighterAnimState,
): THREE.AnimationClip | undefined {
  const keywords: Record<FighterAnimState, string[]> = {
    idle: ['idle', 'stance', 'guard', 'breath'],
    walk: ['walk', 'step'],
    run: ['run', 'jog'],
    sprint: ['sprint', 'dash', 'fast'],
    crouch: ['crouch', 'duck'],
    jump: ['jump', 'leap'],
    land: ['land'],
    dodge: ['dodge', 'roll', 'evade', 'sidestep'],
    backwardEscape: ['back', 'retreat', 'escape'],
    punch: ['punch', 'jab', 'hit1'],
    heavyPunch: ['hook', 'heavy', 'cross'],
    comboPunch: ['combo', 'cross'],
    uppercut: ['uppercut'],
    kick: ['kick', 'frontkick'],
    heavyKick: ['roundhouse', 'spin'],
    kneeStrike: ['knee', 'clinch'],
    lowSweep: ['sweep', 'low'],
    jumpPunch: ['airpunch', 'jumppunch'],
    flyingKick: ['flyingkick', 'jumpkick'],
    special: ['special', 'power', 'slash', 'super'],
    block: ['block', 'guard', 'defend'],
    hit: ['hit', 'damage', 'hurt'],
    hitHigh: ['hithigh', 'headhit'],
    hitMid: ['hitmid', 'gut'],
    hitLow: ['hitlow', 'stumble'],
    knockback: ['knockback', 'flyback'],
    knockdown: ['knockdown', 'fall', 'down'],
    getup: ['getup', 'standup', 'rise'],
    victory: ['victory', 'win', 'taunt'],
    defeat: ['defeat', 'lose', 'death'],
  };
  const keys = keywords[state];
  return clips.find((c) => {
    const name = c.name.toLowerCase();
    return keys.some((k) => name.includes(k));
  });
}

export function buildRigFromLoadedModel(
  loaded: LoadedCustomModel,
): CharacterRigHandle {
  const root = new THREE.Group();
  const modelClone = loaded.scene.clone(true);

  const box = new THREE.Box3().setFromObject(modelClone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const targetHeight = 1.76;
  const scaleFactor = size.y > 0.05 ? targetHeight / size.y : 1;
  modelClone.scale.setScalar(scaleFactor);

  box.setFromObject(modelClone);
  const center = new THREE.Vector3();
  box.getCenter(center);
  modelClone.position.x -= center.x;
  modelClone.position.z -= center.z;
  modelClone.position.y -= box.min.y;

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  modelClone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mat = (obj as THREE.Mesh).material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        flashMaterials.push(mat);
      }
    }
  });

  root.add(modelClone);

  const boneMap = detectHumanoidBoneMap(modelClone);
  const ikState = createIkRigState(boneMap);
  const mixer = new THREE.AnimationMixer(modelClone);
  const fallbackClips = getFighterAnimationClips();
  const actions: Partial<Record<FighterAnimState, THREE.AnimationAction>> = {};

  (Object.keys(fallbackClips) as FighterAnimState[]).forEach((state) => {
    const embedded = matchEmbeddedClip(loaded.clips, state);
    const clipToUse =
      embedded ??
      retargetClipToRig(fallbackClips[state], boneMap, false, ikState.restQuats);
    const action = mixer.clipAction(clipToUse);
    if (
      state === 'idle' ||
      state === 'walk' ||
      state === 'run' ||
      state === 'sprint' ||
      state === 'crouch' ||
      state === 'block' ||
      state === 'victory'
    ) {
      action.setLoop(THREE.LoopRepeat, Infinity);
    } else {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[state] = action;
  });

  let currentState: FighterAnimState = 'idle';
  actions.idle?.play();

  const playAnimation = (nextState: FighterAnimState, fadeSec = 0.1) => {
    if (nextState === currentState) return;
    const prev = actions[currentState];
    const next = actions[nextState] ?? actions.idle;
    if (!next) return;

    for (const act of Object.values(actions)) {
      if (act && act !== next && act !== prev && act.isRunning()) {
        act.stop();
      }
    }

    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    currentState = nextState;
  };

  return {
    root,
    mixer,
    actions,
    bones: boneMap,
    currentState,
    bodyScale: 1,
    materialsToFlash: flashMaterials,
    playAnimation,
    setHitFlash: (active: boolean) => {
      for (const m of flashMaterials) {
        m.emissive.set(active ? '#FFFFFF' : '#000000');
        m.emissiveIntensity = active ? 0.35 : 0;
      }
    },
    update: (dt: number, ik?: IkPostOptions) => {
      mixer.update(dt);
      if (ik) {
        const dx = ik.opponentX - ik.fighterX;
        const dz = ik.opponentZ - ik.fighterZ;
        const cosY = Math.cos(ik.yaw);
        const sinY = Math.sin(ik.yaw);
        applyBiomechanicalPostPass(root, boneMap, mixer, {
          animState: currentState,
          vx: ik.vx,
          vy: ik.vy,
          vz: ik.vz,
          yaw: ik.yaw,
          isGrounded: ik.isGrounded,
          bodyScale: 1,
          opponentDirLocalX: dx * cosY - dz * sinY,
          opponentDirLocalZ: dx * sinY + dz * cosY,
          dt,
          state: ikState,
        });
      }
    },
    dispose: () => {
      mixer.stopAllAction();
    },
  };
}
