import { useEffect, useRef } from 'react';
import { DEFAULT_KEY_BINDINGS_P1 } from '../game/gameConfig';
import { InputState, KeyBindingsP1 } from '../game/types';

export interface VirtualTouchInput {
  moveX: number;
  moveZ: number;
  crouch: boolean;
  block: boolean;
  jumpQueued: boolean;
  punchQueued: boolean;
  heavyPunchQueued: boolean;
  kickQueued: boolean;
  heavyKickQueued: boolean;
  specialQueued: boolean;
  dodgeLeftQueued: boolean;
  dodgeRightQueued: boolean;
}

const PREVENT_SCROLL_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Numpad0',
  'Numpad1',
  'Numpad2',
  'Numpad3',
]);

export function useKeyboardControls(
  isFightActive: boolean,
  bindings: KeyBindingsP1 = DEFAULT_KEY_BINDINGS_P1,
) {
  const heldKeysRef = useRef<Set<string>>(new Set());
  const justPressedRef = useRef<Set<string>>(new Set());
  const lastTapTimeRef = useRef<Record<string, number>>({});
  const bindingsRef = useRef<KeyBindingsP1>(bindings);
  bindingsRef.current = bindings;

  const dodgeBufferRef = useRef({
    p1Left: false,
    p1Right: false,
    p2Left: false,
    p2Right: false,
  });

  const touchRef = useRef<VirtualTouchInput>({
    moveX: 0,
    moveZ: 0,
    crouch: false,
    block: false,
    jumpQueued: false,
    punchQueued: false,
    heavyPunchQueued: false,
    kickQueued: false,
    heavyKickQueued: false,
    specialQueued: false,
    dodgeLeftQueued: false,
    dodgeRightQueued: false,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (isFightActive && PREVENT_SCROLL_CODES.has(e.code)) {
        e.preventDefault();
      }

      if (!e.repeat) {
        justPressedRef.current.add(e.code);

        const now = performance.now();
        const prev = lastTapTimeRef.current[e.code] ?? 0;
        const isDoubleTap = now - prev < 240;
        lastTapTimeRef.current[e.code] = now;

        if (isDoubleTap) {
          const b = bindingsRef.current;
          if (e.code === b.left) dodgeBufferRef.current.p1Left = true;
          if (e.code === b.right) dodgeBufferRef.current.p1Right = true;
          if (e.code === 'ArrowLeft') dodgeBufferRef.current.p2Left = true;
          if (e.code === 'ArrowRight') dodgeBufferRef.current.p2Right = true;
        }
      }
      heldKeysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      justPressedRef.current.clear();
      touchRef.current.moveX = 0;
      touchRef.current.moveZ = 0;
      touchRef.current.crouch = false;
      touchRef.current.block = false;
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [isFightActive]);

  const consumePlayerInputs = (): { p1: InputState; p2: InputState } => {
    const held = heldKeysRef.current;
    const just = justPressedRef.current;
    const touch = touchRef.current;
    const db = dodgeBufferRef.current;
    const b = bindingsRef.current;

    const p1MoveX =
      (held.has(b.right) ? 1 : 0) - (held.has(b.left) ? 1 : 0) + touch.moveX;
    const p1MoveZ =
      (held.has(b.strafeOut) ? 1 : 0) - (held.has(b.strafeIn) ? 1 : 0) + touch.moveZ;

    const p1: InputState = {
      moveX: Math.max(-1, Math.min(1, p1MoveX)),
      moveZ: Math.max(-1, Math.min(1, p1MoveZ)),
      sprint: held.has(b.sprint),
      jump: just.has(b.jump) || touch.jumpQueued,
      crouch: held.has(b.crouch) || touch.crouch,
      punch: just.has(b.punch) || touch.punchQueued,
      heavyPunch: just.has(b.heavyPunch) || touch.heavyPunchQueued,
      kick: just.has(b.kick) || touch.kickQueued,
      heavyKick: just.has(b.heavyKick) || touch.heavyKickQueued,
      special: just.has(b.special) || touch.specialQueued,
      block: held.has(b.block) || touch.block,
      dodgeLeft: db.p1Left || just.has(b.escape) || touch.dodgeLeftQueued,
      dodgeRight: db.p1Right || just.has(b.sidestep) || touch.dodgeRightQueued,
    };

    const p2MoveX =
      (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);

    const p2: InputState = {
      moveX: p2MoveX,
      moveZ: 0,
      sprint: held.has('ShiftRight'),
      jump: just.has('ArrowUp'),
      crouch: held.has('ArrowDown'),
      punch: just.has('Numpad1'),
      heavyPunch: just.has('Numpad4') || just.has('Semicolon'),
      kick: just.has('Numpad2'),
      heavyKick: just.has('Numpad5') || just.has('Quote'),
      special: just.has('Numpad3') || just.has('Slash'),
      block: held.has('Numpad0') || held.has('Period'),
      dodgeLeft: db.p2Left || just.has('Backspace'),
      dodgeRight: db.p2Right || just.has('Enter'),
    };

    just.clear();
    db.p1Left = false;
    db.p1Right = false;
    db.p2Left = false;
    db.p2Right = false;
    touch.jumpQueued = false;
    touch.punchQueued = false;
    touch.heavyPunchQueued = false;
    touch.kickQueued = false;
    touch.heavyKickQueued = false;
    touch.specialQueued = false;
    touch.dodgeLeftQueued = false;
    touch.dodgeRightQueued = false;

    return { p1, p2 };
  };

  return {
    touchRef,
    consumePlayerInputs,
  };
}
