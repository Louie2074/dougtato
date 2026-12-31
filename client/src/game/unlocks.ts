import type { Mode } from './modes';
import { heroes } from './run';
import { weaponIds, type WeaponId } from './data/weapons';

export type Progress = {floor:number; tier:number; heroes:number[]; weapons:WeaponId[]};
export function heroGate(index:number) {
  return Math.max(0,Math.floor((index-8)/2)*10);
}
export function weaponGate(id:WeaponId) {
  const index=weaponIds.indexOf(id);
  return index<5 || id==='sword' ? 0 : (index<10 ? index-4 : index-10)*10;
}
export function modeGate(mode:Mode) {
  return mode==='rush' ? 30 : mode==='weekly' ? 10 : 0;
}

// Keep a legal baseline even on missing or partial legacy data. Never accept
// arbitrary array entries from a guest. Rebuild the lists in catalog order.
export function parseProgress(input:unknown):Progress {
  const p=(input && typeof input==='object' ? input : {}) as Partial<Progress>;
  const floor=Number.isSafeInteger(p.floor) ? Math.max(0,p.floor!) : 0;
  const tier=Number.isInteger(p.tier) && p.tier!>=1 && p.tier!<=5 ? p.tier! : 1;
  const oldHeroes=Array.isArray(p.heroes) ? p.heroes : [];
  const oldWeapons=Array.isArray(p.weapons) ? p.weapons : [];
  return {
    floor,tier,
    heroes:heroes.map((_,i)=>i).filter(i=>heroGate(i)<=floor || oldHeroes.includes(i)),
    weapons:weaponIds.filter(id=>weaponGate(id)<=floor || oldWeapons.includes(id)),
  };
}

export function progressFromTotals(t:Record<string,number>):Progress {
  const oldWin=!t['mastery:v1'] && (t.wins || heroes.some(h=>t['win:'+h.name]));
  let tier=oldWin ? 2 : 1;
  for(let n=1;n<5;n++) if(t['towerWins:'+n]) tier=n+1;
  return parseProgress({
    floor:t['max:floor'],tier,
    heroes:heroes.map((_,i)=>i).filter(i=>{
      const {name}=heroes[i];
      return t['hero:'+name] || t['win:'+name] || t['floor:'+name];
    }),
    weapons:weaponIds.filter(id=>t['weapon:'+id] || t['used:'+id]),
  });
}
