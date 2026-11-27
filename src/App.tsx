import { useEffect, useState } from 'react';
import { CharacterSelection } from './components/CharacterSelection';
import { FightingArena } from './components/FightingArena';
import { GameControls } from './components/GameControls';
import { GameHUD } from './components/GameHUD';
import { GameModes } from './components/GameModes';
import { GameOver } from './components/GameOver';
import { Leaderboard } from './components/Leaderboard';
import { MainMenu } from './components/MainMenu';
import { MissionsScreen } from './components/MissionsScreen';
import { MobileControls } from './components/MobileControls';
import { Settings } from './components/Settings';
import { ShopScreen } from './components/ShopScreen';
import { StoryMode } from './components/StoryMode';
import { soundEngine } from './game/soundEngine';
import { useGame } from './hooks/useGame';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useGameStorage } from './hooks/useLocalStorage';

export default function App() {
  const {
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
  } = useGameStorage();

  const {
    screen,
    setScreen,
    activeMode,
    isPaused,
    togglePause,
    hud,
    setHud,
    simRef,
    startMatch,
    setTrainingDummyMode,
    resetTrainingStats,
    exitToMenu,
  } = useGame(saveData);

  const { touchRef, consumePlayerInputs } = useKeyboardControls(
    screen === 'arena' && !isPaused,
    saveData.settings.keyBindingsP1,
  );

  const [isTouchViewport, setIsTouchViewport] = useState(false);
  const [customModelRev, setCustomModelRev] = useState(0);

  useEffect(() => {
    soundEngine.configure({
      soundEnabled: saveData.settings.soundEnabled,
      musicEnabled: saveData.settings.musicEnabled,
      sfxVolume: saveData.settings.sfxVolume,
      musicVolume: saveData.settings.musicVolume,
    });
  }, [
    saveData.settings.soundEnabled,
    saveData.settings.musicEnabled,
    saveData.settings.sfxVolume,
    saveData.settings.musicVolume,
  ]);

  useEffect(() => {
    const checkViewport = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const narrow = window.innerWidth < 900;
      setIsTouchViewport(coarse || narrow);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && screen === 'arena' && hud.phase !== 'match-over') {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'Enter' && screen === 'menu') {
        e.preventDefault();
        startMatch(activeMode === 'story' ? 'ai' : activeMode);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMode, hud.phase, screen, startMatch, togglePause]);

  const showMobileControls =
    screen === 'arena' &&
    !isPaused &&
    hud.phase !== 'match-over' &&
    (saveData.settings.mobileControls === 'always' ||
      (saveData.settings.mobileControls === 'auto' && isTouchViewport));

  if (!hydrated) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#05070D] text-slate-200">
        <div className="text-center">
          <div className="font-display text-2xl font-bold tracking-widest text-amber-400">
            SHADOW STRIKE ARENA
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Entering the dojo...
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#05070D]">
      {screen !== 'select' && (
        <FightingArena
          screen={screen}
          settings={saveData.settings}
          equippedCustomizations={saveData.equippedCustomizations}
          customModelRev={customModelRev}
          simRef={simRef}
          consumePlayerInputs={consumePlayerInputs}
          onHudUpdate={setHud}
          onMatchComplete={recordMatchResult}
        />
      )}

      {screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          activeMode={activeMode}
          onNavigate={setScreen}
          onPlayNow={() => startMatch(activeMode === 'story' ? 'ai' : activeMode)}
          onToggleSound={() =>
            updateSettings({ soundEnabled: !saveData.settings.soundEnabled })
          }
        />
      )}

      {screen === 'select' && (
        <CharacterSelection
          saveData={saveData}
          customModelRev={customModelRev}
          onCustomModelChange={() => setCustomModelRev((r) => r + 1)}
          onUpdateSettings={updateSettings}
          onUnlockFighter={unlockFighterWithCoins}
          onUnlockArena={unlockArenaWithCoins}
          onEquipCustomization={equipCustomization}
          onUpgradeStat={upgradeFighterStat}
          onConfirmFight={() =>
            startMatch(activeMode === 'story' ? 'ai' : activeMode)
          }
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'story' && (
        <StoryMode
          saveData={saveData}
          onStartChapter={(chapter) => startMatch('story', { storyChapter: chapter })}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'shop' && (
        <ShopScreen
          saveData={saveData}
          onPurchaseItem={purchaseShopItem}
          onEquipCustomization={equipCustomization}
          onUpdateSettings={updateSettings}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'missions' && (
        <MissionsScreen
          saveData={saveData}
          onClaimMission={claimMission}
          onClaimDailyLogin={claimDailyLogin}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'modes' && (
        <GameModes
          activeMode={activeMode}
          difficulty={saveData.settings.difficulty}
          onSelectDifficulty={(d) => updateSettings({ difficulty: d })}
          onLaunchMode={(mode) => startMatch(mode)}
          onOpenStory={() => setScreen('story')}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'leaderboard' && (
        <Leaderboard
          saveData={saveData}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'settings' && (
        <Settings
          settings={saveData.settings}
          onUpdateSettings={updateSettings}
          onResetProgress={resetProgress}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'instructions' && (
        <GameControls
          keyBindingsP1={saveData.settings.keyBindingsP1}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'arena' && (
        <>
          <GameHUD
            hud={hud}
            mode={activeMode}
            settings={simRef.current.settings}
            cameraStyle={saveData.settings.cameraStyle}
            isPaused={isPaused}
            onTogglePause={togglePause}
            onToggleSound={() =>
              updateSettings({ soundEnabled: !saveData.settings.soundEnabled })
            }
            onToggleCamera={() =>
              updateSettings({
                cameraStyle:
                  saveData.settings.cameraStyle === 'cinematic-side'
                    ? 'third-person'
                    : 'cinematic-side',
              })
            }
            onSetDummyMode={setTrainingDummyMode}
            onResetTraining={resetTrainingStats}
          />

          {showMobileControls && <MobileControls touchRef={touchRef} />}

          {isPaused && hud.phase !== 'match-over' && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
              <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0A0F1E] p-6 text-center shadow-2xl">
                <h2 className="font-display text-2xl font-bold tracking-wider text-white">
                  MATCH PAUSED
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Press Escape or Resume to continue fighting
                </p>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="h-11 w-full rounded-lg bg-amber-400 font-display text-sm font-bold tracking-wider text-slate-950 hover:bg-amber-300"
                  >
                    RESUME FIGHT
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      startMatch(activeMode, { storyChapter: hud.storyChapter })
                    }
                    className="h-10 w-full rounded-lg border border-white/15 bg-slate-900 font-display text-sm font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    RESTART MATCH
                  </button>
                  <button
                    type="button"
                    onClick={exitToMenu}
                    className="h-10 w-full rounded-lg border border-white/10 bg-transparent font-display text-sm text-slate-300 hover:bg-white/5"
                  >
                    QUIT TO MENU
                  </button>
                </div>
              </div>
            </div>
          )}

          {hud.phase === 'match-over' && (
            <GameOver
              hud={hud}
              mode={activeMode}
              p1Name={saveData.settings.p1Name}
              p2Name={saveData.settings.p2Name}
              onRematch={() =>
                startMatch(activeMode, { storyChapter: hud.storyChapter })
              }
              onNextStoryChapter={(nextChap) =>
                startMatch('story', { storyChapter: nextChap })
              }
              onCharacterSelect={() => {
                simRef.current.active = false;
                setScreen('select');
              }}
              onMainMenu={exitToMenu}
            />
          )}
        </>
      )}
    </main>
  );
}
