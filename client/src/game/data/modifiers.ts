export type Tier = 1 | 2 | 3 | 4;

export type ModifierId =
  | 'sidecar'
  | 'spark'
  | 'dart'
  | 'pocket'
  | 'scatter'
  | 'acid'
  | 'wavegun'
  | 'cryo'
  | 'tesla'
  | 'missile'
  | 'mortar'
  | 'plasma'
  | 'tracer'
  | 'lead'
  | 'hollow'
  | 'tips'
  | 'serrated'
  | 'barrel'
  | 'double'
  | 'wobble'
  | 'execution'
  | 'shred'
  | 'cluster'
  | 'leech'
  | 'volatile'
  | 'momentum'
  | 'side'
  | 'accelerate'
  | 'return'
  | 'shrapnel'
  | 'spiral'
  | 'redirect'
  | 'drill'
  | 'orbit'
  | 'scorch'
  | 'flamethrower'
  | 'grow'
  | 'grenade'
  | 'rail'
  | 'replicate'
  | 'storm'
  | 'singularity'
  | 'fractal'
  | 'rear'
  | 'burst'
  | 'wide'
  | 'bounce'
  | 'explode'
  | 'poison'
  | 'pierce'
  | 'split'
  | 'knockback'
  | 'freeze'
  | 'chain'
  | 'blackhole';

export type Modifier = {
  id: ModifierId;
  name: string;
  tier: Tier;
  cost: number;
  desc: string;
};

export const TIER_COLOR: Record<Tier, string> = {
  1: '#f4f0e6',
  2: '#6aa0d8',
  3: '#b07ad4',
  4: '#ffbb48',
};

const attachments = new Set<ModifierId>(['sidecar', 'spark', 'dart', 'pocket', 'scatter', 'acid', 'wavegun', 'cryo', 'tesla', 'missile', 'mortar', 'plasma', 'flamethrower', 'grenade', 'rail']);
export const isAttachment = (id: ModifierId) => attachments.has(id);
export const attachmentCount = (mods: readonly ModifierId[]) => mods.filter(isAttachment).length;
export const attachmentFull = (mods: readonly ModifierId[], id: ModifierId) =>
  isAttachment(id) && attachmentCount(mods) >= 3;

export function modWeights(floor: number): Record<Tier, number> {
  if (floor <= 20) return { 1: 65, 2: 27, 3: 7, 4: 1 };
  if (floor <= 40) return { 1: 45, 2: 35, 3: 16, 4: 4 };
  return { 1: 30, 2: 35, 3: 25, 4: 10 };
}

export const MODIFIERS: Modifier[] = [
  { id: 'rear', name: 'Backfire', tier: 1, cost: 32, desc: 'Also shoot behind you' },
  { id: 'burst', name: 'Echo Chamber', tier: 1, cost: 34, desc: 'Repeat shot after 120ms' },
  { id: 'wide', name: 'Big Bore', tier: 1, cost: 30, desc: 'Double bullet size' },
  { id: 'bounce', name: 'Rubber Core', tier: 2, cost: 62, desc: 'Bullets bounce off walls' },
  { id: 'explode', name: 'Blast Cap', tier: 2, cost: 68, desc: 'Bullets explode on hit' },
  { id: 'poison', name: 'Rot Tip', tier: 2, cost: 64, desc: 'Hits leave a damage rot' },
  { id: 'pierce', name: 'Bodkin', tier: 2, cost: 66, desc: 'Bullets pierce one extra foe' },
  { id: 'split', name: 'Split Chamber', tier: 2, cost: 70, desc: 'Fire a second angled shot' },
  { id: 'knockback', name: 'Mule Kick', tier: 2, cost: 60, desc: 'Hits shove enemies back' },
  { id: 'freeze', name: 'Rime Shot', tier: 3, cost: 100, desc: 'Freeze non-boss enemies for 1.5s' },
  { id: 'chain', name: 'Arc Coil', tier: 3, cost: 105, desc: 'Hits jump to a nearby foe' },
  { id: 'blackhole', name: 'Well Hex', tier: 3, cost: 112, desc: 'Hits pull nearby enemies in' },
  { id: 'side', name: 'Sidewinder', tier: 1, cost: 36, desc: 'Half-power shots to both sides' },
  { id: 'accelerate', name: 'Accelerator', tier: 1, cost: 24, desc: 'Rounds speed up to 2x' },
  { id: 'return', name: 'Boomerang', tier: 2, cost: 67, desc: 'Shots turn back after 0.5s' },
  { id: 'shrapnel', name: 'Shrapnel', tier: 2, cost: 74, desc: '3 small shards on first hit' },
  { id: 'spiral', name: 'Spiral Barrel', tier: 2, cost: 46, desc: 'Spiral through an extra foe' },
  { id: 'redirect', name: 'Ricochet', tier: 2, cost: 69, desc: 'Jump to one more target' },
  { id: 'drill', name: 'Drill Shot', tier: 3, cost: 104, desc: '3 extra damage ticks on hit' },
  { id: 'orbit', name: 'Orbit Chamber', tier: 3, cost: 93, desc: 'Orbit, then aim at nearest foe' },
  { id: 'scorch', name: 'Fire Trail', tier: 3, cost: 106, desc: 'Leave a burning trail' },
  { id: 'grow', name: 'Gravity Cannon', tier: 3, cost: 86, desc: 'Shots expand as they fly' },
  { id: 'flamethrower', name: 'Flamethrower', tier: 3, cost: 112, desc: 'Fire a short cone with rifle' },
  { id: 'grenade', name: 'Grenade Launcher', tier: 3, cost: 115, desc: 'Lob a bomb every 5 volleys' },
  { id: 'rail', name: 'Railgun', tier: 4, cost: 170, desc: 'Extra beam every 3 volleys' },
  { id: 'replicate', name: 'Replicator', tier: 4, cost: 148, desc: 'Copy shots after 0.4s' },
  { id: 'storm', name: 'Storm Core', tier: 4, cost: 142, desc: 'Arc between nearby rounds' },
  { id: 'singularity', name: 'Singularity', tier: 4, cost: 138, desc: 'Dying rounds form gravity wells' },
  { id: 'fractal', name: 'Fractal Rounds', tier: 4, cost: 164, desc: 'Split twice into smaller rounds' },
  { id: 'sidecar', name: 'Sidecar', tier: 1, cost: 30, desc: 'Extra half shot every 2 volleys' },
  { id: 'spark', name: 'Spark Plug', tier: 1, cost: 34, desc: 'Zap nearby foe every 5 volleys' },
  { id: 'dart', name: 'Underbarrel Dart', tier: 1, cost: 36, desc: 'Armor bypass every 4 volleys' },
  { id: 'pocket', name: 'Pocket Cannon', tier: 1, cost: 38, desc: 'Push shot every 6 volleys' },
  { id: 'scatter', name: 'Scatter Barrel', tier: 2, cost: 62, desc: '5 pellets every 5 volleys' },
  { id: 'acid', name: 'Acid Sprayer', tier: 2, cost: 70, desc: '3s pool every 6 volleys' },
  { id: 'wavegun', name: 'Shockwave Generator', tier: 2, cost: 74, desc: 'Repel foes every 4s firing' },
  { id: 'cryo', name: 'Cryo Cannon', tier: 2, cost: 78, desc: 'Chill cone every 5 volleys' },
  { id: 'tesla', name: 'Tesla Coil', tier: 3, cost: 120, desc: 'Zap up to 4 foes every 1.5s' },
  { id: 'missile', name: 'Missile Pod', tier: 3, cost: 125, desc: '2 rockets every 7 volleys' },
  { id: 'mortar', name: 'Mortar Tube', tier: 4, cost: 155, desc: '3 blasts every 10 volleys' },
  { id: 'plasma', name: 'Plasma Cannon', tier: 4, cost: 165, desc: 'Orb every 8 volleys' },
  { id: 'tracer', name: 'Tracer Rounds', tier: 1, cost: 32, desc: 'Every 5th shot +50%' },
  { id: 'lead', name: 'Heavy Lead', tier: 1, cost: 36, desc: '+20% dmg, -15% speed' },
  { id: 'hollow', name: 'Hollow Point', tier: 1, cost: 35, desc: '+25% vs foes above 75% HP' },
  { id: 'tips', name: 'Ricochet Tips', tier: 1, cost: 35, desc: '20% chance to redirect' },
  { id: 'serrated', name: 'Serrated Rounds', tier: 1, cost: 37, desc: 'Bleed foes for 2s' },
  { id: 'barrel', name: 'Long Barrel', tier: 1, cost: 30, desc: '+30% bullet range' },
  { id: 'double', name: 'Double Tap', tier: 1, cost: 38, desc: 'Double every 4th volley' },
  { id: 'wobble', name: 'Wobble Rounds', tier: 1, cost: 30, desc: 'Light weaving shots' },
  { id: 'execution', name: 'Executioner Rounds', tier: 2, cost: 68, desc: '+40% vs foes below 25% HP' },
  { id: 'shred', name: 'Armor Shredder', tier: 2, cost: 74, desc: 'Foes take +15% for 2s' },
  { id: 'cluster', name: 'Cluster Rounds', tier: 2, cost: 75, desc: 'Every 6th shot splits on hit' },
  { id: 'leech', name: 'Leech Rounds', tier: 2, cost: 70, desc: 'Heal 1 per 20 hits' },
  { id: 'volatile', name: 'Volatile Rounds', tier: 2, cost: 72, desc: '20% blast on bullet kill' },
  { id: 'momentum', name: 'Momentum Rounds', tier: 2, cost: 65, desc: '+20% dmg while moving' },
];

export const MODIFIER_BY_ID: Record<ModifierId, Modifier> = Object.fromEntries(
  MODIFIERS.map((mod) => [mod.id, mod]),
) as Record<ModifierId, Modifier>;

export function shopWeights(floor: number): Record<Tier, number> {
  const [a,b,c,d] = [[85,15,0,0],[74,22,4,0],[65,26,8,1],[55,30,13,2],[47,32,17,4],[38,35,21,6]]
    [Math.max(0, Math.min(5, Math.floor((floor - 1) / 10)))];
  return {1:a,2:b,3:c,4:d};
}

// Shared by authoritative hit checks and the local pixel plume.
export const FLAME_RANGE = 76;
export const FLAME_SPREAD = 0.36;
export const GRENADE_MS = 300;
