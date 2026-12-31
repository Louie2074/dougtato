type EnemyDefinition = {
  id: string;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  unlock: number;
  scale: number;
};

const enemies = [
  { id:'mirror',name:'Mirror',hp:30,speed:30,damage:8,unlock:12,scale:1 },
  { id:'commander',name:'Commander',hp:54,speed:26,damage:11,unlock:19,scale:1.15 },
  { id:'magnet',name:'Magnet',hp:38,speed:24,damage:9,unlock:27,scale:1 },
  { id: 'shield', name: 'Shieldbearer', hp: 32, speed: 26, damage: 9, unlock: 4, scale: 1 },
  { id: 'digger', name: 'Burrower', hp: 24, speed: 40, damage: 9, unlock: 8, scale: 1 },
  { id: 'sniper', name: 'Sniper', hp: 22, speed: 20, damage: 8, unlock: 13, scale: 1 },
  { id: 'mimic', name: 'Mimic', hp: 35, speed: 67, damage: 12, unlock: 17, scale: 1 },
  { id: 'caller', name: 'Summoner', hp: 42, speed: 24, damage: 8, unlock: 23, scale: 1 },
  { id: 'shade', name: 'Assassin', hp: 29, speed: 45, damage: 12, unlock: 32, scale: 1 },
  { id: 'lich', name: 'Necromancer', hp: 50, speed: 21, damage: 9, unlock: 43, scale: 1 },
  { id: 'shambler', name: 'Shambler', hp: 18, speed: 35, damage: 8, unlock: 1, scale: 1 },
  { id: 'runner', name: 'Runner', hp: 12, speed: 61, damage: 6, unlock: 1, scale: 1 },
  { id: 'swarmling', name: 'Swarmling', hp: 8, speed: 54, damage: 5, unlock: 3, scale: 0.8 },
  { id: 'spitter', name: 'Spitter', hp: 16, speed: 30, damage: 7, unlock: 5, scale: 1 },
  { id: 'brute', name: 'Brute', hp: 48, speed: 23, damage: 14, unlock: 8, scale: 1.2 },
  { id: 'bomber', name: 'Bomber', hp: 20, speed: 43, damage: 10, unlock: 11, scale: 1 },
  { id: 'splitter', name: 'Splitter', hp: 26, speed: 38, damage: 9, unlock: 14, scale: 1.05 },
  { id: 'charger', name: 'Charger', hp: 24, speed: 40, damage: 12, unlock: 17, scale: 1 },
  { id: 'plated', name: 'Plated', hp: 36, speed: 28, damage: 10, unlock: 20, scale: 1.1 },
  { id: 'nest', name: 'Nest', hp: 40, speed: 20, damage: 8, unlock: 24, scale: 1.15 },
  { id: 'mender', name: 'Healer', hp: 28, speed: 33, damage: 7, unlock: 28, scale: 1 },
  { id: 'bloater', name: 'Bloater', hp: 34, speed: 25, damage: 11, unlock: 32, scale: 1.15 },
  { id: 'blinker', name: 'Blinker', hp: 22, speed: 38, damage: 10, unlock: 36, scale: 1 },
  { id: 'bulwark', name: 'Bulwark', hp: 55, speed: 23, damage: 13, unlock: 42, scale: 1.2 },
  { id: 'warlord', name: 'Warlord', hp: 80, speed: 33, damage: 16, unlock: 48, scale: 1.25 },
  { id: 'swordsman', name: 'Swordsman', hp: 19, speed: 37, damage: 10, unlock: 2, scale: 1 },
  { id: 'spearman', name: 'Spearman', hp: 22, speed: 33, damage: 11, unlock: 6, scale: 1 },
  { id: 'archer', name: 'Archer', hp: 16, speed: 29, damage: 8, unlock: 7, scale: 1 },
  { id: 'mauler', name: 'Hammer Brute', hp: 45, speed: 25, damage: 15, unlock: 9, scale: 1.2 },
  { id: 'rifleman', name: 'Rifleman', hp: 23, speed: 28, damage: 7, unlock: 12, scale: 1 },
  { id: 'grenadier', name: 'Grenadier', hp: 25, speed: 26, damage: 12, unlock: 16, scale: 1 },
  { id: 'flanker', name: 'Flanker', hp: 23, speed: 56, damage: 11, unlock: 18, scale: .95 },
  { id: 'mason', name: 'Mason', hp: 35, speed: 30, damage: 8, unlock: 22, scale: 1.1 },
] as const satisfies readonly EnemyDefinition[];

export type EnemyId = (typeof enemies)[number]['id'];
export type EnemyDef = EnemyDefinition & { id: EnemyId };
export const ENEMY_IDS = enemies.map(enemy => enemy.id);
export const ENEMIES = Object.fromEntries(enemies.map(enemy => [enemy.id, enemy])) as Record<EnemyId, EnemyDef>;

export function pickEnemy(floor: number, draw = Math.random): EnemyDef {
  const pool = enemies.filter(enemy => enemy.unlock <= floor);
  const weighted = pool.flatMap((enemy) => {
    const age = Math.max(1, floor - enemy.unlock + 1);
    // Limit persistent cover and overlapping blast zones, especially in Endless.
    const weight = enemy.id === 'mason' ? 2 : enemy.id === 'grenadier' ? 3 :
      enemy.id === 'swordsman' && floor < 6 ? 3 : enemy.unlock < 5 ? Math.max(1, 6 - Math.floor(floor / 10)) : Math.min(8, 1 + Math.floor(age / 4));
    return Array.from({ length: weight }, () => enemy);
  });
  return weighted[Math.floor(draw() * weighted.length)];
}

// 54 regular floors total 29:27. Bosses, shops and stairs use the remaining run budget.
export function wavePlan(floor: number, party: number, ambush = false) {
  if (floor > 60) {
    const plan = campaignPlan(59, party, ambush);
    const depth = floor - 60;
    if (!ambush) plan.size = Math.ceil(plan.size * (1.1 + Math.min(1, depth * 0.012)));
    plan.limit += Math.min(16, 3 + Math.floor(depth / 5));
    plan.pressure = Math.min(1.7, 1 + depth / 100);
    plan.hp *= 1.1 + depth * 0.02;
    if (!ambush) plan.interval = (plan.duration - 1800) / (plan.size - 1);
    return plan;
  }
  return campaignPlan(floor, party, ambush);
}
function campaignPlan(floor: number, party: number, ambush: boolean) {
  const extra = party - 1;
  const baseSize = Math.round(1.1 * (22 + floor * 0.45) * (1 + extra * 0.55));
  const district = Math.floor((floor - 1) / 10);
  const dungeon = floor % 10 >= 6 ? 2 : 0;
  const baseDuration = (30 + 2 * district + dungeon) * 1000;
  const duration = ambush ? 20000 : ([30, 31, 31, 32, 33, 34][district] + dungeon) * 1000;
  const pressure = ambush ? 0 : Math.max(0, floor - 10) / 50;
  // Keep early density and scale the spawn budget with time, never the timer with party size.
  const budget = Math.round(baseSize * (floor <= 20 ? 1.15 : 1) * baseDuration / (29000 + 200 * floor));
  const density = floor >= 41 ? 1.15 : floor >= 21 ? 1.1 : (floor >= 6 && floor <= 9) || floor === 19 ? 0.92 : 1;
  // Three packs on entry, then one per second through second 19.
  const pack = ambush ? [4, 5, 6, 8][extra] : 1;
  const size = ambush ? 22 * pack : Math.round(budget * density);
  const gold = ambush ? 0 : 22 + Math.floor(floor * 0.45);
  return {
    ambush, pack, duration, size, pressure, flank: pressure > 0,
    interval: ambush ? 1000 : (duration - 1800) / (size - 1), hp: (1 + extra * 0.2) * (ambush ? 1.2 : 1),
    gold, survivalGold: Math.round(gold * 0.3), limit: ambush ? 32 + 8 * extra : 22 + extra * 6,
  };
}

export function scaledHp(base: number, floor: number): number {
  return Math.round(base * (1 + (floor - 1) * 0.08));
}
