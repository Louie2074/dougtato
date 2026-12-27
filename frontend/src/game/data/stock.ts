import { luck } from '../stats';
import { modLimit, shopPrice } from '../run';
import { isCurse, items, abilities, itemIds, abilityIds, type Item, type Ability } from './gear';
import { MODIFIERS, modWeights, type Modifier, shopWeights, type Tier } from './modifiers';
import type { RunState } from '../run';

// Redistribute the odds across remaining tiers when a tier sells out.
function pick<T>(ids: T[], tier: (id: T) => Tier, floor: number, count: number, reward = false, dice = 0, odds = shopWeights(floor)) {
  const weights = reward ? { 1: 0, 2: 50, 3: 35, 4: 15 } : odds;
  if (!reward && dice) {
    const shift = Math.min(30, dice * 5) * (weights[1] + weights[2] + weights[3] + weights[4]) / 100;
    weights[1] -= shift;
    weights[2] += shift * 0.7;
    weights[3] += shift * 0.25;
    weights[4] += shift * 0.05;
  }
  const pools = ([1, 2, 3, 4] as const).map((t) => ({
    weight: weights[t],
    ids: ids.filter((id) => tier(id) === t),
  }));
  const result: T[] = [];
  while (result.length < Math.min(count, ids.length)) {
    const available = pools.filter((p) => p.ids.length);
    let roll = Math.random() * available.reduce((sum, p) => sum + p.weight, 0);
    const pool = available.find((p) => (roll -= p.weight) < 0) ?? available[0];
    result.push(...pool.ids.splice(Math.floor(Math.random() * pool.ids.length), 1));
  }
  return result;
}

type Details = { name: string; desc: string; cost: number; tier: Tier };
export type Offer =
  | (Modifier & { kind: 'mod' })
  | (Details & { kind: 'item'; id: Item })
  | (Details & { kind: 'ability'; id: Ability });

const districtIndex = (run: RunState) => Math.floor(Math.max(0, run.floor - 1) / 10);
export const rerollCost = (run: RunState, refreshes: number) => shopPrice(run, 20 + 3 * districtIndex(run) + 8 * refreshes);

export function rollStock(run: RunState, refreshes = 0, reward = false) {
  const locks = reward ? [null, null, null] : run.locks;
  const held = locks.filter((o): o is Offer => !!o);
  const eligible = (id: string) => !run.locks.some((o) => o?.id === id);
  const powers = abilityIds.filter(
    (id) => eligible(id) && !run.abilities.includes(id) && (!reward || abilities[id][4] > 1),
  );
  const mods = MODIFIERS.filter(
    (m) => eligible(m.id) && !run.modifiers.includes(m.id) && (!reward || m.tier > 1),
  );
  const passives = itemIds.filter((id) => eligible(id) && !(isCurse(id) && run.items[id]) && (!reward || items[id][3] > 1));
  const count = (kind: Offer['kind']) => held.filter((o) => o.kind === kind).length;
  const slots = locks.length - held.length;
  const modChance = run.modifiers.length < modLimit(run) ? 0.75 : 0.4;
  const room = slots - Number(!count('item'));
  const powerCount = Number(
    (reward || room > 0) && powers.length > 0 && !count('ability') &&
      Math.random() < (reward ? 0.5 : 0.65),
  );
  const modCount = reward
    ? 1 - powerCount
    : Number(room > powerCount && !count('mod') && Math.random() < modChance);
  const itemCount = locks.length - held.length - modCount - powerCount;
  const dice = luck(run) / 5;
  const fresh: Offer[] = [];
  for (const m of pick(mods, (m) => m.tier, run.floor, modCount, reward, dice, modWeights(run.floor))) fresh.push({ ...m, kind: 'mod' });
  for (const id of pick(passives, (id) => items[id][3], run.floor, itemCount, reward, dice)) {
    const [name, desc, cost, tier] = items[id];
    fresh.push({ kind: 'item', id, name, desc, cost, tier });
  }
  for (const id of pick(powers, (id) => abilities[id][4], run.floor, powerCount, reward, dice)) {
    const [name, desc, , cost, tier] = abilities[id];
    fresh.push({ kind: 'ability', id, name, desc, cost, tier });
  }
  // Locked offers keep the price shown when locked.
  const district = districtIndex(run);
  for (const offer of fresh) offer.cost = reward ? 0 : shopPrice(run, offer.cost * (1 + district * 0.1 + Math.max(0, district - 2) * 0.08));
  const offers = locks.map((lock) => lock ?? fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0]);
  return { offers, reward, canUndo: false, sold: new Set<Offer>(), refreshes, refreshCost: rerollCost(run, refreshes) };
}
export type Stock = ReturnType<typeof rollStock>;
