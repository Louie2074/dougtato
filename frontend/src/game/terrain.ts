import { LEFT, RIGHT, TOP, BOTTOM, WIDTH, HEIGHT } from './field';
import { outdoors } from './data/floors';
import type { Position } from './campaign';

const kinds = ['lava', 'honey', 'ice', 'poison', 'gravity'] as const;
export type Terrain = typeof kinds[number];
export type Patch = Position & {
  kind: Terrain; radius: number; begins: number; ends: number;
};
export const WARNING = 1000;
export const FADE = 550;

const between = (min: number, max: number) => min + Math.random() * (max - min);

// Roll once on the combat host. Warnings lock positions, even if the target moves.
export function terrainFor(floor: number, wave: number, time: number, targets: Position[]): Patch[] {
  if (outdoors(floor)) return [];
  const district = Math.floor((floor - 1) / 10);
  const mixed = district === 5;
  const index = (floor + wave) % kinds.length;
  const types = mixed ? [kinds[index], kinds[(index + 2) % kinds.length]] : [kinds[district]];
  const patches: Patch[] = [];
  const target = targets[Math.floor(Math.random() * targets.length)];
  for (const kind of types) {
    if (kind === 'ice') {
      patches.push({ kind, x: 240, y: 135, radius: Math.hypot(WIDTH, HEIGHT) / 2, begins: time, ends: mixed ? time + 4800 : Infinity });
      continue;
    }
    const count = kind === 'honey' ? 5 : kind === 'lava' ? 4 : kind === 'gravity' ? 2 : 3;
    const lane = between(0, Math.PI * 2);
    const origin = { x: between(LEFT + 120, RIGHT - 120), y: between(TOP + 104, BOTTOM - 104) };
    const total = mixed ? Math.ceil(count / 2) : count;
    for (let i = 0; i < total; i++) {
      const radius = kind === 'gravity' ? 70 : kind === 'honey' ? 31 : kind === 'poison' ? 55 : floor < 10 ? between(28, 39) : between(35, 49);
      let x = 0, y = 0;
      if (kind === 'honey') {
        const offset = (i - (total - 1) / 2) * 46;
        x = origin.x + Math.cos(lane) * offset;
        y = origin.y + Math.sin(lane) * offset;
      } else {
        for (let attempt = 0; attempt < 12; attempt++) {
          const aim = (floor >= 10 || wave % 2 === 0) && !attempt && !patches.some(p => p.kind !== 'ice') && target;
          x = aim ? Math.max(LEFT + 30, Math.min(RIGHT - 30, aim.x + between(-18, 18))) : between(LEFT + 36, RIGHT - 36);
          y = aim ? Math.max(TOP + 28, Math.min(BOTTOM - 28, aim.y + between(-18, 18))) : between(TOP + 32, BOTTOM - 32);
          if (patches.every(p => p.kind === 'ice' || Math.hypot(x - p.x, y - p.y) > (radius + p.radius) * 0.85)) break;
        }
      }
      const begins = time + WARNING + i * (kind === 'honey' ? 250 : kind === 'gravity' ? 850 : 180);
      const duration = kind === 'lava' ? 950 : kind === 'honey' ? 4000 : 3100;
      patches.push({ kind, x, y, radius, begins, ends: begins + duration });
    }
  }
  return patches;
}

export function patchRadius(patch: Patch, time: number) {
  if (patch.kind !== 'poison') return patch.radius;
  return 20 + (patch.radius - 20) * Math.min(1, Math.max(0, (time - patch.begins) / 1900));
}
