import {ruleId,type Rules} from './modes';
import { random, startRoute, type Route, type Biome } from './route';
import { meleeWeapon, weaponOf } from './data/weapons';
import { pathArmor, pathDamage, pathHealing, pathRecharge } from './evolutions';
import { pathBonuses } from './data/signatures';
import { abilities, items, type Ability, type Inventory, type Item } from './data/gear';
import { MAX_MODIFIERS, START_GOLD, START_HP } from './data/floors';
import { newHeroes } from './data/heroes';
import { slotConflict, isAttachment, MODIFIER_BY_ID, type ModifierId } from './data/modifiers';

import type { Offer } from './data/stock';
import { canAcquire } from './data/eligibility';
export const heroes = [
  { name: 'Doug', desc: 'Knight / +10% ability recharge', hp: START_HP, speed: 78, damage: 10 },
  { name: 'Scout', desc: 'Momentum / +8% crit / 75 HP', hp: 75, speed: 106, damage: 10 },
  { name: 'Tank', desc: '+2 armor / thorns / slow', hp: 130, speed: 58, damage: 10 },
  { name: 'Engineer', desc: 'Drone / 7 slots / -20% damage', hp: 100, speed: 78, damage: 10 },
  { name: 'Vampire', desc: '1.5% lifesteal (3 HP/s) / blood haste', hp: 100, speed: 78, damage: 10 },
  { name: 'Merchant', desc: '20% off / reserve / -25 HP', hp: 75, speed: 78, damage: 10 },
  { name: 'Gunslinger', desc: 'Hit streak / +35% fire rate / -20% dmg', hp: 100, speed: 78, damage: 10 },
  { name: 'Demolitionist', desc: '+50% blast size / fires / slow', hp: 100, speed: 63, damage: 10 },
  { name: 'Gambler', desc: '+10 Luck / shifting perks', hp: 100, speed: 78, damage: 10 },
  ...newHeroes,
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
  rules?:Rules;
  dailyProgress?:number;
  salvage?: number;
  signatureSeen?: "hero" | "evolution";
  weapon?: import('./data/weapons').WeaponId;
  altar?:number; tempered?:ModifierId[];
  runId: string;
  waveSeed?:string;
  route?: Route;
  practiceBiome?: Biome;
  practiceEnemy?:import('./data/enemies').EnemyId;
  practiceBossHp?:number;
  practiceWave?:import('./waves').WaveId|'normal';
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

function startingStats(hero: number, draw: () => number) {
  const { name, hp, speed, damage } = heroes[hero];
  const roll = (spread: number) => Math.floor(draw() * (2 * spread + 1)) - spread;
  return name === 'Gambler'
    ? { hp: hp + roll(25), speed: speed + roll(15), damage: damage + roll(3) }
    : { hp, speed, damage };
}

export function createRun(hero = 0): RunState {
  const { name } = heroes[hero];
  const base = startingStats(hero, Math.random);
  const runId = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random();
  return {
    hero, base,
    xp: 0, level: 1, bonuses: {}, runId, waveSeed:runId,
    bosses: 0, taken: 0, earned: 0, spent: 0, cause: '', maxHit: 0,
    purchases: {}, casts: {}, encounters: {}, defeats: {}, flags: [],
    healing: 0, revives: 0,
    kills: 0,
    damage: 0,
    time: 0,
    testing: false,
    locks: [null, null, null, null],
    items: name === 'Cursed Knight' ? { devil: 1 } : {},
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

// Only a fresh playable campaign opts in. Drafts, legacy saves and the
// original-route playtest can still use the fixed tower.
export function startCampaign(run: RunState, seed = run.runId, slot = 0,rules?:Rules) {
  if(rules){
    run.rules={...rules};
    if(rules.weapon)run.weapon=rules.weapon;
    if(rules.mode==='daily'){
      run.hero=0;run.items={};run.weapon='rifle';
    }
    if(rules.mode==='daily'||rules.mode==='weekly')seed=ruleId(rules);
  }
  startRoute(run,seed,slot);
  run.base = startingStats(run.hero, () => random(run,'events'));
  run.hp = run.maxHp = run.base.hp;
  if(rules?.mode==='rush')run.gold=460;
  if(rules?.rule==='legendary')run.modifiers=['rail','plasma','mortar','storm','singularity','fractal'];
  if(rules?.rule==='cursed')Object.assign(run.items,{shackles:1,magazine:1});
  if(rules?.rule==='fragile'){run.hp=run.maxHp=1;run.shield=32;}
}

export function resetRun(hero = 0,rules?:Rules): RunState {
  run = createRun(hero);
  startCampaign(run,run.runId,0,rules);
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

const pathGroups = new Map<string, [Item, number][]>();
for (const [id, [type, value]] of Object.entries(pathBonuses)) {
  const group = pathGroups.get(type) ?? [];
  group.push([id as Item, value]);
  pathGroups.set(type, group);
}
export function pathItem(r: RunState, type: (typeof pathBonuses)[keyof typeof pathBonuses][0]) {
  if (!r.evolution) return 0;
  let n = 0;
  for (const [id, v] of pathGroups.get(type) ?? []) n += (r.items[id] ?? 0) * v;
  return n;
}
export const curses = (r: RunState) => Number(!!r.items.devil) + Number(!!r.items.magazine) + Number(!!r.items.shackles) + Number(!!r.items.broken);
export const emptySlots = (r:RunState) => Math.max(0, modLimit(r) - r.modifiers.length);
export const fittings = (r:RunState) => r.modifiers.filter(id=>isAttachment(id) && hasMod(id,r)).length;
export const salvagePower = (r:RunState) => Math.min(12, Math.floor((r.salvage ?? 0)/6));

export function luck(r: RunState) {
  const i = r.items;
  return Math.max(0,Math.min(100, (r.bonuses?.luck ?? 0) + (heroName(r) === 'Gambler' ? 10 : 0) +
    Math.min(30, 5 * (i.dice ?? 0)) + 3*(i.coin ?? 0) + (i.carrot ?? 0) + 7*(i.foot ?? 0) +
    5*(i.charmLuck ?? 0) + 15*(i.orbLuck ?? 0) + 10*(i.fortune ?? 0) + 25*(i.royal ?? 0) + pathItem(r,'luck') + 13*(i.luckyDice ?? 0) + 3*(i.futureSight ?? 0) + 12*(i.brokenCompass ?? 0)));
}

function armorPoints(state: RunState) {
  const s = (id:Item) => stacks(id,state);
  return pathArmor(state) + pathItem(state,'armor') + s('knightsCrest') - s('featherweight') + 3*s('steelPlating')
    + Math.floor(emptySlots(state)/2)*s('quietMind') + s('darkPlate')*curses(state)
    + Math.floor(salvagePower(state)/3)*s('salvagePlate') + Math.floor(state.maxHp/60)*s('marblePlate')
    + (state.hp < state.maxHp/2 ? 4*s('redLeather') : 0) + 8 * pact(state,20) - 5 * pact(state,19) + Math.min(5, state.bonuses?.armor ?? 0) + (heroName(state) === 'Tank' ? 2 : 0) +
    stacks('plating', state) * 2 + stacks('vest', state) + stacks('leadBoots', state) * 3;
}

export const reach = (r: RunState) => 100 + 65*stacks('goldenPockets',r) + 50*stacks('rustyHook',r) + (r.bonuses?.reach ?? 0) + 20*(r.items.magnet ?? 0) + 50*(r.items.horse ?? 0) +
  (r.items.lodestone ? r.items.lodestone * Math.min(90, 15 * Math.max(0, armorPoints(r))) : 0);

export const secondWind = (state: RunState) => state.hp < state.maxHp * .3 ? stacks('secondWind', state) : 0;
export const criticalMultiplier = (state: RunState) => (state.evolution === 'Deadeye' ? 3 : 2) + .75 * stacks('tunnelVision', state) + .5 * stacks('silverBullets',state) + pathItem(state,'critPower')/100;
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
  const w = weaponOf(state), melee = meleeWeapon(state);
  const s = (id: Item) => stacks(id, state);
  const empty = emptySlots(state), curse = curses(state), salvage = salvagePower(state);
  const fury = hero === 'Berserker' ? .45 * (1-state.hp/state.maxHp) : 0;
  const speed = pathItem(state,'speed') + 16*s('featherweight') - 8*s('steelPlating') + 4*s('clockworkLens')
    + 3*empty*s('silkRobe') - 4*s('basalt') + 6*s('oliveBranch');
  // Armor can extend pickup range, which feeds speed, which feeds fire rate.
  const sail = state.items.windSail ? state.items.windSail * Math.min(30, Math.floor(reach(state) / 10)) : 0;
  const moveSpeed = Math.max(22, (state.floor%10 ? 1+.08*s('whiteFlag') : 1) * 0.88 ** pact(state,20) * (state.base.speed + 10*s('snowBoots') + speed + sail + 12 * secondWind(state) + stacks('hollowBones', state) * 22 +
    stacks('drink', state) * 6 + stacks('boots', state) * 18 + stacks('newboots', state) * 22 + stacks('ultraboots', state) * 26) *
    (1 + ((state.bonuses?.speed ?? 0) + 3 * stacks('socks', state)) / 100) * (state.items.shackles ? 0.75 : 1) *
    Math.max(.4, .9 ** stacks('leadBoots', state)));
  const charge = state.items.tuningFork ? state.items.tuningFork * Math.min(6, state.modifiers.filter(id => hasMod(id,state)).length) * 5 : 0;
  const crit = state.items.starChart ? state.items.starChart * Math.min(20, Math.floor(luck(state) / 5) * 2) : 0;
  const gearRate = pathItem(state,'rate') + 10*s('lightweightAmmo') + 4*curse*s('blackCandle')
    + (state.hp < state.maxHp/2 ? 20*s('furyKnot') : 0) + (s('brassRivets') ? 5*fittings(state)*s('brassRivets') : 0);
  const rate = 1 + fury + gearRate/100 + (melee && hasMod('accelerate',state) ? .2 : 0) + stacks('flywheel', state) * Math.min(12, Math.floor(moveSpeed / 15)) / 100 + (state.evolution==="Overclocker"?0.3:0) + (state.bonuses?.rate ?? 0) / 100 + (hero === 'Gunslinger' ? 0.35 : 0) + stacks('spring', state) * 0.08 + stacks('trigger', state) * 0.18 +
    stacks('drink', state) * 0.04 + stacks('overclock', state) * 0.5 +
    (state.hp < state.maxHp / 2 ? stacks('adrenaline', state) * 0.15 : 0);
  return {
    damage: w.damage / 10 * (state.base.damage + pathItem(state,'attack') + (hero==='Golem'?Math.floor(state.maxHp/15):0)
      + Math.floor(state.maxHp/40)*s('denseCore') + (s('heavyAmmunition') ? Math.floor(armorPoints(state)/2)*s('heavyAmmunition') : 0)
      + salvage + Math.floor(salvage/2)*s('gearbox') + 2*curse*s('pactBlade') + empty*s('barePalm') + stacks('gloves', state) * 2 + (stacks('rounds', state) + stacks('heavyTrigger', state)) * 5 + stacks('core', state) * 10 +
      stacks('titan', state) * Math.floor(state.maxHp / 20)) * (hasMod('lead', state) ? 1.2 : 1),
    fireDelay: Math.max(75, melee ? w.windup+w.active*.6 : 75, w.delay / rate / (melee && hasMod('lead',state) ? .85 : 1) / Math.max(.4, .88 ** stacks('heavyTrigger', state)) / (state.items.magazine ? 2 : 1)),
    bulletSpeed: (state.evolution==="Overclocker"?1.2:1) * (1+.1*s('lightweightAmmo')) * (w.speed + 20*s('rangefinder') + stacks('powder', state) * 20) * (hasMod('lead', state) ? 0.85 : 1),
    moveSpeed,
    rear: hasMod('rear', state),
    wide: hasMod('wide', state),
    burst: hasMod('burst', state),
    critPercent: Math.min(100, w.crit + pathItem(state,'crit') + 6*s('coldSteel') + 5*s('futureSight') + crit + (hero === 'Scout' ? 18 : 10) + stacks('clover', state) * 3 + (state.bonuses?.crit ?? 0)),
    rechargePercent: pathRecharge(state)*(state.evolution==="Battlemage"?1/0.7:1) * (pathItem(state,'charge')+ 4*empty*s('prayerBeads') + 10*s('clockworkLens') + (hero==='Chronomancer'?20:0) + charge + (hero === 'Doug' ? 110 : 100) + stacks('clock', state) * 10 + stacks('reactor', state) * 15) / 0.75 ** pact(state,25),
    armor: armorPoints(state),
    bounce: state.weapon==='sawblade' || hasMod('bounce', state),
    explode: hasMod('explode', state),
    poison: hasMod('poison', state),
    pierce: w.pierce + Number(hasMod('pierce', state)),
    split: hasMod('split', state),
    knockback: state.weapon==='crossbow' || hasMod('knockback', state),
    freeze: hasMod('freeze', state),
    chain: state.weapon==='arcRifle' || hasMod('chain', state),
    blackhole: hasMod('blackhole', state),
  };
}

function maxHealth(state: RunState) {
  if(state.rules?.rule==='fragile')return 1;
  return Math.max(
    1,
    Math.round(
      (state.base.hp + pathItem(state,'hp') + 8*stacks('knightsCrest',state) + 22*stacks('fortressCore',state)
        - 6*stacks('luckyDice',state) + 10*stacks('boneRing',state) + 6*stacks('ironJaw',state) + 25*stacks('basalt',state)
        + (state.items.toolBelt ? 5*state.items.toolBelt*fittings(state) : 0) + (state.bonuses?.hp ?? 0) + 5 * stacks('carrot', state) + 15 * stacks('secondHeart', state) + 40 * stacks('tree', state) - 15 * stacks('forbidden', state) + stacks('vitality', state) * 20 + stacks('reserve', state) * 65 +
        stacks('vest', state) * 25 + stacks('heart', state) * 100 - (stacks('skull', state) + stacks('hollowBones', state)) * 10) *
        (state.altar ?? 1) * 0.6 ** stacks('glass', state),
    ),
  );
}
export function damageFactor(state: RunState = run) {
  const penalty = heroName(state) === 'Engineer' || heroName(state) === 'Gunslinger' ? 0.8 : 1;
  const bonus = state.evolution==='Speedster' ? gunStats(state).moveSpeed/400 :
    state.evolution==='Machinist' ? state.modifiers.filter(id=>isAttachment(id)&&hasMod(id,state)).length*.08 : 0;
  const hero=heroName(state), missing=1-state.hp/state.maxHp;
  const extra = (hero==='Monk'?8*emptySlots(state):hero==='Berserker'?45*missing:hero==='Cursed Knight'?15*curses(state):0)
    + (missing<.25?18*stacks('battleStandard',state):0) + (missing>.5?36*stacks('crimsonRing',state):0)
    + (state.items.precisionTools?7*fittings(state)*state.items.precisionTools:0)
    + (state.items.runningShoes?Math.floor(gunStats(state).moveSpeed/10)*state.items.runningShoes:0)
    + Math.min(25,Math.floor(state.spent/75))*stacks('goldPlatedBullets',state)+8*curses(state)*stacks('ashSeal',state)
    + badgeDamagePercent(state) + stacks('unstableReactor', state) * 28 +
    (state.hp < state.maxHp / 2 ? stacks('starvingHeart', state) * 45 : 0);
  return pathDamage(state)*(1+bonus) * penalty * (1 + (extra + (state.bonuses?.damage ?? 0) + 3 * stacks('whet', state) + (state.level ?? 1) * stacks('evolution', state)) / 100) * (1 + 0.1 * (state.tempered?.filter(id => hasMod(id,state)).length ?? 0)) * (state.items.devil ? 1.65 : 1) * (1 + stacks('skull', state) * 0.3 + stacks('crown', state) * Math.min(50, Math.floor(state.gold / 10)) / 100 +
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
export const healingFactor = (state: RunState) => pathHealing(state) * (1 + (heroName(state)==='Medic'?.25:0) + pathItem(state,'heal')/100 +
  .15*stacks('medicalLicense',state) + (state.hp<state.maxHp*.3?.5*stacks('emergencyKit',state):0)) * (1 + .6 * (1 - .75 ** stacks('aid', state))) * Math.max(.2, .8 ** stacks('starvingHeart', state));

export function healPlayer(amount: number, state: RunState = run, source='Shop'): number {
  if (amount <= 0 || (state.rules?.rule==='famine' && source!=='Boss clear')) return 0;
  const scaled = (hex(state,10) ? .5 : 1) * amount * healingFactor(state);
  const total = state.healCredit + (source === 'Boss clear' ? Math.max(amount, scaled) : scaled);
  if (state.hp >= state.maxHp && state.evolution !== 'Blood Lord' && state.evolution !== 'Surgeon') return Math.floor(total);
  const shieldBefore = state.shield ?? 0;
  state.healCredit = total % 1;
  const restored = Math.min(state.maxHp - state.hp, Math.floor(total));
  if (state.evolution === 'Blood Lord' || state.evolution === 'Surgeon') {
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
  const capped = slotConflict(state.modifiers, id, state);
  if (state.modifiers.length >= modLimit(state) || capped) {
    if (replaceIndex === undefined || !Number.isInteger(replaceIndex) || replaceIndex < 0 ||
        replaceIndex >= state.modifiers.length || (capped && isAttachment(state.modifiers[replaceIndex]) !== isAttachment(id))) {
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
  pathItem(state,'drain') + .65*stacks('bloodChalice',state) + (state.bonuses?.drain ?? 0) + 0.25 * stacks('parasite', state) + 0.75 * stacks('vial', state) + 1.5 * stacks('batFang', state) + (heroName(state) === 'Vampire' ? 1.5 : 0) + 10 * (1 - 0.85 ** stacks('vampire', state));

export const abilitySeconds = (id: Ability, state: RunState) =>
  abilities[id][2] * 100 / gunStats(state).rechargePercent;

export const abilityPower = (state: RunState) => pathItem(state,'power') + 6*stacks('catalyst',state) + (state.evolution==='Battlemage'?20:0) + 8 * stacks('battery', state) + 12 * stacks('reactor', state) +
  4 * Math.min(5, state.abilities.length) * stacks('spellInk', state);
export const pulseRadius = (state: RunState) => heroName(state) === 'Demolitionist' ? 120 : 80;
export const pulseDamage = (state: RunState) => 45 + abilityPower(state);
export const dashTickDamage = (state: RunState) => 6 + abilityPower(state) / 4;

/** Reconstruct each shop cycle from the run identifier, including after Continue. */
export function wager(r: RunState) {
  const keys=['speed','might','rapid'] as const;
  const labels=['speed','power','rate'];
  let hash=0;
  for (const c of r.route?.seed ?? r.runId) hash=(hash*31+c.charCodeAt(0))>>>0;
  const i=(hash+Math.floor(r.floor/5))%3, j=(i+1+(hash%2))%3;
  return {up:keys[i], down:keys[j], text:'+'+18+'% '+labels[i]+' / -8% '+labels[j]};
}
