import Phaser from 'phaser';
import { paintTerrace } from '../art/terraces';
import { WIDTH, ART_HEIGHT } from '../field';
import { mapForFloor } from '../data/maps';
import { lootLean, type Biome } from '../route';
import { regionEnd, threat } from '../journey';
import type { CampaignState } from '../campaign';
import { button, gold, label, fitLabel, muted } from './style';
import { playSfx } from '../audio/sfx';
import { reducedEffects } from '../preferences';

type Vote = NonNullable<CampaignState['portal']>;

function vista(s:Phaser.Scene,id:Biome) {
  const key='gate-'+id;
  if(s.textures.exists(key))return key;
  const source=document.createElement('canvas');
  source.width=WIDTH/2;
  source.height=ART_HEIGHT;
  const map=mapForFloor(regionEnd(id)-7);
  paintTerrace(source.getContext('2d')!,map,new Phaser.Math.RandomDataGenerator([key]));
  const texture=s.textures.createCanvas(key,source.width,110)!;
  texture.context.drawImage(source,0,-14);
  texture.refresh();
  return key;
}

// The options belong to the checkpoint or server. Refresh votes in place so a
// late snapshot cannot replace a pressed button before pointer-up.
export function portals(s:Phaser.Scene, floor:number, options:readonly Biome[],
  submit:(index:-1|0|1)=>void, local?:string) {
  const online=local!==undefined;
  const root=s.add.container(0,0).setScrollFactor(0).setDepth(80);
  const status=label(s,240,30,online?'Vote for your destination':'Choose the next region',10,muted);
  const back=s.add.graphics().fillStyle(0x110e21).fillRect(0,0,480,270);
  for(let i=0;i<7;i++)back.fillStyle(0x29233d,.55).fillRect(215+i*3,262-i*5,50-i*6,4);
  root.add([s.add.rectangle(240,135,480,270,0x110e21).setInteractive(),back,
    label(s,240,13,'ASCEND TO FLOOR '+(floor+1),14,gold).setFontStyle('bold'),status]);
  let submitted=false;
  const send=(index:-1|0|1)=>{
    if (submitted) return;
    if (index !== -1) playSfx(s,'habitat-'+mapForFloor(regionEnd(options[index])-1).index,.32);
    submit(index);
  };
  const cards=options.map((id,i)=>{
    const x=123+i*234;
    const map=mapForFloor(regionEnd(id)-1);
    const boss=map.boss;
    const ink=parseInt(boss.color.slice(1),16);
    const border=s.add.rectangle(x,132,224,184,0x27223d).setStrokeStyle(1,ink);
    const portrait=s.add.image(x-83,129,boss.key);
    portrait.setScale(27/Math.max(portrait.width,portrait.height));
    const votes=label(s,x,185,'',9,'#a4efff');
    const choose=()=>send(i===0?0:1);
    const action=button(s,x,205,198,(online?'Vote':'Enter')+'   ['+(i+1)+']',choose,!online,true,boss.color);
    root.add([border,s.add.image(x,76,vista(s,id)).setDisplaySize(220,68),
      s.add.rectangle(x,102,220,17,0x110e21,.93),
      fitLabel(label(s,x,102,map.name,12,gold).setFontStyle('bold'),214),
      s.add.rectangle(x-83,129,33,31,0x171127).setStrokeStyle(1,ink),portrait,
      fitLabel(label(s,x+21,122,boss.name,11,boss.color).setFontStyle('bold'),167),
      fitLabel(label(s,x+21,138,threat[id],9),167),
      fitLabel(label(s,x,158,lootLean(id),10,'#a1efc2'),214),votes,
      action]);
    const air = s.add.graphics().setPosition(x-109,43);
    root.add(air);
    return {border,votes,ink,action,air,index:map.index};
  });
  let next = 0;
  const drift = (now:number) => {
    if (now < next) return;
    next = now + 90;
    for (const {air,ink,index} of cards) {
      air.clear();
      if (reducedEffects()) continue;
      const t = now/1000;
      for (let i=0;i<12;i++) {
        const u = (t*.24 + i*.321)%1;
        const x = 7 + i*18 + Math.round(Math.sin(5*u+i)*5);
        const y = Math.round((index===2 || index===8 ? u : 1-u)*46);
        air.fillStyle(index===2 ? 0xffffff : ink, Math.sin(u*Math.PI)*.88);
        if (index===6) air.lineStyle(1,0xbfffff,.65).strokeCircle(x,y,1+i%2);
        else if (index===1) {
          air.fillRect(x-1,y,4,2).fillStyle(0xfffedb,.85).fillRect(x,y-2,1+(Math.floor(t*12)+i)%3,2);
        } else if (index===7 || index===8) air.fillRect(x,y,8,1);
        else air.fillRect(x,y,2,index===0 || index===11 ? 4 : 2);
      }
    }
  };
  s.events.on('update',drift);
  root.once('destroy',()=>s.events.off('update',drift));
  const abstain=online?button(s,397,246,142,'Abstain   [0]',()=>send(-1)):undefined;
  if(abstain)root.add(abstain);
  root.add(label(s,online?164:240,245,'Loot preferences do not guarantee drops.',9,muted));
  if(!reducedEffects())s.tweens.add({targets:root,y:{from:24,to:0},duration:240,ease:'Quad.out'});
  const key=(e:KeyboardEvent)=>{
    if(e.repeat || !root.active || !s.scene.isActive())return;
    if(e.key==='1'||e.key==='2')send(e.key==='1'?0:1);
    if(e.key==='0' && online)send(-1);
  };
  window.addEventListener('keydown',key);
  root.once('destroy',()=>window.removeEventListener('keydown',key));
  return {
    root,
    refresh(vote:Vote,players:CampaignState['players']) {
      const mine=vote.votes[local!];
      submitted=mine!==undefined || vote.winner!==undefined;
      const winner=vote.winner;
      const passes=Object.values(vote.votes).filter(index=>index===-1).length;
      abstain?.setAlpha(submitted && mine!==-1 ? .4 : 1);
      fitLabel(status.setText(winner!==undefined?'Next stop   •   '+mapForFloor(regionEnd(options[winner])-1).name:Math.ceil(vote.seconds)+'s   •   '+(mine===undefined?'Choose a portal':mine<0?'Abstaining':'Your vote   '+(mine+1))+(passes?'   •   '+passes+' abstained':'')+'   •   Ties use the run seed'),462);
      cards.forEach(({border,votes,ink,action},i)=>{
        const highlight=(winner??mine)===i;
        action.setAlpha(submitted && !highlight ? .4 : 1);
        border.setStrokeStyle(highlight?3:1,highlight?0xffd76c:ink);
        const names=Object.entries(vote.votes).filter(([,n])=>n===i)
          .map(([id])=>(id===local?'You':players[id]?.name||'Ally')+(players[id]?.connected===false?' (offline)':''));
        fitLabel(votes.setText(names.length?names.length+'   '+names.join(' • '):'No votes'),208);
      });
    },
  };
}
