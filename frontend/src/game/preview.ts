import { abilityPower, dashTickDamage, pulseDamage, abilitySeconds, lifestealPercent, pulseRadius, type RunState, getRun, gunStats, modLimit, payCard, refreshMaxHp, stacks } from './run';
import { blastRadius, bullets, dodge, goldPercent, hitbox, luck, rifle, targets } from './stats';
import { attachmentFull, type ModifierId } from './data/modifiers';
import { items, abilities, type Ability, type Item } from './data/gear';
export function preview(id: Item, run = getRun(), price = 0) {
  const s = gunStats(run), n = stacks(id, run);
  const delta = (label: string, before: number, after: number) =>
    label + ' ' + Number(before.toFixed(1)) + ' > ' + Number(after.toFixed(1));
  const next = { ...run, items: { ...run.items, [id]: n + 1 } };
  // Pay from the original inventory: Blood Money never pays for itself.
  const paid = { ...run };
  payCard(price, paid);
  next.gold = paid.gold;
  next.hp = paid.hp;
  refreshMaxHp(next);
  const after = rifle(next);
  const before = rifle(run);
  switch (id) {
    case 'devil': return delta('Hit', before.hit, after.hit);
    case 'shackles': return delta('Speed', s.moveSpeed, after.moveSpeed);
    case 'magazine': return after.fireDelay === 75 ? 'Rate cap! Half dmg' : delta('Shots/s', before.rate, after.rate);
    case 'bloodMoney': return 'Cards cost HP';
    case 'broken': return delta('Slots', modLimit(run), modLimit(next));
    case 'heart': case 'vest': case 'skull': case 'glass': case 'reserve': case 'vitality':
      return delta('HP', run.maxHp, next.maxHp);
    case 'drink': case 'boots': case 'newboots': case 'ultraboots':
      return delta('Speed', s.moveSpeed, gunStats(next).moveSpeed);
    case 'titan': case 'rounds': case 'core': case 'gloves':
      return delta('Hit', before.hit, after.hit);
    case 'battery': case 'reactor':
      return delta('Power', abilityPower(run), abilityPower(next));
    case 'spring': case 'trigger': case 'overclock':
      if (s.fireDelay === gunStats(next).fireDelay) return 'Fire rate capped';
      return delta('Shots/s', 1000 / s.fireDelay, 1000 / gunStats(next).fireDelay);
    case 'rabbit':
      return delta('Dodge %', dodge(run), dodge(next));
    case 'vampire':
      return delta('Lifesteal %', lifestealPercent(run), lifestealPercent(next));
    case 'dice':
      return luck(run) >= 100 || n >= 6 ? 'Luck capped' : delta('Luck pts', luck(run), luck(next));
    case 'clover':
      return s.critPercent === 100 ? 'Crit capped' : delta('Crit %', s.critPercent, gunStats(next).critPercent);
    case 'clock':
      return delta('Charge %', s.rechargePercent, gunStats(next).rechargePercent);
    case 'plating':
      return delta('Armor', s.armor, gunStats(next).armor);
    case 'tiny':
      return hitbox(next) === hitbox(run) ? 'Size capped' : delta('Radius', hitbox(run), hitbox(next));
    case 'penny': case 'idol':
      return delta('Gold %', goldPercent(run), goldPercent(next));
    case 'crown': case 'blood':
      return delta('Hit now', before.hit, after.hit);
    default: {
      const details = (
        {
          boxing: ['Close +', 0, 4], lens: ['Far +', 0, 4],
          goggles: ['Resist', 0, 1], aid: ['Healing %', 100, 15], stone: ['Elite +', 0, 8],
          adrenaline: ['Rush %', 0, 15], bounty: ['Boss gold', 0, 10], axe: ['Finish %', 0, 25],
          feather: ['Lives', 0, 1],
          powder: ['Velocity', 180, 20],
          fang: ['Crit bonus', 0, 5],
          medal: ['Boss dmg +', 0, 6],
          bandage: ['HP/4s', 2 * stacks('heart', run), 1],
          charm: ['Guard ms', 500, 50],
          range: ['Life s', 1.8, 0.6],
        } as const
      );
      if (!Object.hasOwn(details, id)) return items[id][1];
      const [label, base, step] = details[id as keyof typeof details];
      return delta(label, base + n * step, base + (n + 1) * step);
    }
  }
}

export function abilityPreview(id: Ability, run: RunState) {
  const cooldown = Number(abilitySeconds(id, run).toFixed(2)) + 's cooldown';
  const desc = id === 'pulse' ? `Base ${pulseDamage(run)} dmg within ${pulseRadius(run)}px`
    : id === 'dash' ? `Dash, burn trail ${4 * dashTickDamage(run)} base DPS for 3s`
    : id === 'heal' ? 'Restore ' + Number((30 * (1 + 0.15 * stacks('aid', run))).toFixed(1)) + ' HP'
    : id === 'renew' ? 'Heal ' + Number((10 * (1 + 0.15 * stacks('aid', run))).toFixed(1)) + ' HP/s for 5s'
    : abilities[id][1];
  return { cooldown, desc };
}

export function modPreview(id: ModifierId, run: RunState) {
  if (attachmentFull(run.modifiers, id)) return 'Swap attachment';
  const next = { ...run, modifiers: [...run.modifiers, id] };
  if (bullets(next) > bullets(run)) return 'Volley ' + bullets(run) + ' > ' + bullets(next);
  if (id === 'rail') return 'Piercing beam x1.5';
  if (id === 'grenade') return 'Blast ' + blastRadius(run) * 1.5 + 'px';
  if (id === 'explode') return 'Blast ' + blastRadius(run) + 'px';
  if (targets(next) > targets(run)) return 'Targets ' + targets(run) + ' > ' + targets(next);
  return run.modifiers.length === modLimit(run) ? 'Replace a mod' : 'Slot ' + next.modifiers.length + ' / ' + modLimit(run);
}
