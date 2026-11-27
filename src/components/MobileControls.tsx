import { VirtualTouchInput } from '../hooks/useKeyboardControls';

interface MobileControlsProps {
  touchRef: React.MutableRefObject<VirtualTouchInput>;
}

export function MobileControls({ touchRef }: MobileControlsProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex items-end justify-between px-3 sm:px-6 pb-1 select-none">
      {/* Left Directional + Jump/Crouch/Dodge Pad */}
      <div className="pointer-events-auto grid grid-cols-3 gap-1.5 touch-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.dodgeLeftQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-lg border border-sky-400/40 bg-[#070B16]/90 font-display text-[10px] font-bold text-sky-300 active:scale-95 whitespace-nowrap"
        >
          ESCAPE
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.jumpQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-lg border border-white/20 bg-[#070B16]/90 font-display text-xs font-bold text-white active:scale-95"
        >
          JUMP
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.dodgeRightQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-lg border border-sky-400/40 bg-[#070B16]/90 font-display text-[10px] font-bold text-sky-300 active:scale-95 whitespace-nowrap"
        >
          SIDESTEP
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.moveX = -1;
          }}
          onPointerUp={() => {
            if (touchRef.current.moveX < 0) touchRef.current.moveX = 0;
          }}
          onPointerCancel={() => {
            touchRef.current.moveX = 0;
          }}
          onPointerLeave={() => {
            if (touchRef.current.moveX < 0) touchRef.current.moveX = 0;
          }}
          className="flex h-13 w-14 items-center justify-center rounded-lg border border-white/20 bg-[#0B1120]/90 font-display text-sm font-bold text-white active:bg-slate-800"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.crouch = true;
          }}
          onPointerUp={() => {
            touchRef.current.crouch = false;
          }}
          onPointerCancel={() => {
            touchRef.current.crouch = false;
          }}
          onPointerLeave={() => {
            touchRef.current.crouch = false;
          }}
          className="flex h-13 w-14 items-center justify-center rounded-lg border border-white/20 bg-[#0B1120]/90 font-display text-[11px] font-bold text-slate-200 active:bg-slate-800"
        >
          DUCK
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.moveX = 1;
          }}
          onPointerUp={() => {
            if (touchRef.current.moveX > 0) touchRef.current.moveX = 0;
          }}
          onPointerCancel={() => {
            touchRef.current.moveX = 0;
          }}
          onPointerLeave={() => {
            if (touchRef.current.moveX > 0) touchRef.current.moveX = 0;
          }}
          className="flex h-13 w-14 items-center justify-center rounded-lg border border-white/20 bg-[#0B1120]/90 font-display text-sm font-bold text-white active:bg-slate-800"
        >
          ▶
        </button>
      </div>

      {/* Right Attack & Block Cluster (with Heavy Strikes) */}
      <div className="pointer-events-auto grid grid-cols-3 gap-1.5 touch-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.punchQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-950/90 font-display text-[11px] font-bold text-cyan-200 active:scale-95"
        >
          PUNCH
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.heavyPunchQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-indigo-400/50 bg-indigo-950/90 font-display text-[11px] font-bold text-indigo-200 active:scale-95"
        >
          HOOK
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.specialQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-amber-400/60 bg-amber-950/90 font-display text-[10px] font-bold text-amber-300 active:scale-95"
        >
          SPECIAL
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.kickQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-orange-400/50 bg-orange-950/90 font-display text-[11px] font-bold text-orange-200 active:scale-95"
        >
          KICK
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.heavyKickQueued = true;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-rose-400/50 bg-rose-950/90 font-display text-[10px] font-bold text-rose-200 active:scale-95"
        >
          ROUND
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            touchRef.current.block = true;
          }}
          onPointerUp={() => {
            touchRef.current.block = false;
          }}
          onPointerCancel={() => {
            touchRef.current.block = false;
          }}
          onPointerLeave={() => {
            touchRef.current.block = false;
          }}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-sky-400/50 bg-sky-950/90 font-display text-[11px] font-bold text-sky-200 active:scale-95"
        >
          BLOCK
        </button>
      </div>
    </div>
  );
}
