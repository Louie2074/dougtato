import { items, abilities, itemIds, abilityIds, type Item } from './gear';
import { rollShop, shopWeights, type Tier } from './modifiers';
import type { RunState } from '../run';

// Redistribute the odds across remaining tiers when a tier sells out.
function pick<T extends string>(ids: T[], tier: (id: T) => Tier, floor: number, count: number) {
  const weights = shopWeights(floor);
  const pools = ([1, 2, 3] as const).map((t) => ({
    weight: weights[t],
    ids: ids.filter((id) => tier(id) === t),
  }));
  const result: T[] = [];
  while (result.length < Math.min(count, ids.length)) {
    const available = pools.filter((p) => p.ids.length);
    let roll = Math.random() * available.reduce((sum, p) => sum + p.weight, 0);
    const pool = available.find((p) => (roll -= p.weight) < 0)!;
    result.push(...pool.ids.splice(Math.floor(Math.random() * pool.ids.length), 1));
  }
  return result;
}

export function rollStock(run: RunState, refreshes = 0) {
  return {
    mods: rollShop(run.floor, run.modifiers),
    items: pick(itemIds, (id) => items[id][3], run.floor, 4),
    abilities: pick(
      abilityIds.filter((id) => !run.abilities.includes(id)),
      (id) => abilities[id][4],
      run.floor,
      2,
    ),
    sold: new Set<Item>(),
    refreshes,
    refreshCost: 15 + 5 * refreshes,
  };
}
export type Stock = ReturnType<typeof rollStock>;
