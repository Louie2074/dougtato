import { MAX_MODIFIERS } from './floors';
import { items, abilities, itemIds, abilityIds, type Item, type Ability } from './gear';
import { MODIFIERS, type Modifier, shopWeights, type Tier } from './modifiers';
import type { RunState } from '../run';

// Redistribute the odds across remaining tiers when a tier sells out.
function pick<T>(ids: T[], tier: (id: T) => Tier, floor: number, count: number) {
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

type Details = { name: string; desc: string; cost: number; tier: Tier };
export type Offer =
  | (Modifier & { kind: 'mod' })
  | (Details & { kind: 'item'; id: Item })
  | (Details & { kind: 'ability'; id: Ability; seconds: number });

export function rollStock(run: RunState, refreshes = 0) {
  const powers = abilityIds.filter((id) => !run.abilities.includes(id));
  const powerCount = powers.length && Math.random() < 0.65 ? 1 : 0;
  // Keep the pistol upgradable, with more room for stacks once all slots are full.
  const modCount = Math.random() < (run.modifiers.length < MAX_MODIFIERS ? 0.65 : 0.25) ? 2 : 1;
  const offers: Offer[] = [];
  for (const mod of pick(
    MODIFIERS.filter((m) => !run.modifiers.includes(m.id)),
    (m) => m.tier,
    run.floor,
    modCount,
  )) {
    offers.push({ ...mod, kind: 'mod' });
  }
  for (const id of pick(itemIds, (id) => items[id][3], run.floor, 4 - modCount - powerCount)) {
    const [name, desc, cost, tier] = items[id];
    offers.push({ kind: 'item', id, name, desc, cost, tier });
  }
  for (const id of pick(powers, (id) => abilities[id][4], run.floor, powerCount)) {
    const [name, desc, seconds, cost, tier] = abilities[id];
    offers.push({ kind: 'ability', id, name, desc, cost, tier, seconds });
  }
  for (let i = offers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [offers[i], offers[j]] = [offers[j], offers[i]];
  }
  return { offers, sold: new Set<Offer>(), refreshes, refreshCost: 15 + 5 * refreshes };
}
export type Stock = ReturnType<typeof rollStock>;
