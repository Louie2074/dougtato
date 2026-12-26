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
  kills: number;
  damage: number;
  time: number;
  testing: boolean;
  locks: (Offer | null)[];
  items: Inventory;
  abilities: Ability[];
  equipped: (Ability | null)[];
  gold: number;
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
    kills: 0,
    damage: 0,
    time: 0,
    testing: false,
    locks: [null, null, null, null],
    items: {},
    abilities: [],
    equipped: [null, null],
    gold: START_GOLD,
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

export function hasMod(id: ModifierId): boolean {
  return run.modifiers.includes(id);
}

export function stacks(id: Item): number {
  return run.items[id] ?? 0;
}

export function gunStats(): GunStats {
  return {
    damage: heroes[run.hero].damage + stacks('gloves') * 2 + stacks('rounds') * 5 + stacks('core') * 10,
    fireDelay: Math.max(75, 280 / (1 + stacks('spring') * 0.08 + stacks('trigger') * 0.18)),
    bulletSpeed: 180 + stacks('powder') * 20,
    moveSpeed:
      heroes[run.hero].speed + stacks('boots') * 18 + stacks('newboots') * 22 + stacks('ultraboots') * 26,
    rear: hasMod('rear'),
    wide: hasMod('wide'),
    burst: hasMod('burst'),
    armor: stacks('plating') * 2,
    bounce: hasMod('bounce'),
    explode: hasMod('explode'),
    poison: hasMod('poison'),
    pierce: hasMod('pierce') ? 2 : 1,
    split: hasMod('split'),
    knockback: hasMod('knockback'),
    freeze: hasMod('freeze'),
    homing: hasMod('homing'),
    chain: hasMod('chain'),
    blackhole: hasMod('blackhole'),
  };
}

export function maxHealth(extra = 0, glass = 0) {
  return Math.max(
    1,
    Math.round(
      (heroes[run.hero].hp + extra + stacks('vitality') * 20 + stacks('reserve') * 65) *
        0.6 ** (stacks('glass') + glass),
    ),
  );
}
export function damageFactor() {
  return 1 + stacks('glass') + stacks('blood') * (1 - run.hp / run.maxHp);
}
export function refreshMaxHp(): void {
  const next = maxHealth();
  const gained = next - run.maxHp;
  run.maxHp = next;
  if (gained > 0) {
    run.hp = Math.min(run.maxHp, run.hp + gained);
  } else {
    run.hp = Math.min(run.hp, run.maxHp);
  }
}

export function spendGold(amount: number): boolean {
  if (run.gold < amount) {
    return false;
  }
  run.gold -= amount;
  return true;
}

export function healPlayer(amount: number): void {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

export function buyModifier(id: ModifierId, replaceIndex?: number, free = false): boolean {
  const mod = MODIFIER_BY_ID[id];
  if (!free && run.gold < mod.cost) {
    return false;
  }
  if (run.modifiers.includes(id)) {
    return false;
  }
  if (run.modifiers.length >= MAX_MODIFIERS) {
    if (replaceIndex === undefined || replaceIndex < 0 || replaceIndex >= run.modifiers.length) {
      return false;
    }
    run.modifiers[replaceIndex] = id;
  } else {
    run.modifiers.push(id);
  }
  if (!free) run.gold -= mod.cost;
  refreshMaxHp();
  return true;
}
