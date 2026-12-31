import { advanceFloor, floorNumber } from './modes';
import { biomeAt, random } from './route';
import { abilityIds, abilities, items, itemIds, isCurse } from './data/gear';
import { canAcquire, rewardItems } from './data/eligibility';
import { MODIFIER_BY_ID } from './data/modifiers';
import { luck } from './stats';
import { healPlayer, refreshMaxHp, spendGold, type RunState } from './run';

// Array indexes are room IDs stored in checkpoints and sent to co-op clients.
type Room = [name: string, description: string, category: 0 | 1 | 2, trialSeconds?: number];
const roomData: Room[] = [
  ['Blood Altar', 'Lose 15% of max HP for the run. Gain one random legendary item.', 1],
  ['Wishing Well', 'Spend 35 gold for one random common or rare item.', 1],
  ['Cursed Chest', 'Survive a 20s rush of hounds, hooks and hex eyes. One legendary each.', 1],
  ['Blacksmith', 'Pick an equipped mod. Pay 45 gold for +10% damage while it stays equipped.', 1],
  ['Gambling Den', 'Bet 25 gold. Equal odds of gaining 25 gold or losing 25 gold.', 1],
  ['Forgotten Library', 'Learn one free ability. Full slots? Equip it later in a shop.', 0],
  ['Moonlit Orchard', 'Eat a pear to heal now or plant its seed for more max HP this run.', 0],
  ['Observatory', 'Read the stars for better rolls this run or sell the star chart.', 0],
  ['Tax Collector', 'Chase the thief into range. Land 5 hits for 12 gold or lose 15%.', 2, 10],
  ['Mimic Nest', 'Survive 15s of biting chests. Dodge or blast them.', 2, 15],
  ['Plague Chamber', 'Healing is halved for two floors or until the next boss.', 2],
  ['Armory Saboteur', 'One random fitted mod fails for two floors or until a boss.', 2],
  ['Blackout', 'The next floor is dark. Stay inside your circle of light.', 2],
  ['The Swarm', 'Hold out for 15s against a swarm of tiny foes.', 2, 15],
  ['Unstable Reactor', 'Dodge the red blast zones for 12 seconds.', 2, 12],
  ["Dungeon Master's Curse", '25% more foes for two floors or until the next boss.', 2],
  ['Shadow Realm', 'Defeat your shadow for 35 gold or survive 15s for 15 gold.', 2, 15],
  ['Collapsing Chamber', 'Stay inside the shrinking arena for 15 seconds.', 2, 15],
  ['Blood Pact', 'Gain 25% damage. Lose 15% of maximum HP.', 1],
  ['Glass Arsenal', 'Gain 30% fire rate. Lose 5 armor, possibly below zero.', 1],
  ['Heavy Forge', 'Gain 8 armor. Lose 12% movement speed.', 1],
  ['Golden Idol', 'Gain 20% enemy gold. Lose 15 Luck.', 1],
  ["Vampire's Tomb", 'Gain 1% lifesteal. Halve health regeneration.', 1],
  ['Reckless Engineer', 'Fire one extra bullet. Each bullet does 25% less damage.', 1],
  ['Sacrificial Altar', 'Trade two rare items for one random legendary.', 1],
  ['Forbidden Library', 'Cut ability cooldowns by 25%. Lose 15% weapon damage.', 1],
  ['The Alchemist', 'Trade three items of one rarity for one of the next tier.', 1],
  ['The Timekeeper', 'Next 3 regular waves last 10s longer. Gain 35% more gold and XP.', 1],
  ['Golden Vault', 'Collect the falling coins before time runs out.', 0, 10],
  ['Mirror Chamber', 'Duplicate one of these items for free.', 0],
  ['Sentry Run', 'Close in on sentries for 8 gold each. Dodge bolts or lose fire time.', 0, 15],
  ['Treasure Goblin', 'Chase the goblin. Your attacks knock loose coins worth 3 gold each.', 0, 10],
  ['Lucky Shrine', 'Choose extra Luck or three free shop rerolls.', 0],
  ['The Workshop', 'Permanently upgrade one random fitted mod for free.', 0],
  ['Fountain of Youth', 'Restore all HP or increase base health by 12.', 0],
  ['Lost Adventurer', 'Take one piece of abandoned equipment for free.', 0],
  ['Royal Treasury', 'Claim a free epic item.', 0],
  ['Shooting Star', 'Choose a free stat upgrade for this run.', 0],
];
export const SECRET_REVEAL_MS = 1300;
export const SECRET_START_MS = SECRET_REVEAL_MS + 2500;
export const rooms = roomData.map(([name]) => name);
export const descriptions = roomData.map(([, description]) => description);
export const category = (k: number) => roomData[k]?.[2] ?? -1;
export const trialSeconds = (k: number) => roomData[k]?.[3];
export const trial = (k: number) => trialSeconds(k) !== undefined;
// Stable room IDs are also used by saves, art, and playtest selection.
// Keep at least one unconditional option in each category per district.
export const districtRooms = [
  [1, 4, 6, 7, 8, 14, 28, 35],                         // Foundry
  [1, 3, 5, 6, 8, 9, 13, 19, 28, 31, 32, 35],           // Hive
  [3, 5, 7, 9, 11, 12, 14, 18, 20, 21, 30, 31, 34],     // Citadel
  [5, 10, 13, 15, 17, 19, 22, 23, 27, 29, 31, 34, 37],  // Marsh
  [0, 2, 11, 12, 16, 17, 21, 24, 25, 26, 29, 30, 33, 36],
  [0, 2, 10, 14, 15, 16, 17, 18, 23, 24, 25, 26, 33, 34, 36, 37],
  [1, 4, 6, 8, 9, 17, 28, 31, 34, 35],                 // Sunken Kingdom
  [5, 7, 11, 14, 17, 19, 23, 30, 32, 37],             // Storm Peaks
  [1, 4, 7, 8, 12, 17, 21, 28, 31, 32, 36],           // Forgotten Sands
  [5, 6, 9, 13, 15, 18, 20, 26, 31, 34, 35],          // Ancient Wilds
  [3, 7, 11, 14, 19, 23, 27, 30, 33, 35, 37],         // Clockwork City
  [0, 1, 5, 10, 12, 16, 18, 22, 24, 29, 34, 37],      // Crimson Cathedral
  [0, 2, 5, 9, 12, 13, 16, 22, 24, 25, 29, 36],       // Bone Catacombs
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
export function secretAt(seed: string, floor: number, team: RunState[] = []) {
  if (floor < 1 || floor >= 60 || floor % 10 === 0) return -1;
  const route = team[0]?.route;
  if (route) seed = 'tower/1/' + route.seed + '/rooms';
  // Replay the seeded rolls since the last boss so a reload cannot erase the cooldown.
  let visit = false;
  for (let f = floor - floor % 10 + 1; f <= floor; f++) {
    if(team[0]?.rules?.mode==='blitz' && advanceFloor({floor:f-1,rules:team[0].rules})!==f)continue;
    visit = !visit && roll(seed, f) < 0.12;
  }
  if (!visit) return -1;
  const history = team[0]?.roomsSeen ?? [];
  const quality = Math.min(75, team.reduce((n, r) => n + luck(r), 0) / Math.max(1, team.length));
  const safe = floor <= 5 || category(history.at(-1) ?? -1) === 2;
  const good = 0.35 + quality / 500;
  const n = roll(seed + '/category', floor) * (safe ? good + 0.4 : 1);
  const group = n < good ? 0 : n < good + 0.4 ? 1 : 2;
  const district = team.length ? biomeAt(team[0],floor)/10-1 : Math.floor((floor - 1)/10);
  const eligible = districtRooms[district].filter((k) => {
    if (category(k) !== group) return false;
    if (advanceFloor({floor,rules:team[0]?.rules})%10===0 && [10, 11, 12, 15].includes(k)) return false;
    if (k === 27 && floor >= (team[0]?.rules?.mode==='blitz'?52:57)) return false;
    if (!team.length) return true;
    if (k === 11) return team.every((r) => r.modifiers.length);
    return trial(k) || team.some(r => choices(r, k).some(Boolean));
  });
  const fresh = eligible.filter((k) => !history.includes(k));
  const pool = fresh.length ? fresh : eligible;
  return pool[Math.floor(roll(seed + '/room', floor) * pool.length)] ?? -1;
}
export function remember(r: RunState, k: number) {
  const seen = r.roomsSeen ??= [];
  const group = category(k);
  if (seen.includes(k)) r.roomsSeen = seen.filter(id => category(id) !== group);
  r.roomsSeen.push(k);
}
type Item = (typeof itemIds)[number];
const eventKey = (r: RunState) => r.route ? 'tower/1/' + r.route.seed + '/loot/' + r.route.slot : r.runId;
function sample<T>(r: RunState, pool: T[], count: number) {
  const result: T[] = [];
  while (pool.length && result.length < count)
    result.push(pool.splice(Math.floor(roll(eventKey(r) + '/loot' + result.length, r.floor) * pool.length), 1)[0]);
  return result;
}
function gear(r: RunState, k: number) {
  const owned = itemIds.filter((id) => !isCurse(id) && r.items[id]);
  if (k === 29)
    return sample(
      r,
      owned.filter((id) => items[id][3] < 4 && canAcquire(r, id)),
      3,
    );
  if (k === 24 || k === 26) {
    const count = k === 24 ? 2 : 3;
    for (const tier of k === 24 ? [2] : [1, 2, 3]) {
      const copies = owned
        .filter((id) => items[id][3] === tier)
        .flatMap((id) => Array<Item>(Math.min(count, r.items[id]!)).fill(id));
      if (copies.length >= count && rewardItems(r, k === 24 ? 4 : tier + 1).length) return sample(r, copies, count);
    }
    return [];
  }
  return sample(
    r,
    k === 36 ? rewardItems(r, 3) : rewardItems(r).filter(id => items[id][3] <= 2),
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
    return id ? items[id][1] : '';
  }
  if (k === 33) return '+10% damage while equipped';
  if (k === 11 && r.modifiers.length) return MODIFIER_BY_ID[sample(r, [...r.modifiers], 1)[0]].name;
  return '';
}
export function choices(r: RunState, k: number) {
  switch (k) {
    case 0:
      return r.maxHp >= 2 && rewardItems(r, 4).length ? ['Sacrifice max HP'] : [];
    case 1:
      return r.gold >= 35 && gear(r, k).length ? ['Pay 35 gold'] : [];
    case 2:
      return rewardItems(r, 4).length ? ['Open chest'] : [];
    case 3:
      return r.gold < 45 ? [] : r.modifiers.map((id) => (r.tempered?.includes(id) ? '' : MODIFIER_BY_ID[id].name));
    case 4:
      return r.gold >= 25 ? ['Bet 25 gold'] : [];
    case 5: {
      const pool = abilityIds.filter((id) => canAcquire(r, id) && !r.locks.some(o => o?.id === id) &&
        abilities[id][4] <= (r.floor <= 20 ? 2 : 3));
      const offer = pool[Math.floor(roll(eventKey(r) + '/library', r.floor) * pool.length)];
      return abilityIds.map((id) => (id === offer ? 'Learn ' + abilities[id][0] : ''));
    }
    case 6:
      return r.rules?.rule==='fragile'?['','+8 shield']:[r.rules?.rule!=='famine' && r.hp > 0 && r.hp < r.maxHp ? 'Heal 30 HP' : '', '+8 base HP'];
    case 7:
    case 32: {
      const amount = Math.min(k === 7 ? 5 : 8, 100 - luck(r));
      return [amount ? '+' + amount + ' Luck' : '', k === 7 ? 'Take 30 gold' : '3 free rerolls'];
    }
    case 24:
    case 26:
      return gear(r, k).length ? ['Confirm trade'] : [];
    case 29:
    case 35:
    case 36:
      return gear(r, k).map((id) => items[id][0]);
    case 33: {
      const id = workshop(r);
      return id ? [MODIFIER_BY_ID[id].name] : [];
    }
    case 34:
      return r.rules?.rule==='fragile'?['','+8 shield']:[r.rules?.rule!=='famine' && r.hp > 0 && r.hp < r.maxHp ? 'Full heal' : '', '+12 base HP'];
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
  const id = legendary ? sample(r, rewardItems(r, 4), 1)[0] : gear(r, 1)[0];
  return id ? giveItem(r, id) : 'No eligible items';
}
// Resolve the same seeded choice on a copy. The server still applies the real
// payment and validates ownership when it receives the confirmed index.
export function rewardPreviews(r: RunState, k: number) {
  if (![0, 1, 3, 5, 24, 26, 29, 33, 35, 36].includes(k)) return [];
  return choices(r,k).map((name, i) => {
    if (!name) return null;
    const result = deal(structuredClone(r), k, i);
    return typeof result === 'string' ? null : result;
  });
}

export function deal(r: RunState, k: number, index: number): RoomResult {
  if (!Number.isInteger(index)) return '';
  const note = choices(r, k)[index];
  if (!note) return '';
  switch (k) {
    case 0:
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
      if (random(r,'events') < 0.5) return 'Lost 25 gold';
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
    case 6:
    case 34: {
      if (index) {
        if(r.rules?.rule==='fragile'){r.shield=(r.shield??0)+8;return '+8 shield';}
        r.base.hp += k === 6 ? 8 : 12;
        refreshMaxHp(r);
        return k === 6 ? 'Base health increased by 8' : note;
      }
      if (k === 34) {
        const restored = r.maxHp - r.hp;
        r.healing += restored;
        const sources = r.healingSources ??= {};
        sources.Rooms = (sources.Rooms ?? 0) + restored;
        r.hp = r.maxHp;
        return 'Fully healed';
      }
      const before = r.hp;
      healPlayer(30, r, 'Rooms');
      return 'Restored ' + (r.hp - before) + ' HP';
    }
    case 10:
    case 11:
    case 12:
    case 15: {
      const start=advanceFloor(r);
      if(!(start%10))return '';
      const next=advanceFloor({floor:start,rules:r.rules});
      const end=k===12||!(next%10)?start:next;
      const mod = k === 11 ? sample(r, [...r.modifiers], 1)[0] : undefined;
      (r.hexes ??= []).push({ k, start, end, mod });
      return (mod ? MODIFIER_BY_ID[mod].name + ' disabled' : rooms[k]) + ' through floor ' + floorNumber({floor:end,rules:r.rules});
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
        id = sample(r, rewardItems(r, tier), 1)[0];
      }
      return giveItem(r, id);
    }
    case 27:
      r.clock = [];
      for (let f = advanceFloor(r); f < 60 && r.clock.length < 3; f=advanceFloor({floor:f,rules:r.rules})) if (f % 10) r.clock.push(f);
      return 'Extended floors ' + r.clock.map(floor=>floorNumber({floor,rules:r.rules})).join(', ');
    case 7:
    case 32: {
      if (!index) {
        const b = r.bonuses ??= {};
        b.luck = (b.luck ?? 0) + Math.min(k === 7 ? 5 : 8, 100 - luck(r));
        return note;
      }
      if (k === 32) {
        r.freeRolls = (r.freeRolls ?? 0) + 3;
        return 'Three free shop rerolls';
      }
      r.gold += 30;
      r.earned += 30;
      return 'Received 30 gold';
    }
    case 33:
      return temper(r, workshop(r));
    case 37: {
      const stat = (['damage', 'rate', 'speed'] as const)[index];
      const b = r.bonuses ??= {};
      b[stat] = (b[stat] ?? 0) + [8, 10, 6][index];
      return note;
    }
    default:
      return '';
  }
}

// Supply only the prerequisites missing from a direct playtest launch.
export function prepareSecretTest(r: RunState, k: number) {
  if (!r.testing) return;
  if ([3, 11, 33].includes(k) && !r.modifiers.length) r.modifiers.push('pierce');
  if (choices(r, k).some(Boolean)) return;
  switch (k) {
    case 3:
    case 33:
      r.tempered = r.tempered?.filter(id => id !== r.modifiers[0]);
      break;
    case 5: {
      const spare = r.abilities.find(id => !r.equipped.includes(id) && abilities[id][4] <= (r.floor <= 20 ? 2 : 3) &&
        canAcquire({ ...r, abilities: [] }, id));
      if (spare) r.abilities = r.abilities.filter(id => id !== spare);
      break;
    }
    case 21:
      r.items.orbLuck = (r.items.orbLuck ?? 0) + 1;
      break;
    case 24:
    case 26:
      r.items.aid = k === 24 ? 2 : 3;
      break;
    case 27:
      r.clock = [];
      break;
    case 29:
      r.items.coin = 1;
  }
}
