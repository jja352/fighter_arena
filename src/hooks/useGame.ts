import { useCallback, useRef, useState } from 'react';
import { AiBrainState, createAiBrainState } from '../game/aiController';
import { CHARACTERS, STORY_CHAPTERS } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import {
  CharacterUpgradeLevels,
  FighterId,
  FighterRuntime,
  GameMode,
  GameSettings,
  ImpactEffectRuntime,
  MatchHudSnapshot,
  ProjectileRuntime,
  SaveDataV2,
  ScreenId,
  TrainingDummyMode,
} from '../game/types';

export interface MatchSimulation {
  active: boolean;
  paused: boolean;
  mode: GameMode;
  settings: GameSettings;
  p1: FighterRuntime;
  p2: FighterRuntime;
  projectiles: ProjectileRuntime[];
  effects: ImpactEffectRuntime[];
  nextEntityId: number;
  round: number;
  maxRounds: number;
  p1Wins: number;
  p2Wins: number;
  survivalWave: number;
  tournamentStage: number;
  storyChapter: number;
  phase: MatchHudSnapshot['phase'];
  phaseTimer: number;
  timerSeconds: number;
  elapsedMatchSeconds: number;
  announcement: string;
  subAnnouncement: string;
  score: number;
  maxComboAchieved: number;
  perfectRoundAchieved: boolean;
  winnerSlot: 1 | 2 | null;
  cameraShake: number;
  cameraZoomPulse: number;
  hitstopTimer: number;
  slowMoTimer: number;
  aiBrain: AiBrainState;
  matchRecorded: boolean;
  trainingDummyMode: TrainingDummyMode;
  trainingTotalDamage: number;
  trainingLastHitDamage: number;
}

export function createFighterRuntime(
  slot: 1 | 2,
  characterId: FighterId,
  name: string,
  upgrades?: CharacterUpgradeLevels,
): FighterRuntime {
  const charDef = CHARACTERS[characterId];
  return {
    slot,
    characterId,
    name,
    x: slot === 1 ? -2.2 : 2.2,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: slot === 1 ? Math.PI * 0.5 : -Math.PI * 0.5,
    facing: slot === 1 ? 1 : -1,
    health: charDef.stats.health,
    maxHealth: charDef.stats.health,
    stamina: 100,
    maxStamina: 100,
    staminaExhaustedTimer: 0,
    specialMeter: 25,
    animState: 'idle',
    stateTime: 0,
    attackKind: null,
    attackHitApplied: false,
    attackCooldown: 0,
    stunTimer: 0,
    knockdownTimer: 0,
    hitFlashTimer: 0,
    isBlocking: false,
    isCrouching: false,
    isGrounded: true,
    airJumpsLeft: charDef.doubleJump ? 1 : 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: slot === 1 ? 1 : -1,
    dodgeDirZ: 0,
    invulnTimer: 0,
    parryWindowTimer: 0,
    counterBuffTimer: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    activeShieldTimer: 0,
    speedBoostTimer: 0,
    bossPhase2: false,
    comboStep: 0,
    comboResetTimer: 0,
    comboCount: 0,
    comboDisplayTimer: 0,
    landTimer: 0,
    lastActionLabel: '',
    lastActionTimer: 0,
    upgradeAtkBonus: upgrades ? upgrades.attack * 0.02 : 0,
    upgradeDefBonus: upgrades ? upgrades.defence * 0.02 : 0,
    upgradeSpdBonus: upgrades ? upgrades.speed * 0.02 : 0,
  };
}

export function createInitialSnapshot(settings: GameSettings): MatchHudSnapshot {
  const p1Max = CHARACTERS[settings.selectedP1].stats.health;
  const p2Max = CHARACTERS[settings.selectedP2].stats.health;
  return {
    phase: 'intro',
    announcement: 'ROUND 1',
    subAnnouncement: 'READY FOR 3D COMBAT',
    round: 1,
    maxRounds: 3,
    p1Wins: 0,
    p2Wins: 0,
    timerSeconds: settings.roundDuration,
    elapsedMatchSeconds: 0,
    survivalWave: 1,
    tournamentStage: 1,
    storyChapter: 1,
    score: 0,
    p1Health: p1Max,
    p1MaxHealth: p1Max,
    p1Stamina: 100,
    p1MaxStamina: 100,
    p1Meter: 25,
    p1Combo: 0,
    p1Feedback: '',
    p1Blocking: false,
    p1Burning: false,
    p2Health: p2Max,
    p2MaxHealth: p2Max,
    p2Stamina: 100,
    p2MaxStamina: 100,
    p2Meter: 25,
    p2Combo: 0,
    p2Feedback: '',
    p2Blocking: false,
    p2Burning: false,
    p2BossPhase2: false,
    winnerSlot: null,
    isPerfectRound: false,
    trainingTotalDamage: 0,
    trainingLastHitDamage: 0,
    trainingDummyMode: 'spar',
  };
}

export function useGame(saveData: SaveDataV2) {
  const settings = saveData.settings;
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [activeMode, setActiveMode] = useState<GameMode>('ai');
  const [isPaused, setIsPaused] = useState(false);
  const [hud, setHud] = useState<MatchHudSnapshot>(() =>
    createInitialSnapshot(settings),
  );

  const simRef = useRef<MatchSimulation>({
    active: false,
    paused: false,
    mode: 'ai',
    settings,
    p1: createFighterRuntime(
      1,
      settings.selectedP1,
      settings.p1Name,
      saveData.characterUpgrades[settings.selectedP1],
    ),
    p2: createFighterRuntime(2, settings.selectedP2, 'ARENA AI'),
    projectiles: [],
    effects: [],
    nextEntityId: 1,
    round: 1,
    maxRounds: 3,
    p1Wins: 0,
    p2Wins: 0,
    survivalWave: 1,
    tournamentStage: 1,
    storyChapter: 1,
    phase: 'intro',
    phaseTimer: 1.8,
    timerSeconds: settings.roundDuration,
    elapsedMatchSeconds: 0,
    announcement: 'ROUND 1',
    subAnnouncement: 'READY FOR 3D COMBAT',
    score: 0,
    maxComboAchieved: 0,
    perfectRoundAchieved: false,
    winnerSlot: null,
    cameraShake: 0,
    cameraZoomPulse: 0,
    hitstopTimer: 0,
    slowMoTimer: 0,
    aiBrain: createAiBrainState(),
    matchRecorded: false,
    trainingDummyMode: 'spar',
    trainingTotalDamage: 0,
    trainingLastHitDamage: 0,
  });

  if (!simRef.current.active || simRef.current.mode !== 'story') {
    simRef.current.settings = settings;
  } else {
    simRef.current.settings = {
      ...simRef.current.settings,
      soundEnabled: settings.soundEnabled,
      musicEnabled: settings.musicEnabled,
      sfxVolume: settings.sfxVolume,
      musicVolume: settings.musicVolume,
      cameraStyle: settings.cameraStyle,
      cameraSensitivity: settings.cameraSensitivity,
      graphicsQuality: settings.graphicsQuality,
      weatherEffect: settings.weatherEffect,
      reduceVfx: settings.reduceVfx,
      selectedCompanion: settings.selectedCompanion,
      keyBindingsP1: settings.keyBindingsP1,
    };
  }

  const startMatch = useCallback(
    (
      modeOverride?: GameMode,
      options?: {
        storyChapter?: number;
        p1Override?: FighterId;
        p2Override?: FighterId;
      },
    ) => {
      const mode = modeOverride ?? activeMode;
      setActiveMode(mode);
      setIsPaused(false);
      soundEngine.unlock();
      soundEngine.playRoundStart();

      const chapterNum = options?.storyChapter ?? 1;
      const chapDef =
        mode === 'story'
          ? STORY_CHAPTERS.find((c) => c.chapter === chapterNum) ?? STORY_CHAPTERS[0]
          : null;

      const p1Id = options?.p1Override ?? chapDef?.recommendedFighter ?? settings.selectedP1;
      const p2Id = options?.p2Override ?? chapDef?.opponentId ?? settings.selectedP2;

      const maxRounds =
        mode === 'survival' || mode === 'time-attack' || mode === 'training' ? 1 : 3;
      const roundTimer =
        mode === 'time-attack'
          ? 45
          : mode === 'training'
            ? 999
            : settings.roundDuration;
      const p2DisplayName =
        mode === 'pvp'
          ? settings.p2Name
          : mode === 'survival'
            ? 'WAVE 1 RIVAL'
            : mode === 'tournament'
              ? 'QUARTERFINALIST'
              : mode === 'training'
                ? 'TRAINING DUMMY'
                : CHARACTERS[p2Id].name.toUpperCase();

      const p1 = createFighterRuntime(
        1,
        p1Id,
        settings.p1Name,
        saveData.characterUpgrades[p1Id],
      );
      const p2 = createFighterRuntime(2, p2Id, p2DisplayName);

      if (mode === 'training') {
        p1.specialMeter = 100;
        p2.specialMeter = 100;
      }

      const announcement =
        mode === 'survival'
          ? 'WAVE 1'
          : mode === 'tournament'
            ? 'QUARTERFINAL'
            : mode === 'time-attack'
              ? '45s BLITZ'
              : mode === 'story' && chapDef
                ? `CHAPTER ${chapDef.chapter}`
                : mode === 'training'
                  ? 'TRAINING DOJO'
                  : 'ROUND 1';

      const subAnnouncement =
        mode === 'story' && chapDef
          ? chapDef.title.toUpperCase()
          : mode === 'training'
            ? 'PRACTICE & TELEMETRY'
            : 'PREPARE TO FIGHT';

      simRef.current = {
        active: true,
        paused: false,
        mode,
        settings: chapDef
          ? {
              ...settings,
              selectedP1: p1Id,
              selectedP2: p2Id,
              selectedArena: chapDef.arenaId,
              difficulty: chapDef.difficulty,
            }
          : settings,
        p1,
        p2,
        projectiles: [],
        effects: [],
        nextEntityId: 1,
        round: 1,
        maxRounds,
        p1Wins: 0,
        p2Wins: 0,
        survivalWave: 1,
        tournamentStage: 1,
        storyChapter: chapterNum,
        phase: mode === 'training' ? 'fight' : 'intro',
        phaseTimer: mode === 'training' ? 0 : 1.85,
        timerSeconds: roundTimer,
        elapsedMatchSeconds: 0,
        announcement: mode === 'training' ? '' : announcement,
        subAnnouncement: mode === 'training' ? '' : subAnnouncement,
        score: 0,
        maxComboAchieved: 0,
        perfectRoundAchieved: false,
        winnerSlot: null,
        cameraShake: 0,
        cameraZoomPulse: 0,
        hitstopTimer: 0,
        slowMoTimer: 0,
        aiBrain: createAiBrainState(),
        matchRecorded: false,
        trainingDummyMode: simRef.current.trainingDummyMode ?? 'spar',
        trainingTotalDamage: 0,
        trainingLastHitDamage: 0,
      };

      setHud({
        ...createInitialSnapshot(settings),
        maxRounds,
        timerSeconds: roundTimer,
        storyChapter: chapterNum,
        p1Health: p1.health,
        p1MaxHealth: p1.maxHealth,
        p2Health: p2.health,
        p2MaxHealth: p2.maxHealth,
        p1Meter: p1.specialMeter,
        p2Meter: p2.specialMeter,
        phase: mode === 'training' ? 'fight' : 'intro',
        announcement: simRef.current.announcement,
        subAnnouncement: simRef.current.subAnnouncement,
        trainingDummyMode: simRef.current.trainingDummyMode,
      });
      setScreen('arena');
    },
    [activeMode, saveData.characterUpgrades, settings],
  );

  const setTrainingDummyMode = useCallback((dummyMode: TrainingDummyMode) => {
    simRef.current.trainingDummyMode = dummyMode;
    setHud((prev) => ({ ...prev, trainingDummyMode: dummyMode }));
  }, []);

  const resetTrainingStats = useCallback(() => {
    simRef.current.trainingTotalDamage = 0;
    simRef.current.trainingLastHitDamage = 0;
    simRef.current.p1.health = simRef.current.p1.maxHealth;
    simRef.current.p2.health = simRef.current.p2.maxHealth;
    simRef.current.p1.specialMeter = 100;
    simRef.current.p1.stamina = simRef.current.p1.maxStamina;
    setHud((prev) => ({
      ...prev,
      trainingTotalDamage: 0,
      trainingLastHitDamage: 0,
    }));
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      simRef.current.paused = next;
      return next;
    });
  }, []);

  const exitToMenu = useCallback(() => {
    simRef.current.active = false;
    simRef.current.paused = false;
    simRef.current.projectiles.length = 0;
    simRef.current.effects.length = 0;
    simRef.current.p1 = createFighterRuntime(
      1,
      settings.selectedP1,
      settings.p1Name,
      saveData.characterUpgrades[settings.selectedP1],
    );
    simRef.current.p2 = createFighterRuntime(
      2,
      settings.selectedP2,
      CHARACTERS[settings.selectedP2].name.toUpperCase(),
    );
    setIsPaused(false);
    setScreen('menu');
  }, [saveData.characterUpgrades, settings.p1Name, settings.selectedP1, settings.selectedP2]);

  return {
    screen,
    setScreen,
    activeMode,
    setActiveMode,
    isPaused,
    togglePause,
    hud,
    setHud,
    simRef,
    startMatch,
    setTrainingDummyMode,
    resetTrainingStats,
    exitToMenu,
  };
}
