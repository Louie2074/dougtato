import { regions, type Collection } from './collection';
import { heroes, heroTexture } from './run';

// IDs are persisted in account metadata. Keep the original hero slots first.
export const portraitKeys = [
  ...heroes.map((_, i) => heroTexture(i) + '-head'),
  ...regions.map(({ boss }) => boss.key),
  'golden-doug', 'ghost-doug',
];

export function avatarOptions({ totals, badges }: Collection) {
  const earned = (key: string) => !!(badges[key] || totals[key]);
  return [
    ...heroes.map(({ name }) => ({ name, unlocked: true, hint: '' })),
    ...regions.map(({ floor, boss }) => ({
      name: boss.name, unlocked: earned('boss' + floor),
      hint: 'Defeat ' + boss.name + ' on Floor ' + floor,
    })),
    { name: 'Golden Doug', unlocked: !!badges.goldenDoug || totals.wins >= 10,
      hint: 'Win 10 campaigns (' + (totals.wins ?? 0) + '/10)' },
    { name: 'Ghost Doug', unlocked: earned('cleanBoss'),
      hint: 'Beat a boss without taking damage' },
  ];
}
