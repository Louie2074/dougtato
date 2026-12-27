import {test} from 'node:test';
import {createRun,healPlayer} from '../../frontend/src/game/run';
import {Combat,createFighter,returnTeammate} from '../../frontend/src/game/combat';
import {rollStock} from '../../frontend/src/game/data/stock';
import {applyShopAction} from '../../frontend/src/game/data/shopActions';
import {LEFT,RIGHT,TOP,BOTTOM} from '../../frontend/src/game/field';
export function simulate(n:number, start=0, end=66) {
test('campaign balance probe '+n,t=>{
let seed=1;
const original=Math.random;
t.after(()=>{Math.random=original});
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const builds=['rate damage crit','armor regen hp','luck xp gold','drain damage rate','speed hp reach'];
for(let trial=start;trial<end;trial++){
seed=1241+trial*822+n*314;
const skill=trial%3;
const runs=Array.from({length:n},(_,i)=>createRun((trial+i*2+Math.floor(trial/3))%9));
let seconds=0,f=0,first=0,levels=0;
function shop(reward=false){
let taken=0;
runs.forEach((r,i)=>{
const build=builds[(trial+i)%5];
if(!reward&&f&&r.hp>0)healPlayer(25,r);
returnTeammate(r,true);
let s=rollStock(r,0,reward),picks=0;
while(r.choices){
if(!first)first=f;
const rank=c=>c.tier+(skill>0&&f<=15&&['armor','regen','drain'].includes(c.stat)?3:0)+3*Number(build.includes(c.stat))+Number(['armor','drain','rate','regen'].includes(c.stat));
const index=r.choices.indexOf([...r.choices].sort((a,b)=>rank(b)-rank(a))[0]);
s=applyShopAction(r,s,{type:'level',index})!;
picks++;
}
taken=Math.max(taken,picks);
const score=o=>o.tier+(o.kind==='mod'?6:['herbs','kit','vial','parasite'].includes(o.id)&&f<=5?9:0)+(['spring','gloves','rounds','heart','boots','vampire','plating','heal','renew','guard','vial','kit','vest','core','batFang'].includes(o.id)?5:0);
for(let j=0;j<2;j++){
for(const o of [...s.offers].sort((a,b)=>score(b)-score(a))){
if(!reward&&['devil','magazine','bloodMoney','shackles','glass','forbidden'].includes(o.id))continue;
const slot=o.kind==='ability'?(r.equipped[0]?1:0):undefined;
if(!reward&&o.kind==='ability'&&r.equipped[1])continue;
applyShopAction(r,s,{type:'buy',index:s.offers.indexOf(o),slot});
}
if(reward||j||r.gold<65)break;
s=applyShopAction(r,s,{type:'reroll'})??s;
}
if(!reward&&r.hp<r.maxHp-15)applyShopAction(r,s,{type:'heal'});
});
levels+=taken;
}
shop();
let status='';
for(f=1;f<=60;f++){
runs.forEach(r=>r.floor=f);
if(f%5===0)shop();
const party=runs.map((r,i)=>{returnTeammate(r);return createFighter(r,240+(i-(n-1)/2)*28,155)});
const c:any=new Combat(f,()=>party);
status='playing';
for(let tick=0;tick<5000&&status==='playing';tick++){
for(const [i,p] of party.entries()){
if(!p.run.hp)continue;
if(tick%[9,6,3][skill]===0||!p.input){
const d=e=>Math.hypot(e.x-p.x,e.y-p.y);
let target=c.boss,dist=target?d(target):Infinity;
for(const e of c.enemies)if(d(e)<dist&&e.hp>0){target=e;dist=d(e)}
const a=target?Math.atan2(target.y-p.y,target.x-p.x):0;
let best=-Infinity,x=0,y=0;
const threats=c.shots.filter(s=>!s.player&&d(s)<80);
for(let k=0;k<10;k++){
const ang=k*Math.PI/5,u=Math.cos(ang),v=Math.sin(ang);
const px=p.x+u*46,py=p.y+v*46;
const gap=e=>Math.hypot(px-e.x,py-e.y);
let score=-Math.max(0,LEFT+26-px,px-RIGHT+26,TOP+45-py,py-BOTTOM+26)*2;
if(skill===2&&c.charge){const {to,from}=c.charge,dx=to.x-from.x,dy=to.y-from.y;const u=Math.max(0,Math.min(1,((px-from.x)*dx+(py-from.y)*dy)/(dx*dx+dy*dy||1)));score-=Math.max(0,75-Math.hypot(px-from.x-u*dx,py-from.y-u*dy))*1.5}
if(target)score-=Math.abs(gap(target)-(c.boss?135:80))*0.12;
for(const e of c.enemies)score-=Math.max(0,(e===c.boss?115:65)-gap(e));
if(skill)for(const s of threats)score-=Math.max(0,30-Math.hypot(px-s.x-Math.cos(s.angle)*s.speed*.4,py-s.y-Math.sin(s.angle)*s.speed*.4));
if(skill>=1){
for(const z of c.zones)if(z.kind!=='rift')score-=Math.max(0,z.radius+15-gap(z));
for(const z of c.patches)if(z.kind!=='ice'&&z.kind!=='honey')score-=Math.max(0,z.radius+20-gap(z));
for(const drop of c.drops)if(drop.owner===p&&p.run.hp<p.run.maxHp)score+=Math.max(0,100-gap(drop))*.15;
}
if(skill>0&&!c.boss)score-=Math.max(0,85-Math.min(px-LEFT,RIGHT-px,py-TOP,BOTTOM-py))*.15;
score+=Math.sin(ang-a)*(i%2?-1:1)*8;
if(score>best){best=score;x=u;y=v}
}
p.input={x,y,fire:true,aim:a+(Math.random()-.5)*[.25,.12,.04][skill],at:c.time};
for(let j=0;j<2;j++)if(!['blink','dash'].includes(p.run.equipped[j])&&p.run.hp<p.run.maxHp*.85)c.cast(p,j,a);
}
p.input.at=c.time;
}
status=c.step(1000/30);c.drainEffects();
}
seconds+=c.time/1000;
if(status!=='cleared')break;
if(f%10===0)shop(true);
}
console.log('RUNQA '+JSON.stringify([n,trial,skill,status,f,Math.round(seconds),first,runs[0].level,levels,runs[0].gold]));
}
});
}
