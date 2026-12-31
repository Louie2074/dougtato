import { items, type Item } from './gear';
import { MODIFIER_BY_ID, type ModifierId, type Modifier } from './modifiers';

export const weaponIds = ['rifle', 'revolver', 'smg', 'shotgun', 'sniper', 'crossbow', 'arcRifle', 'minigun', 'plasmaRifle', 'sawblade',
  'sword', 'daggers', 'hammer', 'spear', 'battleaxe', 'whip'] as const;
export type WeaponId = typeof weaponIds[number];
export const isWeapon = (id: unknown): id is WeaponId => typeof id === 'string' && Object.hasOwn(weapons, id);

function ranged(name: string, desc: string, color: number, damage: number, delay: number, speed: number, crit = 0, pierce = 1, pellets = 1, spread = 0) {
  return { name, desc, color, damage, delay, speed, crit, pierce, pellets, spread, reach: 0, arc: 0, windup: 0, active: 0 };
}
function melee(name: string, desc: string, color: number, damage: number, delay: number, reach: number, arc: number, windup: number, active: number) {
  return { ...ranged(name, desc, color, damage, delay, 0), reach, arc, windup, active };
}

export const spinUpMs = 1100;
export const minigunMove = .75;
export const spunRate = (delay: number) => 1000 / Math.max(75, delay / 2);

export const weapons = {
  rifle: ranged('Assault Rifle', 'Steady fire • Single target', 0xffdc77, 10, 280, 180),
  revolver: ranged('Revolver', 'Frequent crits • Slow follow-up', 0xffa068, 17, 510, 265, 15),
  smg: ranged('SMG', 'Rapid hits • Light rounds', 0x9af5be, 4, 110, 205),
  shotgun: ranged('Shotgun', 'Five pellets • Best up close', 0xff9161, 6, 680, 185, 0, 1, 5, .64),
  sniper: ranged('Sniper Rifle', 'Precision crits • Long recovery', 0xacebff, 32, 1040, 455, 20, 2),
  crossbow: ranged('Crossbow', 'Pierces three • Strong knockback', 0xade071, 22, 680, 235, 0, 3),
  arcRifle: ranged('Arc Rifle', 'Jumps between targets • Weak alone', 0x7edfff, 10, 390, 245),
  minigun: ranged('Minigun', `Spin-up ${spinUpMs/1000}s • Move ${(1-minigunMove)*100}% slower while firing`, 0xffca68, 5, 190, 205),
  plasmaRifle: ranged('Plasma Rifle', 'Charged volleys • Builds heat', 0xd295ff, 13, 340, 210),
  sawblade: ranged('Sawblade Launcher', 'Bounces off walls • Slow blades', 0xffbb92, 14, 445, 152),
  sword: melee("Knight's Sword", 'Every third swing hits harder', 0x89e5ff, 15, 405, 48, 2.15, 65, 125),
  daggers: melee('Twin Daggers', 'Alternating flank attacks • Short reach', 0xa6f389, 7, 155, 32, 1.65, 24, 65),
  hammer: melee('Warhammer', 'Staggers an area • Long wind-up', 0xffbb62, 35, 850, 52, 1.45, 310, 130),
  spear: melee('Spear', 'Long thrust through a line • Narrow', 0xff8688, 17, 440, 83, .32, 82, 100),
  battleaxe: melee('Battleaxe', 'Crowd bonus • Slow, broad cleave', 0xf79772, 21, 580, 55, 2.75, 158, 148),
  whip: melee('Chain Whip', 'Strong at the tip • Weak up close', 0xe0a7ff, 13, 345, 73, 1.95, 78, 128),
} as const;
type Loadout = { weapon?: WeaponId };
export const weaponOf = (run: Loadout) => weapons[run.weapon ?? 'rifle'];
export const meleeWeapon = (run: Loadout) => weaponOf(run).reach > 0;

export const weaponKey = (run: Loadout) => !run.weapon || run.weapon === 'rifle' ? 'gun' : 'weapon-' + run.weapon;
export function weaponStats(id: WeaponId) {
  const w = weapons[id];
  const rate = (1000 / w.delay).toFixed(1) + (id === 'minigun' ? ' → ' + spunRate(w.delay).toFixed(1) : '');
  return (w.pellets > 1 ? w.pellets + '×' : '') + w.damage + ' damage · ' + rate + '/s · ' +
    (w.reach ? w.reach + 'px reach · ' + w.windup + 'ms wind-up' : w.speed + 'px/s' + (w.crit ? ' · +' + w.crit + '% crit' : ''));
}

// Keep the shared IDs for buying, saving, fitting and selling.
const techniques: Partial<Record<ModifierId, [string, string]>> = {
  lead: ['Heavy Hilt', '+20% damage, -15% attack rate'],
  tracer: ['Rhythm Strike', 'Every 5th swing +50%'],
  cluster: ['Cluster Edge', 'Every 6th swing splits on hit'],
  rear: ['Backswing', 'Strike behind you too'],
  burst: ['Echo Strike', 'Swing again after 120ms'],
  wide: ['Broad Edge', 'Widen your arc by 29°'],
  bounce: ['Perfect Parry', 'Block a shot in reach on wind-up or first 80ms'],
  explode: ['Blast Pommel', 'Hits trigger explosions'],
  poison: ['Rot Coating', 'Hits leave a damage rot'],
  pierce: ['Extended Grip', '+14px reach'],
  split: ['Fan Cut', 'Widen your arc by 46°'],
  side: ['Crosscut', 'Half-power swings on both sides'],
  accelerate: ['Quick Hands', '+20% attack speed'],
  return: ['Reverse Cut', 'Backwards echo after 210ms'],
  spiral: ['Whirlwind', 'Every third swing covers 360°'],
  redirect: ['Follow Through', 'Hit another foe within 60px'],
  drill: ['True Strike', '+30% near center of swing'],
  orbit: ['Ring Guard', 'Pulse for 30% damage each attack'],
  scorch: ['Ember Edge', 'Ignite on hit for 2s'],
  grow: ['Keen Point', '+25% damage at the tip'],
  replicate: ['Mirror Strike', 'Echo every fourth swing'],
  storm: ['Storm Pulse', '40% lightning pulse every third swing'],
  singularity: ['Graviton', 'Pull enemies on impact'],
  fractal: ['Splinter Edge', 'Splash for 35% damage'],
  barrel: ['Long Haft', '+15px reach'],
  wobble: ['Wild Sweep', 'Widen your arc by 40°'],
  serrated: ['Serrated Edge', 'Bleed foes for 2s'],
  freeze: ['Frost Coating', 'Freeze non-boss foes for 1.5s'],
  chain: ['Chain Lightning', 'Hits jump to a nearby foe'],
  shred: ['Armor Break', 'Foes take +15% for 2s'],
  wavegun: ['Shockwave Pommel', 'Repel foes every 4s attacking'],
  flamethrower: ['Flame Nozzle', 'Fire a short cone as you attack'],
};
export function weaponMod(id: ModifierId, run: Loadout): Modifier {
  const mod = MODIFIER_BY_ID[id];
  if (run.weapon==='sawblade' && id==='bounce') return {...mod, desc:'+50% damage after first wall bounce'};
  if (run.weapon==='arcRifle' && id==='chain') return {...mod, desc:'Second arc for 40% damage'};
  if (run.weapon==='crossbow' && id==='knockback') return {...mod, desc:'Bolts shove for 350ms instead of 230ms'};
  if (!mod || !meleeWeapon(run)) return mod;
  const [name, desc] = techniques[id] ?? [mod.name.replace('Rounds', 'Edge'), mod.desc.replaceAll('volley', 'swing').replace('bullet kill','melee kill').replace('firing','attacking')];
  return { ...mod, name, desc };
}

export function itemEffect(id: Item, run: Loadout) {
  const desc = items[id][1].replaceAll('rifle', 'weapon');
  if (!meleeWeapon(run)) return desc;
  switch (id) {
    case 'lightweightAmmo': return '+10% attack speed';
    case 'huntersLens': return '+50% crit damage in outer 30%';
    case 'rangefinder': return '+5px melee reach';
    case 'powder': return '+3px melee reach';
    case 'range': return '+9px melee reach';
    case 'lens': return '+4 damage in outer 30% of reach';
    case 'tunnelVision': return '+0.75x crit, -15% melee reach';
    default: return desc.replaceAll('volley', 'swing').replace('shot damage','strike damage')
      .replace('shot dmg','strike dmg').replace('fire rate', 'attack rate').replace('firing rate', 'attack rate');
  }
}
