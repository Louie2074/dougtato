import { abilityIds, abilities, items, itemIds, isCurse } from './data/gear';
import { MODIFIER_BY_ID } from './data/modifiers';
import { luck } from './stats';
import { healPlayer, refreshMaxHp, spendGold, type RunState } from './run';

export const rooms = [
  'Blood Altar',
  'Wishing Well',
  'Cursed Chest',
  'Blacksmith',
  'Gambling Den',
  'Forgotten Library',
  'Moonlit Orchard',
  'Observatory',
  'Tax Collector',
  'Mimic Nest',
  'Plague Chamber',
  'Armory Saboteur',
  'Blackout',
  'The Swarm',
  'Unstable Reactor',
  "Dungeon Master's Curse",
  'Shadow Realm',
  'Collapsing Chamber',
  'Blood Pact',
  'Glass Arsenal',
  'Heavy Forge',
  'Golden Idol',
  "Vampire's Tomb",
  'Reckless Engineer',
  'Sacrificial Altar',
  'Forbidden Library',
  'The Alchemist',
  'The Timekeeper',
  'Golden Vault',
  'Mirror Chamber',
  'Shooting Gallery',
  'Treasure Goblin',
  'Lucky Shrine',
  'The Workshop',
  'Fountain of Youth',
  'Lost Adventurer',
  'Royal Treasury',
  'Shooting Star',
];
export const descriptions = [
  'Lose 15% of max HP for the run. Gain one random legendary item.',
  'Spend 35 gold for one random common or rare item.',
  'Survive 20s of cursed foes and elites. One legendary each.',
  'Pick an equipped mod. Pay 45 gold for +10% damage while it stays equipped.',
  'Bet 25 gold. Equal odds of gaining 25 gold or losing 25 gold.',
  'Learn one free ability. Full slots? Equip it later in a shop.',
  'Eat a pear to heal now or plant its seed for more max HP this run.',
  'Read the stars for better rolls this run or sell the star chart.',
  'Hit the thief 5 times in 10s for 12 gold. Miss and lose 15%.',
  'Survive 15s of biting chests. Dodge or blast them.',
  'Healing is halved for two floors or until the next boss.',
  'One random fitted mod fails for two floors or until a boss.',
  'The next floor is dark. Stay inside your circle of light.',
  'Hold out for 15s against a swarm of tiny foes.',
  'Dodge the red blast zones for 12 seconds.',
  '25% more foes for two floors or until the next boss.',
  'Defeat your shadow for 35 gold or survive 15s for 15 gold.',
  'Stay inside the shrinking arena for 15 seconds.',
  'Gain 25% damage. Lose 15% of maximum HP.',
  'Gain 30% fire rate. Lose 5 armor, possibly below zero.',
  'Gain 8 armor. Lose 12% movement speed.',
  'Gain 20% enemy gold. Lose 15 Luck.',
  'Gain 1% lifesteal. Halve health regeneration.',
  'Fire one extra bullet. Each bullet does 25% less damage.',
  'Trade two rare items for one random legendary.',
  'Cut ability cooldowns by 25%. Lose 15% rifle damage.',
  'Trade three items of one rarity for one of the next tier.',
  'Next 3 regular waves last 10s longer. Gain 35% more gold and XP.',
  'Collect the falling coins before time runs out.',
  'Duplicate one of these items for free.',
  'Hit moving targets in 15s. Earn gold for hits and accuracy.',
  'Shoot the fleeing goblin for gold. Each hit pays 2 gold.',
  'Choose extra Luck or three free shop rerolls.',
  'Permanently upgrade one random fitted mod for free.',
  'Restore all HP or increase base health by 12.',
  'Take one piece of abandoned equipment for free.',
  'Claim a free epic item.',
  'Choose a free stat upgrade for this run.',
];

// A separate deterministic draw per exit survives checkpoint reloads.
function roll(seed: string, floor: number) {
  let n = 2166136261;
  for (const c of seed) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n ^= Math.imul(floor, 0x9e3779b9);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const groups = [
  [5, 6, 7, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37],
  [0, 1, 2, 3, 4, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27],
  [8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
];
export const category = (k: number) => groups.findIndex((g) => g.includes(k));
export const trial = (k: number) => [8, 9, 13, 14, 16, 17, 28, 30, 31].includes(k);
export function secretAt(seed: string, floor: number, team: RunState[] = []) {
  if (floor < 1 || floor >= 60 || floor % 10 === 0 || roll(seed, floor) >= 0.18) return -1;
  const history = team[0]?.roomsSeen ?? [];
  const quality = Math.min(75, team.reduce((n, r) => n + luck(r), 0) / Math.max(1, team.length));
  const safe = floor <= 5 || category(history.at(-1) ?? -1) === 2;
  const good = 0.35 + quality / 500;
  const n = roll(seed + '/category', floor) * (safe ? good + 0.4 : 1);
  const group = groups[n < good ? 0 : n < good + 0.4 ? 1 : 2];
  const eligible = group.filter((k) => {
    if (floor % 10 === 9 && [10, 11, 12, 15].includes(k)) return false;
    if (k === 27 && floor >= 57) return false;
    if (!team.length || trial(k)) return true;
    if (k === 11) return team.every((r) => r.modifiers.length);
    if (k === 8) return team.some((r) => r.gold >= 7);
    return team.some((r) => choices(r, k).some(Boolean));
  });
  const fresh = eligible.filter((k) => !history.includes(k));
  const pool = fresh.length ? fresh : eligible;
  return pool[Math.floor(roll(seed + '/room', floor) * pool.length)] ?? -1;
}
export function remember(r: RunState, k: number) {
  const seen = (r.roomsSeen ??= []);
  if (seen.includes(k)) r.roomsSeen = seen.filter((id) => category(id) !== category(k));
  r.roomsSeen!.push(k);
}
type Item = (typeof itemIds)[number];
function sample<T>(r: RunState, pool: T[], count: number) {
  const result: T[] = [];
  while (pool.length && result.length < count)
    result.push(pool.splice(Math.floor(roll(r.runId + '/loot' + result.length, r.floor) * pool.length), 1)[0]);
  return result;
}
function gear(r: RunState, k: number) {
  const owned = itemIds.filter((id) => !isCurse(id) && r.items[id]);
  if (k === 29)
    return sample(
      r,
      owned.filter((id) => items[id][3] < 4),
      3,
    );
  if (k === 24 || k === 26) {
    const count = k === 24 ? 2 : 3;
    for (const tier of k === 24 ? [2] : [1, 2, 3]) {
      const copies = owned
        .filter((id) => items[id][3] === tier)
        .flatMap((id) => Array<Item>(Math.min(count, r.items[id]!)).fill(id));
      if (copies.length >= count) return sample(r, copies, count);
    }
    return [];
  }
  return sample(
    r,
    itemIds.filter((id) => !isCurse(id) && (k === 36 ? items[id][3] === 3 : items[id][3] <= 2)),
    k === 36 ? 1 : 3,
  );
}
function workshop(r: RunState) {
  return sample(
    r,
    r.modifiers.filter((id) => !r.tempered?.includes(id)),
    1,
  )[0];
}
export function offering(r: RunState, k: number) {
  if (k === 24 || k === 26) {
    const pool = gear(r, k);
    return pool.length
      ? pool.map((id) => items[id][0]).join(' + ') +
          ' → ' +
          (k === 24 ? 'legendary' : ['', '', 'rare', 'epic', 'legendary'][items[pool[0]][3] + 1])
      : '';
  }
  if (k === 36) {
    const id = gear(r, k)[0];
    return items[id][1];
  }
  if (k === 33) return '+10% damage while equipped';
  if (k === 11 && r.modifiers.length) return MODIFIER_BY_ID[sample(r, [...r.modifiers], 1)[0]].name;
  return '';
}
export function choices(r: RunState, k: number) {
  switch (k) {
    case 0:
      return r.maxHp >= 2 ? ['Sacrifice max HP'] : [];
    case 1:
      return r.gold >= 35 ? ['Pay 35 gold'] : [];
    case 2:
      return ['Open chest'];
    case 3:
      return r.gold < 45 ? [] : r.modifiers.map((id) => (r.tempered?.includes(id) ? '' : MODIFIER_BY_ID[id].name));
    case 4:
      return r.gold >= 25 ? ['Bet 25 gold'] : [];
    case 5: {
      const pool = abilityIds.filter((id) => !r.abilities.includes(id));
      const offer = pool[Math.floor(roll(r.runId + '/library', r.floor) * pool.length)];
      return abilityIds.map((id) => (id === offer ? 'Learn ' + abilities[id][0] : ''));
    }
    case 6:
      return [r.hp > 0 && r.hp < r.maxHp ? 'Heal 30 HP' : '', '+8 base HP'];
    case 7:
      return [luck(r) < 100 ? '+' + Math.min(5, 100 - luck(r)) + ' Luck' : '', 'Take 30 gold'];
    case 24:
    case 26:
      return gear(r, k).length ? ['Confirm trade'] : [];
    case 29:
    case 35:
    case 36:
      return gear(r, k).map((id) => items[id][0]);
    case 32:
      return [luck(r) < 100 ? '+' + Math.min(8, 100 - luck(r)) + ' Luck' : '', '3 free rerolls'];
    case 33:
      return workshop(r) ? [MODIFIER_BY_ID[workshop(r)].name] : [];
    case 34:
      return [r.hp > 0 && r.hp < r.maxHp ? 'Full heal' : '', '+12 base HP'];
    case 37:
      return ['+8% damage', '+10% fire rate', '+6% speed'];
    case 21:
      return luck(r) >= 15 ? ['Accept trade'] : [];
    case 27:
      return !r.clock?.some((f) => f > r.floor) ? ['Extend waves'] : [];
    default:
      return !trial(k) && k >= 8 && k < 28 ? [category(k) === 2 ? 'Continue' : 'Accept trade'] : [];
  }
}
export type RoomReward = {
  id: import('./data/stock').Offer['id'];
  kind: 'Item' | 'Ability' | 'Mod upgrade';
  tier: number;
  title: string;
  effect: string;
  detail: string;
};
export type RoomResult = string | RoomReward;

function giveItem(r: RunState, id: Item): RoomReward {
  const count = r.items[id] = (r.items[id] ?? 0) + 1;
  refreshMaxHp(r);
  const [title, effect, , tier] = items[id];
  return { id, kind: 'Item', tier, title, effect, detail: '+1 added to inventory  •  Owned ×' + count };
}

function temper(r: RunState, id: RunState['modifiers'][number]): RoomReward {
  (r.tempered ??= []).push(id);
  const mod = MODIFIER_BY_ID[id];
  return { id, kind: 'Mod upgrade', tier: mod.tier, title: mod.name,
    effect: '+10% damage while this mod is equipped', detail: mod.desc };
}

export function grant(r: RunState, legendary = true) {
  const pool = itemIds.filter((id) => !isCurse(id) && (legendary ? items[id][3] === 4 : items[id][3] <= 2));
  const id = pool[Math.floor(Math.random() * pool.length)];
  return giveItem(r, id);
}
export function deal(r: RunState, k: number, index: number): RoomResult {
  if (!Number.isInteger(index) || !choices(r, k)[index]) return '';
  switch (k) {
    case 0:
      if (r.maxHp < 2) return '';
      r.altar = (r.altar ?? 1) * 0.85;
      refreshMaxHp(r);
      return grant(r);
    case 1:
      return spendGold(35, r) ? grant(r, false) : '';
    case 2:
      return 'Ambush';
    case 3:
      if (!spendGold(45, r)) return '';
      return temper(r, r.modifiers[index]);
    case 4:
      if (!spendGold(25, r)) return '';
      if (Math.random() < 0.5) return 'Lost 25 gold';
      r.gold += 50;
      r.earned += 50;
      return 'Won 25 gold net';
    case 5: {
      const id = abilityIds[index];
      r.abilities.push(id);
      const slot = r.equipped.indexOf(null);
      if (slot >= 0) r.equipped[slot] = id;
      const [title, effect, seconds, , tier] = abilities[id];
      return { id, kind: 'Ability', tier, title, effect,
        detail: seconds + 's base cooldown  •  ' + (slot < 0 ? 'Learned • Equip in a shop' : 'Equipped on ' + (slot ? 'E' : 'Q')) };
    }
    case 6: {
      if (!index) {
        const before = r.hp;
        healPlayer(30, r,'Rooms');
        return 'Restored ' + (r.hp - before) + ' HP';
      }
      r.base.hp += 8;
      refreshMaxHp(r);
      return 'Base health increased by 8';
    }
    case 7: {
      if (!index) {
        const amount = Math.min(5, 100 - luck(r));
        const b = (r.bonuses ??= {});
        b.luck = (b.luck ?? 0) + amount;
        return '+' + amount + ' Luck';
      }
      r.gold += 30;
      r.earned += 30;
      return 'Received 30 gold';
    }
    case 10:
    case 11:
    case 12:
    case 15: {
      const end = Math.min(r.floor + (k === 12 ? 1 : 2), r.floor + 9 - (r.floor % 10));
      const mod = k === 11 ? sample(r, [...r.modifiers], 1)[0] : undefined;
      (r.hexes ??= []).push({ k, start: r.floor + 1, end, mod });
      return (mod ? MODIFIER_BY_ID[mod].name + ' disabled' : rooms[k]) + ' through floor ' + end;
    }
    case 18:
    case 19:
    case 20:
    case 21:
    case 22:
    case 23:
    case 25: {
      const b = (r.bonuses ??= {});
      if (k === 18) {
        r.altar = (r.altar ?? 1) * 0.85;
        b.damage = (b.damage ?? 0) + 25;
        refreshMaxHp(r);
      }
      if (k === 19) b.rate = (b.rate ?? 0) + 30;
      if (k === 21) {
        b.gold = (b.gold ?? 0) + 20;
        b.luck = (b.luck ?? 0) - 15;
      }
      if (k === 22) b.drain = (b.drain ?? 0) + 1;
      if (k === 19 || k === 20 || k === 22 || k === 23 || k === 25) (r.pacts ??= []).push(k);
      return rooms[k] + ' accepted';
    }
    case 24:
    case 26:
    case 29:
    case 35:
    case 36: {
      const pool = gear(r, k);
      let id = pool[index];
      if (k === 24 || k === 26) {
        const tier = k === 24 ? 4 : items[pool[0]][3] + 1;
        for (const cost of pool) {
          const left = r.items[cost]! - 1;
          if (left) r.items[cost] = left;
          else delete r.items[cost];
        }
        id = sample(
          r,
          itemIds.filter((a) => !isCurse(a) && items[a][3] === tier),
          1,
        )[0];
      }
      return giveItem(r, id);
    }
    case 27:
      r.clock = [];
      for (let f = r.floor + 1; f < 60 && r.clock.length < 3; f++) if (f % 10) r.clock.push(f);
      return 'Extended floors ' + r.clock.join(', ');
    case 32:
    case 37: {
      if (k === 32 && index) {
        r.freeRolls = (r.freeRolls ?? 0) + 3;
        return 'Three free shop rerolls';
      }
      const stat = k === 32 ? 'luck' : (['damage', 'rate', 'speed'] as const)[index];
      const b = (r.bonuses ??= {});
      const note = choices(r, k)[index];
      b[stat] = (b[stat] ?? 0) + (k === 32 ? Math.min(8, 100 - luck(r)) : [8, 10, 6][index]);
      return note;
    }
    case 33: {
      const id = workshop(r);
      return temper(r, id);
    }
    case 34:
      if (index) {
        r.base.hp += 12;
        refreshMaxHp(r);
        return '+12 base HP';
      }
      r.healing += r.maxHp - r.hp;
      r.healingSources??={};
      r.healingSources.Rooms=(r.healingSources.Rooms??0)+r.maxHp-r.hp;
      r.hp = r.maxHp;
      return 'Fully healed';
    default:
      return '';
  }
}
