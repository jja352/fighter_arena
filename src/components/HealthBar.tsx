interface HealthBarProps {
  playerName: string;
  fighterLabel: string;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  meter: number;
  wins: number;
  maxWins: number;
  align: 'left' | 'right';
  accentColor: string;
  isBlocking: boolean;
  isBurning: boolean;
}

export function HealthBar({
  playerName,
  fighterLabel,
  health,
  maxHealth,
  stamina,
  maxStamina,
  meter,
  wins,
  maxWins,
  align,
  accentColor,
  isBlocking,
  isBurning,
}: HealthBarProps) {
  const pct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
  const meterPct = Math.max(0, Math.min(100, meter));
  const isLow = pct <= 25;
  const isRight = align === 'right';

  return (
    <div
      className={`flex flex-col gap-1 ${
        isRight ? 'items-end text-right' : 'items-start text-left'
      }`}
    >
      <div
        className={`flex w-full items-baseline justify-between gap-2 ${
          isRight ? 'flex-row-reverse' : ''
        }`}
      >
        <div className="flex items-baseline gap-2 truncate">
          <span className="font-display text-sm sm:text-base font-bold tracking-wide text-white truncate">
            {playerName}
          </span>
          <span className="hidden sm:inline text-xs text-slate-300/80 whitespace-nowrap">
            {fighterLabel}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {isBurning && (
            <span className="text-[11px] font-bold tracking-wider text-orange-400">
              BURN
            </span>
          )}
          {isBlocking && (
            <span className="text-[11px] font-semibold tracking-wider text-cyan-300">
              GUARD
            </span>
          )}
          <span className="font-mono-num text-xs sm:text-sm font-bold text-slate-100">
            {Math.ceil(health)}/{maxHealth}
          </span>
        </div>
      </div>

      {/* Health Track */}
      <div className="relative h-4 sm:h-5 w-full overflow-hidden rounded border border-white/20 bg-slate-950/90">
        <div
          className={`h-full transition-all duration-150 ease-out ${
            isLow ? 'bg-red-500' : accentColor
          } ${isRight ? 'ml-auto' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Stamina Bar */}
      <div className="flex w-full items-center gap-2">
        <div className="relative h-2 flex-1 overflow-hidden rounded-sm border border-white/10 bg-slate-950/90">
          <div
            className={`h-full transition-all duration-75 ${
              stamPct < 20 ? 'bg-red-400' : 'bg-emerald-400'
            } ${isRight ? 'ml-auto' : ''}`}
            style={{ width: `${stamPct}%` }}
          />
        </div>
        <span className="font-mono-num text-[10px] font-semibold text-emerald-300 whitespace-nowrap">
          STM {stamina}
        </span>
      </div>

      {/* Special Shadow Meter + Round Wins */}
      <div
        className={`flex w-full items-center gap-2.5 ${
          isRight ? 'flex-row-reverse' : ''
        }`}
      >
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-sm border border-white/10 bg-slate-950/90">
          <div
            className={`h-full transition-all duration-100 ${
              meterPct >= 50 ? 'bg-amber-400' : 'bg-sky-400/80'
            } ${isRight ? 'ml-auto' : ''}`}
            style={{ width: `${meterPct}%` }}
          />
        </div>
        <span className="font-mono-num text-[10px] font-bold text-amber-300 whitespace-nowrap">
          {meterPct >= 50 ? 'SPECIAL READY' : `${meterPct}%`}
        </span>
        {maxWins > 1 && (
          <div className="flex items-center gap-1">
            {Array.from({ length: maxWins }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-sm border ${
                  idx < wins
                    ? 'border-amber-300 bg-amber-400'
                    : 'border-white/25 bg-slate-900'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
