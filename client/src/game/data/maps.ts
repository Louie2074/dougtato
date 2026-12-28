import { finalBoss, minibosses } from './minibosses';

const districts = [
  { name: 'Iron Foundry', boss: minibosses[10], base: '#391d27', tile: '#522934', edge: '#77303a' },
  { name: 'Amber Hive', boss: minibosses[20], base: '#3d251b', tile: '#59371c', edge: '#89521d' },
  { name: 'Frost Citadel', boss: minibosses[30], base: '#132338', tile: '#1c3550', edge: '#2c5476' },
  { name: 'Blight Marsh', boss: minibosses[40], base: '#122922', tile: '#203e2d', edge: '#36603a' },
  { name: 'Void Rift', boss: minibosses[50], base: '#211632', tile: '#31204b', edge: '#523074' },
  { name: 'Prism Sanctum', boss: finalBoss, base: '#121529', tile: '#242640', edge: '#444162' },
];

const terraces = [
  ['Moss Garden', 'Oldwood', 'Flooded Ruins', 'Copper Town', 'Ember Gates'],
  ['Daisy Downs', 'Rose Arbor', 'Nectar Falls', 'Sun Orchard', 'Amber Gates'],
  ['Snow Pines', 'Glacier Lake', 'Frost Falls', 'Silent Peaks', 'Crystal Gates'],
  ['Fern Basin', 'Lily Pools', 'Lost Aqueduct', 'Emerald Jungle', 'Mire Gates'],
  ['Duskwood', 'Sky Isles', 'Star Falls', 'Moon Shards', 'Astral Gates'],
  ['Ash Garden', 'Broken Hive', 'Inverted Ice', 'Split Sky', 'Prism Gates'],
];

const chambers = ['The Crucible', 'Royal Comb', 'Ice Throne', 'Plague Altar', 'Event Horizon', 'Crown of Light'];

const stageTracks = ['foundry', 'hive', 'citadel', 'marsh', 'rift', 'sanctum'] as const;

export function mapForFloor(floor: number) {
  const index = Math.floor((Math.max(1, floor) - 1) / 10);
  const stage = Math.max(1, floor) - index * 10;
  const name = stage === 10 ? chambers[index] : terraces[index][stage - 1] ?? districts[index].name;
  return { ...districts[index], index, name, stage };
}

export function stageMusic(floor: number, boss = false) {
  const index = Math.floor((Math.max(1, floor) - 1) / 10);
  return `music-${stageTracks[index]}${boss ? '-boss' : ''}`;
}
