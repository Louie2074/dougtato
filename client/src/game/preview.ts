import { signaturePreview } from './signaturePreview';
import { signatureItems } from './data/signatures';
import { meleeWeapon } from './data/weapons';
import { heroName, incomingDamageFactor, badgeDamagePercent, healingFactor, abilityPower, dashTickDamage, pulseDamage, abilitySeconds, lifestealPercent, pulseRadius, type RunState, getRun, modLimit, spendGold, refreshMaxHp, stacks } from './run';
import { meleeReach, lifetime, armorReduction, regen, blastRadius, bullets, dodge, goldPercent, hitbox, luck, reach, rifle, targets, xpBonus } from './stats';
import { slotConflict, type ModifierId } from './data/modifiers';
import { items, abilities, type Ability, type Item } from './data/gear';
import { applyLevelBonus, levelCost } from './data/stock';

function withItem(run: RunState, id: Item, cost: number) {
  const next = { ...run, items: { ...run.items, [id]: stacks(id, run) + 1 } };
  spendGold(cost, next);
  refreshMaxHp(next);
  return next;
}

export function preview(id: Item, run = getRun(), price = 0) {
  const before = rifle(run);
  const n = stacks(id, run);
  const delta = (label: string, before: number, after: number) =>
    label + ' ' + Number(before.toFixed(1)) + ' > ' + Number(after.toFixed(1));
  const next = withItem(run, id, price);
  const after = rifle(next);
  if (Object.hasOwn(signatureItems, id)) return signaturePreview(id as keyof typeof signatureItems, run, next, before, after);
  if (meleeWeapon(run) && (id === 'powder' || id === 'range')) return delta('Reach px', meleeReach(run), meleeReach(next));
  switch (id) {
    case 'guide': case 'notes': case 'forbidden': case 'fortune': return delta('XP %', xpBonus(run), xpBonus(next));
    case 'parasite': case 'vial': case 'batFang':
      return 'Drain % ' + Number(lifestealPercent(run).toFixed(2)) + ' > ' + Number(lifestealPercent(next).toFixed(2));
    case 'tome': return n >= 2 ? 'Choices capped' : delta('Choices', 4 + n, 5 + n);
    case 'rations': case 'fork': {
      const food = (r:RunState) => (100 + 50 * stacks('rations',r) + 100 * stacks('fork',r)) * (1 + .25 * stacks('runeHeart',r));
      return delta('Food %', food(run), food(next));
    }
    case 'evolution': return delta('Bonus %', n * (run.level ?? 1), (n + 1) * (run.level ?? 1));
    case 'leadBoots': return delta('Armor', before.armor, after.armor);
    case 'tunnelVision': return delta('Crit hit', before.critical, after.critical);
    case 'starvingHeart': {
      const lowHit = (r: RunState) => rifle({ ...r, hp: Math.floor(.49 * r.maxHp) }).hit;
      return delta('Low HP hit', lowHit(run), lowHit(next));
    }
    case 'collectorsBadge': return delta('Badge %', badgeDamagePercent(run), badgeDamagePercent(next));
    case 'magnet': case 'horse': case 'lodestone': return delta('Pickup %', reach(run), reach(next));
    case 'bargainBin': case 'ricochetCoin': case 'scrapCollector': {
      const miss = id === 'bargainBin' ? .8 : .75;
      return delta('Chance %', 100 * (1 - miss ** n), 100 * (1 - miss ** (n + 1)));
    }
    case 'ghostBoots': return delta('Phase s', n ? 1 + .6 * n : 0, 1.6 + .6 * n);
    case 'flashFreeze': return n >= 3 ? 'Freeze capped' : delta('Freeze s', .7 * n, .7 * (n + 1));
    case 'treasureMap': return n >= 4 ? 'Loot capped' : delta('Loot %', 6 * n, 6 * (n + 1));
    case 'range': return delta('Life s', lifetime(run) / 1000, lifetime(next) / 1000);
    case 'aid': return delta('Healing %', 100 * healingFactor(run), 100 * healingFactor(next));
    case 'magazine': return after.fireDelay === 75 ? 'Rate cap! Half dmg' : delta('Shots/s', before.rate, after.rate);
    case 'ironRoot': case 'herbs': case 'kit': case 'bandage': return delta('HP/16s', regen(run), regen(next));
    case 'broken': return delta('Slots', modLimit(run), modLimit(next));
    case 'carrot': case 'secondHeart': case 'tree': case 'heart': case 'vest': case 'skull': case 'glass': case 'reserve': case 'vitality':
      return delta('HP', run.maxHp, next.maxHp);
    case 'socks': case 'hollowBones': case 'windSail': case 'shackles': case 'drink': case 'boots': case 'newboots': case 'ultraboots':
      return delta('Speed', before.moveSpeed, after.moveSpeed);
    case 'whet': case 'heavyTrigger': case 'unstableReactor': case 'devil': case 'titan': case 'rounds': case 'core': case 'gloves':
      return delta('Hit', before.hit, after.hit);
    case 'spellInk': case 'battery': case 'reactor':
      return delta('Power', abilityPower(run), abilityPower(next));
    case 'flywheel': case 'spring': case 'trigger': case 'overclock':
      if (before.fireDelay === after.fireDelay) return 'Fire rate capped';
      return delta('Shots/s', before.rate, after.rate);
    case 'rabbit':
      return delta('Dodge %', dodge(run), dodge(next));
    case 'vampire':
      return delta('Lifesteal %', lifestealPercent(run), lifestealPercent(next));
    case 'brokenCompass': case 'coin': case 'foot': case 'orbLuck': case 'royal':
      return luck(run) >= 100 ? 'Luck capped' : delta('Luck pts', luck(run), luck(next));
    case 'dice':
      return luck(run) >= 100 || n >= 6 ? 'Luck capped' : delta('Luck pts', luck(run), luck(next));
    case 'starChart': case 'clover':
      return before.critPercent === 100 ? 'Crit capped' : delta('Crit %', before.critPercent, after.critPercent);
    case 'tuningFork': case 'clock':
      return delta('Charge %', before.rechargePercent, after.rechargePercent);
    case 'plating':
      return delta('Block %', 100*armorReduction(before.armor), 100*armorReduction(after.armor));
    case 'tiny':
      return hitbox(next) === hitbox(run) ? 'Size capped' : delta('Radius', hitbox(run), hitbox(next));
    case 'purse': case 'charmLuck': case 'penny': case 'idol':
      return delta('Gold %', goldPercent(run), goldPercent(next));
    case 'crown': case 'blood':
      return delta('Hit now', before.hit, after.hit);
    default: {
      const details = (
        {
          lunch: ['Food +', 0, 2], serum: ['HP/level', 0, 2], fertilizer: ['Drops +%', 0, 25], jackpot: ['Rerolls', 0, 1],
          boxing: ['Close +', 0, 4], lens: ['Far +', 0, 4],
          goggles: ['Resist', 0, 1], stone: ['Elite +', 0, 8],
          adrenaline: ['Rush %', 0, 15], bounty: ['Boss gold', 0, 10], axe: ['Finish %', 0, 25],
          feather: ['Lives', 0, 1],
          powder: ['Velocity', 180, 20],
          fang: ['Crit bonus', 0, 5],
          medal: ['Boss dmg +', 0, 6],
          charm: ['Guard ms', 500, 50],
          piggyBank: ['Save g', 0, 4], studyGrant: ['Gold/lvl', 0, 3], tradingStamp: ['Refund cap', 0, 6],
          lastRound: ['10th %', 100, 200], executionersBell: ['Pulse', 0, 20], hotStreak: ['Max rate +%', 0, 20],
          bloodhound: ['Bonus %', 0, 22], deadMansSwitch: ['Blast', 0, 18], huntingTrophy: ['Bonus %', 0, 35],
          volatilePowder: ['Blast', 0, 14], emergencyBubble: ['Shield', 0, 12], thornedCrown: ['Return %', 0, 150],
          stoneSkin: ['Max armor +', 0, 4], secondWind: ['Low HP speed +', 0, 12], spareBattery: ['Shield cap', 0, 12],
          capacitor: ['Volley %', 100, 80], cinderBox: ['Fire DPS', 0, 5], openingSalvo: ['Bonus %', 0, 40],
          fieldManual: ['Refund s', 0, 2], longFuse: ['Echo %', 0, 25], icePick: ['Bonus %', 0, 30],
        } as const
      );
      if (!Object.hasOwn(details, id)) return items[id][1];
      const [label, base, step] = details[id as keyof typeof details];
      return delta(label, base + n * step, base + (n + 1) * step);
    }
  }
}

export function abilityPreview(id: Ability, run: RunState) {
  if (run.items.spellInk && !run.abilities.includes(id)) run = { ...run, abilities: [...run.abilities, id] };
  const cooldown = Number(abilitySeconds(id, run).toFixed(2)) + 's cooldown';
  const desc = id === 'pulse' ? `Base ${pulseDamage(run)} dmg within ${pulseRadius(run)}px`
    : id === 'dash' ? `Dash, burn trail ${4 * dashTickDamage(run)} base DPS for 3s`
    : id === 'heal' ? 'Restore ' + Number((30 * healingFactor(run)).toFixed(1)) + ' HP' +
      (heroName(run) === 'Medic' ? ' +9 to allies in 80px' : '')
    : abilities[id][1];
  return { cooldown, desc };
}

export function modPreview(id: ModifierId, run: RunState) {
  if (slotConflict(run.modifiers, id, run)) return 'Swap attachment';
  const next = { ...run, modifiers: [...run.modifiers, id] };
  const beforeVolley = bullets(run), afterVolley = bullets(next);
  if (afterVolley > beforeVolley) return 'Volley ' + beforeVolley + ' > ' + afterVolley;
  if (id === 'rail') return 'Piercing beam x1.5';
  if (id === 'grenade') return 'Blast ' + blastRadius(run) * 1.5 + 'px';
  if (id === 'explode') return 'Blast ' + blastRadius(run) + 'px';
  const beforeTargets = targets(run), afterTargets = targets(next);
  if (afterTargets > beforeTargets) return 'Targets ' + beforeTargets + ' > ' + afterTargets;
  return run.modifiers.length === modLimit(run) ? 'Replace a mod' : 'Slot ' + next.modifiers.length + ' / ' + modLimit(run);
}

export function pendingLevels(run: RunState) {
 let xp=run.xp??0,level=run.level??1;
 while(xp>=levelCost({level})){xp-=levelCost({level});level++}
 return level-(run.level??1);
}
export function levelPreview(run: RunState,card:NonNullable<RunState['choices']>[number]){
 const { stat } = card;
 const after = { ...run, bonuses: { ...run.bonuses }, level: (run.level ?? 1) + 1, gold: run.gold + 3 * stacks('studyGrant', run) };
 applyLevelBonus(after, card);
 const val=(r:RunState)=>{
  const s=rifle(r);
  return {hp:r.maxHp,damage:s.hit,rate:s.rate,speed:s.moveSpeed,armor:s.armor,crit:s.critPercent,luck:luck(r),reach:reach(r),xp:xpBonus(r),gold:goldPercent(r),regen:regen(r),drain:lifestealPercent(r)}[stat];
 };
 const unit={damage:'hit',speed:'px/s',rate:'shots/s',hp:'HP',armor:'armor',luck:'luck',regen:'HP/16s',drain:'%',xp:'%',gold:'%',reach:'%',crit:'%'}[stat];
 return Number(val(run).toFixed(2))+' → '+Number(val(after).toFixed(2))+' '+unit;
}

export function itemDiff(id: Item, run: RunState, cost: number) {
  function rows(r: RunState) {
    const s = rifle(r);
    return {
      HP: r.maxHp, Damage: s.hit, 'Shots/s': s.rate, Armor: s.armor, Speed: s.moveSpeed, 'Crit %': s.critPercent,
      Luck: luck(r), Regen: regen(r), 'Drain %': lifestealPercent(r), 'Gold %': goldPercent(r), 'XP %': xpBonus(r),
      'Dodge %': dodge(r), Slots: modLimit(r), 'Heal %': 100 * healingFactor(r), 'Taken %': 100 * incomingDamageFactor(r),
      'Pickup %': reach(r), 'Charge %': s.rechargePercent, Power: abilityPower(r), 'Life s': lifetime(r) / 1000,
      'Crit hit': s.critical,
    };
  }
  const a = rows(run), b = rows(withItem(run, id, cost));
  const fmt = (n: number) => Number(n.toFixed(2));
  return (Object.keys(a) as (keyof typeof a)[]).filter(k => fmt(a[k]) !== fmt(b[k])).map(k => ({
    text: k + ' ' + fmt(a[k]) + ' → ' + fmt(b[k]), loss: k === 'Taken %' ? b[k] > a[k] : b[k] < a[k],
  }));
}
