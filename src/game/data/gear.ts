export const items = {
  vitality: ['Hearty Stew', '+20 maximum HP', 36],
  plating: ['Scrap Plate', 'Take 2 less damage per hit', 38],
  boots: ['Worn Boots', '+18 movement speed', 30],
  newboots: ['New Boots', '+22 movement speed', 64],
  ultraboots: ['Ultra Boots', '+26 movement speed', 102],
  gloves: ['Iron Grip', '+2 pistol damage', 32],
  spring: ['Watch Spring', '+8% firing rate', 35],
  powder: ['Gunpowder', '+20 bullet speed', 20],
  clover: ['Clover', '+3% critical hit chance', 35],
  fang: ['Wolf Fang', '+5 damage on critical hits', 25],
  medal: ['Hunter Pin', '+6 pistol damage against bosses', 45],
  purse: ['Coin Purse', '+1 gold per kill', 65],
  map: ['Treasure Map', '+5 gold when taking stairs', 30],
  rations: ['Rations', 'Heal 5 HP when taking stairs', 32],
  bandage: ['Bandage', 'Recover 1 HP every 4 seconds', 42],
  charm: ['Ghost Charm', '+50 ms immunity after damage', 36],
  clock: ['Hourglass', 'Recharge abilities 10% faster', 40],
  flask: ['Life Flask', 'Heal 3 HP per ability cast', 42],
  battery: ['Battery', '+8 damage to offensive abilities', 36],
  spikes: ['Thorn Vest', 'Return 8 damage on contact hits', 38],
} as const;
export type Item = keyof typeof items;
export const itemIds = Object.keys(items) as Item[];
export type Inventory = Partial<Record<Item, number>>;
export const itemCount = (bag: Inventory) => Object.values(bag).reduce((n, v) => n + v, 0);

export const abilities = {
  blink: ['Blink', 'Blink 85px toward aim, briefly immune', 5, 40],
  shield: ['Aegis', 'Ignore damage for 3 seconds', 14, 55],
  heal: ['Mend', 'Restore 30 HP', 16, 50],
  pulse: ['Shockwave', 'Deal 45 damage within 80px', 7, 45],
  frost: ['Ice Age', 'Freeze all current enemies for 3s', 12, 60],
  storm: ['Sunburst', 'Fire 16 pistol shots in a circle', 8, 55],
  strike: ['Meteor', 'Deal 100 damage within 48px of aim', 9, 65],
  purge: ['Deflect', 'Clear enemy shots and gain 1s immunity', 6, 35],
  bolt: ['Smite', 'Deal 130 damage to the closest enemy', 10, 65],
  rush: ['Overdrive', 'Double pistol fire rate for 5s', 15, 70],
} as const;
export type Ability = keyof typeof abilities;
export const abilityIds = Object.keys(abilities) as Ability[];
export const gearColors = ['#ffcf62', '#78e4b4', '#caa0ff'];
