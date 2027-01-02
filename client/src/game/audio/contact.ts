import type { ObjectKind } from '../breakables';

export const breakSounds: Record<ObjectKind,string> = {
  pearl:'breakGlass', frost:'breakGlass', riftstone:'breakGlass',
  barrel:'breakWood', crate:'breakWood', seed:'breakWood',
  fungus:'breakWax', comb:'breakWax', furnace:'breakMetal', flywheel:'breakMetal',
  rod:'breakMetal', chalice:'breakMetal', urn:'breakClay', ossuary:'breakClay',
};

export function materialHit(id: string, district: number) {
  if (['plated','shield','bulwark','mirror','rifleman','warlord','swordsman','mason'].includes(id)
    || district === 10 || (id === 'boss' && district === 0)) return 'hitArmor';
  if (district === 12 || id === 'lich') return 'hitBone';
  return 'hitSoft';
}
