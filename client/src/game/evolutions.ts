import { hasMod, luck, modLimit, type RunState } from './run';
import { isAttachment } from './data/modifiers';
import { isCurse, items, type Item } from './data/gear';

export const paths = {
  Doug: ['Paladin', 'Battlemage'],
  Scout: ['Phantom', 'Speedster'],
  Tank: ['Juggernaut', 'Fortress'],
  Engineer: ['Machinist', 'Overclocker'],
  Vampire: ['Blood Lord', 'Reaper'],
  Merchant: ['Tycoon', 'Smuggler'],
  Gunslinger: ['Desperado', 'Deadeye'],
  Demolitionist: ['Nuclear', 'Cluster'],
  Gambler: ['Lucky Star', 'High Roller'],
  Medic: ['Surgeon', 'Combat Medic'],
  Necromancer: ['Lich', 'Gravekeeper'],
  Summoner: ['Beastmaster', 'Spirit Guide'],
  Alchemist: ['Toxicologist', 'Transmuter'],
  Frostborn: ['Glacier', 'Blizzard'],
  Monk: ['Ascetic', 'Iron Fist'],
  Gunsmith: ['Artificer', 'Gunslinger Prime'],
  Berserker: ['Ravager', 'Bloodguard'],
  Golem: ['Obsidian', 'Granite'],
  'Cursed Knight': ['Oathbreaker', 'Penitent'],
  Chronomancer: ['Time Weaver', 'Paradox'],
  Scavenger: ['Scrapper', 'Prospector'],
  Pacifist: ['Peacemaker', 'Guardian'],
} as const;
export type Evolution = typeof paths[keyof typeof paths][number];
export const evolutions: Record<Evolution, [string,string,string]> = {
  Paladin: ['#ffd764','Gain 20 shield at the start','of each floor.'],
  Battlemage: ['#ac9aff','Ability cooldowns are 30% shorter.','Pulses and fire dashes gain 20 power.'],
  Phantom: ['#ac8cff','Gain 12% dodge. After dodging,','vanish and evade hits for 1.2s.'],
  Speedster: ['#42ffdc','Gain 1% damage for every 4','points of movement speed.'],
  Juggernaut: ['#ff8956','Ram enemies for 40 damage.','Triggers every 0.5s on contact.'],
  Fortress: ['#97dfff','Gain 10 armor while stationary.','Move to drop the stance.'],
  Machinist: ['#ffe06a','Gain 8% damage for every','equipped attachment.'],
  Overclocker: ['#ff6f94','Gain 30% fire rate and','20% bullet speed.'],
  'Blood Lord': ['#ff527b','Overhealing builds a shield','up to 20% of your max HP.'],
  Reaper: ['#e2a1ff','Deal 50% more damage to foes','below half health.'],
  Tycoon: ['#ffcf62','Earn 5% interest after each floor.','Maximum 20 gold per floor.'],
  Smuggler: ['#5af5c2','One fresh offer per shop roll','costs an extra 40% less.'],
  Desperado: ['#ffa36b','Critical rifle hits fire a bonus','bullet. 0.15s cooldown.'],
  Deadeye: ['#91eaff','Critical hits deal triple damage','instead of double.'],
  Nuclear: ['#fcff6e','Increase blast radius by 40%.','Explosions cover more ground.'],
  Cluster: ['#ff8249','Blasts trigger three smaller blasts','for 25% damage each.'],
  'Lucky Star': ['#9dffaa','Gain 25 Luck and 10% dodge.','Luck caps at 100.'],
  'High Roller': ['#ff86cf','One in four hits deals','double damage.'],
  Surgeon: ['#79f7d8', '+25% healing and +4 regen.', 'Overhealing builds a shield.'],
  'Combat Medic': ['#ff9d89', '+20% recharge. Healing shots.', '+20% damage above half HP.'],
  Lich: ['#d49dff', '+1% drain. Gain 1% damage per', '30 kills, up to 30%.'],
  Gravekeeper: ['#a3e487', '+40 max HP and +4 armor', 'below half health.'],
  Beastmaster: ['#ffd576', '+12% speed and +10% damage', 'per equipped ability.'],
  'Spirit Guide': ['#a2efeb', '+30% ability recharge', 'and +5 regen.'],
  Toxicologist: ['#adf984', '+12% crit chance and', '+18% attack speed.'],
  Transmuter: ['#ffce7e', '+15 Luck. Gain 1% damage per', '3 Luck, up to 28%.'],
  Glacier: ['#b4efff', '+6 armor at the cost of', '8% movement speed.'],
  Blizzard: ['#88c6ff', '+25% attack speed and', '+12% movement speed.'],
  Ascetic: ['#f5d394', '+2 armor per empty mod slot,', 'up to 8 armor.'],
  'Iron Fist': ['#ff9468', '+5% crit and +8% damage per', 'empty mod slot, up to 32%.'],
  Artificer: ['#73efec', '+15% recharge and +7% damage', 'per active attachment.'],
  'Gunslinger Prime': ['#ffc795', '+15% attack speed. Active mods', 'except attachments add 4% dmg.'],
  Ravager: ['#ff7a70', '+45% damage while below', 'half health.'],
  Bloodguard: ['#ffb3a1', '+1% drain. Below half health,', 'gain 6 armor.'],
  Obsidian: ['#c19dfa', '+1% damage per 8 max HP,', 'up to 32%.'],
  Granite: ['#d0dbec', '+50 max HP and', '+3 armor.'],
  Oathbreaker: ['#fa8597', '+12% damage per curse,', 'up to 36%.'],
  Penitent: ['#ffe8ae', '+2 armor per curse and', '+20% healing.'],
  'Time Weaver': ['#88ece7', 'Abilities recharge', '40% faster.'],
  Paradox: ['#a48fff', '+35% attack speed but', '15% slower ability recharge.'],
  Scrapper: ['#f0be78', '+3% damage per distinct', 'common item, up to 30%.'],
  Prospector: ['#ffdf61', '+25% enemy gold', 'and +20 Luck.'],
  Peacemaker: ['#94edb8', '+20% movement speed', 'and +6 regen.'],
  Guardian: ['#fff192', '+2 armor. Deal 40% more', 'damage on boss floors.'],
};

const bonuses: Partial<Record<Evolution, NonNullable<RunState['bonuses']>>> = {
  'Lucky Star': { luck: 25 }, Surgeon: { regen: 4 }, Lich: { drain: 1 }, Gravekeeper: { hp: 40 },
  Beastmaster: { speed: 12 }, 'Spirit Guide': { regen: 5 }, Toxicologist: { crit: 12, rate: 18 },
  Transmuter: { luck: 15 }, Glacier: { speed: -8 }, Blizzard: { rate: 25, speed: 12 },
  'Iron Fist': { crit: 5 }, 'Gunslinger Prime': { rate: 15 }, Bloodguard: { drain: 1 },
  Granite: { hp: 50 }, Paradox: { rate: 35 }, Prospector: { gold: 25, luck: 20 },
  Peacemaker: { speed: 20, regen: 6 },
};

export function applyPathBonus(run: RunState, path: Evolution, factor: 1 | -1 = 1) {
  const b = run.bonuses ??= {};
  const extra = bonuses[path];
  if (extra) for (const key of Object.keys(extra) as (keyof typeof b)[]) b[key] = (b[key] ?? 0) + factor * extra[key]!;
}

const curses = (r: RunState) => Object.keys(r.items).filter(id => isCurse(id) && r.items[id as Item]).length;
const empty = (r: RunState) => Math.max(0, Math.min(4, modLimit(r) - r.modifiers.length));

export function pathDamage(r: RunState) {
  switch (r.evolution) {
    case 'Combat Medic': return r.hp > r.maxHp / 2 ? 1.2 : 1;
    case 'Lich': return 1 + Math.min(30, Math.floor(r.kills / 30)) / 100;
    case 'Beastmaster': return 1 + .1 * r.equipped.filter(Boolean).length;
    case 'Transmuter': return 1 + Math.min(28, Math.floor(luck(r) / 3)) / 100;
    case 'Iron Fist': return 1 + .08 * empty(r);
    case 'Artificer': return 1 + .07 * r.modifiers.filter(id => isAttachment(id) && hasMod(id, r)).length;
    case 'Gunslinger Prime': return 1 + .04 * r.modifiers.filter(id => !isAttachment(id) && hasMod(id, r)).length;
    case 'Ravager': return r.hp < r.maxHp / 2 ? 1.45 : 1;
    case 'Obsidian': return 1 + Math.min(32, Math.floor(r.maxHp / 8)) / 100;
    case 'Oathbreaker': return 1 + Math.min(3, curses(r)) * .12;
    case 'Scrapper': return 1 + Math.min(10, Object.keys(r.items).filter(id => r.items[id as Item] && items[id as Item][3] === 1).length) * .03;
    case 'Guardian': return r.floor > 0 && r.floor % 10 === 0 ? 1.4 : 1;
    default: return 1;
  }
}

export function pathArmor(r: RunState) {
  switch (r.evolution) {
    case 'Glacier': return 6;
    case 'Ascetic': return 2 * empty(r);
    case 'Gravekeeper': return r.hp < r.maxHp / 2 ? 4 : 0;
    case 'Bloodguard': return r.hp < r.maxHp / 2 ? 6 : 0;
    case 'Granite': return 3;
    case 'Penitent': return 2 * curses(r);
    case 'Guardian': return 2;
    default: return 0;
  }
}

export const pathHealing = (r: RunState) => r.evolution === 'Surgeon' ? 1.25 : r.evolution === 'Penitent' ? 1.2 : 1;
export const pathRecharge = (r: RunState) => r.evolution === 'Time Weaver' ? 1.4 : r.evolution === 'Paradox' ? .85 :
  r.evolution === 'Combat Medic' ? 1.2 : r.evolution === 'Spirit Guide' ? 1.3 : r.evolution === 'Artificer' ? 1.15 : 1;

export function statusEffects(r: Pick<RunState,'floor'|'clock'|'hexes'|'shield'>){
  const tags:string[]=[];
  if(r.shield && r.shield>=1)tags.push('Shield '+Math.floor(r.shield));
  const clock=r.clock?.filter(f=>f>=r.floor);
  if(clock?.length)tags.push('Timekeeper '+clock.length+'F');
  for(const h of r.hexes??[])if(h.start<=r.floor && h.end>=r.floor)
    tags.push(({10:'Plague',11:'Jam',12:'Dark',15:'Horde'} as Record<number,string>)[h.k]+' '+(h.end-r.floor+1)+'F');
  return tags.join('  ');
}
