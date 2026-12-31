// Appended to the original roster. Character indices are part of saved runs.
export const newHeroes = [
  { name: 'Medic', desc: '+25% healing / Mend helps allies', hp: 90, speed: 80, damage: 9 },
  { name: 'Necromancer', desc: 'Raise up to 3 fallen foes for 8s', hp: 80, speed: 75, damage: 9 },
  { name: 'Summoner', desc: 'A familiar per region / starts with 1', hp: 85, speed: 75, damage: 8 },
  { name: 'Alchemist', desc: 'Kills spread poison / +50% status time', hp: 90, speed: 74, damage: 9 },
  { name: 'Frostborn', desc: 'Crits chill / +25% vs cold foes', hp: 95, speed: 70, damage: 10 },
  { name: 'Monk', desc: '+8% damage per empty mod slot', hp: 90, speed: 90, damage: 8 },
  { name: 'Gunsmith', desc: '4 attachments / 2 other mods', hp: 95, speed: 75, damage: 10 },
  { name: 'Berserker', desc: 'Low HP adds up to 45% power and rate', hp: 115, speed: 75, damage: 9 },
  { name: 'Golem', desc: '+1 attack per 15 max HP / no regen', hp: 135, speed: 56, damage: 5 },
  { name: 'Cursed Knight', desc: 'Starts cursed / +15% damage per curse', hp: 105, speed: 74, damage: 7 },
  { name: 'Chronomancer', desc: 'Slows nearby shots / +20% recharge', hp: 85, speed: 78, damage: 10 },
  { name: 'Scavenger', desc: '+1 attack per 6 objects smashed, max 12', hp: 95, speed: 81, damage: 9 },
  { name: 'Pacifist', desc: 'Gold for survivors / +25% boss damage', hp: 110, speed: 86, damage: 8 },
] as const;
