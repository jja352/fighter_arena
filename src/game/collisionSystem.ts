import {
  ARENA_RADIUS,
  ATTACK_DATA,
  CHARACTERS,
  FIGHTER_PUSH_RADIUS,
} from './gameConfig';
import { AttackKind, Box3D, FighterRuntime, ProjectileRuntime } from './types';

export function getFighterHurtbox(f: FighterRuntime): Box3D | null {
  if (
    f.health <= 0 ||
    f.invulnTimer > 0 ||
    f.animState === 'knockdown' ||
    f.animState === 'getup' ||
    f.animState === 'defeat'
  ) {
    return null;
  }

  const scale = CHARACTERS[f.characterId].bodyScale;
  const halfW = 0.34 * scale;
  const height = (f.isCrouching ? 1.08 : 1.72) * scale;

  return {
    minX: f.x - halfW,
    maxX: f.x + halfW,
    minY: f.y,
    maxY: f.y + height,
    minZ: f.z - halfW,
    maxZ: f.z + halfW,
  };
}

export function getAttackHitbox(f: FighterRuntime, kind: AttackKind): Box3D {
  const scale = CHARACTERS[f.characterId].bodyScale;
  const data = ATTACK_DATA[kind];
  const weapon = CHARACTERS[f.characterId].weaponType;
  const weaponBonus =
    weapon === 'odachi'
      ? 0.42
      : weapon === 'staff'
        ? 0.38
        : weapon === 'katana'
          ? 0.32
          : weapon === 'baton' || weapon === 'daggers'
            ? 0.2
            : weapon === 'gauntlets'
              ? 0.08
              : 0;
  const reach = (data.reach + weaponBonus) * scale;

  // Project strike center forward along 3D yaw (0 = +Z, PI/2 = +X)
  const dirX = Math.sin(f.yaw);
  const dirZ = Math.cos(f.yaw);
  const centerX = f.x + dirX * (reach * 0.55);
  const centerZ = f.z + dirZ * (reach * 0.55);

  const halfSpanX = Math.max(0.5, Math.abs(dirX) * (reach * 0.52) + 0.38);
  const halfSpanZ = Math.max(0.5, Math.abs(dirZ) * (reach * 0.52) + data.depthTolerance * 0.5);

  const yCenter = f.y + data.hitHeightOffset * scale;
  const halfH = data.hitBoxHeight * 0.5;

  return {
    minX: centerX - halfSpanX,
    maxX: centerX + halfSpanX,
    minY: Math.max(0, yCenter - halfH),
    maxY: yCenter + halfH,
    minZ: centerZ - halfSpanZ,
    maxZ: centerZ + halfSpanZ,
  };
}

export function getProjectileHitbox(p: ProjectileRuntime): Box3D {
  return {
    minX: p.x - p.radius,
    maxX: p.x + p.radius,
    minY: p.y - p.radius,
    maxY: p.y + p.radius,
    minZ: p.z - p.radius,
    maxZ: p.z + p.radius,
  };
}

export function boxesOverlap3D(a: Box3D, b: Box3D): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY &&
    a.minZ <= b.maxZ &&
    a.maxZ >= b.minZ
  );
}

export function resolveFighterPushbox3D(p1: FighterRuntime, p2: FighterRuntime) {
  // Allow dodging through or leaping over each other in 3D space
  if (p1.dodgeTimer > 0 || p2.dodgeTimer > 0) return;
  if (Math.abs(p1.y - p2.y) > 1.25) return;

  const minDist = FIGHTER_PUSH_RADIUS * 2;
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const distSq = dx * dx + dz * dz;

  if (distSq < minDist * minDist) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = (minDist - dist) * 0.5;
    const nx = dx / dist;
    const nz = dz / dist;

    p1.x -= nx * overlap;
    p1.z -= nz * overlap;
    p2.x += nx * overlap;
    p2.z += nz * overlap;

    // Keep within octagonal deck radius
    for (const f of [p1, p2]) {
      const r = Math.hypot(f.x, f.z);
      const maxR = ARENA_RADIUS - 0.55;
      if (r > maxR) {
        f.x = (f.x / r) * maxR;
        f.z = (f.z / r) * maxR;
      }
    }
  }
}
