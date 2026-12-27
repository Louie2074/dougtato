import {test} from 'node:test'
import {createRun} from '../../frontend/src/game/run'
import {Combat,createFighter,COMBAT_STEP} from '../../frontend/src/game/combat'
import {rollStock} from '../../frontend/src/game/data/stock'
import {applyShopAction} from '../../frontend/src/game/data/shopActions'
import {LEFT,RIGHT,TOP,BOTTOM} from '../../frontend/src/game/field'
test('temporary seeded ice and void balance probe',t=>{
let seed=1
t.mock.method(Math,'random',()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296))
for(const floor of [30,50])for(const count of [1,2,3,4]){
const rows=[],hits=[0,0,0,0],casts=[0,0,0]
for(let trial=0;trial<12;trial++){
const party=Array.from({length:count},(_,i)=>{
seed=12345+Math.floor(trial/2)*177+i*3001
const run=createRun((Math.floor(trial/2)+i)%6)
for(let f=0;f<=floor;f+=5){
run.floor=f
if(f)run.gold+=115
for(const reward of f&&f%10===0&&f<floor?[false,true]:[false]){
const stock=rollStock(run,0,reward)
const rank=o=>o.kind==='mod'?6:o.kind==='ability'?(run.abilities.length?0:2):o.tier+1
for(const o of [...stock.offers].sort((a,b)=>rank(b)-rank(a))){
if(rank(o)>0)applyShopAction(run,stock,{type:'buy',index:stock.offers.indexOf(o)})
}
}
}
run.hp=run.maxHp
return createFighter(run,240+(i-(count-1)/2)*36,155)
})
const c:any=new Combat(floor,()=>party),b=c.boss
let status='playing',source=3,phase=0
const hurt=c.hurt.bind(c),shot=c.stepShot.bind(c),fire=c.enemyShot.bind(c),name=floor===30?'warden':'voidWalker',attack=c[name].bind(c)
c[name]=(...args)=>{phase=b.shot%3;casts[phase]++;attack(...args)}
c.enemyShot=(...args)=>{fire(...args);c.shots.at(-1).pattern=phase}
c.stepShot=(s,ms)=>{source=s.pattern??3;shot(s,ms);source=3}
c.hurt=(p,...args)=>{const pre=p.run.taken;hurt(p,...args);if(p.run.taken>pre)hits[source===3&&floor===30&&c.zones.some(z=>z.kind==='frost'&&z.begins<=c.time&&Math.hypot(p.x-z.x,p.y-z.y)<=z.radius)?phase:source]++}
let downs=0
for(let tick=0;tick<6000&&status==='playing';tick++){
for(const [i,p] of party.entries()){
if(!p.run.hp)continue
const a=Math.atan2(b.y-p.y,b.x-p.x)
if(tick%(trial%2?9:18)===0){
const d=Math.hypot(b.x-p.x,b.y-p.y),r=Math.max(-1,Math.min(1,(d-137)/36))
const dir=i%2?-1:1
let x=Math.cos(a)*r-Math.sin(a)*dir,y=Math.sin(a)*r+Math.cos(a)*dir
if(p.x<LEFT+50)x=1
if(p.x>RIGHT-50)x=-1
if(p.y<TOP+55)y=1
if(p.y>BOTTOM-50)y=-1
let best=-Infinity
const close=c.shots.filter(s=>!s.player&&Math.hypot(s.x-p.x,s.y-p.y)<150)
for(let k=0;k<16;k++){
const u=Math.cos(k*Math.PI/8),v=Math.sin(k*Math.PI/8)
let score=2*(u*x+v*y)
for(const dt of [0.22,0.46,0.8]){
const slip=floor===30?0.19*(1-Math.exp(-dt/0.19)):0
const px=p.x+85*(u*(dt-slip)+p.drift.x*slip),py=p.y+85*(v*(dt-slip)+p.drift.y*slip)
const gap=Math.hypot(px-b.x,py-b.y)-34*dt
score-=Math.max(0,110-gap)*0.6+Math.max(0,gap-210)*0.08
score-=Math.max(0,LEFT+24-px,px-RIGHT+24,TOP+26-py,py-BOTTOM+26)*0.8
if(trial%2){
for(const s of close){
const dx=px-s.x-Math.cos(s.angle)*dt*s.speed,dy=py-s.y-Math.sin(s.angle)*dt*s.speed
score-=Math.max(0,29-Math.sqrt(dx*dx+dy*dy))*0.6
}
for(const z of c.zones)if(z.kind==='frost'&&z.begins<c.time+dt*1000+180&&z.ends>c.time+dt*1000)
score-=Math.max(0,32-Math.hypot(px-z.x,py-z.y))
}
}
if(score>best){best=score;var mx=u,my=v}
}
x=mx;y=my
p.input={x,y,fire:true,aim:a,at:c.time}
if(tick%18===0&&!['blink','dash'].includes(p.run.equipped[0]))c.cast(p,0,a)
}
p.input!.at=c.time;p.input!.aim=a
}
const alive=party.filter(p=>p.run.hp>0).length
status=c.step(COMBAT_STEP)
downs+=Math.max(0,alive-party.filter(p=>p.run.hp>0).length)
c.drainEffects()
}
const avg=k=>Math.round(party.reduce((s,p)=>s+p.run[k],0)/count)
rows.push([status==='cleared'?1:0,Math.round(c.time/1000),avg('taken'),avg('maxHp'),downs,Math.round(100*b.hp/b.def.hp)])
}
console.log('BOSSQA '+JSON.stringify({floor,count,rows,hits,casts}))
}
})