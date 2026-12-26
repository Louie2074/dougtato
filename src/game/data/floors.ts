export const MAX_FLOOR = 60;
export const MAX_MODIFIERS = 6;
export const START_GOLD = 100;
export const START_HP = 100;

export type FloorKind = 'combat' | 'shop' | 'boss';

export function floorKind(floor: number): FloorKind {
  if (floor === MAX_FLOOR) {
    return 'boss';
  }
  if (floor % 6 === 0) {
    return 'shop';
  }
  return 'combat';
}
