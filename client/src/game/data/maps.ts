import { districtFor } from './floors';
import { finalBoss, minibosses, guardians } from './minibosses';

export const districts = [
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
  {
    name: 'Sunken Kingdom', boss: guardians[70], base: '#0b2740', tile: '#144459', edge: '#287578',
    track: 'leviathan', chamber: 'Blue Sepulchre',
    terraces: ['Tide Pools', 'Salt Wharf', 'Kelp Forest', 'Pearl Divers', 'Drowned Steps'],
  },
  {
    name: 'Storm Peaks', boss: guardians[80], base: '#211d44', tile: '#333365', edge: '#59598d',
    track: 'roc', chamber: 'Thunderhead',
    terraces: ['Wind Farm', 'Cloud Orchard', 'Split Summit', 'Sky Bridges', 'Beacon Ridge'],
  },
  {
    name: 'Forgotten Sands', boss: guardians[90], base: '#4d2c23', tile: '#784728', edge: '#a97445',
    track: 'pharaoh', chamber: 'Vault of Noon',
    terraces: ['Salt Flats', 'Oasis', 'Sinking Camp', 'Obelisk Field', 'Sun Gate'],
  },
  {
    name: 'Ancient Wilds', boss: guardians[100], base: '#102d29', tile: '#214637', edge: '#416941',
    track: 'treant', chamber: 'Heartwood',
    terraces: ['Fiddlehead Fen', 'Canopy Walk', 'Fallen Titan', 'Amber Grove', 'Mossy Arch'],
  },
  {
    name: 'Clockwork City', boss: guardians[110], base: '#292634', tile: '#403545', edge: '#70545a',
    track: 'automaton', chamber: 'The Escapement',
    terraces: ['Scrap Fields', 'Brass Bazaar', 'Viaduct', 'Rooftop Rails', 'Gear Lift'],
  },
  {
    name: 'Crimson Cathedral', boss: guardians[120], base: '#321428', tile: '#51213c', edge: '#823054',
    track: 'bishop', chamber: 'Scarlet Choir',
    terraces: ['Rose Cemetery', 'Pilgrim Camp', 'Chalice Court', 'Bell Garden', 'Red Cloister'],
  },
  {
    name: 'Bone Catacombs', boss: guardians[130], base: '#162133', tile: '#25344a', edge: '#44606a',
    track: 'lichKing', chamber: 'Ossuary',
    terraces: ['Greenfire Heath', 'Raven Crags', 'Fossil Shore', 'Pale Cairns', 'Skull Gate'],
  },
];

export function mapForFloor(floor: number) {
  const index = districtFor(floor);
  const stage = (Math.max(1, floor) - 1) % 10 + 1;
  const { track, chamber, terraces, ...map } = districts[index];
  const name = stage === 10 ? chamber : terraces[stage - 1] ?? map.name;
  const waterfalls = index === 1 && stage === 3 ? [79] : index === 3 && stage === 4 ? [73, 271] : [];
  return { ...map, index, name, stage, waterfalls };
}

export function stageMusic(floor: number, boss = false) {
  if (boss && floor%10===0 && districts[districtFor(floor)]?.boss.key==='warden') return 'music-warden-boss';
  return `music-${districts[districtFor(floor)]?.track}${boss ? '-boss' : ''}`;
}
