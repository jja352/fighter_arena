import { ArrowLeft, Award, Coins, Gem, Trophy } from 'lucide-react';
import { ACHIEVEMENTS, CHARACTERS } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import { SaveDataV2 } from '../game/types';

interface LeaderboardProps {
  saveData: SaveDataV2;
  onBack: () => void;
}

export function Leaderboard({ saveData, onBack }: LeaderboardProps) {
  const level = Math.floor(saveData.xp / 250) + 1;
  const xpIntoLevel = saveData.xp % 250;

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

        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wider text-white">
          RANKS & REWARDS
        </h1>

        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="font-mono-num text-cyan-300">LVL {level}</span>
          <span className="font-mono-num flex items-center gap-1 text-amber-300">
            <Coins size={13} /> {saveData.coins}
          </span>
          <span className="font-mono-num flex items-center gap-1 text-fuchsia-300">
            <Gem size={13} /> {saveData.gems}
          </span>
        </div>
      </div>

      <div className="arena-scroll mx-auto mt-5 flex w-full max-w-5xl flex-1 flex-col gap-6 overflow-y-auto pb-8">
        {/* Player Career Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg border border-white/10 bg-[#0A0F1E] p-3">
            <div className="text-[11px] text-slate-400">NEXT LEVEL</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-cyan-300">
              {xpIntoLevel}/250 XP
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0A0F1E] p-3">
            <div className="text-[11px] text-slate-400">TOTAL WINS</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-white">
              {saveData.totalWins}/{saveData.totalMatches}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0A0F1E] p-3">
            <div className="text-[11px] text-slate-400">BEST COMBO</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-amber-300">
              {saveData.bestCombo} HITS
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0A0F1E] p-3">
            <div className="text-[11px] text-slate-400">SURVIVAL BEST</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-orange-400">
              WAVE {saveData.bestSurvivalWave}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0A0F1E] p-3">
            <div className="text-[11px] text-slate-400">STORY CLEARS</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-emerald-400">
              {saveData.completedStoryChapters.length}/6
            </div>
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 font-display text-base font-bold text-white">
            <Trophy size={17} className="text-amber-400" />
            <span>ARENA LEADERBOARD</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">PILOT</th>
                  <th className="py-2 pr-3">FIGHTER</th>
                  <th className="py-2 pr-3">MODE</th>
                  <th className="py-2 pr-3">RESULT</th>
                  <th className="py-2 text-right">SCORE</th>
                </tr>
              </thead>
              <tbody>
                {saveData.leaderboard.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className="border-b border-white/5 text-slate-200"
                  >
                    <td className="font-mono-num py-2.5 pr-3 text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      {entry.playerName}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {CHARACTERS[entry.fighterId]?.name ?? entry.fighterId}
                    </td>
                    <td className="py-2.5 pr-3 capitalize text-cyan-300">
                      {entry.mode.replace('-', ' ')}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400">
                      {entry.wavesOrTime}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-bold text-amber-300">
                      {entry.score.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Achievement Badges */}
        <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 font-display text-base font-bold text-white">
            <Award size={17} className="text-cyan-400" />
            <span>ACHIEVEMENT BADGES</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = saveData.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-lg border p-3.5 ${
                    unlocked
                      ? 'border-amber-400/45 bg-amber-950/20'
                      : 'border-white/10 bg-slate-950/60 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {ach.title}
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                      +{ach.xpReward} XP · +{ach.coinsReward}c
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {ach.description}
                  </p>
                  <div className="mt-2 text-[11px] font-semibold text-cyan-300">
                    {unlocked ? 'UNLOCKED' : 'LOCKED'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
