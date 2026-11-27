import {
  boxesOverlap3D,
  getAttackHitbox,
  getFighterHurtbox,
  getProjectileHitbox,
} from './collisionSystem';
import { ARENA_RADIUS, ATTACK_DATA, CHARACTERS } from './gameConfig';
import { soundEngine } from './soundEngine';
import {
  AttackHeight,
  AttackKind,
  FighterRuntime,
  ImpactEffectRuntime,
  InputState,
  ProjectileRuntime,
} from './types';

export interface CombatStepContext3D {
  projectiles: ProjectileRuntime[];
  effects: ImpactEffectRuntime[];
  nextEntityId: number;
  cameraShake: number;
  cameraZoomPulse: number;
  hitstopTimer: number;
  score: number;
  companionAtkBonusPct?: number;
  companionStaminaRegen?: number;
  companionDefBonusPct?: number;
  onCombatEvent?: (event: {
    type: 'hit' | 'block' | 'parry' | 'special' | 'ko';
    attackerSlot: 1 | 2;
    damage: number;
    combo: number;
    isCritical?: boolean;
  }) => void;
}

function spawnHitSparks3D(
  ctx: CombatStepContext3D,
  x: number,
  y: number,
  z: number,
  color: string,
  count: number,
  addRing = false,
) {
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.3) * Math.PI;
    const spd = 2.2 + Math.random() * 4.5;
    ctx.effects.push({
      id: ctx.nextEntityId++,
      kind: 'spark',
      x,
      y,
      z,
      vx: Math.cos(theta) * Math.cos(phi) * spd,
      vy: Math.sin(phi) * spd + 1.5,
      vz: Math.sin(theta) * Math.cos(phi) * spd,
      color,
      scale: 0.08 + Math.random() * 0.08,
      yaw: theta,
      age: 0,
      life: 0.24 + Math.random() * 0.16,
    });
  }
  if (addRing) {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      ctx.effects.push({
        id: ctx.nextEntityId++,
        kind: 'spark',
        x,
        y,
        z,
        vx: Math.cos(ang) * 3.8,
        vy: 0.8 + Math.random() * 1.6,
        vz: Math.sin(ang) * 3.8,
        color,
        scale: 0.09,
        yaw: ang,
        age: 0,
        life: 0.22,
      });
    }
  }
}

function applyStrikeToDefender3D(
  attacker: FighterRuntime,
  defender: FighterRuntime,
  rawDamage: number,
  kbSpeed: number,
  kbUp: number,
  stun: number,
  knockdown: boolean,
  heightTag: AttackHeight,
  label: string,
  isHeavyOrSpecial: boolean,
  ctx: CombatStepContext3D,
) {
  const atkDef = CHARACTERS[attacker.characterId];
  const defDef = CHARACTERS[defender.characterId];

  // Ducking avoids HIGH punches!
  if (heightTag === 'high' && defender.isCrouching) {
    defender.lastActionLabel = 'DUCKED!';
    defender.lastActionTimer = 0.6;
    return;
  }

  // Jumping clears LOW sweeps!
  if (heightTag === 'low' && defender.y > 0.42) {
    defender.lastActionLabel = 'LEAPED!';
    defender.lastActionTimer = 0.6;
    return;
  }

  const dx = defender.x - attacker.x;
  const dz = defender.z - attacker.z;
  const dLen = Math.hypot(dx, dz) || 1;
  const pushX = dx / dLen;
  const pushZ = dz / dLen;

  const hitX = (attacker.x + defender.x) * 0.5;
  const hitY =
    heightTag === 'low'
      ? defender.y + 0.32
      : heightTag === 'high'
        ? defender.y + (defender.isCrouching ? 0.8 : 1.42)
        : defender.y + (defender.isCrouching ? 0.65 : 1.05);
  const hitZ = (attacker.z + defender.z) * 0.5;

  // Mass scales knockback resistance physically
  const defMassScale = 80 / Math.max(55, defDef.stats.mass);
  const scaledKb = kbSpeed * Math.max(0.65, Math.min(1.25, defMassScale));

  // Timed Parry Window
  if (defender.isBlocking && defender.parryWindowTimer > 0) {
    defender.stamina = Math.min(defender.maxStamina, defender.stamina + 20);
    defender.specialMeter = Math.min(100, defender.specialMeter + 18);
    defender.counterBuffTimer = 0.95;
    defender.lastActionLabel = 'PARRY!';
    defender.lastActionTimer = 0.75;
    attacker.stunTimer = 0.38;
    attacker.attackKind = null;
    attacker.animState = 'hitMid';
    attacker.stateTime = 0;
    attacker.vx = -pushX * 2.8;
    attacker.vz = -pushZ * 2.8;
    if (defender.slot === 1) ctx.score += 80;
    spawnHitSparks3D(ctx, hitX, hitY, hitZ, '#FDE047', 12, true);
    soundEngine.playBlock(true);
    ctx.hitstopTimer = 0.05;
    ctx.onCombatEvent?.({
      type: 'parry',
      attackerSlot: attacker.slot,
      damage: 0,
      combo: 0,
    });
    return;
  }

  // Standard Guard Block
  if (defender.isBlocking && heightTag !== 'low') {
    const effectiveAtk = atkDef.stats.attack + attacker.upgradeAtkBonus;
    const effectiveDef = defDef.stats.defence + defender.upgradeDefBonus;
    const statRatio = (0.75 + effectiveAtk / 220) / (0.7 + effectiveDef / 200);
    const chip = Math.max(1, Math.round(rawDamage * statRatio * 0.24));
    defender.health = Math.max(0, defender.health - chip);
    defender.stamina = Math.max(0, defender.stamina - 8);
    defender.vx += pushX * scaledKb * 0.45;
    defender.vz += pushZ * scaledKb * 0.45;
    defender.specialMeter = Math.min(100, defender.specialMeter + 7);
    defender.lastActionLabel = 'BLOCKED';
    defender.lastActionTimer = 0.55;
    if (defender.slot === 1) ctx.score += 20;
    spawnHitSparks3D(ctx, hitX, hitY, hitZ, '#38BDF8', 7, false);
    soundEngine.playBlock(false);
    ctx.onCombatEvent?.({
      type: 'block',
      attackerSlot: attacker.slot,
      damage: chip,
      combo: 0,
    });
    return;
  }

  // Clean Impact Calculation (Stats + Counter + Combo Multiplier + Critical Chance + Cryo Shield)
  const isCounter = attacker.counterBuffTimer > 0;
  const counterMult = isCounter ? atkDef.counterBonus : 1.0;
  const isCrit = isCounter || (isHeavyOrSpecial && Math.random() < 0.22) || Math.random() < 0.08;
  const critMult = isCrit ? 1.32 : 1.0;
  const comboMult = 1 + Math.min(0.4, attacker.comboCount * 0.06);

  const compAtk = attacker.slot === 1 ? (ctx.companionAtkBonusPct ?? 0) / 100 : 0;
  const compDef = defender.slot === 1 ? (ctx.companionDefBonusPct ?? 0) / 100 : 0;
  const shieldMult = defender.activeShieldTimer > 0 ? 0.58 : 1.0;

  const effectiveAtk = atkDef.stats.attack + attacker.upgradeAtkBonus;
  const effectiveDef = defDef.stats.defence + defender.upgradeDefBonus;
  const statMult =
    ((0.72 + effectiveAtk / 210) * (1 + compAtk)) /
    ((0.68 + effectiveDef / 230) * (1 + compDef));

  const finalDmg = Math.max(
    2,
    Math.round(rawDamage * statMult * counterMult * critMult * comboMult * shieldMult),
  );

  defender.health = Math.max(0, defender.health - finalDmg);
  defender.hitFlashTimer = 0.14;
  defender.attackKind = null;
  defender.isBlocking = false;
  defender.isCrouching = false;

  // Boss Phase-2 Rage trigger below 45% HP
  if (defDef.isBoss && !defender.bossPhase2 && defender.health > 0 && defender.health <= defender.maxHealth * 0.45) {
    defender.bossPhase2 = true;
    defender.lastActionLabel = 'BOSS WRATH PHASE 2';
    defender.lastActionTimer = 1.3;
    spawnHitSparks3D(ctx, defender.x, defender.y + 1.1, defender.z, '#EF4444', 18, true);
  }

  // Zone-Specific Realistic Body Hit Reaction
  if (defender.health <= 0) {
    defender.animState = kbUp > 1.4 || knockdown ? 'knockback' : 'defeat';
    defender.stateTime = 0;
    defender.vx = pushX * Math.max(3.6, scaledKb);
    defender.vz = pushZ * Math.max(3.6, scaledKb);
    defender.vy = Math.max(4.0, kbUp);
    defender.isGrounded = false;
  } else if (knockdown) {
    defender.animState = 'knockback';
    defender.stateTime = 0;
    defender.stunTimer = stun;
    defender.vx = pushX * scaledKb;
    defender.vz = pushZ * scaledKb;
    defender.vy = Math.max(3.4, kbUp);
    defender.isGrounded = false;
  } else {
    defender.animState =
      heightTag === 'high' ? 'hitHigh' : heightTag === 'low' ? 'hitLow' : 'hitMid';
    defender.stateTime = 0;
    defender.stunTimer = stun;
    defender.vx = pushX * scaledKb;
    defender.vz = pushZ * scaledKb;
  }

  if (atkDef.burnOnSpecial && isHeavyOrSpecial && defender.health > 0) {
    defender.burnTimer = 3.0;
    defender.burnTickTimer = 0.8;
  }

  attacker.comboCount += 1;
  attacker.comboDisplayTimer = 1.75;
  attacker.specialMeter = Math.min(100, attacker.specialMeter + 7);
  defender.specialMeter = Math.min(100, defender.specialMeter + 8);
  attacker.lastActionLabel = isCounter
    ? `COUNTER! ${label}`
    : isCrit
      ? `CRIT! ${label}`
      : label;
  attacker.lastActionTimer = 0.85;
  attacker.counterBuffTimer = 0;

  if (attacker.slot === 1) {
    ctx.score +=
      finalDmg * 14 + (attacker.comboCount > 1 ? attacker.comboCount * 28 : 0);
  }

  spawnHitSparks3D(
    ctx,
    hitX,
    hitY,
    hitZ,
    isCrit ? '#FDE047' : atkDef.accentColor,
    isHeavyOrSpecial || isCrit ? 16 : 9,
    isHeavyOrSpecial || knockdown || isCrit,
  );
  soundEngine.playHitImpact(isHeavyOrSpecial || knockdown || isCrit);

  if (isHeavyOrSpecial || knockdown) {
    ctx.cameraShake = Math.min(1, ctx.cameraShake + 0.45);
    ctx.hitstopTimer = 0.055;
  } else {
    ctx.cameraShake = Math.min(1, ctx.cameraShake + 0.16);
    ctx.hitstopTimer = 0.025;
  }

  ctx.onCombatEvent?.({
    type: defender.health <= 0 ? 'ko' : 'hit',
    attackerSlot: attacker.slot,
    damage: finalDmg,
    combo: attacker.comboCount,
    isCritical: isCrit,
  });
}

function beginAttack3D(
  f: FighterRuntime,
  kind: AttackKind,
  ctx: CombatStepContext3D,
) {
  const charDef = CHARACTERS[f.characterId];
  const data = ATTACK_DATA[kind];

  f.stamina = Math.max(0, f.stamina - data.staminaCost);
  if (f.stamina <= 0) {
    f.staminaExhaustedTimer = 0.75;
  }

  f.attackKind = kind;
  f.animState = kind;
  f.stateTime = 0;
  f.attackHitApplied = false;
  f.isBlocking = false;
  f.isCrouching = kind === 'lowSweep';

  const dirX = Math.sin(f.yaw);
  const dirZ = Math.cos(f.yaw);

  if (kind === 'flyingKick') {
    f.vy = Math.max(f.vy, 3.8);
    const lunge = 4.6 + (charDef.stats.speed / 100) * 1.8;
    f.vx = dirX * lunge;
    f.vz = dirZ * lunge;
  } else if (kind === 'heavyPunch' || kind === 'heavyKick') {
    f.vx += dirX * 2.4;
    f.vz += dirZ * 2.4;
  } else if (kind === 'comboPunch' || kind === 'kick' || kind === 'kneeStrike') {
    f.vx += dirX * 1.9;
    f.vz += dirZ * 1.9;
  } else if (kind === 'punch') {
    f.vx += dirX * 1.25;
    f.vz += dirZ * 1.25;
  }

  if (kind === 'special') {
    f.specialMeter = Math.max(0, f.specialMeter - 50);
    ctx.cameraZoomPulse = 0.45;
    f.lastActionLabel = charDef.stats.specialName.toUpperCase();
    f.lastActionTimer = 1.1;
    soundEngine.playSpecial(charDef.specialId);
    ctx.onCombatEvent?.({
      type: 'special',
      attackerSlot: f.slot,
      damage: 0,
      combo: f.comboCount,
    });
  } else if (kind === 'uppercut' || kind === 'heavyPunch') {
    soundEngine.playHeavyPunch();
  } else if (
    kind === 'kick' ||
    kind === 'heavyKick' ||
    kind === 'kneeStrike' ||
    kind === 'lowSweep' ||
    kind === 'flyingKick'
  ) {
    soundEngine.playKick();
  } else {
    soundEngine.playPunch();
  }
}

export function updateFighterCombat3D(
  f: FighterRuntime,
  opponent: FighterRuntime,
  input: InputState,
  dt: number,
  canFight: boolean,
  ctx: CombatStepContext3D,
) {
  const charDef = CHARACTERS[f.characterId];

  if (f.attackCooldown > 0) f.attackCooldown = Math.max(0, f.attackCooldown - dt);
  if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
  if (f.comboResetTimer > 0) {
    f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);
    if (f.comboResetTimer === 0) f.comboStep = 0;
  }
  if (f.comboDisplayTimer > 0) {
    f.comboDisplayTimer = Math.max(0, f.comboDisplayTimer - dt);
    if (f.comboDisplayTimer === 0) f.comboCount = 0;
  }
  if (f.lastActionTimer > 0) {
    f.lastActionTimer = Math.max(0, f.lastActionTimer - dt);
    if (f.lastActionTimer === 0) f.lastActionLabel = '';
  }

  if (f.burnTimer > 0 && f.health > 0 && canFight) {
    f.burnTimer = Math.max(0, f.burnTimer - dt);
    f.burnTickTimer -= dt;
    if (f.burnTickTimer <= 0) {
      f.burnTickTimer = 0.8;
      f.health = Math.max(1, f.health - 3);
      spawnHitSparks3D(ctx, f.x, f.y + 1.0, f.z, '#F97316', 5, false);
    }
  }

  if (f.stunTimer > 0) {
    f.stunTimer = Math.max(0, f.stunTimer - dt);
    if (
      f.stunTimer === 0 &&
      f.health > 0 &&
      (f.animState === 'hit' ||
        f.animState === 'hitHigh' ||
        f.animState === 'hitMid' ||
        f.animState === 'hitLow')
    ) {
      f.animState = 'idle';
      f.stateTime = 0;
    }
  }

  const regenBonus = f.slot === 1 ? (ctx.companionStaminaRegen ?? 0) : 0;
  if (f.staminaExhaustedTimer > 0) {
    f.staminaExhaustedTimer = Math.max(0, f.staminaExhaustedTimer - dt);
  } else if (f.attackKind === null && f.dodgeTimer <= 0 && f.stunTimer <= 0) {
    const regenMult = f.isBlocking ? 0.35 : 1.0;
    f.stamina = Math.min(
      f.maxStamina,
      f.stamina + (charDef.stats.staminaRegen + regenBonus) * regenMult * dt,
    );
  }

  if (
    !canFight ||
    f.health <= 0 ||
    f.stunTimer > 0 ||
    f.dodgeTimer > 0 ||
    f.animState === 'knockdown' ||
    f.animState === 'getup'
  ) {
    f.isBlocking = false;
    return;
  }

  f.specialMeter = Math.min(100, f.specialMeter + dt * 3.6);

  if (f.attackKind) {
    const kind = f.attackKind;
    const data = ATTACK_DATA[kind];
    const speedFactor = 0.85 + (100 - (charDef.stats.speed + f.upgradeSpdBonus)) * 0.004;
    const startup = data.startup * speedFactor;
    const active = data.active;
    const recovery = data.recovery * speedFactor;
    const total = startup + active + recovery;

    if (
      !f.attackHitApplied &&
      f.stateTime >= startup &&
      f.stateTime <= startup + active
    ) {
      if (kind === 'special') {
        f.attackHitApplied = true;
        executeCharacterSpecial3D(f, opponent, ctx);
      } else {
        const atkBox = getAttackHitbox(f, kind);
        const defBox = getFighterHurtbox(opponent);
        if (defBox && boxesOverlap3D(atkBox, defBox)) {
          f.attackHitApplied = true;
          f.specialMeter = Math.min(100, f.specialMeter + data.meterGain);
          applyStrikeToDefender3D(
            f,
            opponent,
            data.baseDamage,
            data.knockbackSpeed,
            data.knockbackUp,
            data.stun,
            data.knockdown,
            data.heightTag,
            data.label,
            kind === 'uppercut' ||
              kind === 'flyingKick' ||
              kind === 'heavyPunch' ||
              kind === 'heavyKick',
            ctx,
          );
        }
      }
    }

    if (f.stateTime >= total) {
      f.attackCooldown = data.cooldown;
      f.attackKind = null;
      f.isCrouching = false;
      f.animState = f.isGrounded ? 'idle' : 'jump';
      f.stateTime = 0;
    }
    return;
  }

  // Block & Timed Parry
  if (input.block && f.isGrounded && f.stamina > 4) {
    if (!f.isBlocking) {
      f.parryWindowTimer = 0.16;
    }
    f.isBlocking = true;
    f.isCrouching = false;
    if (f.animState !== 'block') {
      f.animState = 'block';
      f.stateTime = 0;
    }
    return;
  } else {
    f.isBlocking = false;
    if (f.animState === 'block') {
      f.animState = 'idle';
      f.stateTime = 0;
    }
  }

  // Attack Initiation
  if (f.attackCooldown <= 0 && f.staminaExhaustedTimer <= 0) {
    if (
      input.special &&
      f.specialMeter >= 50 &&
      f.stamina >= ATTACK_DATA.special.staminaCost
    ) {
      beginAttack3D(f, 'special', ctx);
      return;
    }

    if (input.heavyKick) {
      if (!f.isGrounded && f.stamina >= ATTACK_DATA.flyingKick.staminaCost) {
        beginAttack3D(f, 'flyingKick', ctx);
      } else if (f.stamina >= ATTACK_DATA.heavyKick.staminaCost) {
        beginAttack3D(f, 'heavyKick', ctx);
      }
      return;
    }

    if (input.heavyPunch) {
      if (f.isGrounded && input.crouch && f.stamina >= ATTACK_DATA.uppercut.staminaCost) {
        beginAttack3D(f, 'uppercut', ctx);
      } else if (f.isGrounded && f.stamina >= ATTACK_DATA.heavyPunch.staminaCost) {
        beginAttack3D(f, 'heavyPunch', ctx);
      } else if (!f.isGrounded && f.stamina >= ATTACK_DATA.jumpPunch.staminaCost) {
        beginAttack3D(f, 'jumpPunch', ctx);
      }
      return;
    }

    if (input.kick) {
      const dist = Math.hypot(opponent.x - f.x, opponent.z - f.z);
      if (!f.isGrounded) {
        if (f.stamina >= ATTACK_DATA.flyingKick.staminaCost) {
          beginAttack3D(f, 'flyingKick', ctx);
        }
      } else if (input.crouch) {
        if (f.stamina >= ATTACK_DATA.lowSweep.staminaCost) {
          beginAttack3D(f, 'lowSweep', ctx);
        }
      } else if (dist < 1.15 && f.stamina >= ATTACK_DATA.kneeStrike.staminaCost) {
        beginAttack3D(f, 'kneeStrike', ctx);
      } else if (f.stamina >= ATTACK_DATA.kick.staminaCost) {
        beginAttack3D(f, 'kick', ctx);
      }
      return;
    }

    if (input.punch) {
      if (!f.isGrounded) {
        if (f.stamina >= ATTACK_DATA.jumpPunch.staminaCost) {
          beginAttack3D(f, 'jumpPunch', ctx);
        }
        return;
      }

      if (input.crouch && f.stamina >= ATTACK_DATA.uppercut.staminaCost) {
        beginAttack3D(f, 'uppercut', ctx);
        return;
      }

      if (f.comboStep === 0 && f.stamina >= ATTACK_DATA.punch.staminaCost) {
        f.comboStep = 1;
        f.comboResetTimer = 0.72;
        beginAttack3D(f, 'punch', ctx);
      } else if (f.comboStep === 1 && f.stamina >= ATTACK_DATA.comboPunch.staminaCost) {
        f.comboStep = 2;
        f.comboResetTimer = 0.72;
        beginAttack3D(f, 'comboPunch', ctx);
      } else if (f.comboStep >= 2 && f.stamina >= ATTACK_DATA.uppercut.staminaCost) {
        f.comboStep = 0;
        f.comboResetTimer = 0;
        beginAttack3D(f, 'uppercut', ctx);
      }
    }
  }
}

function executeCharacterSpecial3D(
  f: FighterRuntime,
  opponent: FighterRuntime,
  ctx: CombatStepContext3D,
) {
  const charDef = CHARACTERS[f.characterId];
  const spec = charDef.specialId;
  const dirX = Math.sin(f.yaw);
  const dirZ = Math.cos(f.yaw);

  if (spec === 'glacial-nova') {
    f.activeShieldTimer = 4.5;
    f.lastActionLabel = 'CRYO SHIELD + NOVA';
  } else if (spec === 'volt-overdrive') {
    f.speedBoostTimer = 4.5;
    f.lastActionLabel = 'VOLT OVERDRIVE!';
  }

  if (
    spec === 'airdrop-shockwave' ||
    spec === 'tempest-breaker' ||
    spec === 'glacial-nova' ||
    spec === 'volt-overdrive'
  ) {
    ctx.projectiles.push({
      id: ctx.nextEntityId++,
      ownerSlot: f.slot,
      kind: spec,
      x: f.x + dirX * 0.7,
      y: f.y + 1.1,
      z: f.z + dirZ * 0.7,
      vx: dirX * 10.2,
      vy: 0,
      vz: dirZ * 10.2,
      radius: 0.52,
      damage: 24,
      height: 'mid',
      color: charDef.accentColor,
      life: 0,
      maxLife: 1.2,
      hasHit: false,
    });
    spawnHitSparks3D(
      ctx,
      f.x + dirX * 0.7,
      f.y + 1.1,
      f.z + dirZ * 0.7,
      charDef.accentColor,
      14,
      true,
    );
  } else if (spec === 'phantom-blades') {
    [-0.22, 0, 0.22].forEach((spread) => {
      const ang = f.yaw + spread;
      ctx.projectiles.push({
        id: ctx.nextEntityId++,
        ownerSlot: f.slot,
        kind: spec,
        x: f.x + Math.sin(ang) * 0.65,
        y: f.y + 1.1,
        z: f.z + Math.cos(ang) * 0.65,
        vx: Math.sin(ang) * 11.2,
        vy: 0,
        vz: Math.cos(ang) * 11.2,
        radius: 0.3,
        damage: 9,
        height: 'mid',
        color: charDef.accentColor,
        life: 0,
        maxLife: 1.0,
        hasHit: false,
      });
    });
  } else if (spec === 'seismic-slam' || spec === 'oni-cataclysm') {
    ctx.cameraShake = 0.78;
    spawnHitSparks3D(ctx, f.x + dirX * 0.9, 0.15, f.z + dirZ * 0.9, charDef.accentColor, 18, true);
    ctx.projectiles.push({
      id: ctx.nextEntityId++,
      ownerSlot: f.slot,
      kind: spec,
      x: f.x + dirX * 0.85,
      y: 0.45,
      z: f.z + dirZ * 0.85,
      vx: dirX * 8.2,
      vy: 0,
      vz: dirZ * 8.2,
      radius: 0.58,
      damage: 28,
      height: spec === 'seismic-slam' ? 'low' : 'mid',
      color: charDef.accentColor,
      life: 0,
      maxLife: 1.0,
      hasHit: false,
    });
  } else if (spec === 'crimson-cyclone') {
    f.vx = dirX * 7.5;
    f.vz = dirZ * 7.5;
    const box = getAttackHitbox(f, 'special');
    const defBox = getFighterHurtbox(opponent);
    spawnHitSparks3D(ctx, f.x + dirX * 0.8, f.y + 1.0, f.z + dirZ * 0.8, '#FBBF24', 14, true);
    if (defBox && boxesOverlap3D(box, defBox)) {
      applyStrikeToDefender3D(
        f,
        opponent,
        25,
        6.0,
        4.4,
        0.42,
        true,
        'mid',
        'CRIMSON CYCLONE',
        true,
        ctx,
      );
    }
  } else if (spec === 'shadow-step-strike' || spec === 'shinobi-eclipse') {
    const oppDirX = Math.sin(opponent.yaw);
    const oppDirZ = Math.cos(opponent.yaw);
    const targetX = opponent.x - oppDirX * 1.15;
    const targetZ = opponent.z - oppDirZ * 1.15;
    const r = Math.hypot(targetX, targetZ);
    const clampScale = r > ARENA_RADIUS - 0.6 ? (ARENA_RADIUS - 0.6) / r : 1;
    f.x = targetX * clampScale;
    f.z = targetZ * clampScale;
    f.yaw = Math.atan2(opponent.x - f.x, opponent.z - f.z);
    f.counterBuffTimer = 0.65;
    spawnHitSparks3D(ctx, f.x, f.y + 1.0, f.z, charDef.accentColor, 14, true);
    const box = getAttackHitbox(f, 'special');
    const defBox = getFighterHurtbox(opponent);
    if (defBox && boxesOverlap3D(box, defBox)) {
      applyStrikeToDefender3D(
        f,
        opponent,
        24,
        5.2,
        3.5,
        0.38,
        true,
        'mid',
        spec === 'shinobi-eclipse' ? 'SHINOBI ECLIPSE' : 'SHADOW STEP',
        true,
        ctx,
      );
    }
  }
}

export function updateProjectiles3D(
  p1: FighterRuntime,
  p2: FighterRuntime,
  dt: number,
  ctx: CombatStepContext3D,
) {
  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const p = ctx.projectiles[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y = Math.max(0.2, p.y + p.vy * dt);
    p.z += p.vz * dt;

    const target = p.ownerSlot === 1 ? p2 : p1;
    const owner = p.ownerSlot === 1 ? p1 : p2;
    const targetBox = getFighterHurtbox(target);

    if (!p.hasHit && targetBox && boxesOverlap3D(getProjectileHitbox(p), targetBox)) {
      p.hasHit = true;
      applyStrikeToDefender3D(
        owner,
        target,
        p.damage,
        4.6,
        3.2,
        0.34,
        p.kind === 'seismic-slam' || p.kind === 'oni-cataclysm',
        p.height,
        CHARACTERS[owner.characterId].stats.specialName.toUpperCase(),
        true,
        ctx,
      );
      ctx.projectiles.splice(i, 1);
      continue;
    }

    if (p.life >= p.maxLife || Math.hypot(p.x, p.z) > ARENA_RADIUS + 2) {
      ctx.projectiles.splice(i, 1);
    }
  }
}

export function updateImpactEffects3D(dt: number, ctx: CombatStepContext3D) {
  for (let i = ctx.effects.length - 1; i >= 0; i--) {
    const ef = ctx.effects[i];
    ef.age += dt;
    if (ef.kind === 'spark' || ef.kind === 'dust') {
      ef.vy -= 14 * dt;
      ef.x += ef.vx * dt;
      ef.y += ef.vy * dt;
      ef.z += ef.vz * dt;
      if (ef.y < 0.04) {
        ef.y = 0.04;
        ef.vy *= -0.25;
      }
    }
    if (ef.age >= ef.life) {
      ctx.effects.splice(i, 1);
    }
  }
}
