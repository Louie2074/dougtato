import type { Position } from './campaign';

const kinds = ['lava', 'honey', 'ice', 'poison', 'gravity'] as const;
export type Terrain = typeof kinds[number];
export type Patch = Position & { kind: Terrain; radius: number; offset: number };

export function terrainFor(floor: number): Patch[] {
  const district = Math.floor((floor - 1) / 10);
  // Keep the spawn, stairs and central lane open. Mirror the layout between floors.
  return [-1, 1].map((side, i) => {
    const kind = kinds[district] ?? kinds[(floor + i * 2) % kinds.length];
    return {
      kind, x: 240 + side * (90 + floor * 17 % 55),
      y: 135 + side * (floor % 2 ? 1 : -1) * (26 + floor * 13 % 32),
      radius: kind === 'gravity' ? 48 : kind === 'lava' ? 24 : 33,
      offset: i * 2000,
    };
  });
}

export function patchState(patch: Patch, time: number): 'active' | 'idle' | 'warning' {
  if (patch.kind !== 'lava' && patch.kind !== 'poison') return 'active';
  const tick = (time + patch.offset) % 5000;
  if (tick < 2200) return 'idle';
  if (tick < 3200) return 'warning';
  return patch.kind === 'poison' || tick < 3650 ? 'active' : 'idle';
}
