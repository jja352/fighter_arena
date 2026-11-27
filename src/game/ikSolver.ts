import * as THREE from 'three';
import { HumanoidBoneKey } from './animations';
import { FighterAnimState } from './types';

const _vLeftFoot = new THREE.Vector3();
const _vRightFoot = new THREE.Vector3();
const _vRootPos = new THREE.Vector3();

const _qInvRest = new THREE.Quaternion();
const _qRel = new THREE.Quaternion();
const _qOffset = new THREE.Quaternion();
const _qClamped = new THREE.Quaternion();
const _eulerWork = new THREE.Euler(0, 0, 0, 'YXZ');

export interface IkRigState {
  smoothLeanX: number;
  smoothLeanZ: number;
  smoothHeadYaw: number;
  smoothHeadPitch: number;
  restQuats: Partial<Record<HumanoidBoneKey, THREE.Quaternion>>;
  prevSpinePreIk?: THREE.Quaternion;
  prevSpinePostIk?: THREE.Quaternion;
  prevNeckPreIk?: THREE.Quaternion;
  prevNeckPostIk?: THREE.Quaternion;
  prevHeadPreIk?: THREE.Quaternion;
  prevHeadPostIk?: THREE.Quaternion;
}

export function createIkRigState(
  bones: Partial<Record<HumanoidBoneKey, THREE.Bone>>,
): IkRigState {
  const restQuats: Partial<Record<HumanoidBoneKey, THREE.Quaternion>> = {};
  (Object.keys(bones) as HumanoidBoneKey[]).forEach((key) => {
    const b = bones[key];
    if (b) {
      restQuats[key] = b.quaternion.clone();
    }
  });
  return {
    smoothLeanX: 0,
    smoothLeanZ: 0,
    smoothHeadYaw: 0,
    smoothHeadPitch: 0,
    restQuats,
  };
}

export interface ProceduralIkInput {
  animState: FighterAnimState;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  isGrounded: boolean;
  bodyScale: number;
  opponentDirLocalX: number;
  opponentDirLocalZ: number;
  dt: number;
  state: IkRigState;
}

const SINGLE_LEG_AIR_STATES = new Set<FighterAnimState>([
  'kick',
  'heavyKick',
  'kneeStrike',
  'jump',
  'jumpPunch',
  'flyingKick',
  'knockback',
  'knockdown',
  'getup',
  'defeat',
]);

const LEAN_ACTIVE_STATES = new Set<FighterAnimState>([
  'idle',
  'walk',
  'run',
  'sprint',
  'dodge',
  'backwardEscape',
]);

const HEAD_TRACK_STATES = new Set<FighterAnimState>([
  'idle',
  'walk',
  'block',
]);

function quatClose(a: THREE.Quaternion, b: THREE.Quaternion): boolean {
  return (
    Math.abs(a.x - b.x) < 1e-5 &&
    Math.abs(a.y - b.y) < 1e-5 &&
    Math.abs(a.z - b.z) < 1e-5 &&
    Math.abs(a.w - b.w) < 1e-5
  );
}

/**
 * Restores pre-IK pose if AnimationMixer did not animate this bone on the current frame,
 * preventing additive offsets from ever accumulating across frames.
 */
function prepareBoneForPostOffset(
  bone: THREE.Bone,
  prevPreIk?: THREE.Quaternion,
  prevPostIk?: THREE.Quaternion,
): THREE.Quaternion {
  if (prevPreIk && prevPostIk && quatClose(bone.quaternion, prevPostIk)) {
    bone.quaternion.copy(prevPreIk);
  }
  return bone.quaternion.clone();
}

/**
 * Clamps a bone's local orientation relative to its bind/rest quaternion within natural
 * human anatomical pitch/yaw/roll limits and guarantees shortest-path hemisphere continuity.
 */
function clampBoneRelativeToRest(
  bone: THREE.Bone,
  restQuat: THREE.Quaternion | undefined,
  minPitch: number,
  maxPitch: number,
  minYaw: number,
  maxYaw: number,
  minRoll: number,
  maxRoll: number,
  prevPostIk?: THREE.Quaternion,
): THREE.Quaternion {
  if (restQuat) {
    _qInvRest.copy(restQuat).invert();
    _qRel.copy(_qInvRest).multiply(bone.quaternion).normalize();
  } else {
    _qRel.copy(bone.quaternion).normalize();
  }

  // Force shortest-path quaternion hemisphere before Euler extraction
  if (_qRel.w < 0) {
    _qRel.set(-_qRel.x, -_qRel.y, -_qRel.z, -_qRel.w);
  }

  _eulerWork.setFromQuaternion(_qRel, 'YXZ');
  _eulerWork.x = Math.max(minPitch, Math.min(maxPitch, _eulerWork.x));
  _eulerWork.y = Math.max(minYaw, Math.min(maxYaw, _eulerWork.y));
  _eulerWork.z = Math.max(minRoll, Math.min(maxRoll, _eulerWork.z));

  _qClamped.setFromEuler(_eulerWork);
  if (restQuat) {
    bone.quaternion.copy(restQuat).multiply(_qClamped).normalize();
  } else {
    bone.quaternion.copy(_qClamped).normalize();
  }

  // Prevent frame-to-frame antipodal flip (360-degree interpolation wrap)
  if (prevPostIk && bone.quaternion.dot(prevPostIk) < 0) {
    bone.quaternion.set(
      -bone.quaternion.x,
      -bone.quaternion.y,
      -bone.quaternion.z,
      -bone.quaternion.w,
    );
  }

  return bone.quaternion.clone();
}

/**
 * Applies post-AnimationMixer biomechanical grounding, stride-speed synchronization,
 * quaternion-space torso lean, smooth opponent head tracking, and strict anatomical joint limits.
 */
export function applyBiomechanicalPostPass(
  root: THREE.Group,
  bones: Partial<Record<HumanoidBoneKey, THREE.Bone>>,
  mixer: THREE.AnimationMixer,
  input: ProceduralIkInput,
): void {
  const st = input.state;
  const horizSpeed = Math.hypot(input.vx, input.vz);

  // 1. Sync walk/run/sprint playback speed with physical velocity to eliminate foot-sliding
  if (
    input.animState === 'walk' ||
    input.animState === 'run' ||
    input.animState === 'sprint'
  ) {
    const fwdX = Math.sin(input.yaw);
    const fwdZ = Math.cos(input.yaw);
    const dotFwd = input.vx * fwdX + input.vz * fwdZ;
    const isSteppingBack = dotFwd < -0.35;

    const nominalSpeed =
      input.animState === 'sprint' ? 5.6 : input.animState === 'run' ? 4.3 : 3.0;
    const ratio = Math.max(0.55, Math.min(1.45, horizSpeed / nominalSpeed));
    mixer.timeScale = isSteppingBack ? -ratio * 0.92 : ratio;
  } else {
    mixer.timeScale = 1.0;
  }

  // 2. Quaternion-Space Momentum Lean on Spine (smoothly decays to 0 outside locomotion)
  const fwdX = Math.sin(input.yaw);
  const fwdZ = Math.cos(input.yaw);
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);

  const localVelFwd = input.vx * fwdX + input.vz * fwdZ;
  const localVelSide = input.vx * rightX + input.vz * rightZ;

  const allowLean = LEAN_ACTIVE_STATES.has(input.animState);
  const targetLeanX = allowLean
    ? input.isGrounded
      ? Math.max(-0.18, Math.min(0.24, localVelFwd * 0.032))
      : Math.max(-0.22, Math.min(0.22, input.vy * -0.02))
    : 0;
  const targetLeanZ = allowLean
    ? Math.max(-0.18, Math.min(0.18, -localVelSide * 0.035))
    : 0;

  const leanBlend = 1 - Math.exp(-12 * Math.max(0, input.dt));
  st.smoothLeanX += (targetLeanX - st.smoothLeanX) * leanBlend;
  st.smoothLeanZ += (targetLeanZ - st.smoothLeanZ) * leanBlend;

  if (bones.Spine) {
    const preSpine = prepareBoneForPostOffset(
      bones.Spine,
      st.prevSpinePreIk,
      st.prevSpinePostIk,
    );
    st.prevSpinePreIk = preSpine;

    if (Math.abs(st.smoothLeanX) > 1e-4 || Math.abs(st.smoothLeanZ) > 1e-4) {
      _eulerWork.set(st.smoothLeanX, 0, st.smoothLeanZ, 'YXZ');
      _qOffset.setFromEuler(_eulerWork);
      bones.Spine.quaternion.multiply(_qOffset);
    }

    st.prevSpinePostIk = clampBoneRelativeToRest(
      bones.Spine,
      st.restQuats.Spine,
      -0.48,
      0.58,
      -0.48,
      0.48,
      -0.32,
      0.32,
      st.prevSpinePostIk,
    );
  }

  // 3. Smooth Quaternion Head & Neck Tracking + Hard Human Anatomical Clamps
  const canTrackHead =
    HEAD_TRACK_STATES.has(input.animState) && input.opponentDirLocalZ > 0.15;

  let targetHeadYaw = 0;
  let targetHeadPitch = 0;
  if (canTrackHead) {
    const rawYaw = Math.atan2(
      input.opponentDirLocalX,
      Math.max(0.55, input.opponentDirLocalZ),
    );
    targetHeadYaw = Math.max(-0.34, Math.min(0.34, rawYaw * 0.55));
    targetHeadPitch = input.isGrounded ? 0 : Math.max(-0.16, Math.min(0.16, input.vy * -0.018));
  }

  const headBlend = 1 - Math.exp(-10 * Math.max(0, input.dt));
  st.smoothHeadYaw += (targetHeadYaw - st.smoothHeadYaw) * headBlend;
  st.smoothHeadPitch += (targetHeadPitch - st.smoothHeadPitch) * headBlend;

  if (bones.Neck) {
    const preNeck = prepareBoneForPostOffset(
      bones.Neck,
      st.prevNeckPreIk,
      st.prevNeckPostIk,
    );
    st.prevNeckPreIk = preNeck;

    if (Math.abs(st.smoothHeadYaw) > 1e-4 || Math.abs(st.smoothHeadPitch) > 1e-4) {
      _eulerWork.set(st.smoothHeadPitch * 0.35, st.smoothHeadYaw * 0.35, 0, 'YXZ');
      _qOffset.setFromEuler(_eulerWork);
      bones.Neck.quaternion.multiply(_qOffset);
    }

    st.prevNeckPostIk = clampBoneRelativeToRest(
      bones.Neck,
      st.restQuats.Neck,
      -0.38,
      0.38,
      -0.42,
      0.42,
      -0.26,
      0.26,
      st.prevNeckPostIk,
    );
  }

  if (bones.Head) {
    const preHead = prepareBoneForPostOffset(
      bones.Head,
      st.prevHeadPreIk,
      st.prevHeadPostIk,
    );
    st.prevHeadPreIk = preHead;

    if (Math.abs(st.smoothHeadYaw) > 1e-4 || Math.abs(st.smoothHeadPitch) > 1e-4) {
      _eulerWork.set(st.smoothHeadPitch * 0.65, st.smoothHeadYaw * 0.65, 0, 'YXZ');
      _qOffset.setFromEuler(_eulerWork);
      bones.Head.quaternion.multiply(_qOffset);
    }

    st.prevHeadPostIk = clampBoneRelativeToRest(
      bones.Head,
      st.restQuats.Head,
      -0.46,
      0.46,
      -0.52,
      0.52,
      -0.28,
      0.28,
      st.prevHeadPostIk,
    );
  }

  // 4. Analytical Ground Foot-Planting (prevents floating feet or floor-sinking)
  if (input.isGrounded && bones.Hips && bones.LeftFoot && bones.RightFoot) {
    root.updateMatrixWorld(true);
    root.getWorldPosition(_vRootPos);
    bones.LeftFoot.getWorldPosition(_vLeftFoot);
    bones.RightFoot.getWorldPosition(_vRightFoot);

    const soleHeight = 0.062 * input.bodyScale;
    const minFootY = Math.min(_vLeftFoot.y, _vRightFoot.y);
    const groundFloorY = _vRootPos.y + soleHeight;
    const deltaY = groundFloorY - minFootY;

    if (SINGLE_LEG_AIR_STATES.has(input.animState)) {
      if (deltaY > 0.002) {
        bones.Hips.position.y += deltaY / Math.max(0.5, input.bodyScale);
      }
    } else {
      const clampedDelta = Math.max(-0.14, Math.min(0.18, deltaY));
      bones.Hips.position.y += (clampedDelta * 0.85) / Math.max(0.5, input.bodyScale);
    }
  }
}
