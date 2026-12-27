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
];
export const descriptions = [
  'Lose 15% of max HP for the run. Gain one random legendary item.',
  'Spend 35 gold for one random common or rare item.',
  'Survive 12 seconds of enemies to earn a legendary item each.',
  'Pick an equipped mod. Pay 45 gold for +10% damage while it stays equipped.',
  'Bet 25 gold. Equal odds of gaining 25 gold or losing 25 gold.',
  'Learn one free ability. Full slots? Equip it later in a shop.',
  'Eat a pear to heal now or plant its seed for more max HP this run.',
  'Read the stars for better rolls this run or sell the star chart.',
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
export function secretAt(seed: string, floor: number) {
  if (floor < 1 || floor >= 60 || floor % 10 === 0) return -1;
  const chance = roll(seed, floor);
  return chance < 0.12 ? Math.floor(chance / 0.12 * rooms.length) : -1;
}
export function choices(r: RunState, k: number) {
  switch (k) {
    case 0: return r.maxHp >= 2 ? ['Sacrifice max HP'] : [];
    case 1: return r.gold >= 35 ? ['Pay 35 gold'] : [];
    case 2: return ['Open chest'];
    case 3: return r.gold < 45 ? [] : r.modifiers.map(id =>
      r.tempered?.includes(id) ? '' : MODIFIER_BY_ID[id].name);
    case 4: return r.gold >= 25 ? ['Bet 25 gold'] : [];
    case 5: {
      const pool = abilityIds.filter(id => !r.abilities.includes(id));
      const offer = pool[Math.floor(roll(r.runId + '/library', r.floor) * pool.length)];
      return abilityIds.map(id => id === offer ? 'Learn ' + abilities[id][0] : '');
    }
    case 6: return [r.hp > 0 && r.hp < r.maxHp ? 'Heal 30 HP' : '', '+8 base HP'];
    case 7: return [luck(r) < 100 ? '+' + Math.min(5, 100-luck(r)) + ' Luck' : '', 'Take 30 gold'];
    default: return [];
  }
}
export function grant(r: RunState, legendary = true) {
  const pool = itemIds.filter((id) => !isCurse(id) && (legendary ? items[id][3] === 4 : items[id][3] <= 2));
  const id = pool[Math.floor(Math.random() * pool.length)];
  r.items[id] = (r.items[id] ?? 0) + 1;
  refreshMaxHp(r);
  return items[id][0];
}
export function deal(r: RunState, k: number, index: number) {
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
      (r.tempered ??= []).push(r.modifiers[index]);
      return MODIFIER_BY_ID[r.modifiers[index]].name + ' upgraded · +10% damage';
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
      return abilities[id][0] + (slot < 0 ? ' learned · Equip in a shop' : ' equipped on ' + (slot ? 'E' : 'Q'));
    }
    case 6: {
      if (!index) {
        const before = r.hp;
        healPlayer(30, r);
        return 'Restored ' + (r.hp - before) + ' HP';
      }
      r.base.hp += 8;
      refreshMaxHp(r);
      return 'Base health increased by 8';
    }
    case 7: {
      if (!index) {
        const amount = Math.min(5, 100-luck(r));
        const b = r.bonuses ??= {};
        b.luck = (b.luck ?? 0) + amount;
        return '+' + amount + ' Luck';
      }
      r.gold += 30;
      r.earned += 30;
      return 'Received 30 gold';
    }
    default:
      return '';
  }
}
