export type Tier = 1 | 2 | 3 | 4;

export type ModifierId =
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
  | 'homing'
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
  { id: 'homing', name: 'Seeker Hex', tier: 3, cost: 110, desc: 'Bullets curve toward foes' },
  { id: 'chain', name: 'Arc Coil', tier: 3, cost: 105, desc: 'Hits jump to a nearby foe' },
  { id: 'blackhole', name: 'Well Hex', tier: 3, cost: 112, desc: 'Hits pull nearby enemies in' },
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
