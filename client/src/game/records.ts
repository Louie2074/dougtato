import { itemIds, items } from './data/gear';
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
    for (const k of Object.keys(empty) as (keyof typeof empty)[]) if (Number.isFinite(data[k])) empty[k] = data[k];
  } catch {}
  return empty;
}
export function record(run: RunState) {
  if (run.testing) return [];
  const best = bests();
  const records = (['floor', 'kills', 'damage'] as const).filter((k) => Math.floor(run[k]) > best[k]);
  for (const k of Object.keys(best) as (keyof typeof best)[]) best[k] = Math.max(best[k], Math.floor(run[k]));
  try {
    writeStored(key, JSON.stringify(best));
  } catch {}
  return records;
}

export function valuable(run: RunState) {
  return itemIds
    .filter((id) => run.items[id])
    .map((id) => ({
      id,
      name: items[id][0],
      count: run.items[id]!,
      value: items[id][2] * run.items[id]!,
    }))
    .sort((a, b) => b.value - a.value)[0];
}

export function breakdown(sources: Record<string, number> | undefined, total: number) {
  const rows = Object.entries(sources ?? {}).filter(([, amount]) => amount > 0);
  const earlier = total - rows.reduce((sum, [, amount]) => sum + amount, 0);
  if (earlier > 0.01) rows.push(['Before tracking', earlier]);
  return rows.sort((a, b) => b[1] - a[1]);
}
