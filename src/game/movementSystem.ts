import {
  ARENA_MAX_Z,
  ARENA_RADIUS,
  CHARACTERS,
  GRAVITY_3D,
} from './gameConfig';
import { soundEngine } from './soundEngine';
import {
  FighterRuntime,
  ImpactEffectRuntime,
  InputState,
} from './types';

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export function spawnDust3D(
  effects: ImpactEffectRuntime[],
  nextIdRef: { val: number },
  x: number,
  y: number,
  z: number,
  count: number,
  color = '#CBD5E1',
) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 0.6 + Math.random() * 1.6;
    effects.push({
      id: nextIdRef.val++,
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 0.3,
      y: y + 0.06,
      z: z + (Math.random() - 0.5) * 0.3,
      vx: Math.cos(ang) * spd,
      vy: 0.6 + Math.random() * 1.1,
      vz: Math.sin(ang) * spd,
      color,
      scale: 0.14 + Math.random() * 0.14,
      yaw: 0,
      age: 0,
      life: 0.32 + Math.random() * 0.16,
    });
  }
}

export function updateFighterMovement3D(
  f: FighterRuntime,
  opponent: FighterRuntime,
  input: InputState,
  dt: number,
  canAct: boolean,
  effects: ImpactEffectRuntime[],
  nextIdRef: { val: number },
) {
  const charDef = CHARACTERS[f.characterId];
  const speedRating = charDef.stats.speed + f.upgradeSpdBonus;
  const boostMult = f.speedBoostTimer > 0 ? 1.24 : 1.0;
  const massFactor = 80 / Math.max(55, charDef.stats.mass);

  const walkSpeed = (2.6 + (speedRating / 100) * 1.7) * boostMult;
  const runSpeed = walkSpeed * 1.42;
  const sprintSpeed = walkSpeed * 1.82;

  f.stateTime += dt;

  if (f.dodgeCooldown > 0) f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
  if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  if (f.parryWindowTimer > 0) f.parryWindowTimer = Math.max(0, f.parryWindowTimer - dt);
  if (f.counterBuffTimer > 0) f.counterBuffTimer = Math.max(0, f.counterBuffTimer - dt);
  if (f.activeShieldTimer > 0) f.activeShieldTimer = Math.max(0, f.activeShieldTimer - dt);
  if (f.speedBoostTimer > 0) f.speedBoostTimer = Math.max(0, f.speedBoostTimer - dt);

  if (f.landTimer > 0) {
    f.landTimer = Math.max(0, f.landTimer - dt);
    if (f.landTimer === 0 && f.animState === 'land') {
      f.animState = 'idle';
      f.stateTime = 0;
    }
  }

  const isAttacking = f.attackKind !== null;
  const isDownOrDefeat =
    f.animState === 'knockdown' ||
    f.animState === 'getup' ||
    f.animState === 'defeat' ||
    f.animState === 'victory';

  if (f.animState === 'knockdown') {
    f.knockdownTimer -= dt;
    f.vx *= Math.pow(0.035, dt);
    f.vz *= Math.pow(0.035, dt);
    if (f.knockdownTimer <= 0 && f.health > 0) {
      f.animState = 'getup';
      f.stateTime = 0;
      f.invulnTimer = 0.44;
      f.lastActionLabel = 'GET UP';
      f.lastActionTimer = 0.55;
    }
  } else if (f.animState === 'getup') {
    f.vx *= Math.pow(0.035, dt);
    f.vz *= Math.pow(0.035, dt);
    if (f.stateTime >= 0.44) {
      f.animState = 'idle';
      f.stateTime = 0;
    }
  }

  if (f.dodgeTimer > 0) {
    f.dodgeTimer = Math.max(0, f.dodgeTimer - dt);
    const dodgeSpd = (6.0 + (speedRating / 100) * 2.1) * boostMult;
    f.vx = f.dodgeDirX * dodgeSpd;
    f.vz = f.dodgeDirZ * dodgeSpd;

    if (f.dodgeTimer === 0) {
      f.vx *= 0.28;
      f.vz *= 0.28;
      f.animState = f.isGrounded ? 'idle' : 'jump';
      f.stateTime = 0;
    }
  }

  // Smooth 3D rotation to face opponent naturally
  const dxToOpp = opponent.x - f.x;
  const dzToOpp = opponent.z - f.z;
  if (Math.hypot(dxToOpp, dzToOpp) > 0.08) {
    f.facing = dxToOpp >= 0 ? 1 : -1;
    if (
      !isDownOrDefeat &&
      !isAttacking &&
      f.dodgeTimer <= 0 &&
      f.stunTimer <= 0
    ) {
      const targetYaw = Math.atan2(dxToOpp, dzToOpp);
      const diff = shortestAngleDiff(f.yaw, targetYaw);
      f.yaw += diff * Math.min(1, dt * 13);
    }
  }

  const canMoveControl =
    canAct &&
    !isDownOrDefeat &&
    !isAttacking &&
    f.stunTimer <= 0 &&
    f.dodgeTimer <= 0 &&
    f.landTimer <= 0;

  const dodgeReq = input.dodgeLeft ? -1 : input.dodgeRight ? 1 : 0;

  if (
    canMoveControl &&
    dodgeReq !== 0 &&
    f.dodgeCooldown <= 0 &&
    f.stamina >= 18 &&
    f.staminaExhaustedTimer <= 0
  ) {
    f.stamina = Math.max(0, f.stamina - 18);
    f.dodgeCooldown = charDef.stats.dodgeCooldown;
    f.isCrouching = false;
    f.isBlocking = false;
    f.counterBuffTimer = charDef.counterBonus >= 1.4 ? 0.95 : 0.62;

    const toOppLen = Math.hypot(dxToOpp, dzToOpp) || 1;
    const fwdX = dxToOpp / toOppLen;
    const fwdZ = dzToOpp / toOppLen;

    if (dodgeReq === -1) {
      f.dodgeTimer = 0.29;
      f.invulnTimer = charDef.id === 'zion-beats' ? 0.25 : 0.19;
      f.dodgeDirX = -fwdX;
      f.dodgeDirZ = -fwdZ + (f.z > 0 ? -0.24 : 0.24);
      f.animState = 'backwardEscape';
      f.lastActionLabel = 'BACK ESCAPE';
    } else {
      f.dodgeTimer = charDef.id === 'zion-beats' ? 0.31 : 0.26;
      f.invulnTimer = charDef.id === 'zion-beats' ? 0.26 : 0.21;
      const sideSign = f.z > 0.3 ? -1 : 1;
      f.dodgeDirX = fwdX * 0.42;
      f.dodgeDirZ = sideSign * 0.92;
      f.animState = 'dodge';
      f.lastActionLabel = '3D SIDESTEP';
    }

    const len = Math.hypot(f.dodgeDirX, f.dodgeDirZ) || 1;
    f.dodgeDirX /= len;
    f.dodgeDirZ /= len;
    f.stateTime = 0;
    f.lastActionTimer = 0.6;
    spawnDust3D(effects, nextIdRef, f.x, 0, f.z, 5);
    soundEngine.playDodge();
  } else if (canMoveControl && !f.isBlocking) {
    if (input.crouch && f.isGrounded) {
      f.isCrouching = true;
      f.vx *= Math.pow(0.01, dt);
      f.vz *= Math.pow(0.01, dt);
      if (f.animState !== 'crouch') {
        f.animState = 'crouch';
        f.stateTime = 0;
      }
    } else {
      f.isCrouching = false;

      if (input.jump && (f.isGrounded || f.airJumpsLeft > 0)) {
        if (!f.isGrounded) {
          f.airJumpsLeft -= 1;
          spawnDust3D(effects, nextIdRef, f.x, f.y, f.z, 5, charDef.accentColor);
        } else {
          spawnDust3D(effects, nextIdRef, f.x, 0, f.z, 5);
        }
        f.vy = charDef.stats.jumpForce;
        f.isGrounded = false;
        f.animState = 'jump';
        f.stateTime = 0;
        soundEngine.playJump();
      }

      const mx = Math.abs(input.moveX) > 0.12 ? input.moveX : 0;
      let mz = Math.abs(input.moveZ) > 0.12 ? input.moveZ : 0;
      if (mx !== 0 && mz === 0 && Math.abs(dzToOpp) > 0.25) {
        mz = Math.sign(dzToOpp) * 0.35;
      }

      const moveMag = Math.hypot(mx, mz);
      const canSprint =
        input.sprint &&
        moveMag > 0.1 &&
        f.stamina > 8 &&
        f.staminaExhaustedTimer <= 0;

      if (canSprint) {
        f.stamina = Math.max(0, f.stamina - dt * 12);
      }

      const movingTowardOpp = mx !== 0 && Math.sign(mx) === f.facing;
      const desiredSpeed = canSprint
        ? sprintSpeed
        : movingTowardOpp
          ? runSpeed
          : walkSpeed;

      const normX = moveMag > 1 ? mx / moveMag : mx;
      const normZ = moveMag > 1 ? mz / moveMag : mz;
      const targetVx = normX * desiredSpeed;
      const targetVz = normZ * (walkSpeed * 0.85);

      // Weight-scaled momentum acceleration & deceleration (prevents robotic instant stops)
      const accel = (f.isGrounded ? 15 : 8) * Math.max(0.75, Math.min(1.25, massFactor));
      f.vx += (targetVx - f.vx) * Math.min(1, dt * accel);
      f.vz += (targetVz - f.vz) * Math.min(1, dt * accel);

      if (f.isGrounded) {
        if (moveMag > 0.15) {
          const desiredAnim = canSprint
            ? 'sprint'
            : movingTowardOpp && moveMag > 0.65
              ? 'run'
              : 'walk';
          if (f.animState !== desiredAnim) {
            f.animState = desiredAnim;
            f.stateTime = 0;
          }
        } else if (
          f.animState === 'walk' ||
          f.animState === 'run' ||
          f.animState === 'sprint' ||
          f.animState === 'crouch'
        ) {
          f.animState = 'idle';
          f.stateTime = 0;
        }
      }
    }
  } else if (f.dodgeTimer <= 0) {
    f.isCrouching = false;
    const damp = f.isGrounded ? 10 : 2.5;
    f.vx += (0 - f.vx) * Math.min(1, dt * damp);
    f.vz += (0 - f.vz) * Math.min(1, dt * damp);
  }

  // Gravity & 3D integration
  if (!f.isGrounded || f.vy > 0) {
    f.vy += GRAVITY_3D * dt;
  }

  f.x += f.vx * dt;
  f.y += f.vy * dt;
  f.z += f.vz * dt;

  // Ground collision & landing compression
  if (f.y <= 0) {
    const impactVy = f.vy;
    f.y = 0;
    f.vy = 0;
    if (!f.isGrounded) {
      f.isGrounded = true;
      f.airJumpsLeft = charDef.doubleJump ? 1 : 0;
      spawnDust3D(effects, nextIdRef, f.x, 0, f.z, 5);

      if (f.animState === 'knockback' && f.health > 0) {
        f.animState = 'knockdown';
        f.stateTime = 0;
        f.knockdownTimer = 0.56;
        soundEngine.playKnockdown();
      } else if (f.health <= 0) {
        f.animState = 'defeat';
        f.stateTime = 0;
      } else if (
        impactVy < -3.6 &&
        f.attackKind === null &&
        f.stunTimer <= 0 &&
        f.dodgeTimer <= 0
      ) {
        f.animState = 'land';
        f.stateTime = 0;
        f.landTimer = 0.16;
      } else if (
        (f.animState === 'jump' ||
          f.animState === 'flyingKick' ||
          f.animState === 'jumpPunch') &&
        f.attackKind === null
      ) {
        f.animState = 'idle';
        f.stateTime = 0;
      }
    }
  }

  if (f.z > ARENA_MAX_Z) {
    f.z = ARENA_MAX_Z;
    f.vz = Math.min(0, f.vz);
  } else if (f.z < -ARENA_MAX_Z) {
    f.z = -ARENA_MAX_Z;
    f.vz = Math.max(0, f.vz);
  }

  const radial = Math.hypot(f.x, f.z);
  const maxR = ARENA_RADIUS - 0.5;
  if (radial > maxR) {
    const nx = f.x / radial;
    const nz = f.z / radial;
    f.x = nx * maxR;
    f.z = nz * maxR;
  }
}
