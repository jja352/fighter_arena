import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Crown,
  Gem,
  Lock,
  MessageSquare,
  Swords,
} from 'lucide-react';
import { ARENAS, CHARACTERS, STORY_CHAPTERS } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import { SaveDataV2, StoryChapterDef } from '../game/types';

interface StoryModeProps {
  saveData: SaveDataV2;
  onStartChapter: (chapter: number) => void;
  onBack: () => void;
}

export function StoryMode({ saveData, onStartChapter, onBack }: StoryModeProps) {
  const [activeDialogueChapter, setActiveDialogueChapter] =
    useState<StoryChapterDef | null>(null);

  const highestCleared =
    saveData.completedStoryChapters.length > 0
      ? Math.max(...saveData.completedStoryChapters)
      : 0;

  return (
    <div className="relative z-10 flex h-full w-full flex-col bg-[#05070D]/95 p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between border-b border-white/10 pb-4">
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

        <h1 className="font-display text-lg sm:text-2xl font-bold tracking-wider text-white">
          STORY CAMPAIGN
        </h1>

        <div className="font-mono-num text-xs font-bold text-amber-300">
          {saveData.completedStoryChapters.length}/{STORY_CHAPTERS.length} CLEARED
        </div>
      </div>

      <div className="arena-scroll mx-auto mt-5 grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 overflow-y-auto pb-8 md:grid-cols-2">
        {STORY_CHAPTERS.map((ch) => {
          const cleared = saveData.completedStoryChapters.includes(ch.chapter);
          const unlocked = ch.chapter <= highestCleared + 1;
          const hero = CHARACTERS[ch.recommendedFighter];
          const rival = CHARACTERS[ch.opponentId];
          const arena = ARENAS[ch.arenaId];

          return (
            <div
              key={ch.chapter}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                ch.isBoss
                  ? 'border-red-500/40 bg-[#140A10]'
                  : unlocked
                    ? 'border-white/15 bg-[#0A0F1E]'
                    : 'border-white/5 bg-slate-950/60 opacity-65'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-cyan-400">
                    {ch.subtitle}
                  </span>
                  {ch.isBoss && (
                    <span className="flex items-center gap-1 rounded bg-red-950/80 px-2 py-0.5 text-[10px] font-bold text-red-300">
                      <Crown size={11} /> BOSS
                    </span>
                  )}
                  {cleared && !ch.isBoss && (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                      <CheckCircle2 size={13} /> CLEARED
                    </span>
                  )}
                </div>

                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  {ch.title}
                </h2>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="rounded bg-slate-900 px-2 py-1 text-cyan-300 font-semibold">
                    {hero.name}
                  </span>
                  <span className="text-slate-500">vs</span>
                  <span className="rounded bg-slate-900 px-2 py-1 text-red-300 font-semibold">
                    {rival.name}
                  </span>
                  <span className="text-slate-400">· {arena.name}</span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  <span className="flex items-center gap-1 font-mono-num text-amber-300">
                    <Coins size={13} /> +{ch.rewardCoins}
                  </span>
                  <span className="flex items-center gap-1 font-mono-num text-fuchsia-300">
                    <Gem size={13} /> +{ch.rewardGems}
                  </span>
                  <span className="font-mono-num text-cyan-300">+{ch.rewardXp} XP</span>
                  {ch.unlockFighterId && (
                    <span className="text-emerald-300 font-semibold">
                      Unlocks {CHARACTERS[ch.unlockFighterId].name}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  soundEngine.playUiClick();
                  setActiveDialogueChapter(ch);
                }}
                className={`mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-lg font-display text-xs font-bold tracking-wider ${
                  unlocked
                    ? ch.isBoss
                      ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white hover:brightness-110'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {unlocked ? (
                  <>
                    <Swords size={14} />
                    <span>{cleared ? 'REPLAY CHAPTER' : 'START CHAPTER'}</span>
                  </>
                ) : (
                  <>
                    <Lock size={14} />
                    <span>COMPLETE CHAPTER {ch.chapter - 1} FIRST</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Pre-Fight Story Dialogue Modal */}
      {activeDialogueChapter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-xl border border-amber-400/35 bg-[#0A0F1E] p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-300">
              <MessageSquare size={15} />
              <span>{activeDialogueChapter.subtitle.toUpperCase()}</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              {activeDialogueChapter.title}
            </h2>

            <div className="mt-4 space-y-3">
              {activeDialogueChapter.introDialogue.map((d, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-white/10 bg-[#05070D] p-3"
                >
                  <div className="font-display text-xs font-bold text-cyan-300">
                    {d.speaker}
                  </div>
                  <p className="mt-1 text-sm text-slate-200">“{d.line}”</p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setActiveDialogueChapter(null)}
                className="h-11 flex-1 rounded-lg border border-white/15 bg-slate-900 font-display text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => {
                  const num = activeDialogueChapter.chapter;
                  setActiveDialogueChapter(null);
                  onStartChapter(num);
                }}
                className="flex h-11 flex-[1.6] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 font-display text-sm font-bold tracking-wider text-slate-950 hover:brightness-110"
              >
                <Swords size={16} />
                <span>ENTER BATTLE</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
