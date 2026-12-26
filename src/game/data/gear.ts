export const items = {
  vitality: ['Hearty Stew', '+20 maximum HP', 34, 1],
  plating: ['Scrap Plate', 'Take 2 less damage per hit', 56, 2],
  boots: ['Worn Boots', '+18 movement speed', 30, 1],
  newboots: ['New Boots', '+22 movement speed', 52, 2],
  ultraboots: ['Ultra Boots', '+26 movement speed', 84, 3],
  gloves: ['Iron Grip', '+2 pistol damage', 28, 1],
  spring: ['Watch Spring', '+8% firing rate', 26, 1],
  powder: ['Gunpowder', '+20 bullet speed', 18, 1],
  clover: ['Clover', '+3% critical hit chance', 26, 1],
  fang: ['Wolf Fang', '+5 damage on critical hits', 20, 1],
  medal: ['Hunter Pin', '+6 pistol damage against bosses', 44, 2],
  purse: ['Coin Purse', '+1 gold per kill', 96, 3],
  map: ['Treasure Map', '+5 gold when taking stairs', 52, 2],
  rations: ['Rations', 'Heal 5 HP when taking stairs', 46, 2],
  bandage: ['Bandage', 'Recover 1 HP every 4 seconds', 78, 3],
  charm: ['Ghost Charm', '+50 ms immunity after damage', 24, 1],
  clock: ['Hourglass', 'Recharge abilities 10% faster', 48, 2],
  flask: ['Life Flask', 'Heal 3 HP per ability cast', 82, 3],
  battery: ['Battery', '+8 damage to offensive abilities', 30, 1],
  spikes: ['Thorn Vest', 'Return 8 damage on contact hits', 42, 2],
} as const;
export type Item = keyof typeof items;
export const itemIds = Object.keys(items) as Item[];
export type Inventory = Partial<Record<Item, number>>;
export const itemCount = (bag: Inventory) => Object.values(bag).reduce((n, v) => n + v, 0);

export const abilities = {
  blink: ['Blink', 'Blink 85px toward aim, briefly immune', 5, 42, 1],
  shield: ['Aegis', 'Ignore damage for 3 seconds', 14, 94, 3],
  heal: ['Mend', 'Restore 30 HP', 16, 60, 2],
  pulse: ['Shockwave', 'Deal 45 damage within 80px', 7, 38, 1],
  frost: ['Ice Age', 'Freeze all current enemies for 3s', 12, 86, 3],
  storm: ['Sunburst', 'Fire 16 pistol shots in a circle', 8, 56, 2],
  strike: ['Meteor', 'Deal 100 damage within 48px of aim', 9, 68, 2],
  purge: ['Deflect', 'Clear enemy shots and gain 1s immunity', 6, 36, 1],
  bolt: ['Smite', 'Deal 130 damage to the closest enemy', 10, 46, 1],
  rush: ['Overdrive', 'Double pistol fire rate for 5s', 15, 98, 3],
} as const;
export type Ability = keyof typeof abilities;
export const abilityIds = Object.keys(abilities) as Ability[];
export const gearColors = ['#ffcf62', '#78e4b4', '#caa0ff'];
