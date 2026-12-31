import { random, favoredItems } from '../route';
import { luck } from '../stats';
import { heroes, modLimit, refreshMaxHp, shopPrice, type RunState } from '../run';
import { canAcquire, gearRules, validOffer } from './eligibility';
import { items, abilities, itemIds, abilityIds, type Item, type Ability } from './gear';
import { MODIFIERS, type Modifier, shopWeights, type Tier } from './modifiers';
import { districtIndex, START_GOLD } from './floors';

export function oddsFor(floor: number, points: number, reward = false) {
  const w = reward ? {1:0,2:50,3:35,4:15} : shopWeights(floor);
  const shift = Math.min(reward ? 32 : w[1] * 0.8, Math.min(points,25)*0.8 + Math.min(25,Math.max(0,points-25))*0.6 + Math.max(0,points-50)*0.3);
  const legendary = reward ? shift * 0.35 : floor <= 20 ? 0 : shift * 0.17;
  const epic = reward ? shift - legendary : floor <= 10 ? 0 : shift * 0.35;
  return {1:w[1] - (reward ? 0 : shift), 2:w[2] + (reward ? -shift : shift - legendary - epic), 3:w[3]+epic, 4:w[4]+legendary};
}

// Redistribute the odds across remaining tiers when a tier sells out.
function pick<T>(ids: T[], tier: (id: T) => Tier, run: RunState, count: number, reward = false, points = 0, favored: T[] = []) {
  const weights = oddsFor(run.floor, points, reward);
  const pools = ([1, 2, 3, 4] as const).map((t) => ({
    weight: weights[t],
    ids: ids.filter((id) => tier(id) === t),
  }));
  const result: T[] = [];
  while (result.length < Math.min(count, ids.length)) {
    const available = pools.filter((p) => p.ids.length && p.weight > 0);
    if (!available.length) break;
    let roll = random(run,'shops') * available.reduce((sum, p) => sum + p.weight, 0);
    const pool = available.find((p) => (roll -= p.weight) < 0) ?? available[0];
    // Apply the regional preference only after rolling the rarity. An extra
    // ticket per four ordinary tickets preserves the exact tier odds.
    const tickets = pool.ids.filter(id => favored.includes(id));
    const index = Math.floor(random(run,'shops') * (pool.ids.length * 4 + tickets.length));
    const chosen = index < pool.ids.length * 4 ? Math.floor(index / 4) : pool.ids.indexOf(tickets[index - pool.ids.length * 4]);
    result.push(...pool.ids.splice(chosen, 1));
  }
  return result;
}

type Details = { name: string; desc: string; cost: number; tier: Tier };
export type Offer = { legacy?: boolean; reserved?: boolean } & (
  | (Modifier & { kind: 'mod' })
  | (Details & { kind: 'item'; id: Item; grantRolls?: [number,number] })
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

export function rerollCost(run: RunState, refreshes: number) {
  if (run.freeRolls || refreshes < (run.items.jackpot ?? 0)) return 0;
  const rate = Math.max(.5, 1 - .1 * (run.items.membershipCard ?? 0));
  return shopPrice(run, (20 + 3 * districtIndex(run.floor) + 8 * refreshes) * rate);
}

const personal = (id: Offer['id']) => !!(gearRules[id]?.hero || gearRules[id]?.evolution);

function signatureOffers(run: RunState, held: Offer[], slots: number, pool: Offer[], reward: boolean, dice: number) {
  const limit = Math.min(slots, 2 - held.filter(o => personal(o.id)).length);
  if (limit <= 0 || !pool.length) return [];
  const starter = !reward && run.floor <= 5 && !run.signatureSeen;
  const evolved = !reward && !!run.evolution && run.signatureSeen !== 'evolution';
  const relevant = (o: Offer) => evolved ? gearRules[o.id]?.evolution === run.evolution && o.tier < 4
    : starter && personal(o.id) && o.tier < 3 && o.cost <= START_GOLD;
  const needed = (starter || evolved) && !held.some(relevant);
  // Two independent draws give a mean of 20% of the unheld slots.
  const draws = Number(random(run,'shops') < slots * .175) + Number(random(run,'shops') < slots * .025);
  const target = Math.min(limit, Math.max(Number(needed), draws));
  const result: Offer[] = [];
  for (let i = 0; i < target; i++) {
    const usedAbility = [...held, ...result].some(o => o.kind === 'ability');
    const options = pool.filter(o => !result.includes(o) && (!usedAbility || o.kind !== 'ability'));
    const priority = needed && !i ? options.filter(relevant) : [];
    const [card] = pick(priority.length ? priority : options, o => o.tier, run, 1, reward, dice);
    if (!card) break;
    result.push(card);
  }
  // Hidden stock gets replaced after the last level choice. Only visible
  // offers satisfy a guarantee, and a full set of locks defers it.
  if (!run.choices && [...held, ...result].some(relevant)) run.signatureSeen = evolved ? 'evolution' : 'hero';
  return result;
}

export function cleanLocks(run: RunState) {
  const held = new Set<Offer['id']>();
  let exclusive = 0;
  run.locks = run.locks.map(card => {
    if (!card || held.has(card.id) || !validOffer(run, card)) return null;
    if (personal(card.id) && ++exclusive > 2) return null;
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
  const legalPowers = abilityIds.filter(id => eligible(id, abilities[id][4]));
  const mods = MODIFIERS.filter(m => eligible(m.id, m.tier));
  const legalItems = itemIds.filter(id => eligible(id, items[id][3]));
  const powers = legalPowers.filter(id => !personal(id));
  const passives = legalItems.filter(id => !personal(id));
  const slots = locks.length - held.length;
  const signatures = [...legalItems.filter(personal).map(itemOffer), ...legalPowers.filter(personal).map(abilityOffer)];
  const fresh = signatureOffers(run, held, slots, signatures, reward, dice);
  const reserved = [...held, ...fresh];
  const has = (kind: Offer['kind']) => reserved.some(o => o.kind === kind);
  const supportNeeded = !reward && run.floor <= 5 && !refreshes && !held.some(o => recoveryItems.includes(o.id));
  const modChance = run.modifiers.length < modLimit(run) ? 0.75 : 0.4;
  const room = slots - fresh.length - Number(!has('item') || supportNeeded);
  const powerCount = Number(room > 0 && powers.length > 0 && !has('ability') && random(run,'shops') < (reward ? 0.5 : 0.65));
  const modCount = reward
    ? Number(room > 0 && !has('ability') && !powerCount)
    : Number(room > powerCount && !has('mod') && random(run,'shops') < modChance);

  for (const m of pick(mods, (m) => m.tier, run, modCount, reward, dice)) fresh.push({ ...m, kind: 'mod' });
  let itemCount = slots - fresh.length - powerCount;
  // Keep a sustain option in the first draw of the bazaar and first shop.
  if (supportNeeded && itemCount) {
    const support = passives.filter(id => recoveryItems.includes(id));
    const [id] = pick(support, id => items[id][3], run, 1, false, dice);
    if (id) {
      fresh.push(itemOffer(id));
      passives.splice(passives.indexOf(id), 1);
      itemCount--;
    }
  }
  fresh.push(...pick(passives, id => items[id][3], run, itemCount, reward, dice, favoredItems(run)).map(itemOffer));
  fresh.push(...pick(powers, id => abilities[id][4], run, powerCount, reward, dice).map(abilityOffer));
  // A gated category can be empty. Fill from other legal cards without
  // bypassing rarity, repeating an ID or manufacturing an invalid offer.
  if (fresh.length < slots) {
    const fallback: Offer[] = [...powers.map(abilityOffer), ...mods.map(m => ({ ...m, kind: 'mod' as const }))];
    fresh.push(...pick(fallback.filter(o => !fresh.some(f => f.id === o.id)),
      o => o.tier, run, slots - fresh.length, reward, dice));
  }
  if (fresh.length < slots) {
    const remaining = 2 - [...held,...fresh].filter(o => personal(o.id)).length;
    fresh.push(...pick(signatures.filter(o => !fresh.includes(o)), o => o.tier, run,
      Math.min(remaining, slots - fresh.length), reward, dice));
  }
  if (reward && run.items.fourLeafClover && random(run,'shops') < 1 - .9 ** run.items.fourLeafClover) {
    // Upgrade one offer one tier. Keep its category and exclusive status.
    const upgrades = fresh.flatMap((card, index) => {
      const pool: Offer[] = card.kind === 'item' ? legalItems.map(itemOffer) : card.kind === 'ability'
        ? legalPowers.map(abilityOffer) : mods.map(m => ({ ...m, kind: 'mod' }));
      const next = pool.filter(o => o.tier === card.tier + 1 && personal(o.id) === personal(card.id) &&
        !fresh.some(f => f.id === o.id));
      return next.length ? [{ index, next }] : [];
    });
    const upgrade = upgrades[Math.floor(random(run,'shops') * upgrades.length)];
    if (upgrade) fresh[upgrade.index] = upgrade.next[Math.floor(random(run,'shops') * upgrade.next.length)];
  }
  const district = districtIndex(run.floor);
  for (const offer of fresh) {
    // Keep a held Crown's random pair stable through undo, reroll and saves.
    if (run.route && offer.id === 'broken') offer.grantRolls = [random(run,'shops'),random(run,'shops')];
    offer.cost = reward ? 0 : shopPrice(run, offer.cost * (1 + district * 0.1 + Math.max(0, district - 2) * 0.08));
    if (!reward && offer.tier === 1 && run.items.bargainBin && random(run,'shops') < 1 - 0.8 ** run.items.bargainBin) {
      offer.cost = Math.max(1, Math.round(offer.cost / 2));
      offer.name = '½ ' + offer.name;
    }
  }
  const discount = 1 - .9 ** (run.items.couponBook ?? 0) * .85 ** (run.items.pokerChip ?? 0);
  if (!reward && discount && random(run,'shops') < discount) {
    const offers = fresh.filter(o => o.kind === 'item');
    const sale = offers[Math.floor(random(run,'shops') * offers.length)];
    if (sale) {
      sale.cost = Math.max(1, Math.round(sale.cost * .75));
      sale.name = '−25% ' + sale.name;
    }
  }
  if (!reward && run.evolution==='Smuggler' && fresh.length) {
    fresh[0].cost=Math.max(1,Math.round(fresh[0].cost*.6));
    fresh[0].name='★ '+fresh[0].name;
  }
  const offers = locks.flatMap(lock => lock ?? fresh.splice(Math.floor(random(run,'shops') * fresh.length), 1));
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
    !(run.rules?.rule==='fragile' && ['regen','hp','drain'].includes(k)) &&
    !(run.rules?.rule==='famine' && ['regen','drain'].includes(k)) &&
    !(k === 'regen' && heroes[run.hero].name === 'Golem') && !(k === 'armor' && (run.bonuses?.armor ?? 0) >= 5) && !(k === 'luck' && luck(run) >= 100) &&
    !(run.floor === 60 && ['luck','xp','gold','reach'].includes(k)));
  const w = oddsFor(run.floor, luck(run));
  return Array.from({length: Math.min(stats.length,6,4+(run.items.tome ?? 0))}, () => {
    const stat = stats.splice(Math.floor(random(run,'shops')*stats.length),1)[0];
    const roll = random(run,'shops')*100;
    const tier = roll < w[1] ? 1 : roll < w[1]+w[2] ? 2 : roll < 100-w[4] ? 3 : 4;
    const value = upgradesByStat[stat][tier];
    const amount = stat === 'armor' ? Math.min(value,5-(run.bonuses?.armor ?? 0)) : value;
    return {stat,tier,amount};
  });
}
