import { abilityIds, abilities, items, itemIds, isCurse } from './data/gear';
import { MODIFIER_BY_ID } from './data/modifiers';
import { refreshMaxHp, spendGold, type RunState } from './run';

export const rooms = [
  'Blood Altar',
  'Wishing Well',
  'Cursed Chest',
  'Blacksmith',
  'Gambling Den',
  'Forgotten Library',
];
export const descriptions = [
  'Trade 15% max HP for a legendary item',
  'Offer 35 gold for a random stat item',
  'Survive an ambush for legendary loot',
  'Temper a fitted mod for 45 gold  •  +10% rifle damage',
  'Stake 25 gold  •  50% chance to receive 50',
  'Learn an ability  •  Free',
];
export function secretAt(seed: string, floor: number) {
  let n = 0;
  for (const c of seed) n = (Math.imul(31, n) + c.charCodeAt(0)) >>> 0;
  const i = Math.floor((floor - 1) / 10);
  if (i === n % 6 || floor % 10 !== 2 + ((n >>> (3 + i * 4)) % 7)) return -1;
  return (i + Math.floor(n / 6)) % 6;
}
export const inDoor = (p: { x: number; y: number }) => Math.hypot(p.x - 327, p.y - 155) < 16;
export function choices(r: RunState, k: number) {
  if (k === 3) return r.modifiers.map((id) => (r.tempered?.includes(id) ? '' : MODIFIER_BY_ID[id].name));
  if (k === 5) return abilityIds.map((id) => (r.abilities.includes(id) ? '' : abilities[id][0]));
  return ['Accept'];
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
      return 'Tempered ' + MODIFIER_BY_ID[r.modifiers[index]].name;
    case 4:
      if (!spendGold(25, r)) return '';
      if (Math.random() < 0.5) return 'Lost 25 gold';
      r.gold += 50;
      r.earned += 50;
      return 'Won 50 gold';
    case 5: {
      const id = abilityIds[index];
      r.abilities.push(id);
      const slot = r.equipped.indexOf(null);
      if (slot >= 0) r.equipped[slot] = id;
      return abilities[id][0];
    }
    default:
      return '';
  }
}
