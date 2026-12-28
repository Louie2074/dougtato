import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { heroes, heroTexture } from '../run';
import { gold, label, muted } from './style';

export function heroLine(hero: number) {
  const h = heroes[hero];
  const damage = h.name === 'Engineer' || h.name === 'Gunslinger' ? 8 : h.damage;
  return {
    name: h.name,
    desc: h.desc,
    stats: h.name === 'Gambler' ? '75–125 HP · 63–93 speed · 7–13 dmg'
      : h.hp + ' HP · ' + h.speed + ' speed · ' + damage + ' damage',
  };
}

import {paths,evolutions} from '../evolutions';
import {readCollection} from '../collection';
import {reducedEffects} from '../preferences';

export const evolutionPrompt = 'Choose an evolution after clearing Floor 30';

export function biography(index:number){
 const h=heroes[index];
 const book=readCollection();
 const high=Math.max(book.totals['floor:'+h.name]??0,...book.history.filter(r=>r.hero===h.name).map(r=>r.floor));
 const [perk,...rest]=h.desc.split(' / ');
 const wins = book.totals['win:'+h.name] ?? 0;
 const record = high ? `Best Floor ${high}  •  ${wins} ${wins === 1 ? 'win' : 'wins'}` : 'No runs yet';
 return {perk:index?perk:rest[0],cost:index?rest.join(' • '):'Balanced stats',record,paths:paths[h.name]};
}

export function characterGrid(scene:Phaser.Scene,selected:number,onPick:(hero:number)=>void){
 const palette=[0xffc05d,0x68e5a2,0x83bdff,0xff8c51,0xfa617e,0xffda73,0x84e5ee,0xff7161,0xc398fc];
 scene.add.rectangle(240,135,480,270,0x0d0c1c,.77);
 const frame=scene.add.graphics(),portrait=scene.add.image(210,88,heroTexture(selected)).setScale(4);
 const details=scene.add.container(0,0);
 const boxes=heroes.map((h,i)=>{
  const x=33+i%3*43,y=52+Math.floor(i/3)*39;
  const box=scene.add.rectangle(x,y,38,37,0x28233c).setInteractive({useHandCursor:true}).on('pointerup',()=>{playSfx(scene,'click');onPick(i)});
  scene.add.image(x,y,heroTexture(i)+'-head').setScale(2.3);
  return box;
 });
 if(!reducedEffects())scene.tweens.add({targets:portrait,y:84,duration:780,ease:'Sine.inOut',yoyo:true,repeat:-1});
 function setSelected(i:number){
  const h=heroes[i],bio=biography(i),ink=palette[i],color='#'+ink.toString(16);
  portrait.setTexture(heroTexture(i));details.removeAll(true);
  boxes.forEach((b,n)=>b.setStrokeStyle(n===i?2:1,n===i?ink:0x554969).setFillStyle(n===i?0x50384e:0x28233c));
  frame.clear().fillStyle(0x141128).fillRect(148,31,124,112).fillStyle(ink,.26).fillCircle(210,88,46);
  for(let n=0;n<17;n++){
   const height=(n*39+i*21)%66;
   frame.fillStyle(ink,.2).fillRect(149+n*7,142-height,5,height).fillStyle(ink,.65).fillRect(150+(n*41+i*15)%118,34+(n*23)%80,2,2);
  }
  const line=(x:number,y:number,text:string,size:number,c:string,width:number)=>{
    const t=label(scene,x,y,text,size,c);t.setScale(Math.min(1,width/t.width));details.add(t);
  };
  line(210,132,h.name,13,color,118);
  line(374,42,'+  '+bio.perk,11,'#84f3bf',188);
  line(374,59,(i?'−  ':'')+bio.cost,10,i?'#ff8792':muted,188);
  [h.hp,h.speed,i===3||i===6?8:h.damage].forEach((v,j)=>{
   const y=78+j*18;
   line(306,y,['HP','Speed','Damage'][j],9,muted,52);
   frame.fillStyle(0x3c3850).fillRect(339,y-3,90,6).fillStyle(ink).fillRect(339,y-3,90*v/[130,106,13][j],6);
   line(451,y,i===8?['75–125','63–93','7–13'][j]:String(v),9,color,38);
  });
  line(375,133,bio.record,10,gold,182);
  frame.fillStyle(0x19132b,.95).fillRect(10,147,460,17);
  line(240,155,evolutionPrompt,10,gold,450);
  bio.paths.forEach((id,j)=>{
    const x=124+j*232,[c,a,b]=evolutions[id];
    details.add([scene.add.rectangle(x,189,226,47,0x211b35),scene.add.image(x-91,189,id).setDisplaySize(32,32)]);
    line(x+18,176,id,11,c,173);line(x+18,190,a,9,muted,175);line(x+18,202,b,9,muted,175);
  });
 }
 setSelected(selected);return {setSelected};
}
