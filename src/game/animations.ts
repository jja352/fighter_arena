import * as THREE from 'three';
import { FighterAnimState } from './types';

export type HumanoidBoneKey =
  | 'Hips'
  | 'Spine'
  | 'Chest'
  | 'Neck'
  | 'Head'
  | 'LeftShoulder'
  | 'LeftArm'
  | 'LeftForeArm'
  | 'LeftHand'
  | 'RightShoulder'
  | 'RightArm'
  | 'RightForeArm'
  | 'RightHand'
  | 'LeftUpLeg'
  | 'LeftLeg'
  | 'LeftFoot'
  | 'RightUpLeg'
  | 'RightLeg'
  | 'RightFoot';

type PoseEulerMap = Partial<Record<HumanoidBoneKey, [number, number, number]>>;

interface KeyframePose {
  time: number;
  hipsPos?: [number, number, number];
  rot: PoseEulerMap;
}

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _prevQuat = new THREE.Quaternion();

function buildClipFromPoses(
  name: FighterAnimState,
  duration: number,
  poses: KeyframePose[],
): THREE.AnimationClip {
  const boneSet = new Set<HumanoidBoneKey>();
  let hasHipsPos = false;
  for (const p of poses) {
    if (p.hipsPos) hasHipsPos = true;
    for (const k of Object.keys(p.rot) as HumanoidBoneKey[]) {
      boneSet.add(k);
    }
  }

  const tracks: THREE.KeyframeTrack[] = [];

  if (hasHipsPos) {
    const times: number[] = [];
    const values: number[] = [];
    for (const p of poses) {
      times.push(p.time);
      const hp = p.hipsPos ?? [0, 0.89, 0];
      values.push(hp[0], hp[1], hp[2]);
    }
    tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, values));
  }

  for (const bone of boneSet) {
    const times: number[] = [];
    const values: number[] = [];
    let hasPrev = false;
    for (const p of poses) {
      times.push(p.time);
      const r = p.rot[bone] ?? [0, 0, 0];
      _euler.set(r[0], r[1], r[2], 'XYZ');
      _quat.setFromEuler(_euler).normalize();
      if (_quat.w < 0 && !hasPrev) {
        _quat.set(-_quat.x, -_quat.y, -_quat.z, -_quat.w);
      } else if (hasPrev && _prevQuat.dot(_quat) < 0) {
        _quat.set(-_quat.x, -_quat.y, -_quat.z, -_quat.w);
      }
      _prevQuat.copy(_quat);
      hasPrev = true;
      values.push(_quat.x, _quat.y, _quat.z, _quat.w);
    }
    tracks.push(
      new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values),
    );
  }

  return new THREE.AnimationClip(name, duration, tracks);
}

// Natural orthodox martial-arts stance (athletic hip angle, chin tucked, staggered feet, fists guarding cheekbones)
const GUARD_STANCE: PoseEulerMap = {
  Hips: [0.06, -0.34, 0],
  Spine: [0.09, 0.12, 0.02],
  Chest: [0.1, 0.15, 0],
  Neck: [-0.08, 0.1, 0],
  Head: [-0.06, 0.14, 0],
  LeftShoulder: [0.04, 0.08, -0.06],
  LeftArm: [-0.88, 0.22, 0.24],
  LeftForeArm: [-1.72, 0, -0.22],
  LeftHand: [0.05, 0.15, 0],
  RightShoulder: [0.04, -0.1, 0.06],
  RightArm: [-1.02, -0.24, -0.26],
  RightForeArm: [-1.92, 0, 0.24],
  RightHand: [0.05, -0.15, 0],
  LeftUpLeg: [-0.36, 0.1, 0.11],
  LeftLeg: [0.48, 0, 0],
  LeftFoot: [-0.14, 0, -0.04],
  RightUpLeg: [0.24, -0.14, -0.12],
  RightLeg: [0.36, 0, 0],
  RightFoot: [-0.24, 0, 0.04],
};

function mergePose(base: PoseEulerMap, over: PoseEulerMap): PoseEulerMap {
  return { ...base, ...over };
}

let cachedClips: Record<FighterAnimState, THREE.AnimationClip> | null = null;

export function getFighterAnimationClips(): Record<
  FighterAnimState,
  THREE.AnimationClip
> {
  if (cachedClips) return cachedClips;

  cachedClips = {
    // 1. Dynamic weight-shifting boxing/martial idle (never static)
    idle: buildClipFromPoses('idle', 1.6, [
      {
        time: 0,
        hipsPos: [0, 0.88, 0],
        rot: GUARD_STANCE,
      },
      {
        time: 0.4,
        hipsPos: [-0.025, 0.85, 0.025],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.08, -0.38, -0.03],
          Spine: [0.11, 0.16, 0.03],
          Chest: [0.12, 0.18, 0.02],
          LeftArm: [-0.96, 0.26, 0.26],
          RightArm: [-1.06, -0.24, -0.24],
          LeftUpLeg: [-0.46, 0.1, 0.11],
          LeftLeg: [0.6, 0, 0],
          LeftFoot: [-0.16, 0, 0],
          RightUpLeg: [0.2, -0.14, -0.12],
          RightLeg: [0.42, 0, 0],
        }),
      },
      {
        time: 0.8,
        hipsPos: [0, 0.89, 0],
        rot: mergePose(GUARD_STANCE, {
          Chest: [0.08, 0.12, 0],
          LeftArm: [-0.84, 0.2, 0.22],
          RightArm: [-0.98, -0.26, -0.28],
        }),
      },
      {
        time: 1.2,
        hipsPos: [0.02, 0.855, -0.015],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.07, -0.28, 0.03],
          Spine: [0.11, 0.1, -0.02],
          Chest: [0.12, 0.12, -0.02],
          LeftArm: [-0.92, 0.2, 0.22],
          RightArm: [-1.08, -0.26, -0.28],
          LeftUpLeg: [-0.34, 0.1, 0.11],
          LeftLeg: [0.48, 0, 0],
          RightUpLeg: [0.14, -0.14, -0.12],
          RightLeg: [0.54, 0, 0],
        }),
      },
      {
        time: 1.6,
        hipsPos: [0, 0.88, 0],
        rot: GUARD_STANCE,
      },
    ]),

    // 2. Natural 9-keyframe combat footwork walk (heel-to-toe ankle roll + counter-torsion)
    walk: buildClipFromPoses('walk', 0.84, [
      {
        time: 0,
        hipsPos: [0, 0.87, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.06, -0.22, -0.04],
          Spine: [0.08, 0.12, 0.03],
          Chest: [0.08, 0.14, 0.03],
          LeftUpLeg: [-0.46, 0.05, 0.08],
          LeftLeg: [0.28, 0, 0],
          LeftFoot: [0.22, 0, 0], // heel strike
          RightUpLeg: [0.34, -0.05, -0.08],
          RightLeg: [0.24, 0, 0],
          RightFoot: [-0.42, 0, 0], // toe push-off
          LeftArm: [-0.72, 0.14, 0.24],
          RightArm: [-1.08, -0.22, -0.24],
        }),
      },
      {
        time: 0.105,
        hipsPos: [0, 0.845, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.07, -0.16, -0.02],
          LeftUpLeg: [-0.3, 0.04, 0.08],
          LeftLeg: [0.44, 0, 0],
          LeftFoot: [-0.14, 0, 0], // flat load absorption
          RightUpLeg: [0.16, -0.04, -0.08],
          RightLeg: [0.68, 0, 0],
          RightFoot: [-0.3, 0, 0],
        }),
      },
      {
        time: 0.21,
        hipsPos: [0, 0.9, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.05, -0.1, 0.03],
          Spine: [0.08, 0.04, -0.02],
          Chest: [0.08, 0.06, -0.02],
          LeftUpLeg: [-0.08, 0.02, 0.07],
          LeftLeg: [0.16, 0, 0],
          LeftFoot: [-0.08, 0, 0],
          RightUpLeg: [-0.24, -0.02, -0.07],
          RightLeg: [0.85, 0, 0], // passing knee swing
          RightFoot: [-0.12, 0, 0],
          LeftArm: [-0.9, 0.18, 0.24],
          RightArm: [-0.9, -0.18, -0.24],
        }),
      },
      {
        time: 0.315,
        hipsPos: [0, 0.89, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.06, 0.02, 0.04],
          LeftUpLeg: [0.18, 0.04, 0.08],
          LeftLeg: [0.18, 0, 0],
          LeftFoot: [-0.24, 0, 0],
          RightUpLeg: [-0.46, -0.04, -0.08],
          RightLeg: [0.42, 0, 0],
          RightFoot: [0.14, 0, 0],
        }),
      },
      {
        time: 0.42,
        hipsPos: [0, 0.87, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.06, 0.08, 0.04],
          Spine: [0.08, -0.06, -0.03],
          Chest: [0.08, -0.08, -0.03],
          LeftUpLeg: [0.34, 0.05, 0.08],
          LeftLeg: [0.24, 0, 0],
          LeftFoot: [-0.42, 0, 0],
          RightUpLeg: [-0.46, -0.05, -0.08],
          RightLeg: [0.28, 0, 0],
          RightFoot: [0.22, 0, 0],
          LeftArm: [-1.08, 0.22, 0.24],
          RightArm: [-0.72, -0.14, -0.24],
        }),
      },
      {
        time: 0.525,
        hipsPos: [0, 0.845, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.07, 0.02, 0.02],
          LeftUpLeg: [0.16, 0.04, 0.08],
          LeftLeg: [0.68, 0, 0],
          LeftFoot: [-0.3, 0, 0],
          RightUpLeg: [-0.3, -0.04, -0.08],
          RightLeg: [0.44, 0, 0],
          RightFoot: [-0.14, 0, 0],
        }),
      },
      {
        time: 0.63,
        hipsPos: [0, 0.9, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.05, -0.06, -0.03],
          Spine: [0.08, 0.06, 0.02],
          Chest: [0.08, 0.08, 0.02],
          LeftUpLeg: [-0.24, 0.02, 0.07],
          LeftLeg: [0.85, 0, 0],
          LeftFoot: [-0.12, 0, 0],
          RightUpLeg: [-0.08, -0.02, -0.07],
          RightLeg: [0.16, 0, 0],
          RightFoot: [-0.08, 0, 0],
          LeftArm: [-0.9, 0.18, 0.24],
          RightArm: [-0.9, -0.18, -0.24],
        }),
      },
      {
        time: 0.735,
        hipsPos: [0, 0.89, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.06, -0.16, -0.04],
          LeftUpLeg: [-0.46, 0.04, 0.08],
          LeftLeg: [0.42, 0, 0],
          LeftFoot: [0.14, 0, 0],
          RightUpLeg: [0.18, -0.04, -0.08],
          RightLeg: [0.18, 0, 0],
          RightFoot: [-0.24, 0, 0],
        }),
      },
      {
        time: 0.84,
        hipsPos: [0, 0.87, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.06, -0.22, -0.04],
          Spine: [0.08, 0.12, 0.03],
          Chest: [0.08, 0.14, 0.03],
          LeftUpLeg: [-0.46, 0.05, 0.08],
          LeftLeg: [0.28, 0, 0],
          LeftFoot: [0.22, 0, 0],
          RightUpLeg: [0.34, -0.05, -0.08],
          RightLeg: [0.24, 0, 0],
          RightFoot: [-0.42, 0, 0],
          LeftArm: [-0.72, 0.14, 0.24],
          RightArm: [-1.08, -0.22, -0.24],
        }),
      },
    ]),

    // 3. Athletic Combat Run
    run: buildClipFromPoses('run', 0.56, [
      {
        time: 0,
        hipsPos: [0, 0.84, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.16, 0.12, -0.04],
          Spine: [0.18, -0.1, 0.03],
          Chest: [0.14, -0.1, 0.03],
          Head: [-0.22, 0.06, 0],
          LeftUpLeg: [-0.88, 0, 0.06],
          LeftLeg: [0.75, 0, 0],
          LeftFoot: [0.18, 0, 0],
          RightUpLeg: [0.62, 0, -0.06],
          RightLeg: [0.42, 0, 0],
          RightFoot: [-0.48, 0, 0],
          LeftArm: [0.58, 0, 0.18],
          LeftForeArm: [-1.48, 0, 0],
          RightArm: [-0.98, 0, -0.18],
          RightForeArm: [-1.68, 0, 0],
        }),
      },
      {
        time: 0.14,
        hipsPos: [0, 0.91, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.14, 0, 0],
          Spine: [0.16, 0, 0],
          Head: [-0.18, 0, 0],
          LeftUpLeg: [-0.25, 0, 0.06],
          LeftLeg: [0.42, 0, 0],
          RightUpLeg: [-0.32, 0, -0.06],
          RightLeg: [1.32, 0, 0],
          LeftArm: [-0.2, 0, 0.18],
          RightArm: [-0.35, 0, -0.18],
        }),
      },
      {
        time: 0.28,
        hipsPos: [0, 0.84, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.16, -0.12, 0.04],
          Spine: [0.18, 0.1, -0.03],
          Chest: [0.14, 0.1, -0.03],
          Head: [-0.22, -0.06, 0],
          LeftUpLeg: [0.62, 0, 0.06],
          LeftLeg: [0.42, 0, 0],
          LeftFoot: [-0.48, 0, 0],
          RightUpLeg: [-0.88, 0, -0.06],
          RightLeg: [0.75, 0, 0],
          RightFoot: [0.18, 0, 0],
          LeftArm: [-0.98, 0, 0.18],
          LeftForeArm: [-1.68, 0, 0],
          RightArm: [0.58, 0, -0.18],
          RightForeArm: [-1.48, 0, 0],
        }),
      },
      {
        time: 0.42,
        hipsPos: [0, 0.91, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.14, 0, 0],
          Spine: [0.16, 0, 0],
          Head: [-0.18, 0, 0],
          LeftUpLeg: [-0.32, 0, 0.06],
          LeftLeg: [1.32, 0, 0],
          RightUpLeg: [-0.25, 0, -0.06],
          RightLeg: [0.42, 0, 0],
          LeftArm: [-0.35, 0, 0.18],
          RightArm: [-0.2, 0, -0.18],
        }),
      },
      {
        time: 0.56,
        hipsPos: [0, 0.84, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.16, 0.12, -0.04],
          Spine: [0.18, -0.1, 0.03],
          Chest: [0.14, -0.1, 0.03],
          Head: [-0.22, 0.06, 0],
          LeftUpLeg: [-0.88, 0, 0.06],
          LeftLeg: [0.75, 0, 0],
          LeftFoot: [0.18, 0, 0],
          RightUpLeg: [0.62, 0, -0.06],
          RightLeg: [0.42, 0, 0],
          RightFoot: [-0.48, 0, 0],
          LeftArm: [0.58, 0, 0.18],
          LeftForeArm: [-1.48, 0, 0],
          RightArm: [-0.98, 0, -0.18],
          RightForeArm: [-1.68, 0, 0],
        }),
      },
    ]),

    // 4. Aggressive Forward Sprint
    sprint: buildClipFromPoses('sprint', 0.44, [
      {
        time: 0,
        hipsPos: [0, 0.82, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.26, 0.14, -0.05],
          Spine: [0.25, -0.12, 0.04],
          Chest: [0.22, -0.12, 0.04],
          Head: [-0.35, 0.05, 0],
          LeftUpLeg: [-1.08, 0, 0.06],
          LeftLeg: [0.85, 0, 0],
          LeftFoot: [0.2, 0, 0],
          RightUpLeg: [0.76, 0, -0.06],
          RightLeg: [0.55, 0, 0],
          RightFoot: [-0.52, 0, 0],
          LeftArm: [0.82, 0, 0.18],
          LeftForeArm: [-1.68, 0, 0],
          RightArm: [-1.22, 0, -0.18],
          RightForeArm: [-1.78, 0, 0],
        }),
      },
      {
        time: 0.11,
        hipsPos: [0, 0.89, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.24, 0, 0],
          Spine: [0.24, 0, 0],
          Head: [-0.32, 0, 0],
          LeftUpLeg: [-0.3, 0, 0.06],
          LeftLeg: [0.48, 0, 0],
          RightUpLeg: [-0.36, 0, -0.06],
          RightLeg: [1.45, 0, 0],
        }),
      },
      {
        time: 0.22,
        hipsPos: [0, 0.82, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.26, -0.14, 0.05],
          Spine: [0.25, 0.12, -0.04],
          Chest: [0.22, 0.12, -0.04],
          Head: [-0.35, -0.05, 0],
          LeftUpLeg: [0.76, 0, 0.06],
          LeftLeg: [0.55, 0, 0],
          LeftFoot: [-0.52, 0, 0],
          RightUpLeg: [-1.08, 0, -0.06],
          RightLeg: [0.85, 0, 0],
          RightFoot: [0.2, 0, 0],
          LeftArm: [-1.22, 0, 0.18],
          LeftForeArm: [-1.78, 0, 0],
          RightArm: [0.82, 0, -0.18],
          RightForeArm: [-1.68, 0, 0],
        }),
      },
      {
        time: 0.33,
        hipsPos: [0, 0.89, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.24, 0, 0],
          Spine: [0.24, 0, 0],
          Head: [-0.32, 0, 0],
          LeftUpLeg: [-0.36, 0, 0.06],
          LeftLeg: [1.45, 0, 0],
          RightUpLeg: [-0.3, 0, -0.06],
          RightLeg: [0.48, 0, 0],
        }),
      },
      {
        time: 0.44,
        hipsPos: [0, 0.82, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.26, 0.14, -0.05],
          Spine: [0.25, -0.12, 0.04],
          Chest: [0.22, -0.12, 0.04],
          Head: [-0.35, 0.05, 0],
          LeftUpLeg: [-1.08, 0, 0.06],
          LeftLeg: [0.85, 0, 0],
          LeftFoot: [0.2, 0, 0],
          RightUpLeg: [0.76, 0, -0.06],
          RightLeg: [0.55, 0, 0],
          RightFoot: [-0.52, 0, 0],
          LeftArm: [0.82, 0, 0.18],
          LeftForeArm: [-1.68, 0, 0],
          RightArm: [-1.22, 0, -0.18],
          RightForeArm: [-1.78, 0, 0],
        }),
      },
    ]),

    // 5. Low Ducking Crouch
    crouch: buildClipFromPoses('crouch', 0.9, [
      {
        time: 0,
        hipsPos: [0, 0.56, 0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.22, -0.32, 0],
          Spine: [0.24, 0.1, 0],
          Chest: [0.2, 0.12, 0],
          Head: [-0.34, 0.1, 0],
          LeftUpLeg: [-1.18, 0.12, 0.18],
          LeftLeg: [1.58, 0, 0],
          LeftFoot: [-0.46, 0, 0],
          RightUpLeg: [-0.88, -0.12, -0.18],
          RightLeg: [1.68, 0, 0],
          RightFoot: [-0.46, 0, 0],
          LeftArm: [-1.02, 0.18, 0.2],
          LeftForeArm: [-1.95, 0, 0],
          RightArm: [-1.08, -0.2, -0.2],
          RightForeArm: [-2.05, 0, 0],
        }),
      },
      {
        time: 0.45,
        hipsPos: [0, 0.54, 0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.24, -0.32, 0],
          Spine: [0.26, 0.1, 0],
          Chest: [0.22, 0.12, 0],
          Head: [-0.36, 0.1, 0],
          LeftUpLeg: [-1.2, 0.12, 0.18],
          LeftLeg: [1.62, 0, 0],
          RightUpLeg: [-0.9, -0.12, -0.18],
          RightLeg: [1.72, 0, 0],
        }),
      },
      {
        time: 0.9,
        hipsPos: [0, 0.56, 0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.22, -0.32, 0],
          Spine: [0.24, 0.1, 0],
          Chest: [0.2, 0.12, 0],
          Head: [-0.34, 0.1, 0],
          LeftUpLeg: [-1.18, 0.12, 0.18],
          LeftLeg: [1.58, 0, 0],
          RightUpLeg: [-0.88, -0.12, -0.18],
          RightLeg: [1.68, 0, 0],
        }),
      },
    ]),

    jump: buildClipFromPoses('jump', 0.5, [
      {
        time: 0,
        hipsPos: [0, 0.92, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.06, -0.15, 0],
          Spine: [0.08, 0.08, 0],
          LeftUpLeg: [-0.95, 0, 0.12],
          LeftLeg: [1.48, 0, 0],
          RightUpLeg: [-0.55, 0, -0.12],
          RightLeg: [1.05, 0, 0],
          LeftArm: [-1.45, 0.1, 0.45],
          LeftForeArm: [-0.95, 0, 0],
          RightArm: [-1.35, -0.1, -0.45],
          RightForeArm: [-1.05, 0, 0],
        }),
      },
      {
        time: 0.5,
        hipsPos: [0, 0.92, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.1, -0.15, 0],
          LeftUpLeg: [-0.82, 0, 0.12],
          LeftLeg: [1.22, 0, 0],
          RightUpLeg: [-0.46, 0, -0.12],
          RightLeg: [0.92, 0, 0],
          LeftArm: [-1.25, 0.1, 0.36],
          RightArm: [-1.25, -0.1, -0.36],
        }),
      },
    ]),

    land: buildClipFromPoses('land', 0.2, [
      {
        time: 0,
        hipsPos: [0, 0.62, 0.04],
        rot: mergePose(GUARD_STANCE, {
          Spine: [0.24, 0, 0],
          LeftUpLeg: [-0.95, 0, 0.16],
          LeftLeg: [1.48, 0, 0],
          RightUpLeg: [-0.75, 0, -0.16],
          RightLeg: [1.38, 0, 0],
          LeftArm: [-0.62, 0, 0.42],
          RightArm: [-0.62, 0, -0.42],
        }),
      },
      {
        time: 0.2,
        hipsPos: [0, 0.88, 0],
        rot: GUARD_STANCE,
      },
    ]),

    // 6. Snap Boxing Jab (Prep -> Hip Snap Extension -> Recoil)
    punch: buildClipFromPoses('punch', 0.4, [
      { time: 0, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
      {
        time: 0.06,
        hipsPos: [0, 0.85, -0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.09, -0.42, 0],
          Chest: [0.12, 0.24, 0],
          LeftArm: [-0.92, 0.28, 0.22],
          LeftForeArm: [-1.92, 0, 0],
        }),
      },
      {
        time: 0.12,
        hipsPos: [0, 0.86, 0.12],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.1, -0.5, 0],
          Spine: [0.12, -0.14, 0],
          Chest: [0.15, -0.36, 0],
          Neck: [-0.08, 0.14, 0],
          Head: [-0.08, 0.28, 0],
          LeftShoulder: [0.1, 0.28, -0.05],
          LeftArm: [-1.52, 0.12, 0.08],
          LeftForeArm: [-0.12, 0, 0],
          RightArm: [-1.1, -0.25, -0.25],
          RightForeArm: [-2.08, 0, 0.26],
          LeftUpLeg: [-0.52, 0.1, 0.1],
          LeftLeg: [0.56, 0, 0],
          RightUpLeg: [0.34, -0.15, -0.1],
        }),
      },
      {
        time: 0.22,
        hipsPos: [0, 0.86, 0.08],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.1, -0.45, 0],
          Chest: [0.14, -0.32, 0],
          Head: [-0.08, 0.22, 0],
          LeftArm: [-1.45, 0.14, 0.1],
          LeftForeArm: [-0.25, 0, 0],
        }),
      },
      { time: 0.4, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 7. Heavy Stepping Hook / Overhand Cross (4-phase kinetic chain)
    heavyPunch: buildClipFromPoses('heavyPunch', 0.54, [
      { time: 0, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
      {
        // Phase 1: Coil weight onto rear leg, pull right shoulder back
        time: 0.11,
        hipsPos: [0, 0.82, -0.08],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.12, -0.5, 0.04],
          Spine: [0.1, -0.16, 0.04],
          Chest: [0.1, -0.26, 0.04],
          Neck: [-0.06, 0.16, 0],
          Head: [-0.06, 0.3, 0],
          RightShoulder: [-0.1, -0.35, 0.05],
          RightArm: [-0.45, -0.5, -0.55],
          RightForeArm: [-1.55, 0, 0],
          LeftArm: [-1.08, 0.3, 0.15],
          LeftForeArm: [-1.88, 0, 0],
          RightUpLeg: [-0.15, -0.18, -0.15],
          RightLeg: [0.65, 0, 0],
        }),
      },
      {
        // Phase 2 & 3: Explosive hip snap + wide boxing hook impact
        time: 0.22,
        hipsPos: [0, 0.84, 0.16],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.14, 0.52, -0.05],
          Spine: [0.14, 0.24, -0.04],
          Chest: [0.16, 0.36, -0.04],
          Neck: [-0.08, -0.22, 0],
          Head: [-0.1, -0.34, 0],
          RightShoulder: [0.14, 0.38, 0],
          RightArm: [-1.42, 0.32, -0.45],
          RightForeArm: [-1.18, 0, 0.2],
          LeftArm: [-1.05, 0.3, 0.25],
          LeftForeArm: [-2.05, 0, -0.22],
          LeftUpLeg: [-0.56, 0.1, 0.12],
          LeftLeg: [0.64, 0, 0],
          RightUpLeg: [0.42, -0.15, -0.12],
        }),
      },
      {
        // Follow-through weight settle
        time: 0.34,
        hipsPos: [0, 0.85, 0.12],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.12, 0.42, -0.04],
          Chest: [0.14, 0.3, -0.04],
          Neck: [-0.06, -0.16, 0],
          Head: [-0.08, -0.26, 0],
          RightArm: [-1.35, 0.25, -0.3],
          RightForeArm: [-1.3, 0, 0.15],
        }),
      },
      { time: 0.54, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 8. Combo Cross Punch (fast right straight)
    comboPunch: buildClipFromPoses('comboPunch', 0.45, [
      { time: 0, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
      {
        time: 0.08,
        hipsPos: [0, 0.84, -0.04],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.1, -0.42, 0],
          Chest: [0.12, -0.22, 0],
          RightArm: [-0.65, -0.35, -0.28],
          RightForeArm: [-1.75, 0, 0],
        }),
      },
      {
        time: 0.16,
        hipsPos: [0, 0.85, 0.14],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.14, 0.48, 0],
          Spine: [0.12, 0.2, 0],
          Chest: [0.14, 0.34, 0],
          Neck: [-0.08, -0.18, 0],
          Head: [-0.08, -0.32, 0],
          RightShoulder: [0.12, 0.28, 0],
          RightArm: [-1.54, -0.08, -0.1],
          RightForeArm: [-0.1, 0, 0],
          LeftArm: [-0.98, 0.28, 0.22],
          LeftForeArm: [-2.04, 0, -0.22],
          LeftUpLeg: [-0.5, 0.08, 0.12],
          LeftLeg: [0.58, 0, 0],
          RightUpLeg: [0.38, -0.12, -0.12],
        }),
      },
      {
        time: 0.27,
        hipsPos: [0, 0.85, 0.1],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.12, 0.4, 0],
          Chest: [0.14, 0.28, 0],
          Neck: [-0.06, -0.14, 0],
          Head: [-0.08, -0.26, 0],
          RightArm: [-1.45, -0.08, -0.12],
          RightForeArm: [-0.24, 0, 0],
        }),
      },
      { time: 0.45, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 9. Dip-and-Drive Rising Uppercut
    uppercut: buildClipFromPoses('uppercut', 0.57, [
      { time: 0, hipsPos: [0, 0.86, 0], rot: GUARD_STANCE },
      {
        // Deep dip coil
        time: 0.11,
        hipsPos: [0, 0.64, 0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.22, -0.4, 0.06],
          Spine: [0.2, 0.05, 0.05],
          Chest: [0.24, -0.2, 0.05],
          RightArm: [0.38, -0.18, -0.25],
          RightForeArm: [-1.52, 0, 0],
          LeftUpLeg: [-0.9, 0, 0.15],
          LeftLeg: [1.3, 0, 0],
          RightUpLeg: [-0.6, 0, -0.15],
          RightLeg: [1.22, 0, 0],
        }),
      },
      {
        // Explosive upward drive
        time: 0.21,
        hipsPos: [0, 0.99, 0.13],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.08, 0.5, -0.04],
          Spine: [-0.12, 0.2, -0.04],
          Chest: [-0.14, 0.28, -0.04],
          Neck: [-0.06, -0.16, 0],
          Head: [-0.08, -0.32, 0],
          RightArm: [-2.48, -0.1, -0.16],
          RightForeArm: [-1.12, 0, 0.1],
          LeftArm: [-0.84, 0.25, 0.28],
          LeftForeArm: [-1.98, 0, 0],
          LeftUpLeg: [-0.14, 0, 0.1],
          LeftLeg: [0.16, 0, 0],
          RightUpLeg: [0.12, 0, -0.1],
          RightLeg: [0.16, 0, 0],
        }),
      },
      {
        time: 0.36,
        hipsPos: [0, 0.94, 0.09],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.04, 0.5, 0],
          Chest: [-0.08, 0.26, 0],
          RightArm: [-2.1, -0.12, -0.18],
          RightForeArm: [-1.35, 0, 0.1],
        }),
      },
      { time: 0.57, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 10. Front Snap Kick (Chamber Knee -> Snap Extension -> Re-chamber -> Plant)
    kick: buildClipFromPoses('kick', 0.47, [
      { time: 0, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
      {
        // Chamber knee high
        time: 0.09,
        hipsPos: [0, 0.9, -0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.08, 0.12, -0.12],
          Spine: [-0.08, 0, 0.08],
          RightUpLeg: [-1.32, -0.1, -0.1],
          RightLeg: [1.52, 0, 0],
          LeftUpLeg: [-0.16, 0.05, 0.08],
          LeftLeg: [0.24, 0, 0],
        }),
      },
      {
        // Snap kick extension
        time: 0.16,
        hipsPos: [0, 0.91, 0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.14, 0.38, -0.24],
          Spine: [-0.16, -0.15, 0.18],
          Chest: [-0.12, -0.18, 0.16],
          Head: [0.14, -0.15, -0.08],
          RightUpLeg: [-1.56, -0.18, -0.32],
          RightLeg: [0.08, 0, 0],
          RightFoot: [0.25, 0, 0],
          LeftUpLeg: [-0.1, 0.05, 0.08],
          LeftLeg: [0.16, 0, 0],
          LeftArm: [-0.92, 0.22, 0.52],
          RightArm: [-0.45, -0.2, -0.48],
        }),
      },
      {
        // Re-chamber before foot drops
        time: 0.3,
        hipsPos: [0, 0.89, 0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.06, 0.1, -0.1],
          RightUpLeg: [-1.05, -0.1, -0.12],
          RightLeg: [1.35, 0, 0],
        }),
      },
      { time: 0.47, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 11. Heavy Roundhouse Kick (Pivot -> Chamber -> Full Whip Arc -> Settle)
    heavyKick: buildClipFromPoses('heavyKick', 0.62, [
      { time: 0, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
      {
        time: 0.13,
        hipsPos: [0, 0.9, 0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.1, -0.4, -0.35],
          Spine: [-0.12, 0.15, 0.22],
          RightUpLeg: [-1.15, -0.35, -0.75],
          RightLeg: [1.55, 0, 0],
          LeftUpLeg: [-0.14, 0.35, 0.12],
          LeftLeg: [0.22, 0, 0],
          LeftArm: [-1.05, 0.25, 0.55],
          RightArm: [-0.55, -0.2, -0.6],
        }),
      },
      {
        time: 0.24,
        hipsPos: [0, 0.92, 0.08],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.18, 0.72, -0.48],
          Spine: [-0.18, -0.28, 0.28],
          Chest: [-0.14, -0.28, 0.24],
          Head: [0.16, -0.32, -0.12],
          RightUpLeg: [-1.32, -0.35, -1.05],
          RightLeg: [0.06, 0, 0],
          RightFoot: [0.3, 0, 0],
          LeftUpLeg: [-0.1, 0.42, 0.1],
          LeftLeg: [0.14, 0, 0],
          LeftArm: [-0.88, 0.2, 0.68],
          RightArm: [0.3, -0.2, -0.72],
        }),
      },
      {
        time: 0.4,
        hipsPos: [0, 0.89, 0.04],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.08, 0.35, -0.22],
          RightUpLeg: [-0.85, -0.2, -0.45],
          RightLeg: [1.22, 0, 0],
        }),
      },
      { time: 0.62, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 12. Clinch Knee Strike
    kneeStrike: buildClipFromPoses('kneeStrike', 0.44, [
      { time: 0, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
      {
        time: 0.08,
        hipsPos: [0, 0.86, 0.05],
        rot: mergePose(GUARD_STANCE, {
          LeftArm: [-1.7, 0.22, -0.15],
          LeftForeArm: [-0.65, 0, 0],
          RightArm: [-1.7, -0.22, 0.15],
          RightForeArm: [-0.65, 0, 0],
        }),
      },
      {
        time: 0.16,
        hipsPos: [0, 0.93, 0.12],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.22, 0.18, 0],
          Spine: [-0.12, 0, 0],
          Chest: [0.12, 0, 0],
          RightUpLeg: [-1.58, -0.05, -0.08],
          RightLeg: [1.75, 0, 0],
          LeftArm: [-0.85, 0.3, 0.25],
          LeftForeArm: [-1.5, 0, 0],
          RightArm: [-0.85, -0.3, -0.25],
          RightForeArm: [-1.5, 0, 0],
        }),
      },
      { time: 0.44, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // 13. Low Ankle Sweep
    lowSweep: buildClipFromPoses('lowSweep', 0.53, [
      { time: 0, hipsPos: [0, 0.72, 0], rot: GUARD_STANCE },
      {
        time: 0.15,
        hipsPos: [0, 0.42, 0.08],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.25, 0.65, -0.28],
          Spine: [0.25, -0.25, 0.2],
          Chest: [0.2, -0.25, 0.15],
          RightUpLeg: [-1.05, -0.3, -0.75],
          RightLeg: [0.12, 0, 0],
          LeftUpLeg: [-1.15, 0.1, 0.2],
          LeftLeg: [1.75, 0, 0],
          LeftArm: [0.35, 0, 0.65],
          LeftForeArm: [-0.25, 0, 0],
          RightArm: [-0.6, 0, -0.5],
        }),
      },
      {
        time: 0.31,
        hipsPos: [0, 0.46, 0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.22, 0.85, -0.2],
          RightUpLeg: [-0.95, -0.3, -0.55],
          RightLeg: [0.2, 0, 0],
          LeftUpLeg: [-1.1, 0.1, 0.2],
          LeftLeg: [1.65, 0, 0],
        }),
      },
      { time: 0.53, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    jumpPunch: buildClipFromPoses('jumpPunch', 0.46, [
      {
        time: 0,
        hipsPos: [0, 0.92, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.22, 0.3, 0],
          Chest: [0.25, 0.35, 0],
          RightArm: [-1.7, -0.1, -0.2],
          RightForeArm: [-0.2, 0, 0],
          LeftUpLeg: [-0.95, 0, 0.12],
          LeftLeg: [1.45, 0, 0],
          RightUpLeg: [-0.45, 0, -0.12],
          RightLeg: [1.15, 0, 0],
        }),
      },
      {
        time: 0.22,
        hipsPos: [0, 0.92, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.28, 0.45, 0],
          Chest: [0.28, 0.4, 0],
          RightArm: [-1.35, -0.1, -0.15],
          RightForeArm: [-0.15, 0, 0],
          LeftUpLeg: [-0.85, 0, 0.12],
          LeftLeg: [1.35, 0, 0],
        }),
      },
      { time: 0.46, hipsPos: [0, 0.92, 0], rot: GUARD_STANCE },
    ]),

    flyingKick: buildClipFromPoses('flyingKick', 0.58, [
      {
        time: 0,
        hipsPos: [0, 0.93, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.25, 0.6, -0.4],
          Spine: [-0.2, -0.25, 0.25],
          RightUpLeg: [-1.45, -0.15, -0.25],
          RightLeg: [0.1, 0, 0],
          LeftUpLeg: [-0.9, 0.1, 0.15],
          LeftLeg: [1.55, 0, 0],
          LeftArm: [-0.8, 0, 0.7],
          RightArm: [0.4, 0, -0.6],
        }),
      },
      {
        time: 0.34,
        hipsPos: [0, 0.93, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.22, 0.58, -0.35],
          Spine: [-0.18, -0.25, 0.22],
          RightUpLeg: [-1.4, -0.15, -0.22],
          RightLeg: [0.15, 0, 0],
          LeftUpLeg: [-0.85, 0.1, 0.15],
          LeftLeg: [1.45, 0, 0],
        }),
      },
      { time: 0.58, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    special: buildClipFromPoses('special', 0.76, [
      {
        time: 0,
        hipsPos: [0, 0.74, -0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.14, -0.52, 0],
          Chest: [0.16, -0.36, 0],
          Neck: [-0.06, 0.14, 0],
          Head: [-0.08, 0.28, 0],
          RightArm: [0.48, -0.2, -0.45],
          RightForeArm: [-1.52, 0, 0],
          LeftArm: [-0.92, 0.3, 0.45],
          LeftUpLeg: [-0.68, 0, 0.15],
          LeftLeg: [0.98, 0, 0],
          RightUpLeg: [0.25, 0, -0.15],
          RightLeg: [0.78, 0, 0],
        }),
      },
      {
        time: 0.24,
        hipsPos: [0, 0.87, 0.2],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.16, 0.55, 0],
          Spine: [0.14, 0.26, 0],
          Chest: [0.16, 0.34, 0],
          Neck: [-0.08, -0.18, 0],
          Head: [-0.12, -0.34, 0],
          RightArm: [-1.62, 0.05, -0.2],
          RightForeArm: [-0.1, 0, 0],
          LeftArm: [-1.35, 0.15, 0.3],
          LeftForeArm: [-0.35, 0, 0],
          LeftUpLeg: [-0.55, 0, 0.14],
          LeftLeg: [0.6, 0, 0],
          RightUpLeg: [0.45, 0, -0.14],
        }),
      },
      {
        time: 0.52,
        hipsPos: [0, 0.87, 0.14],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.15, 0.48, 0],
          Chest: [0.15, 0.3, 0],
          Neck: [-0.06, -0.14, 0],
          Head: [-0.08, -0.26, 0],
          RightArm: [-1.55, 0.05, -0.2],
          RightForeArm: [-0.15, 0, 0],
        }),
      },
      { time: 0.76, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    block: buildClipFromPoses('block', 0.65, [
      {
        time: 0,
        hipsPos: [0, 0.81, -0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.1, -0.2, 0],
          Spine: [0.18, 0.08, 0],
          Chest: [0.18, 0.08, 0],
          Head: [-0.14, 0.05, 0],
          LeftArm: [-1.28, 0.46, -0.15],
          LeftForeArm: [-1.96, 0, -0.35],
          RightArm: [-1.3, -0.46, 0.15],
          RightForeArm: [-1.96, 0, 0.35],
          LeftUpLeg: [-0.54, 0.1, 0.15],
          LeftLeg: [0.74, 0, 0],
          RightUpLeg: [0.22, -0.1, -0.15],
          RightLeg: [0.6, 0, 0],
        }),
      },
      {
        time: 0.65,
        hipsPos: [0, 0.81, -0.02],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.1, -0.2, 0],
          Spine: [0.18, 0.08, 0],
          Chest: [0.18, 0.08, 0],
          LeftArm: [-1.28, 0.46, -0.15],
          LeftForeArm: [-1.96, 0, -0.35],
          RightArm: [-1.3, -0.46, 0.15],
          RightForeArm: [-1.96, 0, 0.35],
        }),
      },
    ]),

    dodge: buildClipFromPoses('dodge', 0.32, [
      {
        time: 0,
        hipsPos: [0, 0.65, 0],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.35, -0.45, 0.28],
          Spine: [0.35, 0.15, 0.14],
          Chest: [0.3, 0.2, 0.14],
          LeftUpLeg: [-1.1, 0, 0.2],
          LeftLeg: [1.5, 0, 0],
          RightUpLeg: [-0.65, 0, -0.2],
          RightLeg: [1.2, 0, 0],
          LeftArm: [-1.1, 0.3, 0.4],
          RightArm: [-0.9, -0.3, -0.4],
        }),
      },
      {
        time: 0.16,
        hipsPos: [0, 0.58, 0.05],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.42, 0.45, -0.28],
          Spine: [0.38, -0.15, -0.14],
          LeftUpLeg: [-0.85, 0, 0.2],
          LeftLeg: [1.35, 0, 0],
          RightUpLeg: [-0.95, 0, -0.2],
          RightLeg: [1.45, 0, 0],
        }),
      },
      { time: 0.32, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    backwardEscape: buildClipFromPoses('backwardEscape', 0.34, [
      {
        time: 0,
        hipsPos: [0, 0.78, -0.06],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.18, -0.25, 0],
          Spine: [0.22, 0.1, 0],
          Chest: [0.15, 0.1, 0],
          LeftUpLeg: [-0.68, 0, 0.14],
          LeftLeg: [0.88, 0, 0],
          RightUpLeg: [0.38, 0, -0.14],
          RightLeg: [0.72, 0, 0],
          LeftArm: [-1.2, 0.2, 0.45],
          RightArm: [-1.2, -0.2, -0.45],
        }),
      },
      {
        time: 0.17,
        hipsPos: [0, 0.91, -0.04],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.14, -0.2, 0],
          Spine: [0.18, 0.08, 0],
          LeftUpLeg: [-0.45, 0, 0.12],
          LeftLeg: [0.55, 0, 0],
          RightUpLeg: [0.45, 0, -0.12],
          RightLeg: [0.35, 0, 0],
        }),
      },
      { time: 0.34, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    hit: buildClipFromPoses('hit', 0.3, [
      {
        time: 0,
        hipsPos: [0, 0.86, -0.05],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.18, -0.15, 0],
          Spine: [-0.22, 0, 0],
          Chest: [-0.24, 0.12, 0],
          Head: [-0.38, 0.22, 0],
          LeftArm: [-0.45, 0, 0.55],
          LeftForeArm: [-1.05, 0, 0],
          RightArm: [-0.45, 0, -0.55],
          RightForeArm: [-1.05, 0, 0],
        }),
      },
      { time: 0.3, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // Zone-specific Hit High: sharp chin/head snap & upper-shoulder twist
    hitHigh: buildClipFromPoses('hitHigh', 0.32, [
      {
        time: 0,
        hipsPos: [0, 0.86, -0.04],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.14, -0.25, -0.06],
          Spine: [-0.24, -0.08, -0.06],
          Chest: [-0.24, 0.26, -0.06],
          Neck: [-0.22, 0.16, 0],
          Head: [-0.36, 0.28, -0.1],
          LeftArm: [-0.35, 0.1, 0.65],
          RightArm: [-0.48, -0.1, -0.6],
          LeftUpLeg: [-0.32, 0.1, 0.12],
          LeftLeg: [0.46, 0, 0],
        }),
      },
      {
        time: 0.15,
        hipsPos: [0, 0.85, -0.06],
        rot: mergePose(GUARD_STANCE, {
          Spine: [-0.16, 0.14, 0],
          Neck: [-0.14, 0.12, 0],
          Head: [-0.24, 0.2, 0],
        }),
      },
      { time: 0.32, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // Zone-specific Hit Mid: solar plexus gut-fold & hip recoil
    hitMid: buildClipFromPoses('hitMid', 0.34, [
      {
        time: 0,
        hipsPos: [0, 0.78, -0.1],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-0.12, -0.28, 0],
          Spine: [0.48, 0.08, 0],
          Chest: [0.42, 0.08, 0],
          Neck: [0.15, 0.04, 0],
          Head: [0.28, 0.05, 0],
          LeftArm: [-0.72, 0.45, 0.15],
          LeftForeArm: [-1.45, 0, -0.4],
          RightArm: [-0.72, -0.45, -0.15],
          RightForeArm: [-1.45, 0, 0.4],
          LeftUpLeg: [-0.62, 0.1, 0.14],
          LeftLeg: [0.85, 0, 0],
          RightUpLeg: [0.18, -0.1, -0.14],
          RightLeg: [0.68, 0, 0],
        }),
      },
      {
        time: 0.18,
        hipsPos: [0, 0.81, -0.06],
        rot: mergePose(GUARD_STANCE, {
          Spine: [0.32, 0.1, 0],
          Chest: [0.28, 0.1, 0],
        }),
      },
      { time: 0.34, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    // Zone-specific Hit Low: leg buckle stumble & arm balance recovery
    hitLow: buildClipFromPoses('hitLow', 0.36, [
      {
        time: 0,
        hipsPos: [0, 0.66, -0.05],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.22, -0.45, 0.24],
          Spine: [0.25, 0.2, -0.18],
          Chest: [0.22, 0.25, -0.18],
          Neck: [-0.1, 0.06, 0.06],
          Head: [-0.22, 0.1, 0.1],
          LeftUpLeg: [-1.05, 0.2, 0.28],
          LeftLeg: [1.55, 0, 0],
          RightUpLeg: [-0.35, -0.1, -0.35],
          RightLeg: [0.95, 0, 0],
          LeftArm: [-0.45, 0, 0.85],
          RightArm: [-0.55, 0, -0.85],
        }),
      },
      {
        time: 0.2,
        hipsPos: [0, 0.76, -0.03],
        rot: mergePose(GUARD_STANCE, {
          Hips: [0.14, -0.35, 0.1],
          LeftUpLeg: [-0.65, 0.1, 0.16],
          LeftLeg: [0.95, 0, 0],
        }),
      },
      { time: 0.36, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    knockback: buildClipFromPoses('knockback', 0.45, [
      {
        time: 0,
        hipsPos: [0, 0.9, 0],
        rot: {
          Hips: [-0.65, 0, 0],
          Spine: [-0.35, 0, 0],
          Chest: [-0.25, 0, 0],
          Neck: [-0.14, 0, 0],
          Head: [-0.26, 0, 0],
          LeftArm: [-0.8, 0, 0.85],
          LeftForeArm: [-0.7, 0, 0],
          RightArm: [-0.8, 0, -0.85],
          RightForeArm: [-0.7, 0, 0],
          LeftUpLeg: [-0.45, 0, 0.2],
          LeftLeg: [0.85, 0, 0],
          RightUpLeg: [-0.25, 0, -0.2],
          RightLeg: [0.65, 0, 0],
        },
      },
      {
        time: 0.45,
        hipsPos: [0, 0.9, 0],
        rot: {
          Hips: [-1.18, 0, 0],
          Spine: [-0.2, 0, 0],
          Chest: [-0.15, 0, 0],
          Neck: [-0.08, 0, 0],
          Head: [-0.14, 0, 0],
          LeftArm: [-0.5, 0, 0.95],
          RightArm: [-0.5, 0, -0.95],
          LeftUpLeg: [-0.2, 0, 0.2],
          LeftLeg: [0.45, 0, 0],
          RightUpLeg: [-0.15, 0, -0.2],
          RightLeg: [0.45, 0, 0],
        },
      },
    ]),

    knockdown: buildClipFromPoses('knockdown', 0.6, [
      {
        time: 0,
        hipsPos: [0, 0.18, -0.15],
        rot: {
          Hips: [-1.48, 0, 0.12],
          Spine: [-0.08, 0, 0],
          Chest: [-0.05, 0, 0],
          Neck: [0.1, 0.06, 0],
          Head: [0.22, 0.12, 0],
          LeftArm: [-0.15, 0, 0.95],
          LeftForeArm: [-0.35, 0, 0],
          RightArm: [-0.15, 0, -0.85],
          RightForeArm: [-0.45, 0, 0],
          LeftUpLeg: [-0.1, 0, 0.18],
          LeftLeg: [0.28, 0, 0],
          RightUpLeg: [0.05, 0, -0.18],
          RightLeg: [0.18, 0, 0],
        },
      },
      {
        time: 0.6,
        hipsPos: [0, 0.16, -0.15],
        rot: {
          Hips: [-1.52, 0, 0.12],
          Spine: [-0.06, 0, 0],
          Chest: [-0.04, 0, 0],
          Neck: [0.08, 0.06, 0],
          Head: [0.18, 0.12, 0],
          LeftArm: [-0.1, 0, 1.0],
          RightArm: [-0.1, 0, -0.9],
          LeftLeg: [0.2, 0, 0],
          RightLeg: [0.15, 0, 0],
        },
      },
    ]),

    getup: buildClipFromPoses('getup', 0.44, [
      {
        time: 0,
        hipsPos: [0, 0.2, -0.1],
        rot: mergePose(GUARD_STANCE, {
          Hips: [-1.15, 0.25, 0],
          Spine: [0.42, 0, 0],
          Chest: [0.32, 0, 0],
          Neck: [0.12, 0, 0],
          Head: [0.18, 0, 0],
          RightArm: [-1.25, 0, -0.35],
          RightForeArm: [-0.2, 0, 0],
          LeftUpLeg: [-1.12, 0, 0.15],
          LeftLeg: [1.72, 0, 0],
          RightUpLeg: [-0.42, 0, -0.15],
          RightLeg: [1.02, 0, 0],
        }),
      },
      {
        time: 0.22,
        hipsPos: [0, 0.62, 0],
        rot: mergePose(GUARD_STANCE, {
          Spine: [0.3, 0, 0],
          LeftUpLeg: [-0.95, 0, 0.15],
          LeftLeg: [1.35, 0, 0],
          RightUpLeg: [-0.35, 0, -0.15],
          RightLeg: [0.85, 0, 0],
        }),
      },
      { time: 0.44, hipsPos: [0, 0.88, 0], rot: GUARD_STANCE },
    ]),

    victory: buildClipFromPoses('victory', 1.6, [
      {
        time: 0,
        hipsPos: [0, 0.9, 0],
        rot: {
          Hips: [0, -0.15, 0],
          Spine: [-0.04, 0, 0],
          Chest: [-0.06, 0.1, 0],
          Neck: [-0.04, 0, 0],
          Head: [-0.08, 0, 0],
          RightArm: [-2.65, -0.15, -0.3],
          RightForeArm: [-0.45, 0, 0],
          LeftArm: [-0.45, 0.15, 0.35],
          LeftForeArm: [-1.3, 0, 0],
          LeftUpLeg: [-0.15, 0.1, 0.12],
          LeftLeg: [0.22, 0, 0],
          RightUpLeg: [0.1, -0.1, -0.12],
          RightLeg: [0.15, 0, 0],
        },
      },
      {
        time: 0.8,
        hipsPos: [0, 0.92, 0],
        rot: {
          Hips: [0, -0.1, 0],
          Spine: [-0.06, 0, 0],
          Chest: [-0.08, 0.12, 0],
          Neck: [-0.05, 0, 0],
          Head: [-0.12, 0, 0],
          RightArm: [-2.8, -0.15, -0.22],
          RightForeArm: [-0.35, 0, 0],
          LeftArm: [-0.55, 0.15, 0.35],
          LeftForeArm: [-1.4, 0, 0],
          LeftUpLeg: [-0.15, 0.1, 0.12],
          LeftLeg: [0.22, 0, 0],
          RightUpLeg: [0.1, -0.1, -0.12],
          RightLeg: [0.15, 0, 0],
        },
      },
      {
        time: 1.6,
        hipsPos: [0, 0.9, 0],
        rot: {
          Hips: [0, -0.15, 0],
          Spine: [-0.04, 0, 0],
          Chest: [-0.06, 0.1, 0],
          Neck: [-0.04, 0, 0],
          Head: [-0.08, 0, 0],
          RightArm: [-2.65, -0.15, -0.3],
          RightForeArm: [-0.45, 0, 0],
          LeftArm: [-0.45, 0.15, 0.35],
          LeftForeArm: [-1.3, 0, 0],
          LeftUpLeg: [-0.15, 0.1, 0.12],
          LeftLeg: [0.22, 0, 0],
          RightUpLeg: [0.1, -0.1, -0.12],
          RightLeg: [0.15, 0, 0],
        },
      },
    ]),

    defeat: buildClipFromPoses('defeat', 1.2, [
      {
        time: 0,
        hipsPos: [0, 0.45, 0],
        rot: {
          Hips: [0.2, 0, 0],
          Spine: [0.42, 0, 0],
          Chest: [0.42, 0, 0],
          Neck: [0.16, 0, 0],
          Head: [0.34, 0, 0],
          LeftArm: [-0.4, 0, 0.25],
          LeftForeArm: [-0.5, 0, 0],
          RightArm: [-0.4, 0, -0.25],
          RightForeArm: [-0.5, 0, 0],
          LeftUpLeg: [-1.35, 0, 0.18],
          LeftLeg: [2.15, 0, 0],
          RightUpLeg: [-1.35, 0, -0.18],
          RightLeg: [2.15, 0, 0],
        },
      },
      {
        time: 1.2,
        hipsPos: [0, 0.44, 0],
        rot: {
          Hips: [0.22, 0, 0],
          Spine: [0.46, 0, 0],
          Chest: [0.46, 0, 0],
          Neck: [0.18, 0, 0],
          Head: [0.38, 0, 0],
          LeftArm: [-0.35, 0, 0.25],
          RightArm: [-0.35, 0, -0.25],
          LeftUpLeg: [-1.35, 0, 0.18],
          LeftLeg: [2.15, 0, 0],
          RightUpLeg: [-1.35, 0, -0.18],
          RightLeg: [2.15, 0, 0],
        },
      },
    ]),
  };

  return cachedClips;
}

const BONE_ALIASES: Record<HumanoidBoneKey, string[]> = {
  Hips: ['Hips', 'mixamorigHips', 'pelvis', 'hips', 'Bip01_Pelvis'],
  Spine: ['Spine', 'mixamorigSpine', 'spine', 'spine_01'],
  Chest: ['Chest', 'Spine2', 'Spine1', 'mixamorigSpine2', 'mixamorigSpine1', 'upper_chest'],
  Neck: ['Neck', 'mixamorigNeck', 'neck'],
  Head: ['Head', 'mixamorigHead', 'head'],
  LeftShoulder: ['LeftShoulder', 'mixamorigLeftShoulder', 'clavicle_l'],
  LeftArm: ['LeftArm', 'mixamorigLeftArm', 'LeftUpperArm', 'upperarm_l'],
  LeftForeArm: ['LeftForeArm', 'mixamorigLeftForeArm', 'LeftLowerArm', 'lowerarm_l'],
  LeftHand: ['LeftHand', 'mixamorigLeftHand', 'hand_l'],
  RightShoulder: ['RightShoulder', 'mixamorigRightShoulder', 'clavicle_r'],
  RightArm: ['RightArm', 'mixamorigRightArm', 'RightUpperArm', 'upperarm_r'],
  RightForeArm: ['RightForeArm', 'mixamorigRightForeArm', 'RightLowerArm', 'lowerarm_r'],
  RightHand: ['RightHand', 'mixamorigRightHand', 'hand_r'],
  LeftUpLeg: ['LeftUpLeg', 'mixamorigLeftUpLeg', 'LeftThigh', 'thigh_l'],
  LeftLeg: ['LeftLeg', 'mixamorigLeftLeg', 'LeftShin', 'calf_l'],
  LeftFoot: ['LeftFoot', 'mixamorigLeftFoot', 'foot_l'],
  RightUpLeg: ['RightUpLeg', 'mixamorigRightUpLeg', 'RightThigh', 'thigh_r'],
  RightLeg: ['RightLeg', 'mixamorigRightLeg', 'RightShin', 'calf_r'],
  RightFoot: ['RightFoot', 'mixamorigRightFoot', 'foot_r'],
};

export function detectHumanoidBoneMap(
  root: THREE.Object3D,
): Partial<Record<HumanoidBoneKey, THREE.Bone>> {
  const allBones: THREE.Bone[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      allBones.push(obj as THREE.Bone);
    }
  });

  const map: Partial<Record<HumanoidBoneKey, THREE.Bone>> = {};
  (Object.keys(BONE_ALIASES) as HumanoidBoneKey[]).forEach((stdKey) => {
    const aliases = BONE_ALIASES[stdKey];
    for (const alias of aliases) {
      const exact = allBones.find((b) => b.name === alias);
      if (exact) {
        map[stdKey] = exact;
        return;
      }
    }
    const lowerKey = stdKey.toLowerCase();
    const fuzzy = allBones.find((b) =>
      b.name.toLowerCase().replace(/[^a-z]/g, '').includes(lowerKey),
    );
    if (fuzzy) {
      map[stdKey] = fuzzy;
    }
  });

  return map;
}

export function retargetClipToRig(
  clip: THREE.AnimationClip,
  boneMap: Partial<Record<HumanoidBoneKey, THREE.Bone>>,
  includeRootMotion = false,
  restQuats?: Partial<Record<HumanoidBoneKey, THREE.Quaternion>>,
): THREE.AnimationClip {
  const newTracks: THREE.KeyframeTrack[] = [];
  const qSample = new THREE.Quaternion();
  const qPrev = new THREE.Quaternion();

  for (const track of clip.tracks) {
    const dotIdx = track.name.indexOf('.');
    if (dotIdx === -1) continue;
    const boneKey = track.name.slice(0, dotIdx) as HumanoidBoneKey;
    const prop = track.name.slice(dotIdx);
    const targetBone = boneMap[boneKey];
    if (!targetBone) continue;

    if (prop === '.position' && !includeRootMotion) {
      continue;
    }

    const cloned = track.clone();
    cloned.name = `${targetBone.name}${prop}`;

    const rest = restQuats?.[boneKey];
    if (prop === '.quaternion' && rest) {
      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        qSample.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        qSample.premultiply(rest).normalize();
        if (i > 0 && qPrev.dot(qSample) < 0) {
          qSample.set(-qSample.x, -qSample.y, -qSample.z, -qSample.w);
        }
        qPrev.copy(qSample);
        vals[i] = qSample.x;
        vals[i + 1] = qSample.y;
        vals[i + 2] = qSample.z;
        vals[i + 3] = qSample.w;
      }
    }

    newTracks.push(cloned);
  }

  return new THREE.AnimationClip(clip.name, clip.duration, newTracks);
}
