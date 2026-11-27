import { ArrowLeft, Globe, Play } from 'lucide-react';
import { GAME_MODES } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import { Difficulty, GameMode } from '../game/types';

interface GameModesProps {
  activeMode: GameMode;
  difficulty: Difficulty;
  onSelectDifficulty: (diff: Difficulty) => void;
  onLaunchMode: (mode: GameMode) => void;
  onOpenStory: () => void;
  onBack: () => void;
}

export function GameModes({
  activeMode,
  difficulty,
  onSelectDifficulty,
  onLaunchMode,
  onOpenStory,
  onBack,
}: GameModesProps) {
  return (
    <div className="relative z-10 flex h-full w-full flex-col bg-[#05070D]/95 p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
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
          GAME MODES
        </h1>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900 p-1">
          {(['easy', 'medium', 'hard', 'expert'] as Difficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                onSelectDifficulty(d);
              }}
              className={`rounded px-2.5 py-1 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                difficulty === d
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {d === 'medium' ? 'Normal' : d}
            </button>
          ))}
        </div>
      </div>

      <div className="arena-scroll mx-auto mt-6 grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 overflow-y-auto pb-6 md:grid-cols-2 lg:grid-cols-3">
        {GAME_MODES.map((m) => {
          const isCurrent = activeMode === m.id;
          return (
            <div
              key={m.id}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                isCurrent
                  ? 'border-cyan-400/60 bg-[#0B1426]'
                  : 'border-white/10 bg-[#0A0F1E]'
              }`}
            >
              <div>
                <div className="text-xs font-semibold text-cyan-400">
                  {m.subtitle}
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  {m.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {m.description}
                </p>
              </div>

              <div className="mt-5 border-t border-white/10 pt-3">
                <div className="text-[11px] text-slate-400">{m.rules}</div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    if (m.id === 'story') {
                      onOpenStory();
                    } else {
                      onLaunchMode(m.id);
                    }
                  }}
                  className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-cyan-400"
                >
                  <Play size={14} fill="currentColor" />
                  <span>
                    {m.id === 'story'
                      ? 'OPEN STORY CHAPTERS'
                      : `START ${m.title.toUpperCase()}`}
                  </span>
                </button>
              </div>
            </div>
          );
        })}

        {/* Transparent Online Multiplayer Infrastructure Notice */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-700/60 bg-[#070B14] p-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <Globe size={13} />
              <span>NETWORK INFRASTRUCTURE</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-200">
              Online Multiplayer
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Real networked PvP matchmaking requires a dedicated WebSocket game server and persistent room backend. Simulated bot matchmaking is intentionally disabled so every match remains honest.
            </p>
          </div>
          <div className="mt-5 border-t border-white/10 pt-3">
            <div className="text-[11px] text-amber-300">
              Available locally: 2-Player Shared Keyboard Versus Mode
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
