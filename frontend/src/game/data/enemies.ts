export type EnemyId =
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
  mender: { id: 'mender', name: 'Mender', hp: 28, speed: 26, damage: 7, unlock: 28, scale: 1 },
  bloater: { id: 'bloater', name: 'Bloater', hp: 34, speed: 20, damage: 11, unlock: 32, scale: 1.15 },
  blinker: { id: 'blinker', name: 'Blinker', hp: 22, speed: 30, damage: 10, unlock: 36, scale: 1 },
  bulwark: { id: 'bulwark', name: 'Bulwark', hp: 55, speed: 18, damage: 13, unlock: 42, scale: 1.2 },
  warlord: { id: 'warlord', name: 'Warlord', hp: 80, speed: 26, damage: 16, unlock: 48, scale: 1.25 },
};

export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];

export function unlockedEnemies(floor: number): EnemyDef[] {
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

export function wavePlan(floor: number, party: number) {
  const extra = party - 1;
  const baseSize = Math.round(1.1 * (22 + floor * 0.45) * (1 + extra * 0.55));
  const size = floor <= 20 ? Math.round(baseSize * 115 / 100) : baseSize;
  const duration = 29000 + 200 * floor;
  return {
    size, interval: duration / (size - 1), hp: 1 + extra * 0.2,
    gold: 22 + Math.floor(floor * 0.45), limit: 22 + extra * 6,
  };
}

export function scaledHp(base: number, floor: number): number {
  return Math.round(base * (1 + (floor - 1) * 0.08));
}
