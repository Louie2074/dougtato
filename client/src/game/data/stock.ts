import { luck } from '../stats';
import { modLimit, refreshMaxHp, shopPrice, type RunState } from '../run';
import { canAcquire, validOffer } from './eligibility';
import { items, abilities, itemIds, abilityIds, type Item, type Ability } from './gear';
import { MODIFIERS, type Modifier, shopWeights, type Tier } from './modifiers';
import { districtIndex } from './floors';

export function oddsFor(floor: number, points: number, reward = false) {
  const w = reward ? {1:0,2:50,3:35,4:15} : shopWeights(floor);
  const shift = Math.min(reward ? 32 : w[1] * 0.8, Math.min(points,25)*0.8 + Math.min(25,Math.max(0,points-25))*0.6 + Math.max(0,points-50)*0.3);
  const legendary = reward ? shift * 0.35 : floor <= 20 ? 0 : shift * 0.17;
  const epic = reward ? shift - legendary : floor <= 10 ? 0 : shift * 0.35;
  return {1:w[1] - (reward ? 0 : shift), 2:w[2] + (reward ? -shift : shift - legendary - epic), 3:w[3]+epic, 4:w[4]+legendary};
}

// Redistribute the odds across remaining tiers when a tier sells out.
function pick<T>(ids: T[], tier: (id: T) => Tier, floor: number, count: number, reward = false, points = 0) {
  const weights = oddsFor(floor, points, reward);
  const pools = ([1, 2, 3, 4] as const).map((t) => ({
    weight: weights[t],
    ids: ids.filter((id) => tier(id) === t),
  }));
  const result: T[] = [];
  while (result.length < Math.min(count, ids.length)) {
    const available = pools.filter((p) => p.ids.length && p.weight > 0);
    if (!available.length) break;
    let roll = Math.random() * available.reduce((sum, p) => sum + p.weight, 0);
    const pool = available.find((p) => (roll -= p.weight) < 0) ?? available[0];
    result.push(...pool.ids.splice(Math.floor(Math.random() * pool.ids.length), 1));
  }
  return result;
}

type Details = { name: string; desc: string; cost: number; tier: Tier };
export type Offer = { legacy?: boolean } & (
  | (Modifier & { kind: 'mod' })
  | (Details & { kind: 'item'; id: Item })
  | (Details & { kind: 'ability'; id: Ability }));

export function itemOffer(id: Item): Extract<Offer, { kind: 'item' }> {
  const [name, desc, cost, tier] = items[id];
  return { kind: 'item', id, name, desc, cost, tier };
}

export function abilityOffer(id: Ability): Extract<Offer, { kind: 'ability' }> {
  const [name, desc, , cost, tier] = abilities[id];
  return { kind: 'ability', id, name, desc, cost, tier };
}

const recoveryItems: readonly Offer['id'][] = ['herbs', 'parasite', 'kit', 'vial'];

export const rerollCost = (run: RunState, refreshes: number) => run.freeRolls || refreshes < (run.items.jackpot ?? 0) ? 0 : shopPrice(run, 20 + 3 * districtIndex(run.floor) + 8 * refreshes);

export function cleanLocks(run: RunState) {
  const held = new Set<Offer['id']>();
  run.locks = run.locks.map(card => {
    if (!card || held.has(card.id) || !validOffer(run, card)) return null;
    held.add(card.id);
    return card;
  });
}

export function rollStock(run: RunState, refreshes = 0, reward = false, spentAtEntry = run.spent) {
  cleanLocks(run);
  if (!run.choices && (run.xp ?? 0) >= levelCost(run)) run.choices = upgrades(run);
  const locks = reward ? [null, null, null] : run.locks;
  const held = locks.filter((o): o is Offer => !!o);
  const locked = new Set(run.locks.map(offer => offer?.id));
  const dice = luck(run);
  const weights = oddsFor(run.floor, dice, reward);
  const eligible = (id: Offer['id'], tier: Tier) => weights[tier] > 0 && !locked.has(id) && canAcquire(run, id);
  const powers = abilityIds.filter(id => eligible(id, abilities[id][4]));
  const mods = MODIFIERS.filter(m => eligible(m.id, m.tier));
  const passives = itemIds.filter(id => eligible(id, items[id][3]));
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

  const fresh: Offer[] = [];
  for (const m of pick(mods, (m) => m.tier, run.floor, modCount, reward, dice)) fresh.push({ ...m, kind: 'mod' });
  let itemCount = slots - fresh.length - powerCount;
  // Keep a sustain option in the first draw of the bazaar and first shop.
  if (!reward && run.floor <= 5 && !refreshes && itemCount &&
      !held.some(o => recoveryItems.includes(o.id))) {
    const support = passives.filter(id => recoveryItems.includes(id));
    const [id] = pick(support, id => items[id][3], run.floor, 1, false, dice);
    if (id) {
      fresh.push(itemOffer(id));
      passives.splice(passives.indexOf(id), 1);
      itemCount--;
    }
  }
  fresh.push(...pick(passives, id => items[id][3], run.floor, itemCount, reward, dice).map(itemOffer));
  fresh.push(...pick(powers, id => abilities[id][4], run.floor, powerCount, reward, dice).map(abilityOffer));
  // A gated category can be empty. Fill from other legal cards without
  // bypassing rarity, repeating an ID or manufacturing an invalid offer.
  if (fresh.length < slots) {
    const fallback: Offer[] = [...powers.map(abilityOffer), ...mods.map(m => ({ ...m, kind: 'mod' as const }))];
    fresh.push(...pick(fallback.filter(o => !fresh.some(f => f.id === o.id)),
      o => o.tier, run.floor, slots - fresh.length, reward, dice));
  }
  const district = districtIndex(run.floor);
  for (const offer of fresh) {
    offer.cost = reward ? 0 : shopPrice(run, offer.cost * (1 + district * 0.1 + Math.max(0, district - 2) * 0.08));
    if (!reward && offer.tier === 1 && run.items.bargainBin && Math.random() < 1 - 0.8 ** run.items.bargainBin) {
      offer.cost = Math.max(1, Math.round(offer.cost / 2));
      offer.name = '½ ' + offer.name;
    }
  }
  if (!reward && run.evolution==='Smuggler' && fresh.length) {
    fresh[0].cost=Math.max(1,Math.round(fresh[0].cost*.6));
    fresh[0].name='★ '+fresh[0].name;
  }
  const offers = locks.flatMap(lock => lock ?? fresh.splice(Math.floor(Math.random() * fresh.length), 1));
  if (!reward && offers.length < locks.length) {
    // If the entire pool is exhausted, keep held cards aligned in a shorter row.
    run.locks = locks.map((_, i) => held.includes(offers[i]) ? offers[i] : null);
  }
  return { offers, reward, spentAtEntry, canUndo: false, sold: new Set<Offer>(), refreshes, refreshCost: rerollCost(run, refreshes) };
}
export type Stock = ReturnType<typeof rollStock>;

export const levelCost = (run: Pick<RunState,'level'>) => 340 + 40*((run.level ?? 1)-1);
export function applyLevelBonus(run: RunState, { stat, amount }: NonNullable<RunState['choices']>[number]) {
  const bonuses = run.bonuses ??= {};
  bonuses[stat] = (bonuses[stat] ?? 0) + amount;
  bonuses.hp = (bonuses.hp ?? 0) + 2 * (run.items.serum ?? 0);
  refreshMaxHp(run);
}

export const upgradesByStat = {
  hp:['Max HP',6,12,20,30], damage:['Damage %',3,5,8,12], rate:['Fire rate %',6,9,13,18],
  speed:['Speed %',2,4,6,9], crit:['Crit %',2,4,6,10], armor:['Armor',1,2,3,4],
  luck:['Luck',5,8,12,20], regen:['HP regen',1,2,3,5], drain:['Drain %',0.25,0.5,0.75,1],
  reach:['Pickup %',10,20,30,50], xp:['XP %',5,10,15,25], gold:['Gold %',3,5,8,12],
} as const;
export function upgrades(run: RunState): NonNullable<RunState['choices']> {
  const stats = (Object.keys(upgradesByStat) as (keyof typeof upgradesByStat)[]).filter(k =>
    !(k === 'armor' && (run.bonuses?.armor ?? 0) >= 5) && !(k === 'luck' && luck(run) >= 100) &&
    !(run.floor === 60 && ['luck','xp','gold','reach'].includes(k)));
  const w = oddsFor(run.floor, luck(run));
  return Array.from({length: Math.min(6,4+(run.items.tome ?? 0))}, () => {
    const stat = stats.splice(Math.floor(Math.random()*stats.length),1)[0];
    const roll = Math.random()*100;
    const tier = roll < w[1] ? 1 : roll < w[1]+w[2] ? 2 : roll < 100-w[4] ? 3 : 4;
    const value = upgradesByStat[stat][tier];
    const amount = stat === 'armor' ? Math.min(value,5-(run.bonuses?.armor ?? 0)) : value;
    return {stat,tier,amount};
  });
}
