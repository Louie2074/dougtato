import { heroName, type RunState } from '../run';
import { paths, type Evolution } from '../evolutions';
import { MAX_FLOOR } from './floors';
import { abilities, isCurse, itemIds, items, type Ability, type Item } from './gear';
import { MODIFIER_BY_ID, type ModifierId } from './modifiers';
import type { Offer } from './stock';

type Rule = {
  hero?: keyof typeof paths;
  evolution?: Evolution;
  mode?: 'tower' | 'endless';
  unlock?: string;
};

// Ordinary gear is shared. A restriction applies to new acquisitions, never
// to equipping something already learned. Only the local playtest draft can
// explicitly add gear outside this pool.
export const gearRules: Partial<Record<Offer['id'], Rule>> = {};

function allowed(run: RunState, id: Offer['id']) {
  const rule = gearRules[id];
  if (!rule) return true;
  const hero = heroName(run);
  return (!rule.hero || rule.hero === hero) &&
    (!rule.evolution || (rule.evolution === run.evolution && paths[hero].some(path => path === rule.evolution))) &&
    (!rule.mode || rule.mode === (run.floor > MAX_FLOOR ? 'endless' : 'tower')) &&
    (!rule.unlock || run.flags.includes(rule.unlock));
}

export function rewardItems(run: RunState, tier?: number) {
  return itemIds.filter(id => !isCurse(id) && (tier === undefined || items[id][3] === tier) && allowed(run, id));
}

export function canAcquire(run: RunState, id: Offer['id'], legacy = false) {
  if (!legacy && !allowed(run, id)) return false;
  if (Object.hasOwn(abilities, id)) return !run.abilities.includes(id as Ability);
  if (Object.hasOwn(MODIFIER_BY_ID, id)) return !run.modifiers.includes(id as ModifierId);
  return Object.hasOwn(items, id) && !(isCurse(id) && run.items[id as Item]) &&
    (id !== 'broken' || rewardItems(run, 4).length >= 2);
}

export function knownOffer(card: Offer, reward: boolean) {
  if (typeof card.id !== 'string') return false;
  if (!Number.isSafeInteger(card.cost) || (reward ? card.cost !== 0 : card.cost <= 0)) return false;
  const tier = card.kind === 'item' ? items[card.id]?.[3]
    : card.kind === 'ability' ? abilities[card.id]?.[4]
    : card.kind === 'mod' ? MODIFIER_BY_ID[card.id]?.tier : undefined;
  return !!tier && tier === card.tier && (!reward || tier > 1);
}

export function validOffer(run: RunState, card: Offer, reward = false) {
  return knownOffer(card, reward) && canAcquire(run, card.id, card.legacy === true);
}
