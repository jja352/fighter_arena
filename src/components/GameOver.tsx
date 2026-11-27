import { ArrowRight, RotateCcw, Trophy, Users } from 'lucide-react';
import { STORY_CHAPTERS } from '../game/gameConfig';
import { GameMode, MatchHudSnapshot } from '../game/types';

interface GameOverProps {
  hud: MatchHudSnapshot;
  mode: GameMode;
  p1Name: string;
  p2Name: string;
  onRematch: () => void;
  onNextStoryChapter?: (nextChapter: number) => void;
  onCharacterSelect: () => void;
  onMainMenu: () => void;
}

export function GameOver({
  hud,
  mode,
  p1Name,
  p2Name,
  onRematch,
  onNextStoryChapter,
  onCharacterSelect,
  onMainMenu,
}: GameOverProps) {
  const p1Won = hud.winnerSlot === 1;
  const winnerName = p1Won
    ? p1Name
    : mode === 'pvp'
      ? p2Name
      : 'ARENA AI';

  const hasNextChapter =
    mode === 'story' &&
    p1Won &&
    hud.storyChapter < STORY_CHAPTERS.length &&
    Boolean(onNextStoryChapter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#0A0F1E] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-300">
          <Trophy size={28} />
        </div>

        <h2 className="font-display text-3xl font-bold tracking-wide text-white">
          {p1Won ? 'VICTORY' : 'DEFEAT'}
        </h2>
        <p className="mt-1 font-display text-base font-semibold text-cyan-300">
          {winnerName} WINS THE MATCH
        </p>
        {mode === 'story' && p1Won && (
          <p className="mt-1 text-xs font-semibold text-amber-300">
            Chapter {hud.storyChapter} Cleared · Coins, Gems & XP Awarded!
          </p>
        )}

        <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-[#05070D] p-3">
          <div>
            <div className="text-[11px] text-slate-400">FINAL SCORE</div>
            <div className="font-mono-num text-lg font-bold text-amber-300">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">ROUNDS</div>
            <div className="font-mono-num text-lg font-bold text-white">
              {hud.p1Wins} - {hud.p2Wins}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {mode === 'survival' ? 'WAVE' : 'TIME'}
            </div>
            <div className="font-mono-num text-lg font-bold text-cyan-300">
              {mode === 'survival'
                ? `${hud.survivalWave}`
                : `${hud.elapsedMatchSeconds.toFixed(1)}s`}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {hasNextChapter && (
            <button
              type="button"
              onClick={() => onNextStoryChapter!(hud.storyChapter + 1)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 font-display text-sm font-bold tracking-wider text-slate-950 hover:brightness-110"
            >
              <span>NEXT STORY CHAPTER</span>
              <ArrowRight size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onRematch}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RotateCcw size={16} />
            <span>REMATCH</span>
          </button>
          <button
            type="button"
            onClick={onCharacterSelect}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-900 font-display text-sm font-semibold tracking-wider text-slate-100 transition-colors hover:bg-slate-800"
          >
            <Users size={16} />
            <span>CHARACTER SELECT</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="h-10 w-full rounded-lg border border-white/10 bg-transparent font-display text-sm font-medium text-slate-300 transition-colors hover:bg-white/5"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
