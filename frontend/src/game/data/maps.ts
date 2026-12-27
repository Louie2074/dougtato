import { finalBoss, minibosses } from './minibosses';

const districts = [
  { name: 'Iron Foundry', boss: minibosses[10], base: '#391d27', tile: '#522934', edge: '#77303a' },
  { name: 'Amber Hive', boss: minibosses[20], base: '#3d251b', tile: '#59371c', edge: '#89521d' },
  { name: 'Frost Citadel', boss: minibosses[30], base: '#132338', tile: '#1c3550', edge: '#2c5476' },
  { name: 'Blight Marsh', boss: minibosses[40], base: '#122922', tile: '#203e2d', edge: '#36603a' },
  { name: 'Void Rift', boss: minibosses[50], base: '#211632', tile: '#31204b', edge: '#523074' },
  { name: 'Prism Sanctum', boss: finalBoss, base: '#121529', tile: '#242640', edge: '#444162' },
];

const stageTracks = ['foundry', 'hive', 'citadel', 'marsh', 'rift', 'sanctum'] as const;

export function mapForFloor(floor: number) {
  const index = Math.floor((Math.max(1, floor) - 1) / 10);
  return { ...districts[index], stage: Math.max(1, floor) - index * 10 };
}

export function stageMusic(floor: number, boss = false) {
  const index = Math.floor((Math.max(1, floor) - 1) / 10);
  return `music-${stageTracks[index]}${boss ? '-boss' : ''}`;
}
