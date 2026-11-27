import { CHARACTERS } from './gameConfig';
import {
  Difficulty,
  FighterAnimState,
  FighterRuntime,
  InputState,
  TrainingDummyMode,
} from './types';

interface DelayedObservation3D {
  time: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerAnim: FighterAnimState;
  playerAttacking: boolean;
}

export interface AiBrainState {
  elapsed: number;
  observationQueue: DelayedObservation3D[];
  perceivedPlayerX: number;
  perceivedPlayerY: number;
  perceivedPlayerZ: number;
  perceivedAttacking: boolean;
  decisionCooldown: number;
  burstAttacksLeft: number;
  burstPauseTimer: number;
  mode: 'approach' | 'space' | 'retreat' | 'block' | 'crouch';
  modeHoldTimer: number;
  blockHoldTimer: number;
  crouchHoldTimer: number;
}

export function createAiBrainState(): AiBrainState {
  return {
    elapsed: 0,
    observationQueue: [],
    perceivedPlayerX: -2.2,
    perceivedPlayerY: 0,
    perceivedPlayerZ: 0,
    perceivedAttacking: false,
    decisionCooldown: 0.25,
    burstAttacksLeft: 0,
    burstPauseTimer: 0.45,
    mode: 'approach',
    modeHoldTimer: 0.3,
    blockHoldTimer: 0,
    crouchHoldTimer: 0,
  };
}

export function computeAiInput(
  ai: FighterRuntime,
  player: FighterRuntime,
  brain: AiBrainState,
  difficulty: Difficulty,
  survivalWave: number,
  dt: number,
  trainingDummyMode?: TrainingDummyMode,
): InputState {
  const input: InputState = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jump: false,
    crouch: false,
    punch: false,
    heavyPunch: false,
    kick: false,
    heavyKick: false,
    special: false,
    block: false,
    dodgeLeft: false,
    dodgeRight: false,
  };

  if (ai.health <= 0 || player.health <= 0) {
    return input;
  }

  // Training Dojo Dummy Behavior
  if (trainingDummyMode === 'stand') {
    return input;
  }
  if (trainingDummyMode === 'block') {
    input.block = true;
    return input;
  }

  brain.elapsed += dt;

  const waveFactor = Math.min(0.14, Math.max(0, survivalWave - 1) * 0.025);
  const phase2Bonus = ai.bossPhase2 ? 0.04 : 0;

  const reactionDelay =
    difficulty === 'easy'
      ? 0.48
      : difficulty === 'medium'
        ? 0.28
        : difficulty === 'hard'
          ? Math.max(0.15, 0.19 - waveFactor * 0.2 - phase2Bonus)
          : Math.max(0.11, 0.14 - waveFactor * 0.15 - phase2Bonus);

  const blockChance =
    difficulty === 'easy'
      ? 0.2
      : difficulty === 'medium'
        ? 0.42
        : difficulty === 'hard'
          ? 0.58
          : 0.68;
  const dodgeChance =
    difficulty === 'easy'
      ? 0.12
      : difficulty === 'medium'
        ? 0.28
        : difficulty === 'hard'
          ? 0.42
          : 0.52;
  const mistakeRate =
    difficulty === 'easy'
      ? 0.32
      : difficulty === 'medium'
        ? 0.17
        : difficulty === 'hard'
          ? 0.09
          : 0.05;
  const maxBurst =
    difficulty === 'easy'
      ? 1
      : difficulty === 'medium'
        ? 2
        : difficulty === 'hard'
          ? 3
          : 3;

  brain.observationQueue.push({
    time: brain.elapsed,
    playerX: player.x,
    playerY: player.y,
    playerZ: player.z,
    playerAnim: player.animState,
    playerAttacking: player.attackKind !== null,
  });

  while (
    brain.observationQueue.length > 0 &&
    brain.elapsed - brain.observationQueue[0].time >= reactionDelay
  ) {
    const obs = brain.observationQueue.shift()!;
    brain.perceivedPlayerX = obs.playerX;
    brain.perceivedPlayerY = obs.playerY;
    brain.perceivedPlayerZ = obs.playerZ;
    brain.perceivedAttacking = obs.playerAttacking;
  }

  const dx = brain.perceivedPlayerX - ai.x;
  const dz = brain.perceivedPlayerZ - ai.z;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 0.01 ? dx / dist : -1;
  const dirZ = dist > 0.01 ? dz / dist : 0;
  const aiHpRatio = ai.health / ai.maxHealth;

  if (brain.decisionCooldown > 0) brain.decisionCooldown -= dt;
  if (brain.modeHoldTimer > 0) brain.modeHoldTimer -= dt;
  if (brain.blockHoldTimer > 0) brain.blockHoldTimer -= dt;
  if (brain.crouchHoldTimer > 0) brain.crouchHoldTimer -= dt;
  if (brain.burstPauseTimer > 0) brain.burstPauseTimer -= dt;

  // Low stamina recovery retreat
  if (ai.stamina < 24 || ai.staminaExhaustedTimer > 0) {
    input.moveX = -dirX;
    input.moveZ = -dirZ;
    return input;
  }

  // React to perceived incoming player attack
  if (brain.perceivedAttacking && dist < 2.45 && brain.decisionCooldown <= 0) {
    brain.decisionCooldown = reactionDelay + 0.14;
    if (Math.random() > mistakeRate) {
      const roll = Math.random();
      if (roll < dodgeChance && ai.dodgeCooldown <= 0 && ai.stamina >= 22) {
        if (Math.random() < 0.48) input.dodgeLeft = true;
        else input.dodgeRight = true;
        return input;
      } else if (roll < dodgeChance + blockChance) {
        brain.blockHoldTimer = 0.26 + Math.random() * 0.18;
      } else if (Math.random() < 0.35) {
        brain.crouchHoldTimer = 0.28;
      }
    }
  }

  if (brain.blockHoldTimer > 0) {
    input.block = true;
    return input;
  }

  if (brain.crouchHoldTimer > 0) {
    input.crouch = true;
    return input;
  }

  // Positioning & Spacing
  if (brain.modeHoldTimer <= 0) {
    brain.modeHoldTimer = 0.25 + Math.random() * 0.35;
    if (aiHpRatio < 0.32 && !ai.bossPhase2 && dist < 3.2 && Math.random() < 0.65) {
      brain.mode = 'retreat';
    } else if (dist > 2.2) {
      brain.mode = 'approach';
    } else if (dist < 0.95 && Math.random() < 0.4) {
      brain.mode = 'space';
    } else {
      brain.mode = 'approach';
    }
  }

  const weapon = CHARACTERS[ai.characterId].weaponType;
  const idealRange =
    weapon === 'odachi' || weapon === 'staff'
      ? 1.8
      : weapon === 'katana' || weapon === 'baton' || weapon === 'daggers'
        ? 1.65
        : 1.42;

  if (brain.mode === 'retreat') {
    input.moveX = -dirX;
    input.moveZ = -dirZ;
    if (dist < 1.6 && ai.dodgeCooldown <= 0 && Math.random() < 0.08) {
      input.dodgeLeft = true;
    }
  } else if (brain.mode === 'space') {
    input.moveX = -dirX;
    input.moveZ = -dirZ;
  } else if (dist > idealRange) {
    input.moveX = dirX;
    input.moveZ = dirZ;
    input.sprint =
      (dist > 4.0 || ai.bossPhase2) && ai.stamina > 55 && difficulty !== 'easy';
  } else if (Math.abs(dz) > 0.45) {
    input.moveZ = Math.sign(dz) * 0.85;
  }

  if (
    dist > 2.3 &&
    dist < 3.6 &&
    ai.isGrounded &&
    brain.burstPauseTimer <= 0 &&
    Math.random() < (difficulty === 'easy' ? 0.004 : 0.015)
  ) {
    input.moveX = dirX;
    input.moveZ = dirZ;
    input.jump = true;
  }

  if (!ai.isGrounded && dist < 2.2 && Math.random() < 0.14) {
    input.kick = true;
    return input;
  }

  // Paced Attack Bursts (with fair pauses so players can counterattack)
  if (
    brain.burstPauseTimer <= 0 &&
    ai.attackCooldown <= 0 &&
    ai.attackKind === null &&
    ai.stamina >= 18
  ) {
    const swingRange = idealRange + (Math.random() < mistakeRate ? 0.75 : 0.25);
    if (dist <= swingRange) {
      if (brain.burstAttacksLeft <= 0) {
        brain.burstAttacksLeft = 1 + Math.floor(Math.random() * maxBurst);
      }

      if (ai.specialMeter >= 50 && dist < 3.4 && Math.random() < (ai.bossPhase2 ? 0.28 : 0.18)) {
        input.special = true;
        brain.burstAttacksLeft = 0;
        brain.burstPauseTimer = 0.72 + Math.random() * 0.4;
        return input;
      }

      const roll = Math.random();
      if (roll < 0.36) {
        input.punch = true;
      } else if (roll < 0.56) {
        input.heavyPunch = true;
      } else if (roll < 0.76) {
        input.kick = true;
      } else if (roll < 0.9) {
        input.heavyKick = true;
      } else {
        input.crouch = true;
        input.kick = true;
      }

      brain.burstAttacksLeft -= 1;
      if (brain.burstAttacksLeft <= 0) {
        brain.burstPauseTimer =
          difficulty === 'easy'
            ? 0.9 + Math.random() * 0.5
            : difficulty === 'medium'
              ? 0.56 + Math.random() * 0.35
              : difficulty === 'hard'
                ? 0.38 + Math.random() * 0.26
                : 0.28 + Math.random() * 0.22;
      }
    }
  }

  return input;
}
