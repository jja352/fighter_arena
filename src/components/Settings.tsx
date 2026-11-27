import { useEffect, useState } from 'react';
import { ArrowLeft, Keyboard, RotateCcw } from 'lucide-react';
import { DEFAULT_KEY_BINDINGS_P1 } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import {
  CameraStyle,
  Difficulty,
  GameSettings,
  GraphicsQuality,
  KeyBindingsP1,
  WeatherType,
} from '../game/types';

interface SettingsProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onBack: () => void;
}

const BIND_LABELS: { key: keyof KeyBindingsP1; label: string }[] = [
  { key: 'left', label: 'Move Left' },
  { key: 'right', label: 'Move Right' },
  { key: 'strafeIn', label: 'Strafe In' },
  { key: 'strafeOut', label: 'Strafe Out' },
  { key: 'jump', label: 'Jump' },
  { key: 'crouch', label: 'Crouch / Duck' },
  { key: 'sprint', label: 'Sprint' },
  { key: 'punch', label: 'Light Punch' },
  { key: 'heavyPunch', label: 'Heavy Hook' },
  { key: 'kick', label: 'Front Kick' },
  { key: 'heavyKick', label: 'Roundhouse Kick' },
  { key: 'special', label: 'Special Ability' },
  { key: 'block', label: 'Block / Parry' },
  { key: 'escape', label: 'Backward Escape' },
  { key: 'sidestep', label: '3D Sidestep' },
];

export function Settings({
  settings,
  onUpdateSettings,
  onResetProgress,
  onBack,
}: SettingsProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [listeningBind, setListeningBind] = useState<keyof KeyBindingsP1 | null>(null);

  useEffect(() => {
    if (!listeningBind) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.code === 'Escape') {
        setListeningBind(null);
        return;
      }
      onUpdateSettings({
        keyBindingsP1: {
          ...settings.keyBindingsP1,
          [listeningBind]: e.code,
        },
      });
      setListeningBind(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [listeningBind, onUpdateSettings, settings.keyBindingsP1]);

  return (
    <div className="relative z-10 flex h-full w-full flex-col bg-[#05070D]/95 p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            onBack();
          }}
          className="flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
        >
          <ArrowLeft size={15} />
          <span>Menu</span>
        </button>

        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wider text-white">
          SETTINGS
        </h1>

        <div className="w-16" />
      </div>

      <div className="arena-scroll mx-auto mt-5 flex w-full max-w-4xl flex-1 flex-col gap-5 overflow-y-auto pb-8">
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0A0F1E] p-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-400">
              PLAYER 1 NAME
            </label>
            <input
              type="text"
              maxLength={16}
              value={settings.p1Name}
              onChange={(e) => onUpdateSettings({ p1Name: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-slate-950 px-3 text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400">
              PLAYER 2 NAME (VERSUS)
            </label>
            <input
              type="text"
              maxLength={16}
              value={settings.p2Name}
              onChange={(e) => onUpdateSettings({ p2Name: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-slate-950 px-3 text-sm font-semibold text-white focus:border-red-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Audio */}
        <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-4 space-y-4">
          <h2 className="font-display text-sm font-bold tracking-wider text-amber-300">
            AUDIO & MUSIC
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">Master Sound Effects</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ soundEnabled: !settings.soundEnabled })
              }
              className={`h-9 rounded-lg px-4 text-xs font-bold ${
                settings.soundEnabled
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.soundEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>
          <div className="flex items-center gap-4">
            <span className="w-32 text-xs text-slate-400">SFX Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) =>
                onUpdateSettings({ sfxVolume: Number(e.target.value) })
              }
              className="flex-1 accent-amber-400"
            />
            <span className="font-mono-num w-10 text-right text-xs text-slate-300">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-sm text-slate-200">Dojo Rhythm Music</span>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                onUpdateSettings({ musicEnabled: !settings.musicEnabled });
              }}
              className={`h-9 rounded-lg px-4 text-xs font-bold ${
                settings.musicEnabled
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.musicEnabled ? 'On' : 'Off'}
            </button>
          </div>
          <div className="flex items-center gap-4">
            <span className="w-32 text-xs text-slate-400">Music Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: Number(e.target.value) })
              }
              className="flex-1 accent-amber-400"
            />
            <span className="font-mono-num w-10 text-right text-xs text-slate-300">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
        </div>

        {/* Graphics, Weather & Camera */}
        <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-4 space-y-4">
          <h2 className="font-display text-sm font-bold tracking-wider text-amber-300">
            MATCH, GRAPHICS & CAMERA
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">AI Difficulty</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'easy', label: 'Easy' },
                  { id: 'medium', label: 'Normal' },
                  { id: 'hard', label: 'Hard' },
                  { id: 'expert', label: 'Expert' },
                ] as { id: Difficulty; label: string }[]
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onUpdateSettings({ difficulty: d.id })}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                    settings.difficulty === d.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">Graphics Quality</span>
            <div className="flex gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q })}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                    settings.graphicsQuality === q
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">Weather Effect</span>
            <div className="flex flex-wrap gap-1.5">
              {(['auto', 'clear', 'rain', 'snow', 'fog', 'lightning'] as WeatherType[]).map(
                (w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onUpdateSettings({ weatherEffect: w })}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize ${
                      settings.weatherEffect === w
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {w}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="w-36 text-xs text-slate-400">Camera Responsiveness</span>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) =>
                onUpdateSettings({ cameraSensitivity: Number(e.target.value) })
              }
              className="flex-1 accent-cyan-400"
            />
            <span className="font-mono-num w-10 text-right text-xs text-slate-300">
              {settings.cameraSensitivity.toFixed(1)}x
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">Reduce Extra VFX & Slow-Mo</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ reduceVfx: !settings.reduceVfx })
              }
              className={`h-9 rounded-lg px-4 text-xs font-bold ${
                settings.reduceVfx
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.reduceVfx ? 'Reduced' : 'Full Cinematic'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-sm text-slate-200">Developer Debug Lines</span>
              <p className="text-xs text-slate-500">
                Show internal hitboxes, hurtboxes, push colliders, and skeleton bones
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  developerDebugMode: !settings.developerDebugMode,
                })
              }
              className={`h-9 rounded-lg px-4 text-xs font-bold ${
                settings.developerDebugMode
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.developerDebugMode ? 'Debug On' : 'Off (Normal)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">Round Timer</span>
            <div className="flex gap-1.5">
              {([60, 90, 120] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onUpdateSettings({ roundDuration: sec })}
                  className={`font-mono-num rounded-md px-3 py-1.5 text-xs font-semibold ${
                    settings.roundDuration === sec
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">3D Camera Angle</span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'cinematic-side', label: 'Cinematic Side' },
                  { id: 'third-person', label: '3rd-Person' },
                ] as { id: CameraStyle; label: string }[]
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onUpdateSettings({ cameraStyle: cam.id })}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    settings.cameraStyle === cam.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-200">On-Screen Touch Controls</span>
            <div className="flex gap-1.5">
              {(['auto', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ mobileControls: mode })}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                    settings.mobileControls === mode
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Player 1 Custom Key Bindings */}
        <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-cyan-300">
              <Keyboard size={16} />
              <span>PLAYER 1 KEY BINDINGS</span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ keyBindingsP1: { ...DEFAULT_KEY_BINDINGS_P1 } })
              }
              className="rounded border border-white/15 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              Reset Default Keys
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {BIND_LABELS.map((b) => {
              const isListening = listeningBind === b.key;
              return (
                <div
                  key={b.key}
                  className="flex items-center justify-between rounded-lg border border-white/5 bg-slate-950/75 px-3 py-2 text-xs"
                >
                  <span className="text-slate-300">{b.label}</span>
                  <button
                    type="button"
                    onClick={() => setListeningBind(b.key)}
                    className={`font-mono-num rounded px-2 py-1 font-bold ${
                      isListening
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-cyan-200 hover:bg-slate-700'
                    }`}
                  >
                    {isListening ? 'Press Key...' : settings.keyBindingsP1[b.key]}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-red-500/25 bg-red-950/15 p-4">
          <div>
            <div className="text-sm font-semibold text-red-300">
              Reset Saved Progress
            </div>
            <div className="text-xs text-slate-400">
              Clears XP, Coins, unlocked fighters/arenas, story, leaderboard, and settings.
            </div>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-950 px-3 text-xs font-semibold text-red-200 hover:bg-red-900"
            >
              <RotateCcw size={14} />
              <span>Reset Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="h-9 rounded-lg bg-red-500 px-3 text-xs font-bold text-white"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 rounded-lg bg-slate-800 px-3 text-xs text-slate-200"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
