import type { Combat, Enemy, Fighter } from './combat';
import type { Position } from './campaign';
import { guardians, minibosses } from './data/minibosses';
import { LEFT, RIGHT, BOTTOM } from './field';
import type { Biome } from './route';
import type { Terrain } from './terrain';

type Key = typeof guardians[Biome]['key'];
export function fusionDeck(keys?:readonly Biome[]) {
  return keys?.length===5 ? keys.map(id=>guardians[id]) : Object.values(minibosses);
}

// Longest active window plus breathing room. Ice, forced motion and locked
// lines never share a release, even during the final quarter.
const windows:Record<Key,number>={
  butcher:1700,hive:1200,warden:2700,plague:2900,void:2450,leviathan:2100,
  roc:1900,pharaoh:2100,treant:2250,automaton:2200,bishop:2100,lichKing:2100,
};
export function fusionInterval(key:Key,life:number){
  return windows[key]+(life<=.25?380:life<=.5?530:680);
}

export function castGuardian(c:Combat,boss:Enemy,p:Fighter,key:Key,turn:number){
  const rage=boss.hp<=boss.def.hp/2;
  const fury=boss.hp<=boss.def.hp/4;
  const hard=c.floor>=30;
  const n=4+Number(hard)+Number(rage);
  const duration=c.mini?2450:2050;
  const a=Math.atan2(p.y-boss.y,p.x-boss.x);
  const lock={x:p.x,y:p.y}, center={x:boss.x,y:boss.y};
  const sign=Math.floor(turn/2)%2?-1:1;
  const gap=(turn%3-1)*.43;
  const offset=(at:Position,angle:number,d:number)=>({
    x:Math.max(LEFT+6,Math.min(RIGHT-6,at.x+d*Math.cos(angle))),
    y:Math.max(c.top+6,Math.min(BOTTOM-6,at.y+d*Math.sin(angle))),
  });
  function warn(kind:Terrain,at:Position,radius:number,delay:number,life:number,angle=a){
    const begins=c.time+delay;
    c.danger({...at,kind,angle,begins,ends:Math.min(begins+life,c.time+duration),radius});
  }
  const later=(delay:number,fn:()=>void)=>c.later(delay,()=>{
    if(boss.hp>0)fn();
  });
  const round = 'danger-'+key;
  function fan(delay:number,aim:number,count:number,speed:number,spread:number,origin?:Position){
    later(delay,()=>{
      for(let i=0;i<count;i++){
        const heading=aim+spread*(i-(count-1)/2);
        c.enemyShot(boss,heading,speed,round,origin??boss);
      }
    });
  }
  function ring(delay:number,hole:number,count:number,speed:number,origin?:Position){
    later(delay,()=>{
      for(let i=1;i<count;i++)c.enemyShot(boss,hole+i*Math.PI*2/count,speed,round,origin??boss);
    });
  }
  function summon(kind:'shield'|'swordsman'|'runner'|'spearman'|'mender'|'archer',at:Position){
    if(c.enemies.length<7 && !c.players().some(f=>Math.hypot(f.x-at.x,f.y-at.y)<46)){
      const e=c.spawn(kind,at);
      e.frozen=c.time+400;
      e.hp=Math.min(e.hp,Math.ceil(boss.def.hp*.024));
      return e;
    }
  }
  const ink=parseInt(Object.values(guardians).find(g=>g.key===key)!.color.slice(1),16);
  const title=(text:string)=>c.effect(boss,{kind:'aura',text,color:ink,radius:48});
  boss.recoverUntil=c.time+820;
  if (turn%2) {
    const lane=(at:Position,angle:number,length:number,width:number,delay:number)=>
      c.strike(boss,at,angle,length,width,delay,ink);
    const halo=(at:Position,radius:number,width:number,delay:number)=>
      c.strike(boss,at,0,radius,width,delay,ink,true);
    switch(key) {
      case 'butcher':
        title('DOUBLE CLEAVE');
        // The first cut goes down the line of aim, the second across it.
        lane(lock,a,235,17,860);
        lane(lock,a+Math.PI/2,166,13,1450);
        boss.recoverUntil=c.time+1600;
        return;
      case 'hive':
        title('ROYAL COMB');
        // Honey pools close the flank, leaving the center open to dodge the fan.
        for(let i=0;i<6;i++){
          if(i===0 || i===3)continue;
          warn('honey',offset(lock,a+i*Math.PI/3,68),27,780,1040);
        }
        return;
      case 'leviathan':
        title('SOUNDING DEPTHS');
        for(let i=0;i<3;i++)halo(lock,34+44*i,10,880+i*410);
        warn('current',lock,30,1120,710,a);
        return;
      case 'roc':
        title('CHAIN LIGHTNING');
        // The discharge returns along the third edge of the triangle.
        for(let i=0;i<3;i++){
          const normal=a+i*2*Math.PI/3;
          lane(offset(lock,normal,36),normal+Math.PI/2,125,9,790+350*i);
        }
        warn('conductive',lock,22,1040,210);
        return;
      case 'pharaoh':
        title('SOLAR ECLIPSE');
        halo(center,105,39,1170);
        // Enter the eye to attack or wait out the sun beyond the outer rim.
        ring(1420,a,10,95,center);
        return;
      case 'treant':
        title('SPLINTER PATH');
        for(let i=0;i<4;i++)warn('bramble',offset(lock,a,(i-1)*39),23,820+i*230,600);
        for(const side of [-1,1])fan(1380,a+side*1.4,3,94,.37,lock);
        return;
      case 'automaton':
        title('PISTON PRESS');
        for(const side of [-1,1])lane(offset(lock,a+Math.PI/2,side*51),a,252,22,850);
        lane(lock,a,252,21,1550);
        return;
      case 'bishop':
        title('SCARLET VOW');
        // A second mark between two players makes spreading out matter in co-op.
        lane(lock,a,Math.max(155,2*Math.hypot(lock.x-center.x,lock.y-center.y)),11,1060);
        const ally=c.players().find(f=>f!==p && f.connected && f.run.hp>0 && (f.vanished??0)<=c.time);
        if(ally)lane(ally,Math.atan2(ally.y-center.y,ally.x-center.x),180,11,1460);
        else halo(lock,51,12,1580);
        warn('blood',lock,25,1080,850);
        return;
      case 'lichKing':
        title('SOUL HARVEST');
        for(const side of [-1,1]){
          const grave=offset(lock,a+Math.PI/2,side*96);
          warn('grave',grave,22,770,1100);
          const aim=Math.atan2(lock.y-grave.y,lock.x-grave.x);
          fan(950,aim,3,95,.48,grave);
        }
        return;
    }
  }
  switch(key){
    case 'leviathan': {
      title(sign>0?'HIGH TIDE':'UNDERTOW');
      // The three crests cross the locked aim line with one broad gap.
      const normal=a+Math.PI*.5;
      for(const i of [-2,-1,0,1,2]){
        if(i===sign)continue;
        warn('current',offset(lock,normal,65*i),31,840+110*Math.abs(i),960,a+(sign<0?Math.PI:0));
      }
      fan(900,a+gap,n,101,.32);
      if(rage)ring(1530,a+gap,9,84);
      break;
    }
    case 'roc': {
      title('FORKED SKY');
      for(let i=0;i<n-1;i++){
        const at=offset(lock,a+sign*i*1.8,i===0?0:54+10*i);
        warn('conductive',at,29,820+i*175,265);
        if(i===2 && (rage||hard))ring(820+i*175,a,6,88,at);
      }
      fan(650,a,3,131,.48);
      break;
    }
    case 'pharaoh': {
      title('SUN DIAL');
      for(const i of [-1,1])warn('sand',offset(lock,a+Math.PI/2,i*62),39,890,1160,a+i*1.4);
      for(let i=0;i<(rage?3:2);i++)ring(740+i*490,a+sign*i*.46,7+n,84+i*10);
      break;
    }
    case 'treant': {
      title('ROOT CAGE');
      for(let i=1;i<=5;i++)warn('bramble',offset(lock,a+gap+i*Math.PI/3,85),45,800+i*60,1280);
      fan(1020,a,3,110,.35);
      if(rage)later(1300,()=>summon('runner',offset(lock,a+Math.PI,107)));
      break;
    }
    case 'automaton': {
      title('GEAR SHIFT');
      for(const i of [-1,1])warn('belt',offset(lock,a+Math.PI/2,i*44),39,760,1290,a+(i<0?Math.PI:0));
      for(let i=0;i<n;i++)fan(660+i*204,a+sign*(i-2)*.22,2,120,Math.PI);
      if(fury)ring(1810,a,9,91);
      break;
    }
    case 'bishop': {
      title('BLOOD TITHE');
      warn('blood',lock,37,920,1040);
      for(const i of [-1,1]){
        const at=offset(center,a+i*1.25,108);
        warn('blood',at,33,830,1020);
        fan(1120,Math.atan2(lock.y-at.y,lock.x-at.x),rage?4:3,96,.36,at);
      }
      if(turn%4===0)later(950,()=>summon('swordsman',offset(center,a+1.25,108)));
      break;
    }
    case 'lichKing': {
      title('BREAK THE RITE');
      // The ritual binds a single non-paying spirit. Killing the archer buys
      // breathing room, hitting the caster cancels its resurrection.
      const at=offset(lock,a+Math.PI*.64*sign,122);
      warn('grave',at,33,770,1200);
      let spirit: Enemy | undefined;
      later(770,()=>{spirit=summon('archer',at);});
      const threshold=boss.hp-Math.max(24,boss.def.hp*.025);
      ring(900,a+gap,7+n,92);
      later(1530,()=>{
        if(boss.hp<=threshold){title('INTERRUPTED');return;}
        if(spirit && spirit.hp<=0){
          const raised=summon('archer',at);
          if(raised)c.effect(raised,{kind:'aura',text:'RISEN',color:ink,radius:18});
        } else if(spirit) summon('spearman',offset(lock,a-.9*sign,119));
        if(rage)fan(100,a,n,96,.27);
      });
      break;
    }
  }
}
