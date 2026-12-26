import type { Ability, Inventory, Item } from './data/gear';
import { MAX_MODIFIERS, START_GOLD, START_HP } from './data/floors';
import { MODIFIER_BY_ID, type ModifierId } from './data/modifiers';

export type RunState = {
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
  vampire: boolean;
  nova: boolean;
  blackhole: boolean;
};

let run = createRun();

export function createRun(): RunState {
  return {
    items: {},
    abilities: [],
    equipped: [null, null],
    gold: START_GOLD,
    hp: START_HP,
    maxHp: START_HP,
    floor: 0,
    modifiers: [],
  };
}

export function getRun(): RunState {
  return run;
}

export function resetRun(): RunState {
  run = createRun();
  return run;
}

export function countMod(id: ModifierId): number {
  return run.modifiers.filter((mod) => mod === id).length;
}

export function hasMod(id: ModifierId): boolean {
  return run.modifiers.includes(id);
}

export function stacks(id: Item): number {
  return run.items[id] ?? 0;
}

export function godBoots(): boolean {
  return !!(stacks('boots') && stacks('newboots') && stacks('ultraboots'));
}

export function gunStats(): GunStats {
  const damageStacks = countMod('damage');
  const hasteStacks = countMod('haste');
  const barrelStacks = countMod('barrel');

  return {
    damage:
      10 +
      stacks('gloves') * 2 +
      damageStacks * 4 +
      (hasMod('heavier') ? 8 : 0) +
      (hasMod('heaviest') ? 12 : 0),
    fireDelay: Math.max(75, 280 / (1 + hasteStacks * 0.18 + stacks('spring') * 0.08)),
    bulletSpeed: 180 + stacks('powder') * 20 + barrelStacks * 40,
    moveSpeed:
      78 + stacks('boots') * 18 + stacks('newboots') * 22 + stacks('ultraboots') * 26 + (godBoots() ? 30 : 0),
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
    vampire: hasMod('vampire'),
    nova: hasMod('nova'),
    blackhole: hasMod('blackhole'),
  };
}

export function refreshMaxHp(): void {
  const next = START_HP + stacks('vitality') * 20;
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

export function buyModifier(id: ModifierId, replaceIndex?: number): boolean {
  const mod = MODIFIER_BY_ID[id];
  if (run.gold < mod.cost) {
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
  run.gold -= mod.cost;
  refreshMaxHp();
  return true;
}
