import { useEffect, useRef } from 'react';

type TickerCallback = (nowMs: number) => void;

const subscribers = new Set<TickerCallback>();
let rafId = 0;
let running = false;

function loop(now: number): void {
  // Copy to an array so callbacks can unsubscribe safely mid-frame.
  const current = Array.from(subscribers);
  for (let i = 0; i < current.length; i += 1) {
    current[i](now);
  }
  if (subscribers.size > 0) {
    rafId = requestAnimationFrame(loop);
  } else {
    running = false;
  }
}

function ensureLoop(): void {
  if (running) return;
  running = true;
  rafId = requestAnimationFrame(loop);
}

/**
 * Subscribes to a single shared requestAnimationFrame loop.
 *
 * One loop for the whole game keeps per-frame cost flat: every subscriber
 * receives the same timestamp, so ball motion, particles, ghost trails and
 * camera easing stay perfectly in phase without N competing rAF chains.
 */
export function useFrameTicker(callback: TickerCallback, enabled = true): void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!enabled) return;
    const entry: TickerCallback = (now) => callbackRef.current(now);
    subscribers.add(entry);
    ensureLoop();
    return () => {
      subscribers.delete(entry);
      if (subscribers.size === 0 && rafId) {
        cancelAnimationFrame(rafId);
        running = false;
        rafId = 0;
      }
    };
  }, [enabled]);
}
