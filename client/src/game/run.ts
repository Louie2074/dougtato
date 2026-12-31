import { abilities, items, type Ability, type Inventory, type Item } from './data/gear';
import { MAX_MODIFIERS, START_GOLD, START_HP } from './data/floors';
import { attachmentFull, isAttachment, MODIFIER_BY_ID, type ModifierId } from './data/modifiers';

import type { Offer } from './data/stock';
import { canAcquire } from './data/eligibility';
export const heroes = [
  { name: 'Doug', desc: 'Knight / +10% ability recharge', hp: START_HP, speed: 78, damage: 10 },
  { name: 'Scout', desc: 'Fast / +8% crit chance / 75 HP', hp: 75, speed: 106, damage: 10 },
  { name: 'Tank', desc: '+2 armor / slow', hp: 130, speed: 58, damage: 10 },
  { name: 'Engineer', desc: '7 slots / -20% damage', hp: 100, speed: 78, damage: 10 },
  { name: 'Vampire', desc: '1.5% lifesteal / 3 HP/s cap', hp: 100, speed: 78, damage: 10 },
  { name: 'Merchant', desc: '20% off shop / -25 HP', hp: 75, speed: 78, damage: 10 },
  { name: 'Gunslinger', desc: '+35% fire rate / -20% damage', hp: 100, speed: 78, damage: 10 },
  { name: 'Demolitionist', desc: '+50% blast size / slow', hp: 100, speed: 63, damage: 10 },
  { name: 'Gambler', desc: 'Better rolls / random stats', hp: 100, speed: 78, damage: 10 },
] as const;

export const heroName = (run: RunState) => heroes[run.hero].name;
export const heroTexture = (hero: number) => heroes[hero].name;
export const modLimit = (run: RunState) =>
  MAX_MODIFIERS + Number(heroName(run) === 'Engineer') - Number(!!run.items.broken);
export const shopPrice = (run: RunState, cost: number) =>
  Math.round(cost * (heroName(run) === 'Merchant' ? 0.8 : 1));
export const canBuy = (run: RunState, cost: number) =>
  run.gold >= cost;

export type RunState = {
  altar?:number; tempered?:ModifierId[];
  runId: string;
  armorCredit?: number;
  xp?: number;
  level?: number;
  bonuses?: Partial<Record<'hp'|'damage'|'rate'|'speed'|'crit'|'armor'|'luck'|'regen'|'drain'|'reach'|'xp'|'gold', number>>;
  choices?: { stat: keyof NonNullable<RunState['bonuses']>; tier: number; amount: number }[];
  bosses: number;
  taken: number;
  earned: number;
  spent: number;
  cause: string;
  recentHits?: { at: number; amount: number; source: string }[];
  deathRecap?: { at: number; amount: number; source: string }[];
  purchases: Record<string, number>;
  casts: Record<string, number>;
  encounters: Record<string, number>;
  defeats: Record<string, number>;
  maxHit: number;
  evolution?: import('./evolutions').Evolution;
  shield?: number;
  flags: string[];
  roomsSeen?: number[];
  hexes?: { k:number; start:number; end:number; mod?: ModifierId }[];
  pacts?: number[];
  clock?: number[];
  freeRolls?: number;
  hero: number;
  base: { hp: number; speed: number; damage: number };
  healing: number;
  damageSources?:Record<string,number>;
  healingSources?:Record<string,number>;
  revives: number;
  kills: number;
  damage: number;
  time: number;
  testing: boolean;
  locks: (Offer | null)[];
  items: Inventory;
  abilities: Ability[];
  equipped: (Ability | null)[];
  gold: number;
  idolCredit: number;
  healCredit: number;
  hp: number;
  autoReturnUsed?: boolean;
  maxHp: number;
  floor: number;
  modifiers: ModifierId[];
};

let run = createRun();

export function createRun(hero = 0): RunState {
  const { name, hp, speed, damage } = heroes[hero];
  const roll = (spread: number) => Math.floor(Math.random() * (2 * spread + 1)) - spread;
  const base = name === 'Gambler'
    ? { hp: hp + roll(25), speed: speed + roll(15), damage: damage + roll(3) }
    : { hp, speed, damage };
  return {
    hero, base,
    xp: 0, level: 1, bonuses: {}, runId: globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random(),
    bosses: 0, taken: 0, earned: 0, spent: 0, cause: '', maxHit: 0,
    purchases: {}, casts: {}, encounters: {}, defeats: {}, flags: [],
    healing: 0, revives: 0,
    kills: 0,
    damage: 0,
    time: 0,
    testing: false,
    locks: [null, null, null, null],
    items: {},
    abilities: [],
    equipped: [null, null],
    gold: START_GOLD, idolCredit: 0, healCredit: 0,
    hp: base.hp,
    maxHp: base.hp,
    floor: 0,
    modifiers: [],
  };
}

export function getRun(): RunState {
  return run;
}

export function resetRun(hero = 0): RunState {
  run = createRun(hero);
  return run;
}

export const hex = (r:RunState,k:number) => r.hexes?.find(h=>h.k===k && r.floor>=h.start && r.floor<=h.end);
export const pact = (r:RunState,k:number) => r.pacts?.filter(n=>n===k).length ?? 0;
export const bulletPower = (r:RunState) => 0.75 ** pact(r,23) * 0.85 ** pact(r,25);
export function hasMod(id: ModifierId, state: RunState = run): boolean {
  return state.modifiers.includes(id) && hex(state,11)?.mod!==id;
}

export function stacks(id: Item, state: RunState = run): number {
  return state.items[id] ?? 0;
}

export function luck(r: RunState) {
  const i = r.items;
  return Math.max(0,Math.min(100, (r.bonuses?.luck ?? 0) + (heroName(r) === 'Gambler' ? 10 : 0) +
    Math.min(30, 5 * (i.dice ?? 0)) + 3*(i.coin ?? 0) + (i.carrot ?? 0) + 7*(i.foot ?? 0) +
    5*(i.charmLuck ?? 0) + 15*(i.orbLuck ?? 0) + 10*(i.fortune ?? 0) + 25*(i.royal ?? 0) + 12*(i.brokenCompass ?? 0)));
}

function armorPoints(state: RunState) {
  return 8 * pact(state,20) - 5 * pact(state,19) + Math.min(5, state.bonuses?.armor ?? 0) + (heroName(state) === 'Tank' ? 2 : 0) +
    stacks('plating', state) * 2 + stacks('vest', state) + stacks('leadBoots', state) * 3;
}

export const reach = (r: RunState) => 100 + (r.bonuses?.reach ?? 0) + 20*(r.items.magnet ?? 0) + 50*(r.items.horse ?? 0) +
  (r.items.lodestone ? r.items.lodestone * Math.min(90, 15 * Math.max(0, armorPoints(r))) : 0);

export const secondWind = (state: RunState) => state.hp < state.maxHp * .3 ? stacks('secondWind', state) : 0;
export const criticalMultiplier = (state: RunState) => (state.evolution === 'Deadeye' ? 3 : 2) + .75 * stacks('tunnelVision', state);
export const incomingDamageFactor = (state: RunState) => 1 + .15 * stacks('unstableReactor', state);

export function badgeDamagePercent(state: RunState) {
  if (!state.items.collectorsBadge) return 0;
  let count = 0;
  for (const key in state.items) {
    const id = key as Item;
    if (state.items[id] && items[id]?.[3] === 1 && ++count === 15) break;
  }
  return count * state.items.collectorsBadge;
}

export function gunStats(state: RunState = run) {
  const hero = heroName(state);
  // Armor can extend pickup range, which feeds speed, which feeds fire rate.
  const sail = state.items.windSail ? state.items.windSail * Math.min(30, Math.floor(reach(state) / 10)) : 0;
  const moveSpeed = 0.88 ** pact(state,20) * (state.base.speed + sail + 12 * secondWind(state) + stacks('hollowBones', state) * 22 +
    stacks('drink', state) * 6 + stacks('boots', state) * 18 + stacks('newboots', state) * 22 + stacks('ultraboots', state) * 26) *
    (1 + ((state.bonuses?.speed ?? 0) + 3 * stacks('socks', state)) / 100) * (state.items.shackles ? 0.75 : 1) *
    Math.max(.4, .9 ** stacks('leadBoots', state));
  const charge = state.items.tuningFork ? state.items.tuningFork * Math.min(6, state.modifiers.filter(id => hasMod(id,state)).length) * 5 : 0;
  const crit = state.items.starChart ? state.items.starChart * Math.min(20, Math.floor(luck(state) / 5) * 2) : 0;
  const rate = 1 + stacks('flywheel', state) * Math.min(12, Math.floor(moveSpeed / 15)) / 100 + (state.evolution==="Overclocker"?0.3:0) + (state.bonuses?.rate ?? 0) / 100 + (hero === 'Gunslinger' ? 0.35 : 0) + stacks('spring', state) * 0.08 + stacks('trigger', state) * 0.18 +
    stacks('drink', state) * 0.04 + stacks('overclock', state) * 0.5 +
    (state.hp < state.maxHp / 2 ? stacks('adrenaline', state) * 0.15 : 0);
  return {
    damage: (state.base.damage + stacks('gloves', state) * 2 + (stacks('rounds', state) + stacks('heavyTrigger', state)) * 5 + stacks('core', state) * 10 +
      stacks('titan', state) * Math.floor(state.maxHp / 20)) * (hasMod('lead', state) ? 1.2 : 1),
    fireDelay: Math.max(75, 280 / rate / Math.max(.4, .88 ** stacks('heavyTrigger', state)) / (state.items.magazine ? 2 : 1)),
    bulletSpeed: (state.evolution==="Overclocker"?1.2:1) * (180 + stacks('powder', state) * 20) * (hasMod('lead', state) ? 0.85 : 1),
    moveSpeed,
    rear: hasMod('rear', state),
    wide: hasMod('wide', state),
    burst: hasMod('burst', state),
    critPercent: Math.min(100, crit + (hero === 'Scout' ? 18 : 10) + stacks('clover', state) * 3 + (state.bonuses?.crit ?? 0)),
    rechargePercent: (state.evolution==="Battlemage"?1/0.7:1) * (charge + (hero === 'Doug' ? 110 : 100) + stacks('clock', state) * 10 + stacks('reactor', state) * 15) / 0.75 ** pact(state,25),
    armor: armorPoints(state),
    bounce: hasMod('bounce', state),
    explode: hasMod('explode', state),
    poison: hasMod('poison', state),
    pierce: hasMod('pierce', state) ? 2 : 1,
    split: hasMod('split', state),
    knockback: hasMod('knockback', state),
    freeze: hasMod('freeze', state),
    chain: hasMod('chain', state),
    blackhole: hasMod('blackhole', state),
  };
}

function maxHealth(state: RunState) {
  return Math.max(
    1,
    Math.round(
      (state.base.hp + (state.bonuses?.hp ?? 0) + 5 * stacks('carrot', state) + 15 * stacks('secondHeart', state) + 40 * stacks('tree', state) - 15 * stacks('forbidden', state) + stacks('vitality', state) * 20 + stacks('reserve', state) * 65 +
        stacks('vest', state) * 25 + stacks('heart', state) * 100 - (stacks('skull', state) + stacks('hollowBones', state)) * 10) *
        (state.altar ?? 1) * 0.6 ** stacks('glass', state),
    ),
  );
}
export function damageFactor(state: RunState = run) {
  const penalty = heroName(state) === 'Engineer' || heroName(state) === 'Gunslinger' ? 0.8 : 1;
  const bonus = state.evolution==='Speedster' ? gunStats(state).moveSpeed/400 :
    state.evolution==='Machinist' ? state.modifiers.filter(id=>isAttachment(id)&&hasMod(id,state)).length*.08 : 0;
  const extra = badgeDamagePercent(state) + stacks('unstableReactor', state) * 28 +
    (state.hp < state.maxHp / 2 ? stacks('starvingHeart', state) * 45 : 0);
  return (1+bonus) * penalty * (1 + (extra + (state.bonuses?.damage ?? 0) + 3 * stacks('whet', state) + (state.level ?? 1) * stacks('evolution', state)) / 100) * (1 + 0.1 * (state.tempered?.filter(id => hasMod(id,state)).length ?? 0)) * (state.items.devil ? 1.65 : 1) * (1 + stacks('skull', state) * 0.3 + stacks('crown', state) * Math.min(50, Math.floor(state.gold / 10)) / 100 +
    stacks('glass', state) + stacks('blood', state) * (1 - state.hp / state.maxHp));
}
export function refreshMaxHp(state: RunState = run): void {
  const next = maxHealth(state);
  state.hp = Math.min(next, state.hp + Math.max(0, next - state.maxHp));
  state.maxHp = next;
}

export function spendGold(amount: number, state: RunState = run): boolean {
  if (!Number.isSafeInteger(amount) || amount < 0 || state.gold < amount) {
    return false;
  }
  state.gold -= amount;
  state.spent += amount;
  return true;
}

// Each kit adds 75% of the previous kit's bonus, approaching +60%.
export const healingFactor = (state: RunState) => (1 + .6 * (1 - .75 ** stacks('aid', state))) * Math.max(.2, .8 ** stacks('starvingHeart', state));

export function healPlayer(amount: number, state: RunState = run, source='Shop'): number {
  if (amount <= 0) return 0;
  const scaled = (hex(state,10) ? .5 : 1) * amount * healingFactor(state);
  const total = state.healCredit + (source === 'Boss clear' ? Math.max(amount, scaled) : scaled);
  if (state.hp >= state.maxHp && state.evolution !== 'Blood Lord') return Math.floor(total);
  const shieldBefore = state.shield ?? 0;
  state.healCredit = total % 1;
  const restored = Math.min(state.maxHp - state.hp, Math.floor(total));
  if (state.evolution === 'Blood Lord') {
    state.shield = Math.max(shieldBefore, Math.min(Math.floor(state.maxHp * .2), shieldBefore + Math.floor(total) - restored));
  }
  state.hp += restored;
  state.healing += restored;
  if(restored>0){
    const sources=state.healingSources??={};
    sources[source]=(sources[source]??0)+restored;
  }
  return Math.max(0, Math.floor(total) - restored - Math.max(0, (state.shield ?? 0) - shieldBefore));
}

export function equipAbility(run: RunState, id: Ability, slot: number) {
  if (typeof id !== 'string' || !Object.hasOwn(abilities, id) || !run.abilities.includes(id) || (slot !== 0 && slot !== 1)) return false;
  const active = run.equipped[slot] === id;
  const previous = run.equipped.indexOf(id);
  if (previous >= 0) run.equipped[previous] = null;
  run.equipped[slot] = active ? null : id;
  return true;
}

export function buyModifier(id: ModifierId, replaceIndex?: number, cost = MODIFIER_BY_ID[id]?.cost, state: RunState = run, legacy = false): boolean {
  if (!Object.hasOwn(MODIFIER_BY_ID, id) || !canAcquire(state, id, legacy) ||
      !Number.isSafeInteger(cost) || cost < 0 || !canBuy(state, cost)) return false;
  const capped = attachmentFull(state.modifiers, id);
  if (state.modifiers.length >= modLimit(state) || capped) {
    if (replaceIndex === undefined || !Number.isInteger(replaceIndex) || replaceIndex < 0 ||
        replaceIndex >= state.modifiers.length || (capped && !isAttachment(state.modifiers[replaceIndex]))) {
      return false;
    }
    state.modifiers[replaceIndex] = id;
  } else {
    state.modifiers.push(id);
  }
  spendGold(cost, state);
  refreshMaxHp(state);
  return true;
}

export const lifestealPercent = (state: RunState) =>
  (state.bonuses?.drain ?? 0) + 0.25 * stacks('parasite', state) + 0.75 * stacks('vial', state) + 1.5 * stacks('batFang', state) + (heroName(state) === 'Vampire' ? 1.5 : 0) + 10 * (1 - 0.85 ** stacks('vampire', state));

export const abilitySeconds = (id: Ability, state: RunState) =>
  abilities[id][2] * 100 / gunStats(state).rechargePercent;

export const abilityPower = (state: RunState) => (state.evolution==='Battlemage'?20:0) + 8 * stacks('battery', state) + 12 * stacks('reactor', state) +
  4 * Math.min(5, state.abilities.length) * stacks('spellInk', state);
export const pulseRadius = (state: RunState) => heroName(state) === 'Demolitionist' ? 120 : 80;
export const pulseDamage = (state: RunState) => 45 + abilityPower(state);
export const dashTickDamage = (state: RunState) => 6 + abilityPower(state) / 4;
