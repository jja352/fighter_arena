import { ArrowLeft } from 'lucide-react';
import { DEFAULT_KEY_BINDINGS_P1 } from '../game/gameConfig';
import { soundEngine } from '../game/soundEngine';
import { KeyBindingsP1 } from '../game/types';

interface GameControlsProps {
  keyBindingsP1?: KeyBindingsP1;
  onBack: () => void;
}

function fmtKey(code: string): string {
  return code
    .replace(/^Key/, '')
    .replace(/^ShiftLeft$/, 'L-Shift')
    .replace(/^Space$/, 'Space');
}

export function GameControls({
  keyBindingsP1 = DEFAULT_KEY_BINDINGS_P1,
  onBack,
}: GameControlsProps) {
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
          COMBAT & EVASION GUIDE
        </h1>

        <div className="w-16" />
      </div>

      <div className="arena-scroll mx-auto mt-5 flex w-full max-w-4xl flex-1 flex-col gap-5 overflow-y-auto pb-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-cyan-400/25 bg-[#0A0F1E] p-5">
            <h2 className="font-display text-base font-bold text-cyan-300">
              PLAYER 1 CONTROLS
            </h2>
            <div className="mt-3 space-y-2 text-xs sm:text-sm">
              {[
                [`${fmtKey(keyBindingsP1.left)} / ${fmtKey(keyBindingsP1.right)}`, 'Move Left / Right'],
                [`${fmtKey(keyBindingsP1.strafeIn)} / ${fmtKey(keyBindingsP1.strafeOut)}`, '3D Depth Strafe (In / Out)'],
                [`${fmtKey(keyBindingsP1.sprint)} + Move`, 'Sprint / Rush Forward'],
                [fmtKey(keyBindingsP1.jump), 'Jump (Ninja & Agile Double Jump)'],
                [fmtKey(keyBindingsP1.crouch), 'Crouch (Ducks under High Punches)'],
                [`${fmtKey(keyBindingsP1.escape)} or Double-Tap Back`, 'Backward Escape Dash'],
                [`${fmtKey(keyBindingsP1.sidestep)} or Double-Tap Fwd`, '3D Sidestep Dodge / Roll'],
                [fmtKey(keyBindingsP1.punch), 'Light Punch (Tap 3x for Combo)'],
                [fmtKey(keyBindingsP1.heavyPunch), 'Heavy Hook Strike'],
                [`${fmtKey(keyBindingsP1.crouch)} + ${fmtKey(keyBindingsP1.punch)}`, 'Rising Uppercut (Launches Rival)'],
                [fmtKey(keyBindingsP1.kick), 'Front Kick (Air = Flying · Duck = Sweep)'],
                [fmtKey(keyBindingsP1.heavyKick), 'Heavy Roundhouse / Clinch Knee'],
                [fmtKey(keyBindingsP1.special), 'Special Ability (50%+ Meter)'],
                [`${fmtKey(keyBindingsP1.block)} (Hold)`, 'Block (Tap on impact = Parry!)'],
              ].map(([key, action]) => (
                <div
                  key={action}
                  className="flex items-center justify-between border-b border-white/5 pb-1.5 gap-2"
                >
                  <span className="font-mono-num font-bold text-white shrink-0">
                    {key}
                  </span>
                  <span className="text-slate-300 text-right">{action}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-red-400/25 bg-[#0A0F1E] p-5">
            <h2 className="font-display text-base font-bold text-red-300">
              PLAYER 2 CONTROLS (VERSUS)
            </h2>
            <div className="mt-3 space-y-2 text-xs sm:text-sm">
              {[
                ['Left / Right Arrows', 'Move Left / Right'],
                ['Right Shift + Move', 'Sprint Forward'],
                ['Up Arrow', 'Jump'],
                ['Down Arrow', 'Crouch'],
                ['Backspace / Enter or Double-Tap', 'Escape / 3D Sidestep Dodge'],
                ['NumPad 1', 'Light Punch (3-Hit Combo)'],
                ['NumPad 4 or ;', 'Heavy Hook Strike'],
                ['NumPad 2', 'Front Kick (Air = Flying · Down = Sweep)'],
                ['NumPad 5 or \'', 'Heavy Roundhouse / Knee'],
                ['NumPad 3 or /', 'Special Ability'],
                ['NumPad 0 or . (Hold)', 'Block / Timed Parry'],
              ].map(([key, action]) => (
                <div
                  key={action}
                  className="flex items-center justify-between border-b border-white/5 pb-1.5 gap-2"
                >
                  <span className="font-mono-num font-bold text-white shrink-0">
                    {key}
                  </span>
                  <span className="text-slate-300 text-right">{action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0A0F1E] p-5">
          <h2 className="font-display text-base font-bold text-amber-300">
            3D COMBAT, EVASION & CAMERA MECHANICS
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-slate-300 sm:grid-cols-3">
            <div className="rounded-lg border border-white/5 bg-slate-950 p-3">
              <div className="font-display font-bold text-cyan-300">
                3D SIDESTEP & ESCAPE
              </div>
              <p className="mt-1">
                Dash backward out of danger or sidestep across the 3D deck with brief invulnerability frames. Striking right after a dodge grants bonus Counter Damage!
              </p>
            </div>
            <div className="rounded-lg border border-white/5 bg-slate-950 p-3">
              <div className="font-display font-bold text-emerald-300">
                HEAVY MIXUPS & PARRY
              </div>
              <p className="mt-1">
                Mix light jabs with heavy hooks and roundhouses. Hold Block on impact for a staggered Parry, or duck beneath high punches!
              </p>
            </div>
            <div className="rounded-lg border border-white/5 bg-slate-950 p-3">
              <div className="font-display font-bold text-amber-300">
                FAIR STAMINA & CUSTOM KEYS
              </div>
              <p className="mt-1">
                Both player and AI fighters share identical Stamina rules. Rebind any Player 1 key or change camera perspective anytime in Settings.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
