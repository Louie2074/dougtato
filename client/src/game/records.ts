import { itemIds, items } from './data/gear';
import { readStored, writeStored } from './playerStorage';
import { floorNumber, isAssisted, type Rules } from './modes';
import type { RunState } from './run';
const key = 'dougtato.bests.v1';
export function clock(ms: number) {
  const sec = Math.floor(ms / 1000);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function recordKey(rules?:Rules) {
  return (rules?.mode??'tower')+':'+(rules?.tier??1);
}
function allRecords() {
  try {
    const data=JSON.parse(readStored(key)??'{}');
    if (data && typeof data==='object' && !Array.isArray(data)) return data;
  } catch {}
  return {};
}
export function bests(rules?:Rules) {
  const empty = { floor: 0, kills: 0, damage: 0, time: 0 };
  try {
    const groups=allRecords();
    const data=recordKey(rules)==='tower:1' ? groups : groups[recordKey(rules)] ?? {};
    for (const k of Object.keys(empty) as (keyof typeof empty)[]) if (Number.isFinite(data[k])) empty[k] = data[k];
  } catch {}
  return empty;
}
export function record(run: RunState) {
  if (isAssisted(run)) return [];
  const best = bests(run.rules);
  const value = (k:keyof typeof best)=>k==='floor' ? floorNumber(run) : Math.floor(run[k]);
  const records = (['floor', 'kills', 'damage'] as const).filter((k) => value(k) > best[k]);
  for (const k of Object.keys(best) as (keyof typeof best)[]) best[k] = Math.max(best[k], value(k));
  try {
    const groups=allRecords(), group=recordKey(run.rules);
    if (group==='tower:1') Object.assign(groups,best);
    else groups[group]=best;
    writeStored(key, JSON.stringify(groups));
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
