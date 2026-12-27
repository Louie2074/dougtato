import { minibossAt } from './minibosses';

export const MAX_FLOOR = 60;
export const MAX_MODIFIERS = 6;
export const START_GOLD = 100;
export const START_HP = 100;

export function floorKind(floor: number) {
  if (floor === MAX_FLOOR) return 'boss';
  return minibossAt(floor) ? 'miniboss' : 'combat';
}

export function shopBefore(floor: number) {
  return floor > 0 && floor <= MAX_FLOOR && floor % 5 === 0;
}

export function floorsUntilShop(floor: number) {
  for (let next = floor + 1; next <= MAX_FLOOR; next++) {
    if (shopBefore(next)) return next - floor;
  }
  return null;
}
