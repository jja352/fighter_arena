import { useCallback, useEffect, useState } from 'react';
import {
  ACHIEVEMENTS,
  ARENAS,
  CHARACTERS,
  COMPANIONS,
  DEFAULT_KEY_BINDINGS_P1,
  DEFAULT_SAVE_DATA,
  DEFAULT_SETTINGS,
  MISSIONS,
  SHOP_ITEMS,
  STORY_CHAPTERS,
} from '../game/gameConfig';
import {
  ArenaId,
  CharacterUpgradeLevels,
  CompanionId,
  FighterCustomization,
  FighterId,
  GameMode,
  GameSettings,
  KeyBindingsP1,
  LeaderboardEntry,
  MatchHistoryEntry,
  SaveDataV2,
} from '../game/types';

const STORAGE_KEY = 'sfa_3d_v3';

function sanitizeKeyBindings(raw: unknown): KeyBindingsP1 {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_KEY_BINDINGS_P1 };
  const obj = raw as Partial<KeyBindingsP1>;
  const result = { ...DEFAULT_KEY_BINDINGS_P1 };
  (Object.keys(DEFAULT_KEY_BINDINGS_P1) as (keyof KeyBindingsP1)[]).forEach((k) => {
    if (typeof obj[k] === 'string' && obj[k]!.length > 0) {
      result[k] = obj[k]!;
    }
  });
  return result;
}

function sanitizeSaveData(raw: unknown): SaveDataV2 {
  if (!raw || typeof raw !== 'object') return DEFAULT_SAVE_DATA;
  const obj = raw as Partial<SaveDataV2>;
  if (obj.version !== 2 && obj.version !== 3) return DEFAULT_SAVE_DATA;

  const rawSettings = (obj.settings ?? {}) as Partial<GameSettings>;
  const validP1: FighterId =
    rawSettings.selectedP1 && rawSettings.selectedP1 in CHARACTERS
      ? rawSettings.selectedP1
      : DEFAULT_SETTINGS.selectedP1;
  const validP2: FighterId =
    rawSettings.selectedP2 && rawSettings.selectedP2 in CHARACTERS
      ? rawSettings.selectedP2
      : DEFAULT_SETTINGS.selectedP2;
  const selectedArena: ArenaId =
    rawSettings.selectedArena && rawSettings.selectedArena in ARENAS
      ? rawSettings.selectedArena
      : DEFAULT_SETTINGS.selectedArena;
  const selectedCompanion: CompanionId =
    rawSettings.selectedCompanion && rawSettings.selectedCompanion in COMPANIONS
      ? rawSettings.selectedCompanion
      : DEFAULT_SETTINGS.selectedCompanion;

  const settings: GameSettings = {
    soundEnabled:
      typeof rawSettings.soundEnabled === 'boolean'
        ? rawSettings.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    musicEnabled:
      typeof rawSettings.musicEnabled === 'boolean'
        ? rawSettings.musicEnabled
        : DEFAULT_SETTINGS.musicEnabled,
    sfxVolume:
      typeof rawSettings.sfxVolume === 'number'
        ? Math.min(1, Math.max(0, rawSettings.sfxVolume))
        : DEFAULT_SETTINGS.sfxVolume,
    musicVolume:
      typeof rawSettings.musicVolume === 'number'
        ? Math.min(1, Math.max(0, rawSettings.musicVolume))
        : DEFAULT_SETTINGS.musicVolume,
    difficulty:
      rawSettings.difficulty === 'easy' ||
      rawSettings.difficulty === 'medium' ||
      rawSettings.difficulty === 'hard' ||
      rawSettings.difficulty === 'expert'
        ? rawSettings.difficulty
        : DEFAULT_SETTINGS.difficulty,
    roundDuration:
      rawSettings.roundDuration === 60 ||
      rawSettings.roundDuration === 90 ||
      rawSettings.roundDuration === 120
        ? rawSettings.roundDuration
        : DEFAULT_SETTINGS.roundDuration,
    mobileControls:
      rawSettings.mobileControls === 'auto' ||
      rawSettings.mobileControls === 'always' ||
      rawSettings.mobileControls === 'off'
        ? rawSettings.mobileControls
        : DEFAULT_SETTINGS.mobileControls,
    cameraStyle:
      rawSettings.cameraStyle === 'cinematic-side' ||
      rawSettings.cameraStyle === 'third-person'
        ? rawSettings.cameraStyle
        : DEFAULT_SETTINGS.cameraStyle,
    cameraSensitivity:
      typeof rawSettings.cameraSensitivity === 'number'
        ? Math.min(2, Math.max(0.5, rawSettings.cameraSensitivity))
        : DEFAULT_SETTINGS.cameraSensitivity,
    graphicsQuality:
      rawSettings.graphicsQuality === 'low' ||
      rawSettings.graphicsQuality === 'medium' ||
      rawSettings.graphicsQuality === 'high'
        ? rawSettings.graphicsQuality
        : DEFAULT_SETTINGS.graphicsQuality,
    weatherEffect:
      rawSettings.weatherEffect === 'auto' ||
      rawSettings.weatherEffect === 'clear' ||
      rawSettings.weatherEffect === 'rain' ||
      rawSettings.weatherEffect === 'snow' ||
      rawSettings.weatherEffect === 'fog' ||
      rawSettings.weatherEffect === 'lightning'
        ? rawSettings.weatherEffect
        : DEFAULT_SETTINGS.weatherEffect,
    reduceVfx:
      typeof rawSettings.reduceVfx === 'boolean'
        ? rawSettings.reduceVfx
        : DEFAULT_SETTINGS.reduceVfx,
    developerDebugMode:
      typeof rawSettings.developerDebugMode === 'boolean'
        ? rawSettings.developerDebugMode
        : false,
    p1Name:
      typeof rawSettings.p1Name === 'string' && rawSettings.p1Name.trim().length > 0
        ? rawSettings.p1Name.slice(0, 16)
        : DEFAULT_SETTINGS.p1Name,
    p2Name:
      typeof rawSettings.p2Name === 'string' && rawSettings.p2Name.trim().length > 0
        ? rawSettings.p2Name.slice(0, 16)
        : DEFAULT_SETTINGS.p2Name,
    selectedP1: validP1,
    selectedP2: validP2,
    selectedArena,
    selectedCompanion,
    keyBindingsP1: sanitizeKeyBindings(rawSettings.keyBindingsP1),
  };

  const unlockedFighters = Array.isArray(obj.unlockedFighters)
    ? Array.from(
        new Set([
          ...DEFAULT_SAVE_DATA.unlockedFighters,
          ...obj.unlockedFighters.filter((f): f is FighterId => f in CHARACTERS),
        ]),
      )
    : [...DEFAULT_SAVE_DATA.unlockedFighters];

  const unlockedArenas = Array.isArray(obj.unlockedArenas)
    ? Array.from(
        new Set([
          ...DEFAULT_SAVE_DATA.unlockedArenas,
          ...obj.unlockedArenas.filter((a): a is ArenaId => a in ARENAS),
        ]),
      )
    : [...DEFAULT_SAVE_DATA.unlockedArenas];

  const unlockedCompanions = Array.isArray(obj.unlockedCompanions)
    ? Array.from(
        new Set([
          ...DEFAULT_SAVE_DATA.unlockedCompanions,
          ...obj.unlockedCompanions.filter((c): c is CompanionId => c in COMPANIONS),
        ]),
      )
    : [...DEFAULT_SAVE_DATA.unlockedCompanions];

  return {
    version: 3,
    xp: typeof obj.xp === 'number' && obj.xp >= 0 ? obj.xp : 0,
    coins: typeof obj.coins === 'number' && obj.coins >= 0 ? obj.coins : DEFAULT_SAVE_DATA.coins,
    gems: typeof obj.gems === 'number' && obj.gems >= 0 ? obj.gems : DEFAULT_SAVE_DATA.gems,
    totalWins: typeof obj.totalWins === 'number' ? obj.totalWins : 0,
    totalMatches: typeof obj.totalMatches === 'number' ? obj.totalMatches : 0,
    bestCombo: typeof obj.bestCombo === 'number' ? obj.bestCombo : 0,
    bestSurvivalWave:
      typeof obj.bestSurvivalWave === 'number' ? obj.bestSurvivalWave : 0,
    fastestTimeAttackSec:
      typeof obj.fastestTimeAttackSec === 'number'
        ? obj.fastestTimeAttackSec
        : null,
    tournamentChampionships:
      typeof obj.tournamentChampionships === 'number'
        ? obj.tournamentChampionships
        : 0,
    unlockedAchievements: Array.isArray(obj.unlockedAchievements)
      ? obj.unlockedAchievements.filter((a): a is string => typeof a === 'string')
      : [],
    unlockedFighters,
    unlockedArenas,
    unlockedCompanions,
    inventory: Array.isArray(obj.inventory)
      ? obj.inventory.filter((i): i is string => typeof i === 'string')
      : [],
    equippedCustomizations:
      obj.equippedCustomizations && typeof obj.equippedCustomizations === 'object'
        ? obj.equippedCustomizations
        : {},
    characterUpgrades:
      obj.characterUpgrades && typeof obj.characterUpgrades === 'object'
        ? obj.characterUpgrades
        : {},
    completedStoryChapters: Array.isArray(obj.completedStoryChapters)
      ? obj.completedStoryChapters.filter((n): n is number => typeof n === 'number')
      : [],
    claimedMissions: Array.isArray(obj.claimedMissions)
      ? obj.claimedMissions.filter((m): m is string => typeof m === 'string')
      : [],
    dailyLoginDate:
      typeof obj.dailyLoginDate === 'string' ? obj.dailyLoginDate : null,
    loginStreak: typeof obj.loginStreak === 'number' ? obj.loginStreak : 0,
    settings,
    leaderboard: Array.isArray(obj.leaderboard)
      ? obj.leaderboard.slice(0, 20)
      : DEFAULT_SAVE_DATA.leaderboard,
    history: Array.isArray(obj.history) ? obj.history.slice(0, 20) : [],
  };
}

function writeStorage(next: SaveDataV2) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function useGameStorage() {
  const [saveData, setSaveData] = useState<SaveDataV2>(DEFAULT_SAVE_DATA);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setSaveData(sanitizeSaveData(JSON.parse(raw)));
      }
    } catch {
      setSaveData(DEFAULT_SAVE_DATA);
    }
    setHydrated(true);
  }, []);

  const persistUpdate = useCallback(
    (updater: (prev: SaveDataV2) => SaveDataV2) => {
      setSaveData((prev) => {
        const next = updater(prev);
        writeStorage(next);
        return next;
      });
    },
    [],
  );

  const updateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      persistUpdate((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [persistUpdate],
  );

  const unlockFighterWithCoins = useCallback(
    (fighterId: FighterId): boolean => {
      const def = CHARACTERS[fighterId];
      if (!def) return false;
      let success = false;
      persistUpdate((prev) => {
        if (prev.unlockedFighters.includes(fighterId)) {
          success = true;
          return prev;
        }
        if (prev.coins < def.unlockCostCoins) return prev;
        success = true;
        return {
          ...prev,
          coins: prev.coins - def.unlockCostCoins,
          unlockedFighters: [...prev.unlockedFighters, fighterId],
        };
      });
      return success;
    },
    [persistUpdate],
  );

  const unlockArenaWithCoins = useCallback(
    (arenaId: ArenaId): boolean => {
      const def = ARENAS[arenaId];
      if (!def) return false;
      let success = false;
      persistUpdate((prev) => {
        if (prev.unlockedArenas.includes(arenaId)) {
          success = true;
          return prev;
        }
        if (prev.coins < def.unlockCoins) return prev;
        success = true;
        return {
          ...prev,
          coins: prev.coins - def.unlockCoins,
          unlockedArenas: [...prev.unlockedArenas, arenaId],
        };
      });
      return success;
    },
    [persistUpdate],
  );

  const equipCustomization = useCallback(
    (fighterId: FighterId, patch: Partial<FighterCustomization>) => {
      persistUpdate((prev) => {
        const current = prev.equippedCustomizations[fighterId] ?? {};
        return {
          ...prev,
          equippedCustomizations: {
            ...prev.equippedCustomizations,
            [fighterId]: { ...current, ...patch },
          },
        };
      });
    },
    [persistUpdate],
  );

  const upgradeFighterStat = useCallback(
    (fighterId: FighterId, stat: keyof CharacterUpgradeLevels) => {
      persistUpdate((prev) => {
        const cur: CharacterUpgradeLevels = prev.characterUpgrades[fighterId] ?? {
          attack: 0,
          defence: 0,
          speed: 0,
        };
        const level = cur[stat];
        if (level >= 5) return prev;
        const cost = 120 + level * 90;
        if (prev.coins < cost) return prev;
        return {
          ...prev,
          coins: prev.coins - cost,
          characterUpgrades: {
            ...prev.characterUpgrades,
            [fighterId]: { ...cur, [stat]: level + 1 },
          },
        };
      });
    },
    [persistUpdate],
  );

  const purchaseShopItem = useCallback(
    (itemId: string) => {
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) return;
      persistUpdate((prev) => {
        if (prev.inventory.includes(item.id)) return prev;
        if (prev.coins < item.costCoins || prev.gems < item.costGems) return prev;

        const nextUnlockedArenas =
          item.applyArenaId && !prev.unlockedArenas.includes(item.applyArenaId)
            ? [...prev.unlockedArenas, item.applyArenaId]
            : prev.unlockedArenas;

        const nextUnlockedCompanions =
          item.applyCompanionId && !prev.unlockedCompanions.includes(item.applyCompanionId)
            ? [...prev.unlockedCompanions, item.applyCompanionId]
            : prev.unlockedCompanions;

        const targetId = item.targetFighterId ?? prev.settings.selectedP1;
        const prevCustom = prev.equippedCustomizations[targetId] ?? {};
        const nextCustom: FighterCustomization = { ...prevCustom };
        if (item.applySkinColor) nextCustom.outfitColorOverride = item.applySkinColor;
        if (item.applyAccentColor) nextCustom.accentColorOverride = item.applyAccentColor;
        if (item.applyHairVariant) nextCustom.hairVariant = item.applyHairVariant;
        if (item.applyHairColor) nextCustom.hairColorOverride = item.applyHairColor;
        if (item.applyWeapon) nextCustom.weaponOverride = item.applyWeapon;
        if (item.applyAccessory) nextCustom.accessory = item.applyAccessory;

        return {
          ...prev,
          coins: prev.coins - item.costCoins,
          gems: prev.gems - item.costGems,
          inventory: [...prev.inventory, item.id],
          unlockedArenas: nextUnlockedArenas,
          unlockedCompanions: nextUnlockedCompanions,
          equippedCustomizations: {
            ...prev.equippedCustomizations,
            [targetId]: nextCustom,
          },
          settings: item.applyCompanionId
            ? { ...prev.settings, selectedCompanion: item.applyCompanionId }
            : prev.settings,
        };
      });
    },
    [persistUpdate],
  );

  const claimMission = useCallback(
    (missionId: string) => {
      const def = MISSIONS.find((m) => m.id === missionId);
      if (!def) return;
      persistUpdate((prev) => {
        if (prev.claimedMissions.includes(missionId)) return prev;
        return {
          ...prev,
          xp: prev.xp + def.rewardXp,
          coins: prev.coins + def.rewardCoins,
          gems: prev.gems + def.rewardGems,
          claimedMissions: [...prev.claimedMissions, missionId],
        };
      });
    },
    [persistUpdate],
  );

  const claimDailyLogin = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    persistUpdate((prev) => {
      if (prev.dailyLoginDate === today) return prev;
      const nextStreak = prev.loginStreak + 1;
      const bonusCoins = 120 + Math.min(6, nextStreak) * 30;
      const bonusGems = nextStreak % 3 === 0 ? 5 : 2;
      return {
        ...prev,
        dailyLoginDate: today,
        loginStreak: nextStreak,
        coins: prev.coins + bonusCoins,
        gems: prev.gems + bonusGems,
      };
    });
  }, [persistUpdate]);

  const recordMatchResult = useCallback(
    (params: {
      mode: GameMode;
      winnerSlot: 1 | 2;
      score: number;
      maxCombo: number;
      isPerfect: boolean;
      survivalWave: number;
      tournamentWon: boolean;
      storyChapter?: number;
      timeAttackElapsedSec: number | null;
      timeAttackRemainingSec: number | null;
    }) => {
      persistUpdate((prev) => {
        if (params.mode === 'training') return prev;

        const p1Won = params.winnerSlot === 1;
        let xpGain = p1Won ? 160 : 55;
        xpGain += Math.min(180, Math.floor(params.score / 30));

        let coinsGain = p1Won ? 110 : 35;
        coinsGain += Math.min(120, Math.floor(params.score / 45));
        let gemsGain = 0;

        const unlockedFighters = new Set(prev.unlockedFighters);
        const completedChapters = new Set(prev.completedStoryChapters);

        if (params.mode === 'story' && p1Won && params.storyChapter) {
          const chapDef = STORY_CHAPTERS.find((c) => c.chapter === params.storyChapter);
          if (chapDef) {
            const firstClear = !completedChapters.has(chapDef.chapter);
            completedChapters.add(chapDef.chapter);
            xpGain += firstClear ? chapDef.rewardXp : Math.round(chapDef.rewardXp * 0.35);
            coinsGain += firstClear ? chapDef.rewardCoins : Math.round(chapDef.rewardCoins * 0.35);
            gemsGain += firstClear ? chapDef.rewardGems : 1;
            if (chapDef.unlockFighterId) {
              unlockedFighters.add(chapDef.unlockFighterId);
            }
          }
        }

        const unlockedAch = new Set(prev.unlockedAchievements);
        const grantAch = (id: string) => {
          if (!unlockedAch.has(id)) {
            unlockedAch.add(id);
            const ach = ACHIEVEMENTS.find((a) => a.id === id);
            if (ach) {
              xpGain += ach.xpReward;
              coinsGain += ach.coinsReward;
            }
          }
        };

        if (p1Won) grantAch('first-blood');
        if (p1Won && params.isPerfect) grantAch('perfect-round');
        if (params.maxCombo >= 5) grantAch('combo-master');
        if (params.survivalWave >= 3) grantAch('survival-3');
        if (
          params.mode === 'time-attack' &&
          p1Won &&
          (params.timeAttackRemainingSec ?? 0) >= 15
        ) {
          grantAch('blitz-win');
        }
        if (params.tournamentWon) grantAch('champion');
        if (completedChapters.size >= STORY_CHAPTERS.length) grantAch('story-clear');

        const nextXp = prev.xp + xpGain;
        const unlockedArenas = new Set(prev.unlockedArenas);
        (Object.keys(ARENAS) as ArenaId[]).forEach((aId) => {
          if (nextXp >= ARENAS[aId].unlockXp) {
            unlockedArenas.add(aId);
          }
        });

        const nowIso = new Date().toISOString();
        const historyEntry: MatchHistoryEntry = {
          id: `match-${Date.now()}`,
          mode: params.mode,
          p1Name: prev.settings.p1Name,
          p2Name: params.mode === 'pvp' ? prev.settings.p2Name : 'ARENA AI',
          p1Fighter: prev.settings.selectedP1,
          p2Fighter: prev.settings.selectedP2,
          winner: params.winnerSlot,
          score: params.score,
          xpEarned: xpGain,
          coinsEarned: coinsGain,
          dateIso: nowIso,
        };

        let nextLeaderboard: LeaderboardEntry[] = [...prev.leaderboard];
        if (params.score > 0) {
          const wavesOrTime =
            params.mode === 'survival'
              ? `Wave ${params.survivalWave}`
              : params.mode === 'time-attack' && params.timeAttackElapsedSec !== null
                ? `${params.timeAttackElapsedSec.toFixed(1)}s`
                : params.mode === 'story' && params.storyChapter
                  ? `Ch.${params.storyChapter}`
                  : params.tournamentWon
                    ? 'Champion'
                    : p1Won
                      ? 'Victory'
                      : 'Defeat';

          nextLeaderboard.push({
            id: `lb-${Date.now()}`,
            playerName: p1Won ? prev.settings.p1Name : prev.settings.p2Name,
            fighterId: p1Won
              ? prev.settings.selectedP1
              : prev.settings.selectedP2,
            mode: params.mode,
            score: params.score,
            wavesOrTime,
            dateIso: nowIso,
          });
          nextLeaderboard = nextLeaderboard
            .sort((a, b) => b.score - a.score)
            .slice(0, 15);
        }

        const fastestTimeAttackSec =
          params.mode === 'time-attack' &&
          p1Won &&
          params.timeAttackElapsedSec !== null
            ? prev.fastestTimeAttackSec === null
              ? params.timeAttackElapsedSec
              : Math.min(prev.fastestTimeAttackSec, params.timeAttackElapsedSec)
            : prev.fastestTimeAttackSec;

        return {
          ...prev,
          xp: nextXp,
          coins: prev.coins + coinsGain,
          gems: prev.gems + gemsGain,
          totalWins: prev.totalWins + (p1Won ? 1 : 0),
          totalMatches: prev.totalMatches + 1,
          bestCombo: Math.max(prev.bestCombo, params.maxCombo),
          bestSurvivalWave: Math.max(prev.bestSurvivalWave, params.survivalWave),
          fastestTimeAttackSec,
          tournamentChampionships:
            prev.tournamentChampionships + (params.tournamentWon ? 1 : 0),
          unlockedAchievements: Array.from(unlockedAch),
          unlockedFighters: Array.from(unlockedFighters),
          unlockedArenas: Array.from(unlockedArenas),
          completedStoryChapters: Array.from(completedChapters),
          leaderboard: nextLeaderboard,
          history: [historyEntry, ...prev.history].slice(0, 15),
        };
      });
    },
    [persistUpdate],
  );

  const resetProgress = useCallback(() => {
    setSaveData(DEFAULT_SAVE_DATA);
    writeStorage(DEFAULT_SAVE_DATA);
  }, []);

  return {
    saveData,
    hydrated,
    updateSettings,
    unlockFighterWithCoins,
    unlockArenaWithCoins,
    equipCustomization,
    upgradeFighterStat,
    purchaseShopItem,
    claimMission,
    claimDailyLogin,
    recordMatchResult,
    resetProgress,
  };
}
