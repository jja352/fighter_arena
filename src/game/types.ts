export type FighterId =
  | 'lone-wolf'
  | 'akari-blaze'
  | 'ren-kurosawa'
  | 'zion-beats'
  | 'valkyrie-ghost'
  | 'kaede-shadow'
  | 'lyra-frost'
  | 'raiden-volt'
  | 'kurogane-oni'
  | 'titan-juggernaut';

export type FighterCategory =
  | 'Tactical Soldier'
  | 'Female Warrior'
  | 'Martial Artist'
  | 'Assassin'
  | 'Ninja'
  | 'Elemental'
  | 'Fantasy Boss'
  | 'Heavy Boss';

export type ScreenId =
  | 'menu'
  | 'select'
  | 'story'
  | 'modes'
  | 'shop'
  | 'missions'
  | 'arena'
  | 'leaderboard'
  | 'settings'
  | 'instructions';

export type GameMode =
  | 'pvp'
  | 'ai'
  | 'story'
  | 'survival'
  | 'time-attack'
  | 'tournament'
  | 'training';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type CameraStyle = 'cinematic-side' | 'third-person';

export type WeatherType = 'auto' | 'clear' | 'rain' | 'snow' | 'fog' | 'lightning';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ArenaId =
  | 'helipad-sunset'
  | 'japanese-dojo'
  | 'ancient-temple'
  | 'neon-rooftop'
  | 'snow-mountain'
  | 'underground-club'
  | 'forest-battlefield'
  | 'volcanic-reactor';

export type SpecialAttackId =
  | 'airdrop-shockwave'
  | 'crimson-cyclone'
  | 'tempest-breaker'
  | 'shadow-step-strike'
  | 'phantom-blades'
  | 'shinobi-eclipse'
  | 'glacial-nova'
  | 'volt-overdrive'
  | 'oni-cataclysm'
  | 'seismic-slam';

export type CompanionId =
  | 'none'
  | 'cyber-wolf'
  | 'ember-dragon'
  | 'spirit-fox'
  | 'shadow-panther';

export type WeaponType =
  | 'none'
  | 'baton'
  | 'katana'
  | 'daggers'
  | 'staff'
  | 'gauntlets'
  | 'odachi';

export type AttackKind =
  | 'punch'
  | 'heavyPunch'
  | 'comboPunch'
  | 'uppercut'
  | 'kick'
  | 'heavyKick'
  | 'kneeStrike'
  | 'lowSweep'
  | 'jumpPunch'
  | 'flyingKick'
  | 'special';

export type AttackHeight = 'high' | 'mid' | 'low';

export type FighterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'crouch'
  | 'jump'
  | 'land'
  | 'dodge'
  | 'backwardEscape'
  | 'punch'
  | 'heavyPunch'
  | 'comboPunch'
  | 'uppercut'
  | 'kick'
  | 'heavyKick'
  | 'kneeStrike'
  | 'lowSweep'
  | 'jumpPunch'
  | 'flyingKick'
  | 'special'
  | 'block'
  | 'hit'
  | 'hitHigh'
  | 'hitMid'
  | 'hitLow'
  | 'knockback'
  | 'knockdown'
  | 'getup'
  | 'victory'
  | 'defeat';

export type OutfitStyle =
  | 'pubg-tactical'
  | 'anime-striker'
  | 'anime-brawler'
  | 'street-dread'
  | 'cyber-assassin'
  | 'shinobi-ninja'
  | 'frost-valkyrie'
  | 'volt-monk'
  | 'oni-boss'
  | 'heavy-juggernaut';

export type HairVariant = 'default' | 'spiky' | 'ponytail' | 'dreads' | 'hooded' | 'crowned';
export type AccessoryType = 'none' | 'visor' | 'headband' | 'scarf' | 'oni-horns' | 'cyber-halo';

export interface FighterStats {
  health: number;
  attack: number;
  defence: number;
  speed: number;
  mass: number;
  staminaRegen: number;
  dodgeCooldown: number;
  jumpForce: number;
  specialName: string;
}

export interface FighterRelationship {
  targetId: FighterId;
  relation: 'Ally' | 'Rival' | 'Mentor' | 'Nemesis';
  note: string;
}

export interface CharacterDefinition {
  id: FighterId;
  name: string;
  title: string;
  category: FighterCategory;
  isBoss: boolean;
  unlockCostCoins: number;
  unlockStoryChapter?: number;
  fightingStyle: string;
  description: string;
  backstory: string;
  strengths: string;
  weakness: string;
  outfitStyle: OutfitStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  weaponType: WeaponType;
  bodyScale: number;
  shoulderWidth: number;
  stats: FighterStats;
  specialId: SpecialAttackId;
  doubleJump: boolean;
  counterBonus: number;
  burnOnSpecial: boolean;
  relationships: FighterRelationship[];
}

export interface FighterCustomization {
  outfitColorOverride?: string;
  accentColorOverride?: string;
  hairVariant?: HairVariant;
  hairColorOverride?: string;
  weaponOverride?: WeaponType;
  accessory?: AccessoryType;
}

export interface CompanionDefinition {
  id: CompanionId;
  name: string;
  species: string;
  description: string;
  perkLabel: string;
  color: string;
  accentColor: string;
  costCoins: number;
  costGems: number;
  attackBonusPct: number;
  staminaRegenBonus: number;
  defenceBonusPct: number;
}

export interface ArenaDefinition {
  id: ArenaId;
  name: string;
  subtitle: string;
  unlockXp: number;
  unlockCoins: number;
  defaultWeather: WeatherType;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  sunColor: string;
  fillColor: string;
  deckColor: string;
  trimColor: string;
  motif:
    | 'helipad'
    | 'dojo'
    | 'temple'
    | 'rooftop'
    | 'mountain'
    | 'club'
    | 'forest'
    | 'reactor';
}

export interface StoryChapterDef {
  chapter: number;
  title: string;
  subtitle: string;
  recommendedFighter: FighterId;
  opponentId: FighterId;
  arenaId: ArenaId;
  difficulty: Difficulty;
  isBoss: boolean;
  introDialogue: { speaker: string; line: string }[];
  rewardCoins: number;
  rewardGems: number;
  rewardXp: number;
  unlockFighterId?: FighterId;
}

export type ShopCategory = 'skin' | 'hair' | 'weapon' | 'accessory' | 'companion' | 'arena';

export interface ShopItemDef {
  id: string;
  name: string;
  category: ShopCategory;
  description: string;
  costCoins: number;
  costGems: number;
  previewColor: string;
  targetFighterId?: FighterId;
  applySkinColor?: string;
  applyAccentColor?: string;
  applyHairVariant?: HairVariant;
  applyHairColor?: string;
  applyWeapon?: WeaponType;
  applyAccessory?: AccessoryType;
  applyCompanionId?: CompanionId;
  applyArenaId?: ArenaId;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  kind: 'daily' | 'weekly';
  target: number;
  metric: 'wins' | 'matches' | 'combo' | 'story' | 'survival';
  rewardCoins: number;
  rewardGems: number;
  rewardXp: number;
}

export interface KeyBindingsP1 {
  left: string;
  right: string;
  strafeIn: string;
  strafeOut: string;
  jump: string;
  crouch: string;
  sprint: string;
  punch: string;
  heavyPunch: string;
  kick: string;
  heavyKick: string;
  special: string;
  block: string;
  escape: string;
  sidestep: string;
}

export interface InputState {
  moveX: number; // -1..1 along arena X
  moveZ: number; // -1..1 depth strafe
  sprint: boolean;
  jump: boolean;
  crouch: boolean;
  punch: boolean;
  heavyPunch: boolean;
  kick: boolean;
  heavyKick: boolean;
  special: boolean;
  block: boolean;
  dodgeLeft: boolean; // backward escape
  dodgeRight: boolean; // lateral 3D sidestep
}

export interface Box3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface FighterRuntime {
  slot: 1 | 2;
  characterId: FighterId;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  facing: 1 | -1;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  staminaExhaustedTimer: number;
  specialMeter: number;
  animState: FighterAnimState;
  stateTime: number;
  attackKind: AttackKind | null;
  attackHitApplied: boolean;
  attackCooldown: number;
  stunTimer: number;
  knockdownTimer: number;
  hitFlashTimer: number;
  isBlocking: boolean;
  isCrouching: boolean;
  isGrounded: boolean;
  airJumpsLeft: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirZ: number;
  invulnTimer: number;
  parryWindowTimer: number;
  counterBuffTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  activeShieldTimer: number;
  speedBoostTimer: number;
  bossPhase2: boolean;
  comboStep: number;
  comboResetTimer: number;
  comboCount: number;
  comboDisplayTimer: number;
  landTimer: number;
  lastActionLabel: string;
  lastActionTimer: number;
  upgradeAtkBonus: number;
  upgradeDefBonus: number;
  upgradeSpdBonus: number;
}

export interface ProjectileRuntime {
  id: number;
  ownerSlot: 1 | 2;
  kind: SpecialAttackId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  height: AttackHeight;
  color: string;
  life: number;
  maxLife: number;
  hasHit: boolean;
}

export interface ImpactEffectRuntime {
  id: number;
  kind: 'spark' | 'ring' | 'dust' | 'slash';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  scale: number;
  yaw: number;
  age: number;
  life: number;
}

export type RoundPhase = 'intro' | 'fight' | 'ko' | 'match-over';

export type TrainingDummyMode = 'stand' | 'block' | 'spar';

export interface MatchHudSnapshot {
  phase: RoundPhase;
  announcement: string;
  subAnnouncement: string;
  round: number;
  maxRounds: number;
  p1Wins: number;
  p2Wins: number;
  timerSeconds: number;
  elapsedMatchSeconds: number;
  survivalWave: number;
  tournamentStage: number;
  storyChapter: number;
  score: number;
  p1Health: number;
  p1MaxHealth: number;
  p1Stamina: number;
  p1MaxStamina: number;
  p1Meter: number;
  p1Combo: number;
  p1Feedback: string;
  p1Blocking: boolean;
  p1Burning: boolean;
  p2Health: number;
  p2MaxHealth: number;
  p2Stamina: number;
  p2MaxStamina: number;
  p2Meter: number;
  p2Combo: number;
  p2Feedback: string;
  p2Blocking: boolean;
  p2Burning: boolean;
  p2BossPhase2: boolean;
  winnerSlot: 1 | 2 | null;
  isPerfectRound: boolean;
  trainingTotalDamage: number;
  trainingLastHitDamage: number;
  trainingDummyMode: TrainingDummyMode;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  difficulty: Difficulty;
  roundDuration: 60 | 90 | 120;
  mobileControls: 'auto' | 'always' | 'off';
  cameraStyle: CameraStyle;
  cameraSensitivity: number;
  graphicsQuality: GraphicsQuality;
  weatherEffect: WeatherType;
  reduceVfx: boolean;
  developerDebugMode?: boolean;
  p1Name: string;
  p2Name: string;
  selectedP1: FighterId;
  selectedP2: FighterId;
  selectedArena: ArenaId;
  selectedCompanion: CompanionId;
  keyBindingsP1: KeyBindingsP1;
}

export interface CharacterUpgradeLevels {
  attack: number; // 0..5 (+2% each, max +10% balanced)
  defence: number; // 0..5
  speed: number; // 0..5
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  fighterId: FighterId;
  mode: GameMode;
  score: number;
  wavesOrTime: string;
  dateIso: string;
}

export interface MatchHistoryEntry {
  id: string;
  mode: GameMode;
  p1Name: string;
  p2Name: string;
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  winner: 1 | 2;
  score: number;
  xpEarned: number;
  coinsEarned: number;
  dateIso: string;
}

export interface SaveDataV2 {
  version: 2 | 3;
  xp: number;
  coins: number;
  gems: number;
  totalWins: number;
  totalMatches: number;
  bestCombo: number;
  bestSurvivalWave: number;
  fastestTimeAttackSec: number | null;
  tournamentChampionships: number;
  unlockedAchievements: string[];
  unlockedFighters: FighterId[];
  unlockedArenas: ArenaId[];
  unlockedCompanions: CompanionId[];
  inventory: string[];
  equippedCustomizations: Partial<Record<FighterId, FighterCustomization>>;
  characterUpgrades: Partial<Record<FighterId, CharacterUpgradeLevels>>;
  completedStoryChapters: number[];
  claimedMissions: string[];
  dailyLoginDate: string | null;
  loginStreak: number;
  settings: GameSettings;
  leaderboard: LeaderboardEntry[];
  history: MatchHistoryEntry[];
}

export interface ModelInspectionReport {
  fileName: string;
  format: 'glb' | 'gltf' | 'fbx';
  meshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  animationCount: number;
  animationNames: string[];
  mappedBoneCount: number;
  missingBones: string[];
  isRigged: boolean;
  warnings: string[];
}
