import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

/**
 * Time for background motion (clouds, traffic). It only advances while ambient motion is on,
 * so pausing freezes the scene in place and resuming carries on from the same moment.
 */
export const ambient = { time: 0, active: false };

const FRAME_MS = 1000 / 30; // background motion is slow; 30 fps is enough and halves GPU work

/** Requests frames at up to 30 fps while active. The canvas otherwise renders only on demand. */
export function AmbientClock({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);

  useFrame((_, delta) => {
    // Clamp so a long idle gap (or a camera move after a pause) never makes cars jump.
    if (ambient.active) ambient.time += Math.min(delta, 0.1);
  }, -1);

  useEffect(() => {
    ambient.active = active;
    if (!active) return;
    let id = 0;
    let last = 0;
    // requestAnimationFrame stops by itself while the tab is hidden.
    const tick = (now: number) => {
      if (now - last >= FRAME_MS) {
        last = now;
        invalidate();
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      ambient.active = false;
    };
  }, [active, invalidate]);

  return null;
}
