import { districtFor } from './floors';
import { finalBoss, minibosses } from './minibosses';

const districts = [
  {
    name: 'Iron Foundry', boss: minibosses[10], base: '#391d27', tile: '#522934', edge: '#77303a',
    track: 'foundry', chamber: 'The Crucible',
    terraces: ['Moss Garden', 'Oldwood', 'Flooded Ruins', 'Copper Town', 'Ember Gates'],
  },
  {
    name: 'Amber Hive', boss: minibosses[20], base: '#3d251b', tile: '#59371c', edge: '#89521d',
    track: 'hive', chamber: 'Royal Comb',
    terraces: ['Daisy Downs', 'Rose Arbor', 'Nectar Falls', 'Sun Orchard', 'Amber Gates'],
  },
  {
    name: 'Frost Citadel', boss: minibosses[30], base: '#132338', tile: '#1c3550', edge: '#2c5476',
    track: 'citadel', chamber: 'Ice Throne',
    terraces: ['Snow Pines', 'Glacier Lake', 'Frost Falls', 'Silent Peaks', 'Crystal Gates'],
  },
  {
    name: 'Blight Marsh', boss: minibosses[40], base: '#122922', tile: '#203e2d', edge: '#36603a',
    track: 'marsh', chamber: 'Plague Altar',
    terraces: ['Fern Basin', 'Lily Pools', 'Lost Aqueduct', 'Emerald Jungle', 'Mire Gates'],
  },
  {
    name: 'Void Rift', boss: minibosses[50], base: '#211632', tile: '#31204b', edge: '#523074',
    track: 'rift', chamber: 'Event Horizon',
    terraces: ['Duskwood', 'Sky Isles', 'Star Falls', 'Moon Shards', 'Astral Gates'],
  },
  {
    name: 'Prism Sanctum', boss: finalBoss, base: '#121529', tile: '#242640', edge: '#444162',
    track: 'sanctum', chamber: 'Crown of Light',
    terraces: ['Ash Garden', 'Broken Hive', 'Inverted Ice', 'Split Sky', 'Prism Gates'],
  },
];

export function mapForFloor(floor: number) {
  const index = districtFor(floor);
  const stage = (Math.max(1, floor) - 1) % 10 + 1;
  const { track, chamber, terraces, ...map } = districts[index];
  const name = stage === 10 ? chamber : terraces[stage - 1] ?? map.name;
  const waterfalls = stage === 3 || (stage === 2 && (index === 2 || index === 3)) || (index === 3 && stage === 4);
  return { ...map, index, name, stage, waterfalls };
}

export function stageMusic(floor: number, boss = false) {
  return `music-${districts[districtFor(floor)]?.track}${boss ? '-boss' : ''}`;
}
