import type { Direction } from './game/state';

/** A swipe counts as soon as the finger has moved this far, without waiting for release. */
const SWIPE_DISTANCE = 24;
const TAP_TOLERANCE = 12;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);

interface Handlers {
  onMove: (direction: Direction) => void;
  onPause: () => void;
}

export const listenForInput = (surface: HTMLElement, { onMove, onPause }: Handlers): void => {
  const starts = new Map<number, { x: number; y: number }>();

  surface.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    starts.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });

  surface.addEventListener('pointermove', (event) => {
    const start = starts.get(event.pointerId);
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy)) return;
    starts.delete(event.pointerId);
    onMove(dx < 0 ? -1 : 1);
  });

  surface.addEventListener('pointerup', (event) => {
    const start = starts.get(event.pointerId);
    if (!start) return;
    starts.delete(event.pointerId);
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.hypot(dx, dy) <= TAP_TOLERANCE) {
      onMove(event.clientX < window.innerWidth / 2 ? -1 : 1);
    } else if (Math.abs(dx) > Math.abs(dy)) {
      // A short, quick flick
      onMove(dx < 0 ? -1 : 1);
    }
  });

  surface.addEventListener('pointercancel', (event) => starts.delete(event.pointerId));
  surface.addEventListener('contextmenu', (event) => event.preventDefault());
  // Safari on iOS zooms on pinch even when the page forbids it.
  document.addEventListener('gesturestart', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (LEFT_KEYS.has(event.code)) onMove(-1);
    else if (RIGHT_KEYS.has(event.code)) onMove(1);
    else if (PAUSE_KEYS.has(event.code)) onPause();
  });
};
