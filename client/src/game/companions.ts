import type { Combat, Fighter, Enemy } from './combat';
import type { EntityView, Position } from './campaign';
import { LEFT, RIGHT, BOTTOM } from './field';
import { gunStats, healingFactor, heroName, heroTexture, hex, pathItem, stacks } from './run';
import { weaponOf } from './data/weapons';

// Base reach, damage relative to a rifle hit and attack period. Zero reach is noncombatant.
const tactics = {
  turret:[224,.9,480], drone:[165,.55,720], familiar:[136,.48,790],
  spirit:[145,.58,830], archer:[210,.72,900], guardian:[132,1.5,1090],
  bat:[156,.55,440], wolf:[168,.85,700], dragon:[168,1.15,960],
  clone:[195,.72,510], bribe:[172,.7,630], decoy:[0,0,0], beacon:[0,0,0],
} as const;
export type CompanionKind = keyof typeof tactics;
type Ally = Position & {
  id:number; owner:Fighter; kind:CompanionKind; until:number; next:number; flip:boolean;
  pool?:number; target?:Enemy; raised?:boolean;
};
const distance = (a:Position,b:Position) => Math.hypot(a.x-b.x,a.y-b.y);
const fighter = (a:Ally) => tactics[a.kind][0] > 0;
const familiar = (k:CompanionKind) => k === 'familiar' || k === 'wolf';
const undead = (k:CompanionKind) => k === 'spirit' || k === 'archer' || k === 'guardian' || k === 'dragon';
const mobile = (a:Ally) => fighter(a) && a.kind !== 'turret';
const available = (p:Fighter) => p.connected && p.run.hp > 0;
const exposed = (e:Enemy) => e.hp > 0 && e.tell !== 'buried';

export class Companions {
  private allies:Ally[] = [];
  private nextId = -1_000_000;
  private initialized = new WeakSet<Fighter>();
  private hospital = new WeakMap<Fighter,number>();
  private bats = new WeakMap<Fighter,number>();
  private healed = new WeakMap<Fighter,number>();
  private attacking = false;

  constructor(private c:Combat) {}
  count(p:Fighter) {
    return this.allies.filter(a => a.owner===p && fighter(a) && a.until > this.c.time).length;
  }
  familiarCount(p:Fighter) {
    return this.allies.filter(a => a.owner===p && familiar(a.kind) && a.until > this.c.time).length;
  }

  summon(owner:Fighter,kind:CompanionKind,durationMs:number,count=1,position:Position=owner) {
    const now = this.c.time;
    const duration = durationMs + (undead(kind) ? 2000*stacks('graveWax',owner.run) : 0);
    for (let i=0; i<Math.min(12,count); i++) {
      // Reserve two separate support slots, so a full pack cannot suppress a rescue or decoy.
      const slots = this.allies.filter(a => a.owner===owner && (tactics[kind][0] ? fighter(a) : a.kind===kind));
      if (slots.length >= (tactics[kind][0] ? 12 : kind==='beacon'?2:1)) {
        const oldest = slots.reduce((a,b) => a.until<=b.until ? a : b);
        if (oldest.until===Infinity) break;
        this.allies.splice(this.allies.indexOf(oldest),1);
      }
      this.allies.push({id:this.nextId--, owner, kind, until:now+duration, next:now+i*85,
        x:position.x, y:position.y, flip:false, pool:kind==='beacon'?36:undefined});
    }
  }
  private start(p:Fighter) {
    const r = p.run, hero = heroName(r);
    if (hero==='Engineer') this.summon(p,'drone',Infinity);
    if (hero==='Summoner') this.summon(p,'familiar',Infinity,Math.min(6,Math.ceil(this.c.floor/10)));
    if (r.items.mechanicalArmy) this.summon(p,'drone',Infinity,2);
    if (r.items.alphaWolf) this.summon(p,'wolf',Infinity);
    if (r.items.boneDragon) this.summon(p,'dragon',Infinity);
    this.initialized.add(p);
  }
  recall(p:Fighter) {
    for (const a of this.allies) if (a.owner===p && mobile(a)) {
      a.x=p.x; a.y=p.y; a.target=undefined;
    }
  }
  decoy(enemy:Enemy):Position|undefined {
    return this.allies.find(a => a.kind==='decoy' && a.until>this.c.time && available(a.owner) && distance(a,enemy)<180);
  }
  kill(owner:Fighter,enemy:Enemy) {
    if (this.attacking || enemy.def.id==='boss' || heroName(owner.run)!=='Necromancer') return;
    if (this.allies.filter(a => a.owner===owner && a.raised && a.until>this.c.time).length>=3) return;
    this.summon(owner,'spirit',8000,1,enemy);
    this.allies[this.allies.length-1].raised=true;
  }
  hit(owner:Fighter,enemy:Enemy) {
    if (this.attacking || !owner.run.items.draculasHeart || (this.bats.get(owner)??0)>this.c.time) return;
    this.bats.set(owner,this.c.time+5000);
    this.summon(owner,'bat',4000,2,enemy);
  }
  private heal(a:Ally) {
    const now=this.c.time;
    if (now<a.next) return;
    a.next=now+200;
    const p=this.c.players().filter(p => available(p) && p.run.hp<p.run.maxHp &&
      (this.healed.get(p)??0)<=now && distance(a,p)<=80)
      .sort((a,b) => a.run.hp/a.run.maxHp-b.run.hp/b.run.maxHp)[0];
    if (!p) return;
    // Shared cooldown per recipient. Limit the *post-bonus* amount and never buy overheal.
    const r=p.run, before=r.hp;
    const rate=healingFactor(r)*(hex(r,10)?.5:1);
    const limit=Math.min(a.pool!,r.maxHp-before);
    this.c.healing(p,Math.min(4,(limit-r.healCredit+1e-8)/rate),'Healing station');
    a.pool! -= r.hp-before;
    this.healed.set(p,now+1000);
    if (!a.pool) a.until=now;
  }
  private acquire(a:Ally) {
    const {owner,kind}=a;
    let range=tactics[kind][0]*(1+.4*stacks('beastWhistle',owner.run)+.35*stacks('targetingChip',owner.run));
    const center=kind==='turret'?a:owner;
    let target:Enemy|undefined;
    for (const enemy of this.c.enemies) {
      if (!exposed(enemy)) continue;
      const d=distance(center,enemy);
      if (d<range) { range=d; target=enemy; }
    }
    return target;
  }
  private move(a:Ally,ms:number,contact:boolean) {
    const {owner,target}=a;
    const angle=a.id*2.4+this.c.time*.0014;
    let x=owner.x+Math.cos(angle)*30, y=owner.y+Math.sin(angle)*24;
    if (contact && target) {
      x=target.x+Math.cos(angle)*11; y=target.y+Math.sin(angle)*11;
    }
    const fraction=Math.min(1,ms*.25/(Math.hypot(x-a.x,y-a.y)||1));
    a.x=Math.max(LEFT+7,Math.min(RIGHT-7,a.x+(x-a.x)*fraction));
    a.y=Math.max(this.c.top+7,Math.min(BOTTOM-7,a.y+(y-a.y)*fraction));
  }
  private attack(a:Ally,target:Enemy) {
    const {kind,owner}=a, r=owner.run, now=this.c.time;
    const [,strength,delay]=tactics[kind], machine=kind==='drone'||kind==='turret';
    const haste=1+.2*stacks('tamingRod',r)+(kind==='drone'?.1*stacks('targetingChip',r):0);
    a.next=now+Math.max(190,delay/haste/(machine && owner.buffs.boost>now?1.5:1));
    const power=1+pathItem(r,'construct')/100+(machine?.25*stacks('powerSupply',r):0)
      +(undead(kind)?.2*stacks('graveDust',r):0)+(familiar(kind)?.22*stacks('feedBag',r):0);
    const attack=gunStats(r).damage*10/weaponOf(r).damage;
    const damage=attack*power*strength*(owner.buffs.frenzy>now?2:1);
    const fire=kind==='dragon';
    this.c.effect(a,{kind:'chain',to:{x:target.x,y:target.y},color:fire?0xff954a:undead(kind)?0xd2adff:0x60fcd3});
    this.attacking=true;
    try {
      this.c.damage(target,damage,owner,false,false,'Companions');
      if (kind==='turret' && target.hp<=0 && r.items.assemblyLine)
        this.summon(owner,'drone',5000,stacks('assemblyLine',r),a);
      if (fire || kind==='wolf' || kind==='guardian') {
        if (fire) target.burningUntil=now+960;
        let hits=0;
        for (const e of this.c.enemies) {
          if (e===target || !exposed(e) || distance(e,target)>(fire?45:31)) continue;
          if (fire) e.burningUntil=now+960;
          this.c.damage(e,damage*.65,owner,false,false,'Companions');
          if (++hits===3) break;
        }
      }
    } finally { this.attacking=false; }
  }
  step(ms:number) {
    const now=this.c.time, players=this.c.players();
    this.allies=this.allies.filter(a=>a.until>now && players.includes(a.owner));
    for (const p of players) if (available(p)) {
      if (!this.initialized.has(p)) this.start(p);
      if (p.run.items.fieldHospital && now >= (this.hospital.get(p)??0)) {
        this.hospital.set(p,now+15000);
        this.summon(p,'beacon',15000);
        this.allies[this.allies.length-1].pool=30;
      }
    }
    // A turret can add a drone on kill. New arrivals wait for the next simulation step.
    for (const a of this.allies.slice()) {
      if (!available(a.owner)) continue;
      if (a.kind==='beacon') { this.heal(a); continue; }
      if (a.kind==='decoy') continue;
      const contact=a.kind==='wolf'||a.kind==='bat'||a.kind==='guardian';
      if (now>=a.next && (!a.target || !exposed(a.target) || distance(a.owner,a.target)>260)) {
        a.target=this.acquire(a);
        if (!a.target) a.next=now+130;
      }
      if (mobile(a)) this.move(a,ms,contact);
      if (a.target && now>=a.next && (!contact || distance(a,a.target)<28)) {
        a.flip=a.target.x<a.x;
        this.attack(a,a.target);
        a.target=undefined;
      }
    }
  }
  entities():EntityView[] {
    return this.allies.filter(a=>a.until>this.c.time && available(a.owner)).map(a=>{
      const echo=a.kind==='clone'||a.kind==='decoy', r=a.owner.run;
      return {id:a.id, key:echo?r.evolution??heroTexture(r.hero):'ally-'+a.kind,
        x:a.x, y:a.y, scale:echo?.9:1, flip:a.flip, ally:true,
        tint:echo?a.kind==='clone'?0x80deff:0xdab2ff:undefined,
        alpha:(echo?.67:1)*Math.min(1,(a.until-this.c.time)/350),
        radius:a.pool?80:undefined};
    });
  }
}
