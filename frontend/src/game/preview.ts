import { getRun, gunStats, maxHealth, stacks } from './run';
import type { Item } from './data/gear';
export function preview(id: Item, run = getRun()) {
  const s = gunStats(run), n = stacks(id, run);
  const delta = (label: string, before: number, after: number) =>
    label + ' ' + Number(before.toFixed(1)) + ' > ' + Number(after.toFixed(1));
  switch (id) {
    case 'glass':
    case 'reserve':
    case 'vitality':
      return delta(
        'HP',
        run.maxHp,
        maxHealth(id === 'reserve' ? 65 : id === 'vitality' ? 20 : 0, Number(id === 'glass'), run),
      );
    case 'boots':
    case 'newboots':
    case 'ultraboots':
      return delta('Speed', s.moveSpeed, s.moveSpeed + { boots: 18, newboots: 22, ultraboots: 26 }[id]);
    case 'rounds':
    case 'core':
    case 'gloves':
      return delta('Base dmg', s.damage, s.damage + { gloves: 2, rounds: 5, core: 10 }[id]);
    case 'spring':
    case 'trigger':
      return delta(
        'Shots/s',
        1000 / s.fireDelay,
        1000 /
          Math.max(
            75,
            280 / (1 + stacks('spring', run) * 0.08 + stacks('trigger', run) * 0.18 + (id === 'spring' ? 0.08 : 0.18)),
          ),
      );
    case 'clover':
      return delta('Crit %', Math.min(100, 10 + n * 3), Math.min(100, 13 + n * 3));
    case 'tiny':
      return delta('Size %', Math.max(100 / 6, 100 * 0.7 ** n), Math.max(100 / 6, 100 * 0.7 ** (n + 1)));
    default: {
      const [label, base, step] = (
        {
          feather: ['Lives', 0, 1],
          idol: ['Gold x', 1, 0.2],
          blood: ['Bonus %', 0, 100],
          plating: ['Armor', 0, 2],
          powder: ['Velocity', 180, 20],
          fang: ['Crit bonus', 0, 5],
          medal: ['Boss dmg +', 0, 6],
          bandage: ['HP/4s', 0, 1],
          charm: ['Guard ms', 500, 50],
          clock: ['Charge %', 100, 10],
          battery: ['Power', 0, 8],
          range: ['Life s', 1.8, 0.6],
        } as const
      )[id];
      return delta(label, base + n * step, base + (n + 1) * step);
    }
  }
}
