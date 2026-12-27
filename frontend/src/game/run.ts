import type { Ability, Inventory, Item } from './data/gear';
import { MAX_MODIFIERS, START_GOLD, START_HP } from './data/floors';
import { MODIFIER_BY_ID, type ModifierId } from './data/modifiers';

import type { Offer } from './data/stock';
export const heroes = [
  { name: 'Doug', desc: 'Balanced', hp: START_HP, speed: 78, damage: 10, tint: 0xffffff },
  { name: 'Scout', desc: 'Fast / fragile', hp: 75, speed: 106, damage: 10, tint: 0x79ffdb },
  { name: 'Tank', desc: 'Heavy / slow', hp: 140, speed: 58, damage: 11, tint: 0xff9365 },
];
export type RunState = {
  hero: number;
  healing: number;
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
  maxHp: number;
  floor: number;
  modifiers: ModifierId[];
};

export type GunStats = {
  damage: number;
  fireDelay: number;
  bulletSpeed: number;
  moveSpeed: number;
  armor: number;
  bounce: boolean;
  explode: boolean;
  poison: boolean;
  pierce: number;
  split: boolean;
  knockback: boolean;
  freeze: boolean;
  homing: boolean;
  chain: boolean;
  rear: boolean;
  wide: boolean;
  burst: boolean;
  blackhole: boolean;
};

let run = createRun();

export function createRun(hero = 0): RunState {
  return {
    hero,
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
    hp: heroes[hero].hp,
    maxHp: heroes[hero].hp,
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

export function hasMod(id: ModifierId, state: RunState = run): boolean {
  return state.modifiers.includes(id);
}

export function stacks(id: Item, state: RunState = run): number {
  return state.items[id] ?? 0;
}

export function gunStats(state: RunState = run): GunStats {
  const rate = 1 + stacks('spring', state) * 0.08 + stacks('trigger', state) * 0.18 +
    stacks('drink', state) * 0.04 + stacks('overclock', state) * 0.5 +
    (state.hp < state.maxHp / 2 ? stacks('adrenaline', state) * 0.15 : 0);
  return {
    damage: heroes[state.hero].damage + stacks('gloves', state) * 2 + stacks('rounds', state) * 5 + stacks('core', state) * 10 +
      stacks('titan', state) * Math.floor(state.maxHp / 20),
    fireDelay: Math.max(75, 280 / rate),
    bulletSpeed: 180 + stacks('powder', state) * 20,
    moveSpeed:
      heroes[state.hero].speed + stacks('drink', state) * 6 + stacks('boots', state) * 18 + stacks('newboots', state) * 22 + stacks('ultraboots', state) * 26,
    rear: hasMod('rear', state),
    wide: hasMod('wide', state),
    burst: hasMod('burst', state),
    armor: stacks('plating', state) * 2 + stacks('vest', state),
    bounce: hasMod('bounce', state),
    explode: hasMod('explode', state),
    poison: hasMod('poison', state),
    pierce: hasMod('pierce', state) ? 2 : 1,
    split: hasMod('split', state),
    knockback: hasMod('knockback', state),
    freeze: hasMod('freeze', state),
    homing: hasMod('homing', state),
    chain: hasMod('chain', state),
    blackhole: hasMod('blackhole', state),
  };
}

export function maxHealth(extra = 0, glass = 0, state: RunState = run) {
  return Math.max(
    1,
    Math.round(
      (heroes[state.hero].hp + extra + stacks('vitality', state) * 20 + stacks('reserve', state) * 65 +
        stacks('vest', state) * 25 + stacks('heart', state) * 100 - stacks('skull', state) * 10) *
        0.6 ** (stacks('glass', state) + glass),
    ),
  );
}
export function damageFactor(state: RunState = run) {
  return 1 + stacks('skull', state) * 0.3 + stacks('crown', state) * Math.min(50, Math.floor(state.gold / 10)) / 100 +
    stacks('glass', state) + stacks('blood', state) * (1 - state.hp / state.maxHp);
}
export function refreshMaxHp(state: RunState = run): void {
  const next = maxHealth(0, 0, state);
  const gained = next - state.maxHp;
  state.maxHp = next;
  if (gained > 0) {
    state.hp = Math.min(state.maxHp, state.hp + gained);
  } else {
    state.hp = Math.min(state.hp, state.maxHp);
  }
}

export function spendGold(amount: number, state: RunState = run): boolean {
  if (state.gold < amount) {
    return false;
  }
  state.gold -= amount;
  return true;
}

export function healPlayer(amount: number, state: RunState = run): void {
  if (amount <= 0 || state.hp >= state.maxHp) return;
  const total = state.healCredit + amount * (1 + stacks('aid', state) * 0.15);
  state.healCredit = total % 1;
  const restored = Math.min(state.maxHp - state.hp, Math.floor(total));
  state.hp += restored;
  state.healing += restored;
}

export function buyModifier(id: ModifierId, replaceIndex?: number, cost = MODIFIER_BY_ID[id].cost, state: RunState = run): boolean {
  if (state.gold < cost) {
    return false;
  }
  if (state.modifiers.includes(id)) {
    return false;
  }
  if (state.modifiers.length >= MAX_MODIFIERS) {
    if (replaceIndex === undefined || replaceIndex < 0 || replaceIndex >= state.modifiers.length) {
      return false;
    }
    state.modifiers[replaceIndex] = id;
  } else {
    state.modifiers.push(id);
  }
  state.gold -= cost;
  refreshMaxHp(state);
  return true;
}
