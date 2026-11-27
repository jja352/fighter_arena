import { Camera, Crown, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { CHARACTERS } from '../game/gameConfig';
import {
  CameraStyle,
  GameMode,
  GameSettings,
  MatchHudSnapshot,
  TrainingDummyMode,
} from '../game/types';
import { HealthBar } from './HealthBar';

interface GameHUDProps {
  hud: MatchHudSnapshot;
  mode: GameMode;
  settings: GameSettings;
  cameraStyle: CameraStyle;
  isPaused: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  onToggleCamera: () => void;
  onSetDummyMode: (mode: TrainingDummyMode) => void;
  onResetTraining: () => void;
}

export function GameHUD({
  hud,
  mode,
  settings,
  cameraStyle,
  isPaused,
  onTogglePause,
  onToggleSound,
  onToggleCamera,
  onSetDummyMode,
  onResetTraining,
}: GameHUDProps) {
  const p1Char = CHARACTERS[settings.selectedP1];
  const p2Char = CHARACTERS[settings.selectedP2];
  const maxWins = Math.ceil(hud.maxRounds / 2);

  const p2DisplayName =
    mode === 'pvp'
      ? settings.p2Name
      : mode === 'survival'
        ? `WAVE ${hud.survivalWave} AI`
        : mode === 'tournament'
          ? `STAGE ${hud.tournamentStage} RIVAL`
          : mode === 'training'
            ? 'TRAINING DUMMY'
            : p2Char.name.toUpperCase();

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Combat Bar */}
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-5">
        <HealthBar
          playerName={settings.p1Name}
          fighterLabel={p1Char.name}
          health={hud.p1Health}
          maxHealth={hud.p1MaxHealth}
          stamina={hud.p1Stamina}
          maxStamina={hud.p1MaxStamina}
          meter={hud.p1Meter}
          wins={hud.p1Wins}
          maxWins={maxWins}
          align="left"
          accentColor="bg-gradient-to-r from-cyan-500 to-sky-400"
          isBlocking={hud.p1Blocking}
          isBurning={hud.p1Burning}
        />

        {/* Center Timer + Round + Score */}
        <div className="flex flex-col items-center rounded-lg border border-white/15 bg-[#070B16]/90 px-3 py-1.5 sm:px-4 sm:py-2">
          <span className="text-[10px] sm:text-xs font-semibold tracking-wider text-slate-400 whitespace-nowrap">
            {mode === 'survival'
              ? `WAVE ${hud.survivalWave}`
              : mode === 'tournament'
                ? `STAGE ${hud.tournamentStage}/3 · R${hud.round}`
                : mode === 'story'
                  ? `STORY CH.${hud.storyChapter}`
                  : mode === 'training'
                    ? 'TRAINING DOJO'
                    : mode === 'time-attack'
                      ? 'TIME ATTACK'
                      : `ROUND ${hud.round}`}
          </span>
          <span
            className={`font-mono-num text-2xl sm:text-3xl font-bold leading-tight ${
              mode !== 'training' && hud.timerSeconds <= 10
                ? 'text-red-400'
                : 'text-white'
            }`}
          >
            {mode === 'training' ? '∞' : String(hud.timerSeconds).padStart(2, '0')}
          </span>
          <span className="font-mono-num text-[11px] font-semibold text-amber-400 whitespace-nowrap">
            {mode === 'training'
              ? `DMG ${hud.trainingTotalDamage}`
              : `SCORE ${hud.score.toLocaleString()}`}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <HealthBar
            playerName={p2DisplayName}
            fighterLabel={p2Char.name}
            health={hud.p2Health}
            maxHealth={hud.p2MaxHealth}
            stamina={hud.p2Stamina}
            maxStamina={hud.p2MaxStamina}
            meter={hud.p2Meter}
            wins={hud.p2Wins}
            maxWins={maxWins}
            align="right"
            accentColor="bg-gradient-to-l from-red-500 to-orange-500"
            isBlocking={hud.p2Blocking}
            isBurning={hud.p2Burning}
          />
          {hud.p2BossPhase2 && (
            <div className="mt-1 flex items-center gap-1 rounded border border-red-400/50 bg-red-950/90 px-2 py-0.5 text-[10px] font-bold tracking-wider text-red-200">
              <Crown size={11} className="text-orange-400" />
              <span>BOSS PHASE 2 · ENRAGED</span>
            </div>
          )}
        </div>
      </div>

      {/* Training Mode Telemetry & Dummy Controls */}
      {mode === 'training' && (
        <div className="pointer-events-auto mx-auto mt-1 flex flex-wrap items-center justify-center gap-2 rounded-lg border border-cyan-400/30 bg-[#070B16]/90 px-3 py-1.5 text-xs">
          <span className="text-slate-400 font-semibold">Dummy:</span>
          {(['stand', 'block', 'spar'] as TrainingDummyMode[]).map((dm) => (
            <button
              key={dm}
              type="button"
              onClick={() => onSetDummyMode(dm)}
              className={`rounded px-2 py-0.5 text-[11px] font-bold capitalize ${
                hud.trainingDummyMode === dm
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {dm}
            </button>
          ))}
          <span className="font-mono-num text-amber-300 pl-2">
            Last: {hud.trainingLastHitDamage} · Total: {hud.trainingTotalDamage}
          </span>
          <button
            type="button"
            onClick={onResetTraining}
            className="flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-700"
          >
            <RotateCcw size={11} />
            <span>Reset</span>
          </button>
        </div>
      )}

      {/* Mid-Screen Combo & Evasion/Parry Feedback */}
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-2">
        <div className="min-h-[48px]">
          {hud.p1Combo >= 2 && (
            <div className="font-display text-lg sm:text-2xl font-bold text-amber-300 drop-shadow">
              {hud.p1Combo} HIT COMBO
            </div>
          )}
          {hud.p1Feedback && (
            <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-cyan-300">
              {hud.p1Feedback}
            </div>
          )}
        </div>

        <div className="min-h-[48px] text-right">
          {hud.p2Combo >= 2 && (
            <div className="font-display text-lg sm:text-2xl font-bold text-orange-400 drop-shadow">
              {hud.p2Combo} HIT COMBO
            </div>
          )}
          {hud.p2Feedback && (
            <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-red-300">
              {hud.p2Feedback}
            </div>
          )}
        </div>
      </div>

      {/* Center Announcement */}
      {hud.announcement && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center px-4">
          <div className="rounded-xl border border-white/15 bg-[#05070D]/90 px-8 py-5 text-center shadow-2xl">
            <div className="font-display text-4xl sm:text-6xl font-bold tracking-wider text-white">
              {hud.announcement}
            </div>
            {hud.subAnnouncement && (
              <div className="mt-1.5 font-display text-sm sm:text-lg font-semibold tracking-widest text-amber-300">
                {hud.subAnnouncement}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Desktop Quick Hint + Camera, Sound & Pause */}
      <div className="pointer-events-auto mx-auto flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#070B16]/90 px-3 py-1.5 text-xs text-slate-300">
        <span className="hidden lg:inline whitespace-nowrap text-slate-400">
          Move · W Jump · S Duck · Q/E Evade · J/U Light/Heavy Punch · K/I Kick/Roundhouse · L Special · Space Block
        </span>
        <button
          type="button"
          onClick={onToggleCamera}
          className="flex h-8 items-center gap-1.5 rounded border border-white/10 bg-slate-900 px-2.5 font-medium text-cyan-200 hover:bg-slate-800 whitespace-nowrap"
          aria-label="Toggle 3D camera angle"
        >
          <Camera size={14} />
          <span>{cameraStyle === 'cinematic-side' ? 'Side Cam' : '3rd Person'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          className="flex h-8 w-8 items-center justify-center rounded border border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800"
          aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
        >
          {settings.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <button
          type="button"
          onClick={onTogglePause}
          className="flex h-8 items-center gap-1.5 rounded border border-white/10 bg-slate-900 px-3 font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
        >
          <Pause size={14} />
          <span>{isPaused ? 'Resume' : 'Pause'}</span>
        </button>
      </div>
    </div>
  );
}
