import type {RunState} from './run';
import {isWeapon, type WeaponId} from './data/weapons';

export const modeNames = {
  tower:'Tower',daily:'Daily Tower',weekly:'Weekly Challenge',blitz:'Blitz',rush:'Boss Rush',custom:'Custom',
};
export type Mode=keyof typeof modeNames;
export const modeDescriptions:Record<Mode,string>={
  tower:'60 floors • Bank a win, then try Endless',
  daily:'UTC • Doug + rifle • Best score per party size',
  weekly:'A new rule every Monday at 00:00 UTC',
  blitz:'30 floors • Faster growth • 15–20 min',
  rush:'6 bosses • 460 gold • Shop between duels',
  custom:'Private sandbox • No rewards or records',
};
export const tierNames=['Adventurer','Veteran','Dangerous','Brutal','Nightmare','Cataclysm'];
export const tierDescriptions=[
  'Fewer enemies, lighter hits and wider timing windows',
  'Standard ascent • Win to unlock Dangerous',
  'Elite formations hunt in pairs',
  'Guardian crossfire and faster hazard cycles',
  'Extra special waves and mixed hunting parties',
  'Mutations, enrage phases and a fractured finale',
];
export const ruleNames={
  normal:'Standard',explosive:'Explosions only',fragile:'Glass heart',cursed:'Cursed bounty',
  double:'Double density',famine:'Famine',legendary:'Relic vault',elite:'All elites',
};
export type Rule=keyof typeof ruleNames;
export const ruleDescriptions:Record<Rule,string>={
  normal:'Ordinary tower rules',
  explosive:'Direct hits detonate instead of dealing impact damage',
  fragile:'1 HP • 32 shield per floor • Recover 8 shield every 4s',
  cursed:'Start with Golden Shackles and Forbidden Magazine',
  double:'2× regular spawns with 28% less health',
  famine:'No healing between boss clears • 16 shield per floor',
  legendary:'Six legendary mods equipped at the start',
  elite:'Every regular spawn is an elite with reduced health',
};
export type Rules={mode:Mode;tier:number;rule?:Rule;density?:number;classic?:boolean;weapon?:WeaponId;day?:string};
const week:Rule[]=['explosive','fragile','cursed','double','famine','legendary','elite'];
const dayMs=86400000;
const dateKey=(ms:number)=>new Date(ms).toISOString().slice(0,10);
export function normalizeRules(input:unknown,now=Date.now()):Rules|undefined{
  if(!input || typeof input!=='object' || Array.isArray(input) || !Number.isFinite(new Date(now).getTime()))return;
  const {mode,tier,rule,density,classic,weapon}=input as Rules;
  if(typeof mode!=='string'||!Object.hasOwn(modeNames,mode)|| !Number.isInteger(tier)||tier<0||tier>5)return;
  if(mode==='daily')return {mode,tier:1,day:dateKey(now),weapon:'rifle'};
  if(mode==='weekly'){
    const monday=Math.floor((now/dayMs+3)/7);
    return {mode,tier:1,day:dateKey((monday*7-3)*dayMs),rule:week[(monday%7+7)%7]};
  }
  if(mode==='custom'){
    if((rule!==undefined&&(typeof rule!=='string'|| !Object.hasOwn(ruleNames,rule)))||
      (density!==undefined&&![.75,1,1.5,2].includes(density))||
      (classic!==undefined&&typeof classic!=='boolean')||(weapon!==undefined&&!isWeapon(weapon)))return;
    return {mode,tier,rule:rule??'normal',density:density??1,classic:classic??false,...(weapon?{weapon}:{})};
  }
  return {mode,tier};
}
export function ruleId(r?:Rules){
  return ['v1',r?.mode??'tower',r?.tier??1,r?.day,r?.rule].filter(x=>x!==undefined).join('/');
}
export function isAssisted(r:RunState){return !!r.testing||r.rules?.mode==='custom';}
export function canEndless(r:RunState){return !r.rules||['custom','tower'].includes(r.rules.mode);}
const blitz=[2,4,5,8,10];
export function advanceFloor({floor,rules}:Pick<RunState,'rules'|'floor'>){
  if(rules?.mode==='rush')return floor+10;
  if(rules?.mode==='blitz')return Math.floor(floor/10)*10+blitz.find(d=>d>floor%10)!;
  return floor+1;
}
export function floorNumber({floor,rules}:Pick<RunState,'rules'|'floor'>){
  if(rules?.mode==='rush')return Math.ceil(floor/10);
  if(rules?.mode==='blitz')return Math.floor(floor/10)*5+blitz.filter(d=>d<=floor%10).length;
  return floor;
}
export function floorCount({rules}:Pick<RunState,'rules'>){
  return rules?.mode==='rush'?6:rules?.mode==='blitz'?30:60;
}
// Same score for the entire party. Combat clock excludes menus and reconnects.
// A clear outranks a death at 60. Kills or spending cannot be farmed for points.
export function score(r:RunState){
  if(isAssisted(r)||!r.floor)return 0;
  const cleared=r.bosses>=6;
  const bonus=cleared?Math.max(0,9999-Math.floor(r.time/1000)):
    Math.max(0,Math.min(9999,Math.floor((r.dailyProgress??0)*10000)));
  return 10000*(floorNumber(r)-Number(!cleared))+bonus;
}
