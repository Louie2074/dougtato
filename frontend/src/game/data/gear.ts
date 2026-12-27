export const curses = {
  devil: ["Devil's Contract", '+65% dmg, lose 1 HP every 5s', 92, 3],
  shackles: ['Golden Shackles', '+60% enemy gold, -25% speed', 76, 3],
  magazine: ['Forbidden Magazine', '2x fire rate, half shot damage', 48, 3],
  bloodMoney: ['Blood Money', 'Pay HP for cards, 1 per 4g', 64, 3],
  broken: ['Broken Crown', '2 legendary items, lose 1 slot', 136, 4],
} as const;
export const isCurse = (id: string) => Object.hasOwn(curses, id);
export const items = {
  ...curses,
  feather: ['Phoenix Feather', 'Revive once at half health', 145, 4],
  glass: ['Glass Cannon', '+100% damage, -40% max HP', 125, 4],
  blood: ['Blood Pact', 'Up to +100% damage as HP drops', 135, 4],
  idol: ['Golden Idol', '+20% gold from enemies', 150, 4],
  tiny: ['Tiny Titan', '30% smaller hitbox', 120, 4],
  vitality: ['Hearty Stew', '+20 maximum HP', 34, 1],
  plating: ['Scrap Plate', 'Take 2 less damage per hit', 56, 2],
  boots: ['Worn Boots', '+18 movement speed', 30, 1],
  newboots: ['New Boots', '+22 movement speed', 52, 2],
  ultraboots: ['Ultra Boots', '+26 movement speed', 84, 3],
  gloves: ['Iron Grip', '+2 rifle damage', 28, 1],
  spring: ['Watch Spring', '+8% firing rate', 26, 1],
  powder: ['Gunpowder', '+20 bullet speed', 18, 1],
  clover: ['Clover', '+3% critical hit chance', 26, 1],
  fang: ['Wolf Fang', '+5 damage on critical hits', 20, 1],
  medal: ['Hunter Pin', '+6 rifle damage against bosses', 44, 2],
  reserve: ['Heart Stone', '+65 maximum HP', 96, 3],
  rounds: ['Heavy Rounds', '+5 rifle damage', 52, 2],
  trigger: ['Quick Trigger', '+18% firing rate', 46, 2],
  bandage: ['Bandage', 'Recover 1 HP every 4 seconds', 78, 3],
  charm: ['Ghost Charm', '+50 ms immunity after damage', 24, 1],
  clock: ['Hourglass', 'Recharge abilities 10% faster', 48, 2],
  core: ['Tungsten Core', '+10 rifle damage', 82, 3],
  battery: ['Battery', '+8 Shockwave dmg & Fire Dash DPS', 30, 1],
  range: ['Long Barrel', '+0.6s bullet lifetime', 42, 2],
  boxing: ['Boxing Gloves', '+4 damage within 60px', 26, 1],
  lens: ['Binoculars', '+4 damage beyond 140px', 25, 1],
  penny: ['Lucky Penny', '+5% enemy gold', 35, 1],
  drink: ['Energy Drink', '+6 speed, +4% fire rate', 30, 1],
  goggles: ['Safety Goggles', '-1 floor hazard damage', 20, 1],
  aid: ['First Aid Kit', '+15% healing received', 39, 2],
  stone: ['Sharpening Stone', '+8 damage vs elites', 43, 2],
  rabbit: ['Rabbit Foot', '4% dodge per roll', 54, 2],
  adrenaline: ['Adrenaline', '+15% fire rate below half HP', 36, 2],
  vest: ['Reinforced Vest', '+25 max HP and +1 armor', 64, 2],
  vampire: ['Vampire Teeth', '1.5% life steal, diminishing', 108, 3],
  bounty: ['Bounty Contract', '+10 gold per boss kill', 24, 3],
  axe: ["Executioner's Axe", '+25% damage vs last 25% HP', 80, 3],
  skull: ['Berserker Skull', '+30% damage, -10 max HP', 98, 3],
  reactor: ['Pocket Reactor', '+15% recharge, +12 Shockwave dmg & Fire Dash DPS', 91, 3],
  dice: ['Loaded Dice', '+5 pts rare+ odds, cap 30', 92, 4],
  crown: ['Crown of Greed', '+1% dmg per 10g, max 50%', 130, 4],
  heart: ['Dragon Heart', '+100 HP, heal 2 every 4s', 156, 4],
  overclock: ['Overclock', '+50% fire rate, -15% shot dmg', 135, 4],
  titan: ["Titan's Blood", '+1 damage per 20 max HP', 138, 4],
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
  frost: ['Frost Aura', 'Freeze non-boss foes within 80px for 3s', 12, 86, 3],
  dash: ['Fire Dash', 'Dash toward aim, burn trail for 3s', 8, 56, 2],
  guard: ['Iron Skin', 'Take 8 less damage for 6s', 9, 68, 2],
  purge: ['Deflect', 'Clear nearby shots, guard for 1s', 6, 36, 1],
  sprint: ['Sprint', 'Double move speed for 4s', 10, 46, 1],
  renew: ['Renew', 'Heal 10 HP per second for 5s', 15, 98, 3],
} as const;
export type Ability = keyof typeof abilities;
export const abilityIds = Object.keys(abilities) as Ability[];
export const gearColors = ['#ffcf62', '#78e4b4', '#caa0ff'];
