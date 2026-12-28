import { readStored, writeStored } from './playerStorage';
import type { RunState } from './run';
const key = 'dougtato.bests.v1';
export function clock(ms: number) {
  const sec = Math.floor(ms / 1000);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
export function bests() {
  const empty = { floor: 0, kills: 0, damage: 0, time: 0 };
  try {
    const data = JSON.parse(readStored(key) ?? '{}');
    for (const k of Object.keys(empty) as (keyof typeof empty)[])
      if (Number.isFinite(data[k])) empty[k] = data[k];
  } catch {}
  return empty;
}
export function record(run: RunState) {
  if (run.testing) return;
  const best = bests();
  for (const k of Object.keys(best) as (keyof typeof best)[]) best[k] = Math.max(best[k], Math.floor(run[k]));
  try {
    writeStored(key, JSON.stringify(best));
  } catch {}
}
