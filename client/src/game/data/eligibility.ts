import { heroName, type RunState } from '../run';
import { paths, type Evolution } from '../evolutions';
import { MAX_FLOOR } from './floors';
import { abilities, isCurse, itemIds, items, type Ability, type Item } from './gear';
import { MODIFIER_BY_ID, type ModifierId } from './modifiers';
import type { Offer } from './stock';
import { signatures } from './signatures';

type Rule = {
  hero?: keyof typeof paths;
  evolution?: Evolution;
  mode?: 'tower' | 'endless';
  unlock?: string;
};

// Ordinary gear is shared. A restriction applies to new acquisitions, never
// to equipping something already learned. Only the local playtest draft can
// explicitly add gear outside this pool.
export const gearRules: Partial<Record<Offer['id'], Rule>> = { ...signatures } as Partial<Record<Offer['id'], Rule>>;

// Fixed procs and permanent summons do not improve with a second copy.
const limits: Partial<Record<Item, number>> = {
  mechanicalArmy: 1, draculasHeart: 1, doubleorNothing: 1, fieldHospital: 1,
  boneDragon: 1, alphaWolf: 1, philosopherStone: 1, timeLoop: 1,
  membershipCard: 5, assemblyLine: 12,
};
export const itemLimit = (id: Item) => isCurse(id) ? 1 : limits[id] ?? Infinity;
export const atLimit = (run: RunState, id: Item) => (run.items[id] ?? 0) >= itemLimit(id);

function allowed(run: RunState, id: Offer['id']) {
  if (heroName(run) === 'Golem' && ['herbs', 'kit', 'bandage', 'ironRoot'].includes(id)) return false;
  const challenge=run.rules?.rule;
  if((challenge==='fragile'||challenge==='famine')&&
    ['herbs','kit','bandage','ironRoot','heal','leech','lunch','parasite','vial','batFang','fork','vampire','rations','aid'].includes(id))
    return false;
  if(challenge==='fragile' && ['vitality','reserve','tree','heart','titan','serum','secondHeart',
    'deadMansSwitch','emergencyBubble','thornedCrown','secondWind','starvingHeart','flashFreeze','blood','adrenaline'].includes(id))
    return false;
  const rule = gearRules[id];
  if (!rule) return true;
  const hero = heroName(run);
  return (!rule.hero || rule.hero === hero) &&
    (!rule.evolution || (rule.evolution === run.evolution && paths[hero].some(path => path === rule.evolution))) &&
    (!rule.mode || rule.mode === (run.floor > MAX_FLOOR ? 'endless' : 'tower')) &&
    (!rule.unlock || run.flags.includes(rule.unlock));
}

export function rewardItems(run: RunState, tier?: number) {
  return itemIds.filter(id => !isCurse(id) && !atLimit(run, id) && (tier === undefined || items[id][3] === tier) && allowed(run, id));
}

export function canAcquire(run: RunState, id: Offer['id'], legacy = false) {
  if (!legacy && !allowed(run, id)) return false;
  if (Object.hasOwn(abilities, id)) return !run.abilities.includes(id as Ability);
  if (Object.hasOwn(MODIFIER_BY_ID, id)) return !run.modifiers.includes(id as ModifierId);
  return Object.hasOwn(items, id) && !atLimit(run, id as Item) &&
    (id !== 'broken' || rewardItems(run, 4).length >= 2);
}

export function knownOffer(card: Offer, reward: boolean) {
  if (typeof card.id !== 'string') return false;
  if (card.id === 'broken' && card.grantRolls !== undefined && (!Array.isArray(card.grantRolls) ||
      card.grantRolls.length !== 2 || !card.grantRolls.every(n => Number.isFinite(n) && n >= 0 && n < 1))) return false;
  if (!Number.isSafeInteger(card.cost) || (reward ? card.cost !== 0 : card.cost <= 0)) return false;
  const tier = card.kind === 'item' ? items[card.id]?.[3]
    : card.kind === 'ability' ? abilities[card.id]?.[4]
    : card.kind === 'mod' ? MODIFIER_BY_ID[card.id]?.tier : undefined;
  return !!tier && tier === card.tier && (!reward || tier > 1);
}

export function validOffer(run: RunState, card: Offer, reward = false) {
  return knownOffer(card, reward) && canAcquire(run, card.id, card.legacy === true);
}
