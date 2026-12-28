export type EnemyId =
  | 'mirror' | 'commander' | 'magnet'
  | 'lich'
  | 'shade'
  | 'caller'
  | 'mimic'
  | 'sniper'
  | 'digger'
  | 'shield'
  | 'shambler'
  | 'runner'
  | 'brute'
  | 'spitter'
  | 'bomber'
  | 'nest'
  | 'plated'
  | 'splitter'
  | 'charger'
  | 'mender'
  | 'bulwark'
  | 'blinker'
  | 'swarmling'
  | 'bloater'
  | 'warlord';

export type EnemyDef = {
  id: EnemyId;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  unlock: number;
  scale: number;
};

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  mirror: { id:'mirror',name:'Mirror',hp:30,speed:24,damage:8,unlock:12,scale:1 },
  commander: { id:'commander',name:'Commander',hp:54,speed:21,damage:11,unlock:19,scale:1.15 },
  magnet: { id:'magnet',name:'Magnet',hp:38,speed:19,damage:9,unlock:27,scale:1 },
  shield: { id: 'shield', name: 'Shieldbearer', hp: 32, speed: 21, damage: 9, unlock: 4, scale: 1 },
  digger: { id: 'digger', name: 'Burrower', hp: 24, speed: 32, damage: 9, unlock: 8, scale: 1 },
  sniper: { id: 'sniper', name: 'Sniper', hp: 22, speed: 16, damage: 8, unlock: 13, scale: 1 },
  mimic: { id: 'mimic', name: 'Mimic', hp: 35, speed: 57, damage: 12, unlock: 17, scale: 1 },
  caller: { id: 'caller', name: 'Summoner', hp: 42, speed: 19, damage: 8, unlock: 23, scale: 1 },
  shade: { id: 'shade', name: 'Assassin', hp: 29, speed: 36, damage: 12, unlock: 32, scale: 1 },
  lich: { id: 'lich', name: 'Necromancer', hp: 50, speed: 17, damage: 9, unlock: 43, scale: 1 },
  shambler: { id: 'shambler', name: 'Shambler', hp: 18, speed: 28, damage: 8, unlock: 1, scale: 1 },
  runner: { id: 'runner', name: 'Runner', hp: 12, speed: 52, damage: 6, unlock: 1, scale: 1 },
  swarmling: { id: 'swarmling', name: 'Swarmling', hp: 8, speed: 46, damage: 5, unlock: 3, scale: 0.8 },
  spitter: { id: 'spitter', name: 'Spitter', hp: 16, speed: 24, damage: 7, unlock: 5, scale: 1 },
  brute: { id: 'brute', name: 'Brute', hp: 48, speed: 18, damage: 14, unlock: 8, scale: 1.2 },
  bomber: { id: 'bomber', name: 'Bomber', hp: 20, speed: 34, damage: 10, unlock: 11, scale: 1 },
  splitter: { id: 'splitter', name: 'Splitter', hp: 26, speed: 30, damage: 9, unlock: 14, scale: 1.05 },
  charger: { id: 'charger', name: 'Charger', hp: 24, speed: 32, damage: 12, unlock: 17, scale: 1 },
  plated: { id: 'plated', name: 'Plated', hp: 36, speed: 22, damage: 10, unlock: 20, scale: 1.1 },
  nest: { id: 'nest', name: 'Nest', hp: 40, speed: 16, damage: 8, unlock: 24, scale: 1.15 },
  mender: { id: 'mender', name: 'Healer', hp: 28, speed: 26, damage: 7, unlock: 28, scale: 1 },
  bloater: { id: 'bloater', name: 'Bloater', hp: 34, speed: 20, damage: 11, unlock: 32, scale: 1.15 },
  blinker: { id: 'blinker', name: 'Blinker', hp: 22, speed: 30, damage: 10, unlock: 36, scale: 1 },
  bulwark: { id: 'bulwark', name: 'Bulwark', hp: 55, speed: 18, damage: 13, unlock: 42, scale: 1.2 },
  warlord: { id: 'warlord', name: 'Warlord', hp: 80, speed: 26, damage: 16, unlock: 48, scale: 1.25 },
};

export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];

function unlockedEnemies(floor: number): EnemyDef[] {
  return ENEMY_IDS.map((id) => ENEMIES[id]).filter((enemy) => enemy.unlock <= floor);
}

export function pickEnemy(floor: number): EnemyDef {
  const pool = unlockedEnemies(floor);
  const weighted = pool.flatMap((enemy) => {
    const age = Math.max(1, floor - enemy.unlock + 1);
    const weight = enemy.unlock < 5 ? Math.max(1, 6 - Math.floor(floor / 10)) : Math.min(8, 1 + Math.floor(age / 4));
    return Array.from({ length: weight }, () => enemy);
  });
  return weighted[Math.floor(Math.random() * weighted.length)];
}

// 54 regular floors total 29:27. Bosses, shops and stairs use the remaining run budget.
export function wavePlan(floor: number, party: number, ambush = false) {
  if (floor > 60) {
    const plan = campaignPlan(59, party, ambush);
    const depth = floor - 60;
    plan.size = Math.ceil(plan.size * (1.1 + Math.min(1, depth * 0.012)));
    plan.limit += Math.min(16, 3 + Math.floor(depth / 5));
    plan.pressure = Math.min(1.7, 1 + depth / 100);
    plan.hp *= 1.1 + depth * 0.02;
    plan.interval = (plan.duration - 1800) / (plan.size - 1);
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
  const density = floor >= 41 ? 1.15 : floor >= 21 ? 1.1 : floor >= 6 && floor <= 9 ? 0.92 : 1;
  const size = ambush ? 18 + 4 * extra : Math.round(budget * density);
  const gold = ambush ? 0 : 22 + Math.floor(floor * 0.45);
  return {
    ambush, duration, size, pressure, flank: party > 1 && pressure > 0,
    interval: (duration - 1800) / (size - 1), hp: (1 + extra * 0.2) * (ambush ? 1.2 : 1),
    gold, survivalGold: Math.round(gold * 0.3), limit: 22 + extra * 6,
  };
}

export function scaledHp(base: number, floor: number): number {
  return Math.round(base * (1 + (floor - 1) * 0.08));
}
