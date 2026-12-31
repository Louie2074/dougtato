import { outdoors } from './data/floors';
import { LEFT, RIGHT, BOTTOM } from './field';
import type { Position } from './campaign';

const regional = ['barrel', 'furnace', 'comb', 'frost', 'fungus', 'riftstone'] as const;
export const relics=['pearl','rod','urn','seed','flywheel','chalice','ossuary'] as const;
export type ObjectKind = typeof relics[number] | (typeof regional)[number] | 'crate';
export type Breakable = Position & {
  id: number;
  kind: ObjectKind;
  hp: number;
  max: number;
  trigger?: number;
  end?: number;
  tick?: number;
};
export const reachOf = { pearl:56, rod:72, urn:48, seed:51, flywheel:48, chalice:57, ossuary:41, barrel: 52, furnace: 45, comb: 29, frost: 58, fungus: 54, riftstone: 70, crate: 0 };
export function scatter(floor: number, top: number, depth=floor,draw=Math.random,deck?:readonly number[]): Breakable[] {
  // One object per sector, with an empty landing around the stairs.
  const objects: Breakable[] = [];
  const district = floor > 60 ? 5 : Math.floor((floor - 1) / 10);
  const offset = Math.floor(draw() * 6);
  for (let i = outdoors(floor) ? 5 : 0; i < 6; i++) {
    const sector = (offset + i) % 6;
    const x = LEFT + (((sector % 3) + 0.2 + draw() * 0.6) * (RIGHT - LEFT)) / 3;
    const y = top + ((Math.floor(sector / 3) + 0.15 + draw() * 0.56) * (BOTTOM - top)) / 2;
    const biome = floor>1000 ? (Math.ceil((floor-1000)/10)*10) : deck?.[i];
    const kind =
      i === 5 ? 'crate' : biome ? (biome>60?relics[biome/10-7]:regional[biome===10?i%2:biome/10]) : district === 5 ? regional[(i + offset) % 6] : regional[district === 0 ? i % 2 : district + 1];
    const max = kind === 'crate' ? 10 : 14 + Math.floor(depth * 0.65);
    objects.push({
      kind,
      x,
      y: Math.abs(x - 240) < 65 && Math.abs(y - 140) < 64 ? top + 42 : y,
      id: -10000 - i,
      hp: max,
      max,
    });
  }
  return objects;
}
