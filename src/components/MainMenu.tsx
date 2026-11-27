import {
  Award,
  BookOpen,
  Coins,
  Gamepad2,
  Gem,
  Map,
  Play,
  Settings as SettingsIcon,
  ShoppingBag,
  Swords,
  Target,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHARACTERS, GAME_MODES } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import { GameMode, SaveDataV2, ScreenId } from '../game/types';

interface MainMenuProps {
  saveData: SaveDataV2;
  activeMode: GameMode;
  onNavigate: (screen: ScreenId) => void;
  onPlayNow: () => void;
  onToggleSound: () => void;
}

export function MainMenu({
  saveData,
  activeMode,
  onNavigate,
  onPlayNow,
  onToggleSound,
}: MainMenuProps) {
  const level = Math.floor(saveData.xp / 250) + 1;
  const p1Name = CHARACTERS[saveData.settings.selectedP1].name;
  const p2Name = CHARACTERS[saveData.settings.selectedP2].name;
  const modeLabel =
    GAME_MODES.find((m) => m.id === activeMode)?.title ?? 'Versus AI';

  const clickNav = (target: ScreenId) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    onNavigate(target);
  };

  return (
    <div className="relative z-10 flex h-full w-full flex-col justify-between p-5 sm:p-8 lg:p-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-200">
          <span className="font-display font-bold text-amber-300">
            LEVEL {level}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num">{saveData.xp} XP</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num flex items-center gap-1 text-amber-300">
            <Coins size={13} /> {saveData.coins}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num flex items-center gap-1 text-fuchsia-300">
            <Gem size={13} /> {saveData.gems}
          </span>
          <span aria-hidden="true" className="text-slate-500 hidden sm:inline">·</span>
          <span className="font-mono-num hidden sm:inline">{saveData.totalWins} WINS</span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            onToggleSound();
          }}
          className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#090F1E]/90 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
        >
          {saveData.settings.soundEnabled ? (
            <Volume2 size={16} className="text-amber-400" />
          ) : (
            <VolumeX size={16} className="text-slate-400" />
          )}
          <span>{saveData.settings.soundEnabled ? 'Sound On' : 'Sound Off'}</span>
        </button>
      </div>

      <div className="my-auto max-w-md rounded-xl border border-white/15 bg-[#070B16]/90 p-6 sm:p-7 shadow-2xl">
        <div className="mb-4">
          <svg
            viewBox="0 0 380 86"
            className="h-auto w-full max-w-[330px]"
            aria-label="Shadow Strike Arena"
          >
            <defs>
              <linearGradient id="ssa-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EF4444" />
              </linearGradient>
            </defs>
            <path
              d="M2 12 L24 2 L378 2"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2"
              strokeOpacity="0.7"
            />
            <text
              x="4"
              y="40"
              fill="url(#ssa-grad)"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="31"
              letterSpacing="2"
            >
              SHADOW STRIKE
            </text>
            <text
              x="4"
              y="72"
              fill="#F8FAFC"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="24"
              letterSpacing="7"
            >
              ARENA
            </text>
            <path
              d="M150 65 L376 65 L364 78 L150 78"
              fill="none"
              stroke="#EF4444"
              strokeWidth="1.5"
              strokeOpacity="0.7"
            />
          </svg>
        </div>

        <p className="text-xs sm:text-sm text-slate-300">
          {p1Name} vs {p2Name} · {modeLabel} ({saveData.settings.difficulty.toUpperCase()} AI)
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onPlayNow();
            }}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 font-display text-base font-bold tracking-wider text-slate-950 shadow-lg transition-transform hover:brightness-110 active:scale-[0.99]"
          >
            <Play size={18} fill="currentColor" />
            <span>PLAY GAME</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => clickNav('select')}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-900/95 px-3 font-display text-xs sm:text-sm font-semibold tracking-wide text-slate-100 transition-colors hover:border-amber-400/50 hover:bg-slate-800 whitespace-nowrap"
            >
              <Users size={15} className="text-amber-400" />
              <span>10 Fighters</span>
            </button>
            <button
              type="button"
              onClick={() => clickNav('story')}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-900/95 px-3 font-display text-xs sm:text-sm font-semibold tracking-wide text-slate-100 transition-colors hover:border-red-400/50 hover:bg-slate-800 whitespace-nowrap"
            >
              <Map size={15} className="text-red-400" />
              <span>Story Mode</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => clickNav('modes')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/85 px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Gamepad2 size={14} className="text-orange-400" />
              <span>Modes</span>
            </button>
            <button
              type="button"
              onClick={() => clickNav('shop')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/85 px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <ShoppingBag size={14} className="text-fuchsia-400" />
              <span>Shop</span>
            </button>
            <button
              type="button"
              onClick={() => clickNav('missions')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/85 px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Target size={14} className="text-emerald-400" />
              <span>Missions</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => clickNav('leaderboard')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/80 px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Award size={14} className="text-amber-400" />
              <span>Ranks</span>
            </button>
            <button
              type="button"
              onClick={() => clickNav('instructions')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/80 px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <BookOpen size={14} className="text-sky-400" />
              <span>Controls</span>
            </button>
            <button
              type="button"
              onClick={() => clickNav('settings')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/80 px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <SettingsIcon size={14} className="text-slate-300" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-2">
          <Swords size={14} className="text-amber-400" />
          <span>Move · W Jump · S Duck · Q/E Evade · J/U Punch/Hook · K/I Kick/Roundhouse · L Special</span>
        </span>
        <span className="hidden sm:inline text-slate-400">
          Press Enter to Start
        </span>
      </div>
    </div>
  );
}
