import type Phaser from 'phaser';
import { avatar } from '../../playerAuth';
import { dressed } from '../art/wardrobe';
import { bindButtonSounds } from '../audio/sfx';
import { portraitKeys } from '../avatars';
import { equipStyle, readCollection, selectedPet } from '../collection';
import { weaponIds, weaponKey, weapons } from '../data/weapons';
import { signatures } from '../data/signatures';
import { modeNames, tierNames, type Mode } from '../modes';
import { preference } from '../preferences';
import { clock } from '../records';
import { heroes } from '../run';
import { heroGate, modeGate, progressFromTotals, weaponGate } from '../unlocks';
import { cosmetics, slots, type StyleSlot } from '../wardrobe';
import './mastery.css';

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''){
  const el=document.createElement(tag);
  el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function picture(url:string){
  const img=node('img');
  img.alt='';img.src=url;
  return img;
}

const metals=['#a5db9a','#a0ceff','#f2c370','#e89dfd','#ff7585','#4ff6ea'];
const cups=metals.map((metal,tier)=>{
  const canvas=node('canvas');
  canvas.width=16;canvas.height=16;
  const ctx=canvas.getContext('2d')!;
  const colors=['#140d29','#89624c',metal,'#fff3c6','#fb596c'];
  const rows=[
    '...0333333220...','...0322222210...','.00032222221000.',
    '0320322222210220','02.0322332210.10','02.0322332210.10',
    '.02003222210010.','..021032210110..','...0000220000...',
    '......0220......','......0310......','.....032210.....',
    '....00000000....','...0322222210...','...0211111110...','...0000000000...',
  ];
  if(tier>=2)rows[3]='0320322442210220';
  if(tier>=3)rows[4]='02.0324334210.10';
  if(tier>=4)rows[5]='02.0322442210.10';
  if(tier===5)rows[0]='...4433333344...';
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(c!=='.'){ctx.fillStyle=colors[Number(c)];ctx.fillRect(x,y,1,1);}
  }));
  return canvas.toDataURL();
});

export function showMastery(scene:Phaser.Scene,close:()=>void){
  const p=readCollection(), t=p.totals, access=progressFromTotals(t);
  const panel=node('dialog');
  panel.id='tower-mastery';
  panel.setAttribute('aria-label','Mastery');
  const top=node('header'),back=node('button','Back');
  const title=node('h2','Mastery');
  const nav=node('nav'),hint=node('p'),body=node('section');
  body.tabIndex=0;
  hint.setAttribute('role','status');
  nav.setAttribute('aria-label','Mastery sections');
  top.append(picture(cups[access.tier]),title,node('strong','Best floor '+access.floor+'  ·  T'+access.tier+' '+tierNames[access.tier]),back);
  panel.append(top,nav,hint,body);
  bindButtonSounds(scene,panel);
  const dispose=()=>{panel.remove();scene.events.off('shutdown',dispose);};
  scene.events.once('shutdown',dispose);
  panel.onclose=()=>{dispose();close();};
  back.onclick=()=>panel.close();
  const source=(key:string)=>picture((scene.textures.get(key).getSourceImage() as HTMLCanvasElement).toDataURL());

  function trophies(){
    const missing=access.tier+1;
    hint.textContent=missing<6 ? 'Win Tower '+access.tier+' to unlock T'+missing+' '+tierNames[missing]+'. Earlier victories count as Veteran.' :
      'All tiers open. Earn a trophy for each hero and Tower tier.';
    const table=node('table','','trophies');
    const head=table.createTHead().insertRow();
    head.append(node('th','Tower wins'));
    tierNames.forEach((name,i)=>{
      const th=node('th');
      th.append(node('b','T'+i),node('span',name));
      th.style.color=metals[i];
      if(i>access.tier)th.append(node('small','Locked'));
      head.append(th);
    });
    const rows=table.createTBody();
    heroes.forEach(({name},i)=>{
      const row=rows.insertRow(),hero=node('th');
      const label=node('div');
      label.append(source(name+'-head'),name);
      hero.append(label);
      if(!access.heroes.includes(i))hero.append(node('small','Reach floor '+heroGate(i)));
      row.append(hero);
      tierNames.forEach((tier,n)=>{
        const count=t['trophy:'+n+':'+name]??0;
        const cell=row.insertCell();
        cell.setAttribute('aria-label',name+' • '+tier+' • '+count+' wins');
        if(count)cell.append(picture(cups[n]),count.toLocaleString());
        else cell.append(node('span',n>access.tier?'·':'—'));
      });
    });
    body.append(table);
  }

  function unlocks(){
    hint.textContent='Reach the floor shown in a regular run to earn its rewards. Custom and playtest runs earn nothing.';
    const list=node('div','','unlocks');
    for(let level=0;level<=60;level+=10){
      const row=node('article');
      const tag=node('h3',level===0?'Start':'Floor '+level);
      if(access.floor>=level)tag.append(node('small','Reached'));
      row.append(tag);
      const box=node('div');
      function add(key:string,name:string,earned:boolean){
        const label=node('span', '',earned?'earned':'');
        label.append(source(key),name);
        box.append(label);
      }
      heroes.forEach(({name},i)=>{
        if(heroGate(i)!==level)return;
        const count=Object.values(signatures).filter(s=>s.hero===name).length;
        add(name+'-head',name+' + '+count+' cards',access.heroes.includes(i));
      });
      for(const weapon of weaponIds){
        if(weaponGate(weapon)===level)add(weaponKey({weapon}),weapons[weapon].name,access.weapons.includes(weapon));
      }
      for(const game of ['blitz','daily','weekly','rush'] as const){
        if(modeGate(game)===level)add(game==='rush'?'boss':'stairs',modeNames[game],level<=access.floor);
      }
      row.append(box);
      list.append(row);
    }
    body.append(list,node('p','Each hero brings nine signature cards and three per evolution. Green entries are open, including previously used heroes and weapons.'));
  }

  function wardrobe(){
    hint.textContent='Choose a look for this profile. Styles are visible to you and never change stats.';
    const live=readCollection();
    const hero=heroes.find(h=>h.name===preference('hero'))?.name??'Doug';
    const bases={hero,weapon:'gun',pet:selectedPet(live)?.key??'fox',border:portraitKeys[avatar]??portraitKeys[0],sky:'skyline'};
    for(const slot of Object.keys(slots) as StyleSlot[]){
      const row=node('article','','styles');
      row.append(node('h3',slots[slot]));
      const options=[undefined,...cosmetics.filter(c=>c.slot===slot)];
      for(const c of options){
        const allowed=!c||c.earned(t);
        const button=node('button');
        const image=source(dressed(scene,bases[slot],c?.id));
        const name=c?.name??'Original';
        const text=node('span',name);
        button.setAttribute('aria-pressed',String(c?.id===live.wardrobe?.[slot]));
        button.setAttribute('aria-disabled',String(!allowed));
        if(c&&!allowed)text.append(node('small',c.goal));
        button.append(image,text);
        button.onclick=()=>{
          if(c&&!allowed){hint.textContent=c.goal+' to earn '+name+'.';return;}
          if(!equipStyle(slot,c?.id))return;
          scene.events.emit('style-change');
          row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
          hint.textContent=slots[slot]+' equipped · '+name+(slot==='pet'&&!selectedPet(live)?' · Choose a pet in Profile.':'');
        };
        row.append(button);
      }
      body.append(row);
    }
  }

  function records(){
    hint.textContent='Personal records only. Verified scores appear in Online Co-op → Daily scores. Custom and playtests are excluded.';
    const table=node('table','','records');
    const head=table.createTHead().insertRow();
    for(const label of ['Mode','Tier','Runs','Wins','Best floor','Fastest win'])head.append(node('th',label));
    const rows=table.createTBody();
    const games:Mode[]=['tower','daily','weekly','blitz','rush'];
    for(const game of games){
      const tiers=game==='daily'||game==='weekly'?[1]:tierNames.map((_,i)=>i)
        .filter(i=>i<=access.tier || t['best:'+game+':'+i]);
      for(const tier of tiers){
        const group=game+':'+tier;
        const row=rows.insertRow(), best=t['best:'+group], ms=t['fastest:'+group];
        row.append(node('th',modeNames[game]));
        const medal=row.insertCell();
        medal.style.color=metals[tier];medal.textContent='T'+tier+' '+tierNames[tier];
        row.insertCell().textContent=String(t['runs:'+group]??0);
        row.insertCell().textContent=String(t['wins:'+group]??0);
        row.insertCell().textContent=best ? (game==='rush'?'Boss ':'')+best : '—';
        row.insertCell().textContent=ms ? clock(ms) : '—';
      }
      if(game==='daily'){
        const scores=rows.insertRow().insertCell();
        scores.colSpan=6;
        scores.textContent='Best Daily scores · '+[1,2,3,4].map(n=>(n===1?'Solo':n+'P')+' '+(t['score:daily:1:'+n]?.toLocaleString()??'—')).join('   ·   ');
      }
    }
    body.append(table,node('p','Endless updates the Tower floor record. Wins and clear times are banked at floor 60.'));
  }

  function show(index:number){
    nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
    body.replaceChildren();body.scrollTop=0;
    [trophies,unlocks,wardrobe,records][index]();
  }
  ['Trophies','Unlocks','Wardrobe','Records'].forEach((label,i)=>{
    const b=node('button',label);
    b.onclick=()=>show(i);
    nav.append(b);
  });
  document.body.append(panel);
  show(0);
  panel.showModal();
}
