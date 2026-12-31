import type Phaser from 'phaser';
import { bindButtonSounds } from '../audio/sfx';
import { progress } from '../mastery';
import { modeGate } from '../unlocks';
import { weapons, weaponIds } from '../data/weapons';
import { normalizeRules, tierNames, tierDescriptions, modeDescriptions, modeNames, ruleNames, ruleDescriptions, type Mode, type Rules, type Rule } from '../modes';
import './modePicker.css';

const routes:Mode[]=['tower','daily','weekly','blitz','rush','custom'];
export const standard: Rules={mode:'tower',tier:1};
export function modeLabel(rules:Rules=standard) {
  return [modeNames[rules.mode], 'T'+rules.tier+' '+tierNames[rules.tier],
    rules.rule && rules.rule!=='normal'?ruleNames[rules.rule]:null].filter(Boolean).join(' · ');
}

// Two ink shades and a light edge, drawn at native resolution for crisp scaling.
const flags: Record<Mode,[string,string,string]> = {
  tower:['#ffc84a','#be5633','...#...#.../..**#.#**../..##...##../..**---**../...#***#.../...#-#-#.../...#***#.../...#-*-#.../..##---##../..#-----#../.#########.'],
  daily:['#ff9575','#b94a52','.....*...../.*...#...*./..#.***.#../...*###*.../..*#####*../*##*####-#*/..*####--../...*##--.../..#.---.#../.*...#...*./.....*.....'],
  weekly:['#9d94ff','#6450ab','...*...*.../.##*###*##./.#-------#./.*********./.**--*--*-./.********-./.**--*--*-./.********-./.#-------#./.#########./..-------..'],
  blitz:['#80f2cb','#268797','......**.../.....**#.../....**#..../...**#...../..**#####../.######-.../...--##-..../....##-..../...##-...../..##-....../..#........'],
  rush:['#ff777e','#a43d60','.*.......*./.*#.***.#*./.#########./..#-----#../.#########./.##--#--##./.##.*#*.##./..########./..-#---#-../...#-#-#.../....---....'],
  custom:['#8adfff','#4473b4','.........../...*......./.##*######./...-......./.......*.../.######*##./.......-.../.....*...../.####*####./.....-...../...........'],
};

function badge(mode:Mode) {
  const [light,shade,pixels]=flags[mode];
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=11;
  const ctx=canvas.getContext('2d')!;
  pixels.split('/').forEach((row,y)=>[...row].forEach((p,x)=>{
    if(p!=='.'){
      ctx.fillStyle=p==='*'?'#fff5d9':p==='#'?light:shade;
      ctx.fillRect(x,y,1,1);
    }
  }));
  return canvas;
}

export function modePicker(scene:Phaser.Scene, current:Rules, choose:(rules:Rules)=>void, online=false) {
  if(document.querySelector('#run-rules'))return;
  const unlocked=progress();
  const dialog=document.createElement('dialog');
  dialog.id='run-rules';
  dialog.setAttribute('aria-labelledby','rules-title');
  dialog.innerHTML=`<header><h2 id="rules-title">${online?'Party rules':'Choose a run'}</h2><button class="return">Back</button></header>
    <div class="rules-grid"><nav aria-label="Modes"></nav><section>
      <h3></h3><p class="description"></p><div class="settings"></div><p class="hint" aria-live="polite"></p>
    </section></div>
    <footer><span></span><button class="proceed"></button></footer>`;
  document.body.append(dialog);
  bindButtonSounds(scene,dialog);
  function dismiss(){dialog.close();dialog.remove();scene.events.off('shutdown',dismiss);}
  dialog.querySelector<HTMLButtonElement>('.return')!.onclick=dismiss;
  dialog.oncancel=()=>dismiss();
  scene.events.once('shutdown',dismiss);
  let mode=current.mode;
  const options:Rules={...current,weapon:current.mode==='custom'?current.weapon:undefined,rule:current.mode==='custom'?current.rule:'normal'};
  const confirm=dialog.querySelector<HTMLButtonElement>('.proceed')!;
  const hint=dialog.querySelector<HTMLElement>('.hint')!;
  const settings=dialog.querySelector<HTMLElement>('.settings')!;
  const tabs=routes.map(id=>{
    const tab=document.createElement('button');
    const floor=modeGate(id);
    tab.dataset.mode=id;
    tab.append(badge(id),modeNames[id]);
    if(unlocked.floor<floor){
      const mark=document.createElement('small');
      mark.textContent='Floor '+floor;
      tab.append(mark);
    }
    tab.onclick=()=>{mode=id;render();};
    dialog.querySelector('nav')!.append(tab);
    return tab;
  });
  const selected=()=>normalizeRules(mode==='custom'?{...options,mode}:
    {mode,tier:Math.min(options.tier,unlocked.tier)})!;
  function field(caption:string,list:[string,string][],value:string,change:(v:string)=>void){
    const holder=document.createElement('label');
    holder.textContent=caption;
    const select=document.createElement('select');
    for(const [v,name] of list)select.add(new Option(name,v));
    select.value=value;
    select.onchange=()=>{change(select.value);update();};
    holder.append(select);
    settings.append(holder);
  }
  function update(){
    const rules=selected();
    const locked=modeGate(mode)>unlocked.floor;
    const detail=rules.rule && rules.rule!=='normal'?ruleDescriptions[rules.rule]:'';
    const message=mode==='custom'?detail||'All loadouts available. No records or unlocks.':
      mode==='daily'?(online?'Online scores require a signed-in team that finishes together.':'Local score only. Use Online Co-op for ranked solo or team play.'):
      mode==='weekly'?detail:tierDescriptions[rules.tier];
    hint.textContent=locked?'Reach floor '+modeGate(mode)+' to unlock '+modeNames[mode]+'.':message;
    dialog.querySelector('footer span')!.textContent=online?'Changing rules resets ready checks.':
      mode==='custom'?'Practice only · No progression':mode==='daily'||mode==='weekly'?rules.day+' UTC':'Clear Tower '+unlocked.tier+' to unlock the next tier.';
    if(unlocked.tier>=5 && !online && !['custom','daily','weekly'].includes(mode))
      dialog.querySelector('footer span')!.textContent='All difficulties unlocked';
    confirm.textContent=locked?'Locked':online?'Apply rules':mode==='daily'?'Start daily':'Choose hero';
    confirm.disabled=locked;
  }
  function render(){
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(routes[i]===mode)));
    dialog.querySelector('h3')!.textContent=modeNames[mode];
    dialog.querySelector('.description')!.textContent=modeDescriptions[mode];
    settings.replaceChildren();
    const fixed=mode==='weekly'||mode==='daily';
    const rules=selected();
    if(fixed){
      const challenge=document.createElement('strong');
      challenge.textContent=mode==='weekly'?ruleNames[rules.rule!]:'Doug · Assault rifle · Veteran';
      settings.append(challenge);
    }else if(mode==='custom'){
      field('Tier',tierNames.map((v,i)=>[String(i),i+' · '+v]),String(options.tier),v=>options.tier=Number(v));
      field('Weapon',[['','Player choice'],...weaponIds.map(id=>[id,weapons[id].name] as [string,string])],options.weapon??'',v=>options.weapon=weaponIds.find(id=>id===v));
      field('Density',[.75,1,1.5,2].map(v=>[String(v),v+'×']),String(options.density??1),v=>options.density=Number(v));
      field('Route',[['0','Portals'],['1','Original']],options.classic?'1':'0',v=>options.classic=v==='1');
      field('Rule',Object.entries(ruleNames),options.rule??'normal',v=>options.rule=v as Rule);
    }else{
      tierNames.forEach((name,tier)=>{
        const tab=document.createElement('button');
        tab.textContent=tier+' '+name;
        tab.disabled=tier>unlocked.tier;
        tab.title=tab.disabled?'Win Tower '+(tier-1)+' first':tierDescriptions[tier];
        tab.setAttribute('aria-pressed',String(tier===rules.tier));
        tab.onclick=()=>{options.tier=tier;render();settings.querySelectorAll('button')[tier].focus();};
        settings.append(tab);
      });
    }
    update();
  }
  render();
  confirm.onclick=()=>{
    if(confirm.disabled)return;
    const rules=selected();
    if(!rules)return;
    dismiss();
    choose(rules);
  };
  dialog.showModal();
  tabs[routes.indexOf(mode)].focus();
}
