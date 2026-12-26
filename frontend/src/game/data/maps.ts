export type MapTheme = {
  id: string;
  name: string;
  tile: string;
  prop: string;
  tint: number;
};

export const MAPS: MapTheme[] = [
  { id: 'forest', name: 'Forest', tile: 'tile-forest', prop: 'prop-tree', tint: 0xffffff },
  { id: 'castle', name: 'Castle', tile: 'tile-castle', prop: 'prop-banner', tint: 0xffffff },
  { id: 'grave', name: 'Graveyard', tile: 'tile-grave', prop: 'prop-tomb', tint: 0xffffff },
  { id: 'dungeon', name: 'Dungeon', tile: 'tile-dungeon', prop: 'prop-rock', tint: 0xffffff },
  { id: 'swamp', name: 'Swamp', tile: 'tile-swamp', prop: 'prop-tree', tint: 0xdde8cc },
  { id: 'ruins', name: 'Ruins', tile: 'tile-ruins', prop: 'prop-rock', tint: 0xffffff },
  { id: 'snow', name: 'Snowfield', tile: 'tile-snow', prop: 'prop-rock', tint: 0xffffff },
  { id: 'desert', name: 'Desert', tile: 'tile-desert', prop: 'prop-rock', tint: 0xffffff },
  { id: 'cave', name: 'Cave', tile: 'tile-cave', prop: 'prop-rock', tint: 0xffffff },
  { id: 'garden', name: 'Garden', tile: 'tile-garden', prop: 'prop-tree', tint: 0xffffff },
];

export function randomMap(): MapTheme {
  return MAPS[Math.floor(Math.random() * MAPS.length)];
}
