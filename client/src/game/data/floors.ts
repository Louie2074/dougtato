import { minibossAt } from './minibosses';

export const MAX_FLOOR = 60;
export const MAX_MODIFIERS = 6;
export const START_GOLD = 100;
export const START_HP = 100;

export const districtIndex = (floor: number) => Math.floor((Math.max(1, floor) - 1) / 10);

export function floorKind(floor: number) {
  if (floor === MAX_FLOOR) return 'boss';
  return minibossAt(floor) ? 'miniboss' : 'combat';
}

export function shopBefore(floor: number) {
  return floor > 0 && floor % 5 === 0;
}

export function outdoors(floor: number) {
  return floor > 0 && (floor - 1) % 10 < 5;
}

// Keep the real floor number for progress, while remixing existing scenery.
export function districtFor(floor: number) {
  if(floor>=1061 && floor<=1130)return districtIndex(floor-1000);
  if (floor <= MAX_FLOOR) return districtIndex(floor);
  if (floor % 10 === 0) return 0;
  return (floor - 61 + Math.floor((floor - 61) / 10)) % 6;
}
