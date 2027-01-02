import type { PlayerView } from '../campaign';

// Snapshot transitions avoid timers, duplicate cues, and false interrupts on a successful revive.
type RescueState = Pick<PlayerView, 'down' | 'connected' | 'revive'>;
export function rescueCue(old: RescueState, next: RescueState) {
  if (!next.down || next.connected === false || old.connected === false) return;
  if (!old.down) return { key: 'downed', rate: 1 };
  if (next.revive === undefined) return;
  const step = (n: number) => Math.ceil(n * 6);
  const before = step(old.revive ?? 0), after = step(next.revive);
  if (before && !after) return { key: 'aidLost', rate: 1 };
  if (after > before) return { key: 'aid', rate: .8 + after * .135 };
}
