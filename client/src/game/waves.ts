import type { Enemy, Fighter } from './combat';
import type { Breakable } from './breakables';
import type { Position } from './campaign';
import { ENEMIES, type EnemyId, type wavePlan } from './data/enemies';
import { LEFT, RIGHT, BOTTOM } from './field';

export const waveIds = ['swarm','eliteHunt','stampede','lastStand','doubleTrouble','treasureRush',
  'siege','nightfall','mutations','survival'] as const;
export type WaveId = typeof waveIds[number] | 'procession';
export const waveRules = {
  procession: {name:'Bone Procession', rule:'Slip behind the shields. Strike the lich and its escorts.'},
  swarm: {name:'The Swarm', rule:'Small, weak enemies arrive in packs. Keep moving.'},
  eliteHunt: {name:'Elite Hunt', rule:'Fewer enemies. Every foe can rush or fire a volley.'},
  stampede: {name:'Stampede', rule:'Watch for arrows. Stand in a gap as runners charge.'},
  lastStand: {name:'Last Stand', rule:'The arena shrinks. Stay inside the gold border.'},
  doubleTrouble: {name:'Double Trouble', rule:'Hunt the two elite commanders to weaken their troops.'},
  treasureRush: {name:'Treasure Rush', rule:'Break crates near the edges for extra loot.'},
  siege: {name:'Siege', rule:'Flank the shields protecting enemy formations.'},
  nightfall: {name:'Nightfall', rule:'The arena dims. Enemy warnings stay bright.'},
  mutations: {name:'Mutations', rule:'Temporary traits • Blue arrows speed up • Purple hits harder'},
  survival: {name:'Survival', rule:'A shorter sprint with faster arrivals. Stay alive.'},
} satisfies Record<WaveId,{name:string;rule:string}>;
export type WaveView = { id:WaveId; opening?:boolean; inset?:number; top?:number };
export type WaveSpot = Position & { order:number };
type Plan = ReturnType<typeof wavePlan>;

// Deal one outdoor and one indoor deck per 60 floors. Five of each across
// 54 regular floors = 18.52%, with at least two quiet floors between events.
export function pickWave(seed:string | undefined,floor:number):WaveId|undefined {
  if (!seed || !Number.isInteger(floor) || floor<=0 || floor%10===0) return;
  let state = 2839 + Math.floor((floor-1)/60);
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0),16777619);
  const draw = (count:number) => {
    state = (Math.imul(state,1664525)+1013904223)>>>0;
    return Math.floor(state/4294967296*count);
  };
  const outdoor:WaveId[]=['swarm','treasureRush','stampede','survival','mutations'];
  const indoor:WaveId[]=['nightfall','eliteHunt','siege','lastStand','doubleTrouble'];
  const skipOutside=1+draw(5), skipInside=1+(skipOutside+draw(4))%5;
  const depth = (floor-1)%60+1;
  for (let region=0;region<6;region++) {
    if (region!==skipOutside) {
      const event=outdoor.splice(draw(region?outdoor.length:2),1)[0];
      if (depth===10*region+4+draw(2)) return event;
    }
    if (region!==skipInside) {
      const event=indoor.splice(draw(region?indoor.length:3),1)[0];
      if (depth===10*region+8+draw(2)) return event;
    }
  }
}

const active = (p:Fighter) => p.connected && p.run.hp>0;
const clear = (p:Position,party:Fighter[]) => party.every(f=>!f.connected || Math.hypot(f.x-p.x,f.y-p.y)>=66);

export class SpecialWave {
  readonly suppressTerrain:boolean;
  private nextTick=0;
  private readonly pack:number;
  private readonly mixture:EnemyId[];

  constructor(readonly id:WaveId, floor:number, party:number, private plan:Plan, private top:number, objects:Breakable[]) {
    const extra=party-1;
    this.suppressTerrain=['swarm','stampede','lastStand','siege','survival','doubleTrouble','nightfall'].includes(id);
    if (this.suppressTerrain) {
      for(let i=objects.length-1;i>=0;i--) if(objects[i].kind!=='crate') objects.splice(i,1);
    }
    this.pack=id==='swarm'?5+extra:(id==='siege'||id==='procession')?4:id==='doubleTrouble'?2:id==='survival'?3:1;
    this.mixture=(['runner','shambler','swordsman','runner','shambler','spitter','shield','spearman',
      'shambler','archer','brute','runner','flanker'] as EnemyId[]).filter(key=>ENEMIES[key].unlock<=floor);
    switch (id) {
      case 'swarm':
        plan.size=Math.min(260,Math.round(plan.size*1.95));
        plan.limit=36+6*extra;
        plan.hp*=.63;
        plan.pressure*=.55;
        break;
      case 'eliteHunt':
        plan.size=Math.round(plan.size*.49);
        plan.limit=9+3*extra;
        plan.hp*=1.18;
        break;
      case 'stampede':
        plan.size=Math.round(plan.size*.82);
        plan.limit-=5;
        break;
      case 'lastStand':
        plan.size=Math.round(plan.size*.78);
        plan.limit-=4;
        break;
      case 'doubleTrouble':
        plan.size=Math.round(plan.size*.82);
        break;
      case 'treasureRush':
        for (let i=0;i<4+extra;i++) {
          const x=i<4?(i%2?RIGHT-61:LEFT+61):[95,385,240][i-4];
          const y=(i<4?i<2:i%2===0)?top+56:BOTTOM-56;
          objects.push({x,y,id:-20000-i,kind:'crate',hp:16,max:16});
        }
        break;
      case 'siege':
        plan.size=4*Math.ceil(plan.size*.76/4);
        plan.limit=16+extra*4;
        break;
      case 'survival':
        plan.duration-=9000;
        plan.hp*=.83;
        plan.limit+=4;
        break;
    }
    // Allow 2.4s to read, 1.6s for the final formation to enter plus rounding.
    plan.interval=(plan.duration-4000)/plan.size;
  }

  group(index:number, room:number, edge:Position, party:Fighter[]):WaveSpot[] {
    const result:WaveSpot[]=[];
    const alongX=Math.min(edge.y-this.top,BOTTOM-edge.y)<=15;
    const sign=alongX?(edge.y<135?1:-1):(edge.x<240?1:-1);
    const size=Math.min(room,this.pack);
    for(let i=0;i<size;i++) {
      const front=(this.id==='siege'||this.id==='procession') && (index+i)%4<2;
      const line=(this.id==='siege'||this.id==='procession')?(i%2-.5)*32:(i-(size-1)/2)*23;
      const inward=front?sign*28:0;
      const spot={
        x:Math.min(RIGHT-12,Math.max(LEFT+12,edge.x+(alongX?line:inward))),
        y:Math.min(BOTTOM-13,Math.max(this.top+13,edge.y+(alongX?inward:line))),
        order:index+i,
      };
      if (!clear(spot,party) || result.some(p=>Math.hypot(p.x-spot.x,p.y-spot.y)<16)) break;
      result.push(spot);
    }
    // The fallback edge was checked by Combat.safeEdge, and occupancy is
    // checked again when the warning expires.
    return result.length || !room ? result : [{...edge,order:index}];
  }

  enemy(order:number):{id:EnemyId;elite?:Enemy['elite']} {
    const id=this.mixture[order%this.mixture.length];
    const elite=order%2?'volley':'rush';
    switch(this.id) {
      case 'swarm': return {id:'swarmling'};
      case 'eliteHunt': return {id,elite};
      case 'doubleTrouble': if(order<2) return {id:'commander',elite}; break;
      case 'procession': return {id:(['shield','spearman','lich','runner','shield','archer','commander','mender'] as const)[order%8],elite:order%8===7?'volley':undefined};
      case 'siege': return {id:(['shield','spearman','archer','swordsman'] as const)[order%4]};
    }
    return {id};
  }

  prepare(enemy:Enemy,time:number) {
    if(this.id==='swarm') {
      enemy.def={...enemy.def,damage:3,scale:.67,speed:47};
    }
    if(this.id==='procession')this.mutate(enemy,time);
    if(this.id==='mutations') this.mutate(enemy,time);
  }

  private mutate(e:Enemy,time:number) {
    if(!e.wave || !e.def || e.def.id==='boss')return;
    const phase=Math.floor(Math.max(0,time-2400)/5500);
    const mutation=phase%3===2?undefined:(e.id+phase)%2?'swift':'giant';
    if(e.mutation===mutation)return;
    const base=ENEMIES[e.def.id];
    e.mutation=mutation;
    e.def=mutation==='swift'?{...base,speed:base.speed*1.35}:
      mutation==='giant'?{...base,damage:base.damage+3,scale:base.scale*1.35}:base;
  }

  // At most 54 bodies. Reject distant pairs before measuring overlap and
  // resolve each pair once, so a stationary defender can still see the crowd.
  private spread(enemies:Enemy[],time:number) {
    for(let i=0;i<enemies.length;i++){
      const a=enemies[i];
      if(a.hp<=0 || a.frozen>time || a.def.id!=='swarmling') continue;
      for(let j=i+1;j<enemies.length;j++){
        const b=enemies[j];
        if(b.hp<=0 || b.frozen>time || b.def.id!=='swarmling') continue;
        const x=b.x-a.x, y=b.y-a.y, square=x*x+y*y;
        if(square>=169)continue;
        const d=Math.sqrt(square), ratio=d ? (13-d)*.5/d : 0;
        const dx=d ? x*ratio : 5, dy=d ? y*ratio : 3;
        a.x-=dx; a.y-=dy; b.x+=dx; b.y+=dy;
      }
      a.x=Math.max(LEFT+12,Math.min(RIGHT-12,a.x));
      a.y=Math.max(this.top+13,Math.min(BOTTOM-13,a.y));
    }
  }

  private inset(time:number) {
    return Math.round(100*Math.max(0,Math.min(1,(time-5500)/(this.plan.duration-9500))));
  }

  step(time:number,party:Fighter[],enemies:Enemy[],hurt:(p:Fighter,n:number)=>void) {
    if(this.id==='swarm')this.spread(enemies,time);
    if(this.id==='mutations') for(const enemy of enemies)this.mutate(enemy,time);
    if(this.id!=='lastStand' || time<5500 || time<this.nextTick)return;
    this.nextTick=time+1000;
    const inset=this.inset(time);
    for(const p of party) {
      if(!active(p)) continue;
      if(p.x>=LEFT+2*inset && p.x<=RIGHT-2*inset && p.y>=this.top+inset && p.y<=BOTTOM-inset)continue;
      // Do not interrupt a rescue at the rim.
      if(party.some(q=>q.connected && !q.rescued && q.run.hp<=0 && Math.hypot(q.x-p.x,q.y-p.y)<=26)) continue;
      hurt(p,5);
    }
  }

  view(time:number):WaveView {
    const view:WaveView={id:this.id};
    if(time<2400)view.opening=true;
    if(this.id==='lastStand') {view.inset=this.inset(time);view.top=this.top;}
    return view;
  }
}
