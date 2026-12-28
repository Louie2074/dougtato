import type { RunState } from './run';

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
};
export function statusEffects(r: Pick<RunState,'floor'|'clock'|'hexes'|'shield'>){
  const tags:string[]=[];
  if(r.shield && r.shield>=1)tags.push('Shield '+Math.floor(r.shield));
  const clock=r.clock?.filter(f=>f>=r.floor);
  if(clock?.length)tags.push('Timekeeper '+clock.length+'F');
  for(const h of r.hexes??[])if(h.start<=r.floor && h.end>=r.floor)
    tags.push(({10:'Plague',11:'Jam',12:'Dark',15:'Horde'} as Record<number,string>)[h.k]+' '+(h.end-r.floor+1)+'F');
  return tags.join('  ');
}
