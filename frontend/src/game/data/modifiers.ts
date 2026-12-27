export type Tier = 1 | 2 | 3 | 4;

export type ModifierId =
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
];

export const MODIFIER_BY_ID: Record<ModifierId, Modifier> = Object.fromEntries(
  MODIFIERS.map((mod) => [mod.id, mod]),
) as Record<ModifierId, Modifier>;

export function shopWeights(floor: number): Record<Tier, number> {
  const t = Math.max(0, Math.min(1, floor / 60));
  return {
    1: 82 - t * 42,
    2: 16 + t * 24,
    3: 2 + t * 18,
    4: 1 + 5 * t,
  };
}

// Shared by authoritative hit checks and the local pixel plume.
export const FLAME_RANGE = 76;
export const FLAME_SPREAD = 0.36;
export const GRENADE_MS = 300;
