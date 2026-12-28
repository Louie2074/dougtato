import { abilityPower, dashTickDamage, pulseDamage, abilitySeconds, lifestealPercent, pulseRadius, type RunState, getRun, modLimit, spendGold, refreshMaxHp, stacks } from './run';
import { armorReduction, regen, blastRadius, bullets, dodge, goldPercent, hitbox, luck, rifle, targets } from './stats';
import { attachmentFull, type ModifierId } from './data/modifiers';
import { items, abilities, type Ability, type Item } from './data/gear';
export function preview(id: Item, run = getRun(), price = 0) {
  const before = rifle(run);
  const n = stacks(id, run);
  const delta = (label: string, before: number, after: number) =>
    label + ' ' + Number(before.toFixed(1)) + ' > ' + Number(after.toFixed(1));
  const next = { ...run, items: { ...run.items, [id]: n + 1 } };
  spendGold(price, next);
  refreshMaxHp(next);
  const after = rifle(next);
  switch (id) {
    case 'magazine': return after.fireDelay === 75 ? 'Rate cap! Half dmg' : delta('Shots/s', before.rate, after.rate);
    case 'bandage': return delta('HP/16s', regen(run), regen(next));
    case 'broken': return delta('Slots', modLimit(run), modLimit(next));
    case 'heart': case 'vest': case 'skull': case 'glass': case 'reserve': case 'vitality':
      return delta('HP', run.maxHp, next.maxHp);
    case 'shackles': case 'drink': case 'boots': case 'newboots': case 'ultraboots':
      return delta('Speed', before.moveSpeed, after.moveSpeed);
    case 'devil': case 'titan': case 'rounds': case 'core': case 'gloves':
      return delta('Hit', before.hit, after.hit);
    case 'battery': case 'reactor':
      return delta('Power', abilityPower(run), abilityPower(next));
    case 'spring': case 'trigger': case 'overclock':
      if (before.fireDelay === after.fireDelay) return 'Fire rate capped';
      return delta('Shots/s', before.rate, after.rate);
    case 'rabbit':
      return delta('Dodge %', dodge(run), dodge(next));
    case 'vampire':
      return delta('Lifesteal %', lifestealPercent(run), lifestealPercent(next));
    case 'dice':
      return luck(run) >= 100 || n >= 6 ? 'Luck capped' : delta('Luck pts', luck(run), luck(next));
    case 'clover':
      return before.critPercent === 100 ? 'Crit capped' : delta('Crit %', before.critPercent, after.critPercent);
    case 'clock':
      return delta('Charge %', before.rechargePercent, after.rechargePercent);
    case 'plating':
      return delta('Block %', 100*armorReduction(before.armor), 100*armorReduction(after.armor));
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
  const beforeVolley = bullets(run), afterVolley = bullets(next);
  if (afterVolley > beforeVolley) return 'Volley ' + beforeVolley + ' > ' + afterVolley;
  if (id === 'rail') return 'Piercing beam x1.5';
  if (id === 'grenade') return 'Blast ' + blastRadius(run) * 1.5 + 'px';
  if (id === 'explode') return 'Blast ' + blastRadius(run) + 'px';
  const beforeTargets = targets(run), afterTargets = targets(next);
  if (afterTargets > beforeTargets) return 'Targets ' + beforeTargets + ' > ' + afterTargets;
  return run.modifiers.length === modLimit(run) ? 'Replace a mod' : 'Slot ' + next.modifiers.length + ' / ' + modLimit(run);
}

import {goldPercent as goldRate,reach,xpBonus} from './stats';
import {levelCost} from './data/stock';

export function pendingLevels(run: RunState) {
 let xp=run.xp??0,level=run.level??1;
 while(xp>=levelCost({level})){xp-=levelCost({level});level++}
 return level-(run.level??1);
}
export function levelPreview(run: RunState,card:NonNullable<RunState['choices']>[number]){
 const {stat,amount}=card;
 const after={...run,items:{...run.items},bonuses:{...run.bonuses,[stat]:(run.bonuses?.[stat]??0)+amount}};
 after.bonuses.hp=(after.bonuses.hp??0)+2*(run.items.serum??0);
 refreshMaxHp(after);
 const val=(r:RunState)=>{
  const s=rifle(r);
  return {hp:r.maxHp,damage:s.hit,rate:s.rate,speed:s.moveSpeed,armor:s.armor,crit:s.critPercent,luck:luck(r),reach:reach(r),xp:xpBonus(r),gold:goldRate(r),regen:regen(r),drain:lifestealPercent(r)}[stat];
 };
 const unit={damage:'hit',speed:'px/s',rate:'shots/s',hp:'HP',armor:'armor',luck:'luck',regen:'HP/16s',drain:'%',xp:'%',gold:'%',reach:'%',crit:'%'}[stat];
 return Number(val(run).toFixed(2))+' → '+Number(val(after).toFixed(2))+' '+unit;
}

export function itemDiff(id: Item,run:RunState,cost:number){
 const next={...run,items:{...run.items,[id]:stacks(id,run)+1}};
 spendGold(cost,next);refreshMaxHp(next);
 function rows(r:RunState){
  const s=rifle(r);
  return {HP:r.maxHp,Damage:s.hit,'Shots/s':s.rate,Armor:s.armor,Speed:s.moveSpeed,'Crit %':s.critPercent,Luck:luck(r),Regen:regen(r),'Drain %':lifestealPercent(r),'Gold %':goldPercent(r),'XP %':xpBonus(r),'Dodge %':dodge(r),Slots:modLimit(r)};
 }
 const a=rows(run),b=rows(next);
 return (Object.keys(a) as (keyof typeof a)[]).filter(k=>a[k]!==b[k]).map(k=>({text:k+' '+Number(a[k].toFixed(2))+' → '+Number(b[k].toFixed(2)),loss:b[k]<a[k]}));
}
