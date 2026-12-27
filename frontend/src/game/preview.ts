import { abilityPower, dashTickDamage, pulseDamage, abilitySeconds, lifestealPercent, pulseRadius, type RunState, getRun, gunStats, maxHealth, stacks } from './run';
import { abilities, type Ability, type Item } from './data/gear';
export function preview(id: Item, run = getRun()) {
  const s = gunStats(run), n = stacks(id, run);
  const delta = (label: string, before: number, after: number) =>
    label + ' ' + Number(before.toFixed(1)) + ' > ' + Number(after.toFixed(1));
  const next = { ...run, items: { ...run.items, [id]: n + 1 } };
  switch (id) {
    case 'devil': case 'shackles': case 'magazine': case 'bloodMoney': case 'broken':
      return 'Once per run';
    case 'heart': case 'vest': case 'skull': case 'glass': case 'reserve': case 'vitality':
      return delta('HP', run.maxHp, maxHealth(0, 0, next));
    case 'drink': case 'boots': case 'newboots': case 'ultraboots':
      return delta('Speed', s.moveSpeed, gunStats(next).moveSpeed);
    case 'titan': case 'rounds': case 'core': case 'gloves':
      return delta('Base dmg', s.damage, gunStats(next).damage);
    case 'battery': case 'reactor':
      return delta('Power', abilityPower(run), abilityPower(next));
    case 'spring': case 'trigger': case 'overclock':
      if (s.fireDelay === gunStats(next).fireDelay) return 'Fire rate capped';
      return delta('Shots/s', 1000 / s.fireDelay, 1000 / gunStats(next).fireDelay);
    case 'rabbit':
      return delta('Dodge %', 100 * (1 - 0.96 ** n), 100 * (1 - 0.96 ** (n + 1)));
    case 'vampire':
      return delta('Lifesteal %', lifestealPercent(run), lifestealPercent(next));
    case 'dice':
      return delta('Luck pts', Math.min(30, n * 5), Math.min(30, n * 5 + 5));
    case 'clover':
      return delta('Crit %', s.critPercent, gunStats(next).critPercent);
    case 'clock':
      return delta('Charge %', s.rechargePercent, gunStats(next).rechargePercent);
    case 'plating':
      return delta('Armor', s.armor, gunStats(next).armor);
    case 'tiny':
      return delta('Size %', Math.max(100 / 6, 100 * 0.7 ** n), Math.max(100 / 6, 100 * 0.7 ** (n + 1)));
    default: {
      const [label, base, step] = (
        {
          boxing: ['Close +', 0, 4], lens: ['Far +', 0, 4], penny: ['Gold %', 100 + 20 * stacks('idol', run), 5],
          goggles: ['Resist', 0, 1], aid: ['Healing %', 100, 15], stone: ['Elite +', 0, 8],
          adrenaline: ['Rush %', 0, 15], bounty: ['Boss gold', 0, 10], axe: ['Finish %', 0, 25],
          crown: ['Cap %', 0, 50],
          feather: ['Lives', 0, 1],
          idol: ['Gold x', 1 + stacks('penny', run) * 0.05, 0.2],
          blood: ['Bonus %', 0, 100],
          powder: ['Velocity', 180, 20],
          fang: ['Crit bonus', 0, 5],
          medal: ['Boss dmg +', 0, 6],
          bandage: ['HP/4s', 2 * stacks('heart', run), 1],
          charm: ['Guard ms', 500, 50],
          range: ['Life s', 1.8, 0.6],
        } as const
      )[id];
      return delta(label, base + n * step, base + (n + 1) * step);
    }
  }
}

export function abilityPreview(id: Ability, run: RunState) {
  const cooldown = Number(abilitySeconds(id, run).toFixed(2)) + 's cooldown';
  const desc = id === 'pulse' ? `Base ${pulseDamage(run)} dmg within ${pulseRadius(run)}px`
    : id === 'dash' ? `Dash, burn trail ${4 * dashTickDamage(run)} base DPS for 3s`
    : abilities[id][1];
  return { cooldown, desc };
}
