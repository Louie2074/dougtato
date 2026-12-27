import { minibossAt } from './minibosses';

export const MAX_FLOOR = 60;
export const MAX_MODIFIERS = 6;
export const START_GOLD = 100;
export const START_HP = 100;

export type FloorKind = 'miniboss' | 'combat' | 'shop' | 'boss';

export function floorKind(floor: number, shopped = false): FloorKind {
  if (floor === MAX_FLOOR) {
    return 'boss';
  }
  if (!shopped && floor % 6 === 0) {
    return 'shop';
  }
  return minibossAt(floor) ? 'miniboss' : 'combat';
}

// Floor 30 has already served its shop when combat starts. Floor 60 is boss only.
export function floorsUntilShop(floor: number) {
  for (let next = floor + 1; next < MAX_FLOOR; next++) {
    if (floorKind(next) === 'shop') return next - floor;
  }
  return null;
}
