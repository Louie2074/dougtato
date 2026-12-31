import {progressFromTotals,heroGate,weaponGate} from '../unlocks';
import {heroes} from '../run';
import {modeNames,tierNames,floorNumber} from '../modes';
import { itemLimit } from '../data/eligibility';
import { itemEffect, weaponKey, weaponIds, weapons, weaponOf, weaponStats, weaponMod } from '../data/weapons';
import { fusionTexture } from '../art/fusion';
import { guardianKeys, regionEnd } from '../journey';
import { pets } from '../pets';
import { isAttachment } from '../data/modifiers';
import Phaser from 'phaser';
import { achievements, catalog, foes, parseCollection, readCollection, regions, restoreCollection, type Badge, type Collection } from '../collection';
import { clock } from '../records';
import { signatures } from '../data/signatures';
import { gearIcons } from '../art/icons';
import { armed, enemyPortrait } from '../art/enemyWeapons';
import { enemyTexture } from '../art/enemies';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { abilities } from '../data/gear';
import { mapForFloor } from '../data/maps';
import { bindButtonSounds, playSfx } from '../audio/sfx';
import { reducedEffects } from '../preferences';
import './collection.css';

const colors = ['#ffcf62','#72ebca','#e49fff','#ffa367','#93cfff','#ff7e9b','#cdf089','#ffeaac','#bfafff'];
const rarity = ['','Basic','Rare','Epic','Legendary'];
const badges = [
  'aaff7e665a5a5aff','0103068c58783048','183c66c3c3663c18','3c7edbff7e3c3c18',
  '183c7effdb7e2418','183c3c007effdbdb','7e81bd99bd817e00','183cff7e3c7e6600',
  '8181a5ff7e7e007e','183c7e1818181818','423c7edbff7e2442'
];
function pixel(mask:string, color:string, medal=false) {
  const canvas = document.createElement('canvas');
  canvas.width=canvas.height=medal?16:8;
  const ctx=canvas.getContext('2d')!;
  if(medal){
    ctx.fillStyle='#a44c45';
    ctx.fillRect(3,8,4,8); ctx.fillRect(9,8,4,8);
    ctx.fillStyle=color;
    ctx.fillRect(3,0,10,14); ctx.fillRect(1,2,14,10);
    ctx.fillStyle='#2b2041';
    ctx.fillRect(4,1,8,12); ctx.fillRect(2,3,12,8);
    ctx.translate(4,3);
  }
  for(let y=0;y<8;y++){
    const row=parseInt(mask.slice(2*y,2*y+2),16);
    ctx.fillStyle=y<2?'#fff4d7':color;
    for(let x=0;x<8;x++) if(row & (128>>x)) ctx.fillRect(x,y,1,1);
  }
  return canvas.toDataURL();
}
function medal(index:number) {
  return pixel(badges[index%badges.length],colors[(Math.floor(index/badges.length)+index%badges.length)%colors.length],true);
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K, text='', cls=''){
  const node=document.createElement(tag);
  if(text) node.textContent=text;
  if(cls) node.className=cls;
  return node;
}
function picture(src:string, hidden=false){
  const img=el('img');
  img.alt='';
  img.src=src;
  img.classList.toggle('shadow',hidden);
  return img;
}
function button(text:string,click:()=>void){
  const b=el('button',text);
  b.onclick=click;
  return b;
}
const listening = new WeakSet<Phaser.Game>();
const queue: Badge[]=[];
export function listenForBadges(scene:Phaser.Scene) {
  // One listener for the lifetime of this game, across menu restarts.
  if (listening.has(scene.game)) return;
  listening.add(scene.game);
  function announce(){
    if(document.body.classList.contains('tower-finale')){
      window.setTimeout(announce,500);
      return;
    }
    const b=queue[0];
    if(!b) return;
    const notice=el('div','','achievement-toast');
    notice.setAttribute('role','status');
    const id=achievements(readCollection()).findIndex(a=>a.id===b.id);
    const pet=pets.find(p=>'boss'+p.floor===b.id);
    const copy=el('div',b.id==='mastery'?'View in Mastery':pet ? pet.name+' unlocked' : 'Achievement unlocked');
    copy.append(el('strong',pet ? 'Change in Profile → Pets' : b.name));
    notice.append(picture(pet ? (scene.textures.get(pet.key).getSourceImage() as HTMLCanvasElement).toDataURL() : medal(Math.max(0,id))),copy);
    document.body.append(notice);
    const current=scene.game.scene.getScenes(true)[0];
    if(current) playSfx(current,'chain',0.25);
    window.setTimeout(()=>{notice.remove();queue.shift();announce();},pet ? 4500 : 2300);
  }
  const unlocked=(e:Event)=>{
    const busy=queue.length;
    queue.push(...(e as CustomEvent<Badge[]>).detail);
    if(!busy) window.setTimeout(announce,250);
  };
  window.addEventListener('dougtato-unlock',unlocked);
  scene.game.events.once(Phaser.Core.Events.DESTROY,()=>window.removeEventListener('dougtato-unlock',unlocked));
}

const tactics:Record<EnemyId,string>={
  swordsman: 'Step behind the raised blade or out of its cone. Strike after the sweep.',
  spearman: 'Move across the marked lane while the spear draws back. Chase it after the lunge.',
  mauler: 'The hammer lands ahead of the brute. Walk out of the circle, then close in.',
  archer: 'The arrow follows the marked line. Strafe during the draw, then rush the bow.',
  rifleman: 'Keep moving across the line until all three shots pass. Attack while it reloads.',
  grenadier: 'The bomb lands at the center of the marked circle. Leave before the rings meet.',
  flanker: 'Watch your sides. Cross the short lane and turn to strike behind the dash.',
  mason: 'The blue ring marks a temporary wall. Break the bricks or walk around them.',
  shield: 'Circle around its locked shield or wait for it to lower.',
  digger: 'Step out of the dirt ring before it surfaces.',
  sniper: 'Move across the red sight line before it fires.',
  mimic: 'Look for amber eyes in a crate. Back away as it opens.',
  caller: 'Destroy the caller to stop its pairs of hatchlings.',
  shade: 'Sidestep its violet shadow before it lunges.',
  lich: 'Kill it first. Raised foes give no wave gold.',
  shambler:'Walks straight at you. Gather the pack into a firing lane.',
  runner:'Leads your movement. Double back before it cuts off your exit.',
  swarmling:'Broods split to encircle you. Cut through one side before they close.',
  spitter:'Fires an aimed shot every 1.4s. Sidestep as it fires.',
  brute:'The flail sweeps a ring. Hug the center or move past the outer edge.',
  bomber:'Bursts for 12 damage on death. Stay 24px away.',
  splitter:'Releases two swarmlings. Keep firing after the kill.',
  charger:'Sidestep the marked ram lane. Strike while it pulls back the lance.',
  plated:'Reduces weapon hits by 3. Favor heavy rounds.',
  nest:'Spawns a swarmling every 3.2s if there is room. Focus it early.',
  mender:'Heals allies within 84px every 1.6s. Pull it out of the pack.',
  bloater:'Bursts for 6 damage on death. Keep a 24px buffer.',
  blinker:'Leave the violet mark before it blinks. Attack the landing spot after the cut.',
  bulwark:'Absorbs 3 damage per weapon hit. Line it up behind softer targets.',
  mirror:'The cyan shield reflects incoming fire. Wait for the shield to drop.',
  commander:'The gold banner increases nearby allies’ speed and contact damage.',
  magnet:'Escape the red circle before the pull. Dash to resist it.',
  warlord:'Slip between the three axes or rush within 37px to interrupt the throw.'
};
const bossTips=[
  'Cross the charge line and avoid the landing blast. Dodge the double cleave diagonally.',
  'Cut down the swarm. Slip between the comb pools before the next stinger fan.',
  'Ice spears lead your slide. Brake before the lock and cross the falling icicles through a gap.',
  'Sidestep roots and spore fans. Destroy pods before they fire. Turn when blight appears ahead.',
  'Change direction after portals lock on. Watch for a portal ahead of you during the spiral.',
  'The five seals repeat your route. Expect each guardian to change its move on the next pass.',
  'Cross tide lanes at the gap. Stay inside a spent ring as the next one breaks.',
  'Leave charged ground. Cross a spent side of the lightning triangle to escape.',
  'During Solar Eclipse, rush the eye or stay beyond the rim. Watch for the burst after it.',
  'Leave the root cage through its opening. Step off the thorn trail before it splinters sideways.',
  'Ride the center between pistons, then cross into a spent lane before the middle closes.',
  'Leave blood pools and separate from allies as Scarlet Vow marks each line.',
  'Damage the Lich King to interrupt the raising ritual. Dodge the crossfire from paired graves.'
];
const notes: Record<string,string>={
  lastRound:'Counts volleys, including missed shots. Extra projectiles do not advance the counter.',
  hotStreak:'Each kill refreshes the 2.5s timer. Five kills give +20% fire rate per copy.',
  deadMansSwitch:'Hits enemies within 46px. Fully shielded hits do not trigger it.',
  ricochetCoin:'Targets a second enemy within 120px. Two copies give a 43.75% chance. All copies share one cooldown.',
  huntingTrophy:'Another elite kill refreshes the timer.',
  volatilePowder:'Secondary blasts cannot trigger another powder blast.',
  emergencyBubble:'Each copy adds 12 shield on the same trigger. The hit must leave you alive.',
  thornedCrown:'Reflects damage after armor and shield absorption.',
  ghostBoots:'Phasing protects against contact only.',
  stoneSkin:'Moving resets the bonus. Each copy adds up to 4 armor.',
  spareBattery:'Each copy raises the food shield limit by 12. Food stays on the ground when your shield is full.',
  piggyBank:'Paid rerolls count as spending. Boss rewards do not pay out.',
  bargainBin:'Two copies give a 36% chance per fresh offer. A lock keeps its original price.',
  tradingStamp:'Buy three cards from one row. A reroll resets the count.',
  treasureMap:'Teammates can break the crate. Four copies reach the 24% limit.',
  scrapCollector:'Teammates can break the object. Two copies give a 43.75% chance of a single payout.',
  collectorsBadge:'Each copy counts up to 15 different basic items.',
  leadBoots:'Each copy multiplies speed by 0.9, down to 40% of normal.',
  tunnelVision:'Each copy multiplies shot lifetime by 0.8, down to 40% of normal.',
  heavyTrigger:'Each copy multiplies fire rate by 0.88, down to 40% of normal.',
  starvingHeart:'Each copy multiplies healing by 0.8, down to 20% of normal.',
  brokenCompass:'Each copy multiplies enemy gold by 0.92, down to 40% of normal. Luck caps at 100.',
  flashFreeze:'Freezes non-boss enemies within 55px for up to 2.1s at three copies.',
  capacitor:'Only one charge can be held at a time. Copies increase its power.',
  cinderBox:'Spreads within 40px for 5 damage per second per copy. Further spreads refresh the burn.',
  longFuse:'An echo cannot create another echo.',
  flywheel:'Each copy reaches full power at 180 speed.',
  lodestone:'Each copy reaches full power at 6 armor.',
  spellInk:'Counts up to five learned abilities, including unequipped ones.',
  tuningFork:'Counts up to six active mods, including attachments.',
  ironRoot:'Each copy reaches full power at 300 max HP.',
  windSail:'Includes your starting 100% pickup range. Each copy reaches full power at 300%.',
  starChart:'Each copy reaches full power at 50 Luck. Total critical chance caps at 100%.',
  tiny:'Each stack multiplies the hitbox radius by 0.7 down to 1.6px.',
  overclock:'Each stack multiplies shot damage by 0.85.',
  glass:'Each stack multiplies maximum HP by 0.6, rounded to at least 1.',
  aid:'The first kit adds 15% healing. Each extra kit adds 75% of the last bonus, approaching 60% total.',
  vampire:'Teeth grant 10 × (1 − 0.85ⁿ)% at n stacks, plus the Vampire’s 1.5%.',
  clover:'Critical chance stops at 100%, including Scout’s bonus.',
  rabbit:'Each stack rolls independently. Two stacks give 7.84% dodge.',
  dice:'Rare or better gains up to 30 percentage points, including Gambler’s 10.',
  crown:'Each stack reaches full power at 500 gold. Spending gold lowers damage.',
  idol:'Stacks additively with Lucky Penny. Fractional gold carries forward.',
  broken:'Grants two non-cursed legendary items. A full weapon must give up a mod.',
  shackles:'Multiplies speed after flat bonuses.',
  devil:'Health drain bypasses armor.',
  feather:'One stack is consumed per revival.',
  pulse:'Battery and Pocket Reactor increase damage. Demolitionist increases radius.',
  dash:'Battery and Pocket Reactor increase burn damage.',
  assemblyLine:'A turret kill summons one drone per copy for 5s. Permanent companions count toward the 12-fighter limit.',
  bloodChalice:'Life drain restores up to 3 HP per second.',
  windbreaker:'Total dodge chance cannot exceed 90%.',
  quietSandals:'Three enemies within 85px count as a crowd. Total dodge chance cannot exceed 90%.',
  deadMansHand:'Critical chance cannot exceed 100%.',
  heal:'Medics also heal wounded allies within 80px for 9 base HP each. Cast when you or a nearby ally need HP.',
  freeze:'Bosses resist freezing.',
  pierce:'Spiral Barrel adds another target.',
  acid:'Acid pools last 3 seconds and damage foes every half second.',
  mortar:'Targets the densest group of enemies. Demolitionist increases blast size.',
  plasma:'Every 6 volleys, a piercing bolt deals 5× weapon damage. First hit arcs to up to 3 nearby foes for 1.5× each.',
  missile:'Two straight rockets. Demolitionist increases blast size.',
  cryo:'Slows foes for 1.4 seconds. Bosses resist chilling.',
  shred:'Your hits expose the enemy to 15% more damage for two seconds. Hits refresh the timer.',
  serrated:'Bleeds for 15% of the hit per second. A fresh hit renews the bleed.',
  rail:'Adds a piercing beam for 150% damage on the first volley and every 3 volleys after.',
  grenade:'Lobs a 200% damage grenade on the first volley and every 5 after. Demolitionist increases blast size.',
};
function rule(g:typeof catalog[number]){
  const limit = g.kind === 'item' ? itemLimit(g.id) : Infinity;
  const base=g.kind==='ability'?abilities[g.id][2]+'s base cooldown. Equip on Q or E. Recharge shortens cooldowns.':
    g.kind==='mod'?(isAttachment(g.id)?'Attachment. Uses one weapon slot. Max 3 attachments, or 4 for Gunsmith.':'Uses one weapon slot. Gunsmith has two non-attachment slots.'):
    limit === 1 ? 'One copy at a time.' : Number.isFinite(limit) ? 'Up to ' + limit + ' copies.' : 'Stackable without a purchase limit.';
  const extra=['spring','trigger','adrenaline','drink','magazine','overclock','hotStreak','flywheel'].includes(g.id)?
    'Attack interval has a 75ms floor. Melee wind-up can raise this limit.':'';
  return [base,notes[g.id],extra].filter(Boolean).join(' ');
}

type Entry={
  name:string; category:string; image:string; seen:boolean; done:boolean; subtitle:string; lines:string[];
  owner?:string; tier?:number; progress?:number; demo?:string; alt?:string;
};
function atlas(scene:Phaser.Scene,p:Collection) {
  const t=p.totals;
  const access=progressFromTotals(t);
  function texture(key:string,tint?:string){
    const source=scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
    if(!tint) return source.toDataURL();
    const copy=el('canvas');
    copy.width=source.width;
    copy.height=source.height;
    const ctx=copy.getContext('2d')!;
    ctx.drawImage(source,0,0);
    ctx.globalCompositeOperation='multiply';
    ctx.fillStyle=tint;
    ctx.fillRect(0,0,copy.width,copy.height);
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(source,0,0);
    return copy.toDataURL();
  }
  const awards=achievements(p).map((b,i):Entry=>({
    name:b.name, category:b.category, image:medal(i),seen:true,done:!!p.badges[b.id],
    subtitle:p.badges[b.id]?'Earned '+new Date(p.badges[b.id]).toLocaleDateString():
      b.goal>1?Math.floor(b.progress)+' / '+b.goal:'Locked',
    lines:[b.hint], progress:p.badges[b.id]?1:b.progress/b.goal
  }));
  const sheet = scene.textures.get('gear-icons');
  const tile = el('canvas');
  tile.width = tile.height = 14;
  const ctx = tile.getContext('2d')!;
  function thumbnail(id: string) {
    const frame = sheet.get(id);
    ctx.clearRect(0, 0, 14, 14);
    ctx.drawImage(sheet.getSourceImage() as HTMLCanvasElement, frame.cutX, frame.cutY, 14, 14, 0, 0, 14, 14);
    return tile.toDataURL();
  }
  const gear=catalog.map((g):Entry=>{
    const owner=signatures[g.id];
    const requirement=owner ? [owner.hero,owner.evolution].filter(Boolean).join(' · ') : '';
    const ownerId=heroes.findIndex(h=>h.name===owner?.hero);
    const lock=ownerId>=0&&!access.heroes.includes(ownerId) ? 'Reach floor '+heroGate(ownerId)+' to unlock '+requirement+'.' : '';
    const mask=gearIcons[g.id];
    const technique = g.kind === 'mod' ? weaponMod(g.id, { weapon: 'sword' }) : undefined;
    const melee = technique ? technique.name + ' · ' + technique.desc : g.kind === 'item' ? itemEffect(g.id, { weapon: 'sword' }) : '';
    const color=g.category==='Curses'?'#ff7097':g.kind==='mod'&&isAttachment(g.id)?'#ff9554':colors[g.kind==='mod'?0:g.kind==='item'?1:2];
    const seen=!!t['seen:'+g.id],done=!!t['found:'+g.id];
    return {
      name:seen?g.name:'Unknown '+g.category.slice(0,-1).replace('Abilitie','Ability'),
      category:g.category, image:typeof mask==='string'?pixel(mask,color):thumbnail(g.id),
      seen,done, tier:seen?g.tier:0, subtitle:seen?rarity[g.tier]+' · '+g.cost+'g base':'Undiscovered',
      lines:seen?[...(owner?['Exclusive to '+requirement]:[]),g.desc,...(done && melee && melee !== g.desc ? ['Melee · ' + melee] : []),done?rule(g):'Acquire this upgrade to reveal its interactions.',
        ...(done?['Purchased '+(t['buy:'+g.id]??0)+' times · Highest stack '+(t['stack:'+g.id]??1)]:[])]:
        [lock || (owner?'Play as '+requirement+' to discover this card.':'Find this card in a shop or boss reward.')], owner:requirement, demo:done?g.id:undefined
    };
  });
  for (const weapon of weaponIds) {
    const w = weapons[weapon];
    const runs = t['weapon:' + weapon] ?? 0;
    gear.push({name:w.name, category:w.reach ? 'Melee weapons' : 'Ranged weapons',
      image:texture(weaponKey({weapon})), seen:true, done:runs > 0, subtitle:access.weapons.includes(weapon)?'Starting weapon':'Reach floor '+weaponGate(weapon),
      lines:[w.desc, weaponStats(weapon), runs + ' finished runs']});
  }
  function entry(id:string,name:string,category:string,image:string,stats:string,tip:string,alt?:string):Entry {
    const seen=!!t['seen:'+id],done=!!t['defeat:'+id];
    return {name:seen?name:'Unknown foe',category,image,alt,seen,done,subtitle:category,
      lines:seen?[stats,done?tip:'Defeat this foe to reveal its tactics.',
        'Seen '+t['seen:'+id]+' · Kills '+(t['defeat:'+id]??0)+' · Deaths '+(t['death:'+id]??0)]:
        ['Encounter this foe to reveal its name and stats.']};
  }
  const enemies=foes.map(({id,species,floor})=>{
    const e=ENEMIES[species];
    return entry(id,e.name,mapForFloor(floor-1).name,texture(enemyPortrait(scene,floor-1,species)),
      'Base HP '+e.hp+' · Speed '+e.speed+(armed(species) && species!=='shield' ? ' · Damage ' : ' · Contact ')+e.damage+' · From F'+e.unlock,
      tactics[species],texture(enemyPortrait(scene,floor-5,species)));
  });
  for(const elite of ['volley','rush']){
    enemies.push(entry(elite,elite==='rush'?'Rush elite':'Volley elite','Elites',
      texture(enemyTexture(scene,elite==='rush'?16:46,'runner'),elite==='rush'?'#ffb12d':'#ff62ee'),
      '1.75× HP · Base contact damage · From F3',
      elite==='rush'?'Accelerates to 2.4× speed after each wind-up. Leave room to turn.':
      'Fires a ring of six shots every 2.8s. Slip through the gaps.'));
  }
  const lastFusion=p.history.find(r=>r.floor===60 && r.visited?.length===5)?.visited;
  const trophies=regions.map(({floor,boss,name},i)=>{
    const image=texture(floor===60?fusionTexture(scene,guardianKeys(lastFusion)):boss.key);
    const pet=pets.find(p=>p.floor===floor)!;
    enemies.push(entry('boss'+floor,boss.name,'Bosses',image,
      name+' · '+(floor===60?'Floor 60 · '+boss.hp+' solo HP':'Power scales with depth')+
      ' · Pet '+pet.name,bossTips[i]));
    const date=p.badges['boss'+floor];
    return {boss, name, image, pet, date, metal:'light' in boss?boss.light:boss.color, earned:!!(date || t['boss'+floor])};
  });
  return {awards,gear,enemies,trophies};
}

function filters(parent:HTMLElement,label:string,options:string[],change:()=>void){
  const select=el('select');
  select.setAttribute('aria-label',label);
  for(const op of options) select.append(el('option',op));
  select.onchange=change;
  parent.append(select);
  return select;
}
function showEntries(body:HTMLElement,entries:Entry[],tab:number){
  const tools=el('div','','book-tools'),grid=el('div','','book-grid'),detail=el('aside');
  const search=el('input');
  search.placeholder='Search';
  search.setAttribute('aria-label','Search');
  search.type='search';
  search.oninput=draw;
  tools.append(search);
  const categories=filters(tools,'Category',['All categories',...new Set(entries.map(e=>e.category))],draw);
  const status=filters(tools,'Discovery',tab===0?['All','Unlocked','Locked']:['All','Discovered','Unknown',tab===1?'Defeated':'Acquired'],draw);
  const tier=tab===2?filters(tools,'Rarity',['Any rarity',...rarity.slice(1)],draw):null;
  const order=filters(tools,'Sort',['Default','Name','Discovered first',...(tab===2?['Rarity']:[])],draw);
  const count=el('span');
  tools.append(count);
  body.append(tools,grid,detail);
  function draw(){
    const rows=entries.filter(e=>(!categories.selectedIndex||categories.value===e.category)&&
      (!tier?.selectedIndex||tier.selectedIndex===e.tier)&&
      (!status.selectedIndex||[false,tab?e.seen:e.done,tab?!e.seen:!e.done,e.done][status.selectedIndex])&&
      (e.name+' '+e.category+' '+(e.owner??'')).toLowerCase().includes(search.value.trim().toLowerCase()));
    if(order.selectedIndex===1) rows.sort((a,b)=>a.name.localeCompare(b.name));
    if(order.selectedIndex===2) rows.sort((a,b)=>Number(b.done)-Number(a.done)||Number(b.seen)-Number(a.seen));
    if(order.selectedIndex===3) rows.sort((a,b)=>(b.tier??0)-(a.tier??0));
    count.textContent=rows.length+' entries';
    grid.replaceChildren();
    detail.replaceChildren();
    if(!rows.length) grid.append(el('p','No matches. Try another filter.'));
    let selected:HTMLButtonElement|undefined;
    for(const e of rows){
      const b=button('',()=>{
        selected?.setAttribute('aria-pressed','false');
        selected=b;
        b.setAttribute('aria-pressed','true');
        detail.replaceChildren(el('small',e.category),picture(e.image,!e.seen));
        if(e.alt) detail.append(picture(e.alt,!e.seen));
        detail.append(el('h3',e.name),el('strong',e.subtitle));
        for(const line of e.lines) detail.append(el('p',line));
        if(e.demo && ['rear','split','burst','grow','wide','return','accelerate','pulse','frost','dash','blink'].includes(e.demo)&&!reducedEffects()){
          const demo=el('div','','book-demo '+e.demo);
          demo.setAttribute('aria-hidden','true');
          demo.append(el('i'),el('b'),el('b'));
          detail.append(demo);
        }
        detail.scrollTop=0;
      });
      const text=el('span',e.name);
      text.append(el('small',e.subtitle));
      if(e.progress!==undefined){
        const bar=el('progress');
        bar.value=e.progress;
        text.append(bar);
      }
      b.classList.toggle('done',e.done);
      b.append(picture(e.image,!e.seen),text);
      grid.append(b);
      if(!selected) b.click();
    }
    grid.scrollTop=0;
  }
  draw();
}
function showHistory(body:HTMLElement,p:Collection) {
  const list=el('section','','book-scroll');
  if(!p.history.length) list.append(el('p','Finish a run to record it here. Your ten most recent victories and defeats are saved.'));
  const name=(id:string)=>catalog.find(g=>g.id===id)?.name??id;
  for(const r of p.history){
    const d=el('details'),s=r.stats;
    const [key,index]=r.cause.split(':');
    const cause=regions.find(o=>'boss'+o.floor===key)?.boss.name??
      (Object.hasOwn(ENEMIES,key)?ENEMIES[key as EnemyId].name+' · '+(regions[+index]?.name??''):r.cause);
    const rules={mode:r.mode??'tower',tier:r.tier??1};
    const n=floorNumber({rules,floor:r.floor});
    d.append(el('summary',modeNames[rules.mode]+' T'+rules.tier+' · '+(r.won?'Victory':'Defeat')+' · '+r.hero+' · '+weaponOf(r).name+(rules.mode==='rush'?' · Boss ':' · F')+n+' · '+clock(s.time??0)+' · '+
      (r.party===1?'Solo':r.party+' players')+' · '+new Date(r.date).toLocaleDateString()));
    d.append(el('p',tierNames[rules.tier]+(r.day?' · '+r.day+' UTC':'')+(r.points!==undefined?' · Personal score '+r.points.toLocaleString():'')));
    const last=r.visited?.[Math.ceil(r.floor/10)-1];
    const theme=last?regionEnd(last)-9+(r.floor-1)%10:r.floor;
    if(r.visited)d.append(el('p',[...r.visited,...(r.floor>50?[60]:[])].map(id=>regions.find(g=>g.floor===id)?.name).join(' → ')));
    d.append(el('p',mapForFloor(theme).name+(cause?' · Fallen to '+cause:'')),
      el('p',Object.entries(s).map(([k,v])=>k+' '+(k==='time'?clock(v):Math.round(v))).join(' · ')),
      el('p','Q / E   '+r.equipped.map(id=>name(id)||'—').join(' / ')));
    for(const category of ['Mods','Items','Curses','Abilities']){
      const lines=catalog.filter(g=>g.category===category&&r.build[g.id]).map(g=>(g.kind==='mod'?weaponMod(g.id,r).name:g.name)+(r.build[g.id]>1?' ×'+r.build[g.id]:''));
      if(lines.length)d.append(el('p',category+' · '+lines.join(', ')));
    }
    list.append(d);
  }
  body.append(list);
}
function showStats(body:HTMLElement,p:Collection,refresh:()=>void){
  const t=p.totals;
  const content=el('section','','book-scroll');
  const cards=el('div','','book-stats');
  const add=(name:string,value:string|number=0)=>{
    const card=el('div',name);
    card.append(el('strong',typeof value==='number'?Math.round(value).toLocaleString():value));
    cards.append(card);
  };
  for(const mode of ['solo','coop']){
    const n=t[mode+'Runs']??0,w=t[mode+'Wins']??0,title=mode==='solo'?'Solo':'Co-op';
    add(title+' runs',n);
    add(title+' wins',w);
    add(title+' win rate',n?Math.round(w*100/n)+'%':'—');
    add(title+' unfinished',Math.max(0,(t[mode+'Starts']??0)-n));
  }
  for(const [label,id] of Object.entries({
    'Highest floor':'max:floor',Kills:'kills',Bosses:'bosses',Revives:'revives',
    'Damage dealt':'damage','Damage taken':'taken',Healing:'healing','Gold earned':'earned',
    'Gold spent':'spent',Purchases:'buys','Best damage':'max:damage','Best kills':'max:kills'
  })) add(label,t[id]);
  add('Active time',clock(t.time??0));
  add('Fastest win',t.fastest?clock(t.fastest):'—');
  function top(label:string,prefix:string,category?:string){
    const best=Object.keys(t).filter(k=>k.startsWith(prefix+':')&&t[k]&&(!category||
      catalog.some(g=>g.category===category&&g.id===k.split(':')[1]))).sort((a,b)=>t[b]-t[a])[0];
    const id=best?.split(':')[1];
    add(label,id?(catalog.find(g=>g.id===id)?.name??id)+' ×'+t[best]:'—');
  }
  top('Most played','hero'); top('Most wins','win'); top('Most purchased item','buy','Items');
  top('Favorite mod by runs','owned','Mods'); top('Most cast','cast','Abilities');
  const backup=el('div','','book-tools'),file=el('input'),msg=el('span');
  file.type='file';file.accept='.json,application/json';
  msg.setAttribute('role','status');
  function load(raw?:string){
    if(raw!==undefined) parseCollection(raw);
    if(!window.confirm('Replace your collection? Your current progress will be kept as a local backup.')) return;
    restoreCollection(raw);
    refresh();
  }
  file.onchange=async()=>{
    const f=file.files?.[0]; if(!f)return;
    try{if(f.size>500000)throw Error(); load(await f.text());}
    catch{msg.textContent='Import failed. Check the file and browser storage.';}
    file.value='';
  };
  backup.append(button('Export',()=>{
    const a=el('a');
    a.download='dougtato-collection.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }),button('Import',()=>file.click()),button('Restore backup',()=>{
    try{load();}catch{msg.textContent='No valid local backup available.';}
  }),msg);
  content.append(backup,el('p','Saved on this device. Unfinished runs count toward totals, but only completed runs affect win rates. Custom and playtest runs are excluded.'),cards);
  body.append(content);
}
function trophyCase(body:HTMLElement, trophies:ReturnType<typeof atlas>['trophies']) {
  const shelves=el('div','','shelves'), detail=el('aside');
  detail.setAttribute('aria-live','polite');
  body.append(shelves,detail);
  function select(i:number) {
    const {boss,name,image,pet,date,earned,metal}=trophies[i];
    Array.from(shelves.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    const award=earned ? 'Earned'+(date?' '+new Date(date).toLocaleDateString():'') : 'Defeat this boss to unlock';
    const title=el('b',boss.name);
    title.style.color=earned?metal:'#fff3d5';
    detail.replaceChildren(el('small',name),picture(image,!earned),title,el('strong',award),
      el('small',(earned?'Pet unlocked · ':'Pet reward · ')+pet.name));
    detail.scrollTop=0;
  }
  trophies.forEach(({boss,image,earned,pet,metal},i)=>{
    const slot=button('',()=>select(i));
    slot.setAttribute('aria-label',boss.name+(earned?' earned':' locked'));
    slot.style.setProperty('--metal',earned?metal:'#88779b');
    if(pet.floor===60) slot.className='crown';
    slot.append(picture(image,!earned),el('span',boss.name.replace(/^The /,'')));
    shelves.append(slot);
  });
  select(Math.max(0,trophies.findIndex(t=>t.earned)));
}

export function openCollection(scene:Phaser.Scene){
  const dialog=el('dialog');
  bindButtonSounds(scene, dialog);
  dialog.id='field-book';
  dialog.setAttribute('aria-label','Collection');
  dialog.onclose=()=>dialog.remove();
  const head=el('header'),tabs=el('nav'),body=el('article');
  const title=el('h2','Collection');
  const showcase=button('',()=>render(5));
  showcase.className='case-button';
  head.append(title,showcase,button('Back',()=>dialog.close()));
  dialog.append(head,tabs,body);
  document.body.append(dialog);
  let p=readCollection();
  let pages=atlas(scene,p);
  function render(index:number) {
    const {awards,enemies,gear,trophies}=pages;
    showcase.textContent='Trophy Case '+trophies.filter(t=>t.earned).length+'/'+trophies.length;
    showcase.setAttribute('aria-pressed',String(index===5));
    const books=[awards,enemies,gear];
    const all=books.flat();
    const percent=(entries:Entry[])=>Math.floor(100*entries.filter(e=>e.progress!==undefined?e.done:e.seen).length/entries.length)+'%';
    title.textContent='Collection  ·  '+percent(all);
    tabs.replaceChildren();
    ['Achievements','Bestiary','Encyclopedia','History','Lifetime'].forEach((name,i)=>{
      const b=button(name,()=>render(i));
      b.setAttribute('aria-pressed',String(i===index));
      if(books[i])b.append(el('small',percent(books[i])));
      tabs.append(b);
    });
    body.replaceChildren();
    body.classList.toggle('trophies',index===5);
    if(index===5)trophyCase(body,trophies);
    else if(index<3)showEntries(body,books[index],index);
    else if(index===3)showHistory(body,p);
    else showStats(body,p,()=>{p=readCollection();pages=atlas(scene,p);scene.events.emit("style-change");render(index);});
  }
  render(0);
  dialog.showModal();
}
