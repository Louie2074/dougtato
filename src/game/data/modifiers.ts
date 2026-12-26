export type Tier = 1 | 2 | 3;

export type ModifierId =
  | 'damage'
  | 'heavier'
  | 'heaviest'
  | 'haste'
  | 'boots'
  | 'newboots'
  | 'ultraboots'
  | 'vitality'
  | 'barrel'
  | 'plating'
  | 'bounce'
  | 'explode'
  | 'poison'
  | 'pierce'
  | 'split'
  | 'knockback'
  | 'freeze'
  | 'homing'
  | 'chain'
  | 'vampire'
  | 'nova'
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
};

export const MODIFIERS: Modifier[] = [
  { id: 'damage', name: 'Heavy Rounds', tier: 1, cost: 32, desc: '+4 bullet damage' },
  { id: 'haste', name: 'Quick Trigger', tier: 1, cost: 34, desc: 'Faster fire rate' },
  { id: 'boots', name: 'Worn Boots', tier: 1, cost: 30, desc: '+18 move speed' },
  { id: 'vitality', name: 'Hearty Stew', tier: 1, cost: 36, desc: '+20 max health' },
  { id: 'barrel', name: 'Long Barrel', tier: 1, cost: 30, desc: 'Faster bullets' },
  { id: 'plating', name: 'Scrap Plate', tier: 1, cost: 38, desc: 'Take less contact damage' },
  { id: 'bounce', name: 'Rubber Core', tier: 2, cost: 62, desc: 'Bullets bounce off walls' },
  { id: 'explode', name: 'Blast Cap', tier: 2, cost: 68, desc: 'Bullets explode on hit' },
  { id: 'poison', name: 'Rot Tip', tier: 2, cost: 64, desc: 'Hits leave a damage rot' },
  { id: 'pierce', name: 'Bodkin', tier: 2, cost: 66, desc: 'Bullets pierce one extra foe' },
  { id: 'split', name: 'Split Chamber', tier: 2, cost: 70, desc: 'Fire a second angled shot' },
  { id: 'knockback', name: 'Mule Kick', tier: 2, cost: 60, desc: 'Hits shove enemies back' },
  { id: 'newboots', name: 'New Boots', tier: 2, cost: 64, desc: '+22 move speed' },
  { id: 'heavier', name: 'Heavier Bullets', tier: 2, cost: 66, desc: '+8 bullet damage' },
  { id: 'freeze', name: 'Rime Shot', tier: 3, cost: 100, desc: 'Freeze enemies for 1.5s' },
  { id: 'ultraboots', name: 'Ultra Boots', tier: 3, cost: 102, desc: '+26 move speed' },
  { id: 'heaviest', name: 'Heaviest Bullets', tier: 3, cost: 106, desc: '+12 bullet damage' },
  { id: 'homing', name: 'Seeker Hex', tier: 3, cost: 110, desc: 'Bullets curve toward foes' },
  { id: 'chain', name: 'Arc Coil', tier: 3, cost: 105, desc: 'Hits jump to a nearby foe' },
  { id: 'vampire', name: 'Leech Brand', tier: 3, cost: 98, desc: 'Kills restore 3 health' },
  { id: 'nova', name: 'Grave Pulse', tier: 3, cost: 108, desc: 'Periodic blast around you' },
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
  };
}

export function rollShop(floor: number, owned: ModifierId[], count = 4): Modifier[] {
  const weights = shopWeights(floor);
  const pool = MODIFIERS.filter((mod) => !owned.includes(mod.id));
  const picks: Modifier[] = [];
  const used = new Set<ModifierId>();

  while (picks.length < count && used.size < pool.length) {
    const tier = rollTier(weights);
    const options = pool.filter((mod) => mod.tier === tier && !used.has(mod.id));
    const fallback = pool.filter((mod) => !used.has(mod.id));
    const bag = options.length > 0 ? options : fallback;
    if (bag.length === 0) {
      break;
    }
    const choice = bag[Math.floor(Math.random() * bag.length)];
    used.add(choice.id);
    picks.push(choice);
  }

  return picks;
}

function rollTier(weights: Record<Tier, number>): Tier {
  const total = weights[1] + weights[2] + weights[3];
  let roll = Math.random() * total;
  if (roll < weights[1]) {
    return 1;
  }
  roll -= weights[1];
  if (roll < weights[2]) {
    return 2;
  }
  return 3;
}
