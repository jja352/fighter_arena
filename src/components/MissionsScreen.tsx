import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Check,
  Coins,
  Gem,
  Target,
} from 'lucide-react';
import { CHARACTER_ORDER, CHARACTERS, MISSIONS } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import { FighterId, MissionDef, SaveDataV2 } from '../game/types';

interface MissionsScreenProps {
  saveData: SaveDataV2;
  onClaimMission: (missionId: string) => void;
  onClaimDailyLogin: () => void;
  onBack: () => void;
}

function getMissionProgress(m: MissionDef, save: SaveDataV2): number {
  switch (m.metric) {
    case 'matches':
      return save.totalMatches;
    case 'wins':
      return save.totalWins;
    case 'combo':
      return save.bestCombo;
    case 'story':
      return save.completedStoryChapters.length;
    case 'survival':
      return save.bestSurvivalWave;
  }
}

export function MissionsScreen({
  saveData,
  onClaimMission,
  onClaimDailyLogin,
  onBack,
}: MissionsScreenProps) {
  const [tab, setTab] = useState<'missions' | 'lore'>('missions');
  const [loreFighter, setLoreFighter] = useState<FighterId>('lone-wolf');

  const today = new Date().toISOString().slice(0, 10);
  const loginClaimedToday = saveData.dailyLoginDate === today;
  const activeLore = CHARACTERS[loreFighter];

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
          MISSIONS & LORE
        </h1>

        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="font-mono-num flex items-center gap-1 text-amber-300">
            <Coins size={14} /> {saveData.coins}
          </span>
          <span className="font-mono-num flex items-center gap-1 text-fuchsia-300">
            <Gem size={14} /> {saveData.gems}
          </span>
        </div>
      </div>

      <div className="mx-auto mt-4 flex w-full max-w-5xl gap-2">
        <button
          type="button"
          onClick={() => setTab('missions')}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-bold ${
            tab === 'missions'
              ? 'bg-amber-400 text-slate-950'
              : 'bg-slate-900 text-slate-300'
          }`}
        >
          <Target size={14} />
          <span>Daily & Weekly Missions</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('lore')}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-bold ${
            tab === 'lore'
              ? 'bg-cyan-400 text-slate-950'
              : 'bg-slate-900 text-slate-300'
          }`}
        >
          <BookOpen size={14} />
          <span>Character Universe & Rivalries</span>
        </button>
      </div>

      <div className="arena-scroll mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col gap-4 overflow-y-auto pb-8">
        {tab === 'missions' ? (
          <>
            {/* Daily Login Streak */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-400/35 bg-[#120F07] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300">
                  <CalendarCheck size={22} />
                </div>
                <div>
                  <div className="font-display text-base font-bold text-white">
                    DAILY CHECK-IN BONUS · STREAK {saveData.loginStreak}
                  </div>
                  <div className="text-xs text-slate-300">
                    Claim daily Coins and Gems just for stepping into the arena.
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={loginClaimedToday}
                onClick={() => {
                  soundEngine.playUiClick();
                  onClaimDailyLogin();
                }}
                className={`h-10 rounded-lg px-4 font-display text-xs font-bold ${
                  loginClaimedToday
                    ? 'bg-emerald-950 text-emerald-300'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {loginClaimedToday ? 'CLAIMED TODAY' : 'CLAIM DAILY REWARD'}
              </button>
            </div>

            {/* Missions Grid */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {MISSIONS.map((m) => {
                const current = getMissionProgress(m, saveData);
                const pct = Math.min(100, Math.round((current / m.target) * 100));
                const ready = current >= m.target;
                const claimed = saveData.claimedMissions.includes(m.id);

                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0A0F1E] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {m.kind}
                        </span>
                        <span className="font-mono-num text-xs text-slate-300">
                          {Math.min(current, m.target)} / {m.target}
                        </span>
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold text-white">
                        {m.title}
                      </h2>
                      <p className="mt-1 text-xs text-slate-300">{m.description}</p>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full bg-cyan-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                      <div className="flex items-center gap-2.5 text-xs font-mono-num">
                        <span className="text-amber-300">+{m.rewardCoins} Coins</span>
                        <span className="text-fuchsia-300">+{m.rewardGems} Gems</span>
                        <span className="text-cyan-300">+{m.rewardXp} XP</span>
                      </div>
                      <button
                        type="button"
                        disabled={!ready || claimed}
                        onClick={() => {
                          soundEngine.playUiClick();
                          onClaimMission(m.id);
                        }}
                        className={`flex h-8 items-center gap-1 rounded px-3 text-xs font-bold ${
                          claimed
                            ? 'bg-emerald-950 text-emerald-300'
                            : ready
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {claimed ? (
                          <>
                            <Check size={12} /> <span>Claimed</span>
                          </>
                        ) : (
                          <span>{ready ? 'Claim' : 'In Progress'}</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
            <div className="space-y-1.5">
              {CHARACTER_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLoreFighter(id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold ${
                    loreFighter === id
                      ? 'border-cyan-400 bg-cyan-950/40 text-white'
                      : 'border-white/10 bg-[#0A0F1E] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span>{CHARACTERS[id].name}</span>
                  <span className="text-[10px] text-slate-400">
                    {CHARACTERS[id].category}
                  </span>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-5">
              <div className="text-xs font-semibold text-amber-300">
                {activeLore.category} · {activeLore.fightingStyle}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {activeLore.name} — {activeLore.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">
                {activeLore.backstory}
              </p>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="text-xs font-bold tracking-wider text-slate-400">
                  ALLIES & RIVALRIES
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {activeLore.relationships.map((rel) => {
                    const target = CHARACTERS[rel.targetId];
                    return (
                      <button
                        key={rel.targetId}
                        type="button"
                        onClick={() => setLoreFighter(rel.targetId)}
                        className="rounded-lg border border-white/10 bg-[#05070D] p-3 text-left hover:border-cyan-400/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-white">
                            {target.name}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              rel.relation === 'Ally'
                                ? 'bg-emerald-950 text-emerald-300'
                                : rel.relation === 'Nemesis'
                                  ? 'bg-red-950 text-red-300'
                                  : 'bg-amber-950 text-amber-300'
                            }`}
                          >
                            {rel.relation}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300">{rel.note}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
