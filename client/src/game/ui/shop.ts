import { modeNames, floorNumber } from '../modes';
import { itemEffect, meleeWeapon, weaponKey, weaponMod, weaponOf } from '../data/weapons';
import { haptic } from '../mobile';
import { playSfx } from '../audio/sfx';
import { shopCue } from '../audio/mix';
import { reducedEffects,touchControls } from '../preferences';
import { applyShopAction, stampRefund, type ShopAction } from '../data/shopActions';
import { signatures } from '../data/signatures';
import { icon } from '../art/icons';
import { statsOpen, showStats } from './stats';
import { fusionTexture } from '../art/fusion';
import { threat, guardianKeys } from '../journey';
import { themeFloor, biomeAt } from '../route';
import { mapForFloor } from '../data/maps';
import { itemDiff,pendingLevels,levelPreview,abilityPreview, modPreview, preview } from '../preview';
import { upgradesByStat, type Stock, type Offer } from '../data/stock';
import Phaser from 'phaser';
import { partnerAt } from '../data/minibosses';
import { floorKind } from '../data/floors';
import { isAttachment, attachmentCount, attachmentLimit, slotConflict } from '../data/modifiers';
import { gearPanel } from './gear';
import { isCurse, abilities, items, gearColors, itemCount } from '../data/gear';
import { wager, heroName, canBuy, modLimit, getRun } from '../run';
import { button, fitLabel, gold, label, muted, onTap } from './style';

const tiers = ['', '#fff0d5', '#75d5ff', '#eba1ff', '#ffba45'];
type ShopController = ((stock?: Stock) => void) | { team?: () => void; run: ReturnType<typeof getRun>; send: (action: ShopAction) => void };

import {paths,evolutions} from '../evolutions';
function flourish(scene:Phaser.Scene,x:number,y:number,color:number){
 if(reducedEffects())return;
 for(let i=0;i<10;i++){
   const a=i*Math.PI/5,star=scene.add.rectangle(x,y,3,3,color).setDepth(115).setAngle(45).setScrollFactor(0);
   scene.tweens.add({targets:star,x:x+Math.cos(a)*47,y:y+Math.sin(a)*36,alpha:0,duration:370,ease:'Quad.Out',onComplete:()=>star.destroy()});
 }
}
export function spent(scene:Phaser.Scene,amount:number){
 if(amount<=0||reducedEffects())return;
 const value=label(scene,355,26,'−'+amount+'g',10,'#ff967d').setScrollFactor(0).setDepth(117).setStroke('#160e24',3);
 scene.tweens.add({targets:value,y:52,alpha:0,duration:760,onComplete:()=>value.destroy()});
}

const lockChange = new WeakMap<Phaser.Scene,{index:number; closed:boolean; floor:number}>();
const bubbles = new WeakMap<Phaser.Scene, Phaser.GameObjects.Container>();
// Only play the flight after a successful local purchase or server acknowledgement.
const purchases = new WeakMap<Phaser.Scene, { id:string; x:number; dest:number; y:number }>();
export function merchantReaction(scene: Phaser.Scene, offer: Offer | null) {
  const route = purchases.get(scene);
  purchases.delete(scene);
  if (offer && route?.id === offer.id) haptic('purchase');
  if (offer && route?.id === offer.id && !reducedEffects()) {
    const token = icon(scene,offer.id,route.x,62,tiers[offer.tier]).setDepth(85).setScrollFactor(0).setScale(1.4);
    scene.tweens.add({targets:token,x:route.dest,y:route.y,scale:.65,angle:360,duration:365,
      ease:'Quad.inOut',onComplete:()=>token.destroy()});
  }
  const rare = offer && offer.tier >= 3;
  const legendary = offer?.tier === 4;
  const color = rare ? tiers[offer.tier] : '#97ebd0';
  const ink = parseInt(color.slice(1),16);
  const line = !offer ? 'Fresh stock!' : isCurse(offer.id) ? 'A risky bargain…'
    : legendary ? 'One of a kind!' : rare ? 'Fine choice!' : 'Sold!';
  bubbles.get(scene)?.destroy();
  const keeper = scene.add.image(-92,0,'Merchant').setScale(1.7);
  const bubble = scene.add.container(240,18,[
    scene.add.rectangle(0,0,228,33,0x211830).setStrokeStyle(1,ink),
    keeper,
    label(scene,14,-7, rare ? (legendary ? '★ LEGENDARY ★' : '◆ EPIC ◆') : line,9,color),
    label(scene,14,6,offer?.name ?? 'Take another look',10),
  ]).setDepth(110).setScrollFactor(0);
  bubbles.set(scene,bubble);
  if (!reducedEffects()) {
    const wary = offer && isCurse(offer.id);
    const celebrate = offer && !wary && (rare || offer.cost >= 50);
    if (!offer || wary || celebrate) {
      const gesture = scene.tweens.add({targets:keeper,angle:wary?-15:celebrate?7:10,
        y:celebrate?-6:wary?-1:4, x:wary?-96:-92, duration:celebrate?115:220,
        yoyo:true,repeat:celebrate?1:0,ease:'Sine.inOut'});
      bubble.once('destroy',()=>gesture.remove());
    }
  }
  if (rare) {
    playSfx(scene,legendary ? 'legendBuy' : 'epicBuy',0.4);
    flourish(scene,legendary ? 144 : 240,21,ink);
    if (legendary) flourish(scene,336,21,ink);
    if (!reducedEffects()) scene.tweens.add({ targets:bubble, scale:{from:0.82,to:1},duration:240,ease:'Back.Out' });
  }
  scene.time.delayedCall(rare ? 1300 : 750, () => {
    if (bubbles.get(scene) === bubble) { bubble.destroy(); bubbles.delete(scene); }
  });
}
export function drawShop(
  scene: Phaser.Scene,
  floor: number,
  stock: Stock,
  leave: () => void,
  menu: () => void,
  controller: ShopController,
) {
  const online = typeof controller !== 'function';
  const run = online ? controller.run : getRun();
  const redraw = () => { if (!online) controller(); };
  const team = online ? controller.team : undefined;
  const choices = run.choices;
  let submitted = false;
  function act(action: ShopAction) {
    const claimReward = stock.reward && action.type === 'buy';
    if (claimReward) {
      if (submitted) return;
      submitted = true;
    }
    if (action.type === 'buy') {
      const offer=stock.offers[action.index];
      if (offer) purchases.set(scene,{id:offer.id,x:(stock.reward?100+140*action.index:69+114*action.index)-38,
        dest:offer.kind==='mod'?16+((action.slot??run.modifiers.length)+.5)*268/modLimit(run):378,
        y:offer.kind==='item'?181:208});
    }
    if (action.type === 'lock') lockChange.set(scene, { index:action.index, closed:!run.locks[action.index], floor });
    if (online) return controller.send(action);

    const before=run.gold;
    const updated = applyShopAction(run, stock, action);
    if (!updated) {
      if (!choices) playSfx(scene, 'deny');
      submitted = false;
      return;
    }
    spent(scene,before-run.gold);
    if (action.type === 'buy') merchantReaction(scene,stock.offers[action.index]);
    if (action.type === 'reroll') merchantReaction(scene,null);
    playSfx(scene, action.type === 'lock' && !run.locks[action.index] ? 'unlock' : shopCue(action.type, stock.reward));
    if (choices || action.type === 'evolve' || action.type === 'reroll') controller(updated);
    else if (claimReward) leave();
    else controller();
  }

  if (choices) {
    const panel = scene.add.container(0, 0).setDepth(55);
    let selected = -1;
    panel.add([
      scene.add.rectangle(240,135,480,270,0x100f20),
      scene.add.rectangle(240,28,480,56,0x272039),
      label(scene,240,19,'LEVEL  ' + ((run.level ?? 1)+1),17,gold).setFontStyle('bold'),
      label(scene,49,42,pendingLevels(run)+' left',10,muted),
      button(scene,431,26,66,'Stats',()=>showStats(scene,run)),
      label(scene,49,26,run.gold+' GOLD',10,gold),
    ]);
    const frames: Phaser.GameObjects.Rectangle[] = [];
    const info = label(scene,240,192,'Select a card to inspect it',10,muted);
    const confirm = button(scene,316,227,135,'Confirm',()=> {
      if (selected >= 0) act({ type: 'level', index: selected });
    },true).setAlpha(0.45);
    const icons = {hp:'heart',damage:'whet',rate:'spring',speed:'boots',crit:'clover',armor:'vest',
      luck:'coin',regen:'herbs',drain:'vial',reach:'magnet',xp:'guide',gold:'purse'} as const;
    const tips = {hp:'Raises maximum health and heals the difference.',damage:'Boosts your damage this run.',
      rate:'Fire faster, up to your weapon speed limit.',speed:'Move faster in combat.',crit:'Increase critical hit chance.',
      armor:'Each point cuts remaining damage by 4%. Up to 5 from levels.',luck:'Improve rarity and food drops. Maximum 100.',
      regen:'Each point restores 1 HP every 16 seconds.',drain:'Heal from damage dealt, up to 3 HP/s including bonuses.',
      reach:'Collect healing drops from farther away.',xp:'Increase shared XP. Team bonuses are averaged.',gold:'Earn more gold from enemies.'};
    const pageSize = touchControls() ? 4 : 3;
    const width = 456 / pageSize;
    const paged = choices.length > pageSize;
    const cards:Phaser.GameObjects.Container[]=[];
    let offset=0;
    const more=button(scene,240,41,172,'More choices  ›',()=>{
      offset=offset===0?pageSize:0;
      selected=-1;confirm.setAlpha(.45);info.setText('Select a card to inspect it');
      frames.forEach(f=>f.setStrokeStyle(1,0x564e70));
      cards.forEach((card,i)=>card.setVisible(i>=offset&&i<offset+pageSize));
      (more.list[2] as Phaser.GameObjects.Text).setText(offset?'‹  Back':'More choices  ›');
    });
    panel.add(more.setVisible(paged));
    choices.forEach(({stat,tier,amount},i)=>{
      const count = i < pageSize ? Math.min(pageSize, choices.length) : choices.length - pageSize;
      const x = 240 + width*((i%pageSize)-(count-1)/2), tint = tiers[tier];
      const card=scene.add.container(x,0).setVisible(i<pageSize);
      cards.push(card);panel.add(card);
      const frame = scene.add.rectangle(0,118,width-6,110,0x292541).setStrokeStyle(1,0x564e70)
        .setInteractive({useHandCursor:true});
      onTap(frame,()=>{
        selected=i;
        frames.forEach((f,j)=>f.setStrokeStyle(i===j?2:1,i===j?0xffcf62:0x564e70));
        confirm.setAlpha(1);
        fitLabel(info.setText(tips[stat]), 452);
        playSfx(scene,'confirm');
        flourish(scene,x,110,parseInt(tint.slice(1),16));
      });
      frames.push(frame);
      const value=label(scene,0,144,levelPreview(run,choices[i]),10,'#86e9c7');
      fitLabel(value, width - 15);
      card.add([frame,scene.add.rectangle(0,65,width-8,3,parseInt(tint.slice(1),16)),
        icon(scene,icons[stat],0,90,tint).setScale(1.6),
        fitLabel(label(scene,0,118,upgradesByStat[stat][0]+' +'+amount,11,tint).setFontStyle('bold'),width-12),value,
        label(scene,0,162,['','COMMON','RARE','EPIC','LEGENDARY'][tier],8,tint)]);
      for(const d of [-1,1])for(let j=0;j<tier;j++)card.add(scene.add.rectangle(d*((pageSize===4?27:39)+j*7),90,4,4,parseInt(tint.slice(1),16)).setAngle(45));
      if(!reducedEffects())scene.tweens.add({targets:card,y:{from:12,to:0},alpha:{from:.2,to:1},delay:55*(i%pageSize),duration:210,ease:'Cubic.Out'});
    });
    const key=(e:KeyboardEvent)=>{
      if(!panel.scene||e.repeat||statsOpen(scene))return;
      if(Number(e.key)>=1 && Number(e.key)<=pageSize)frames[offset+Number(e.key)-1]?.emit('pointerup');
      if(paged && (e.key==='ArrowRight'||e.key==='ArrowLeft')) (more.list[1] as Phaser.GameObjects.Rectangle).emit('pointerup');
      if(e.key==='Enter'&&selected>=0)act({type:'level',index:selected});
    };
    window.addEventListener('keydown',key);
    panel.once('destroy',()=>window.removeEventListener('keydown',key));
    panel.add([info,confirm,button(scene,164,227,135,'Reroll   15g',()=>act({ type: 'redraw' }),false,run.gold>=15),
      label(scene,240,254,'Your '+(stock.reward?'boss reward':'shop')+' opens after all upgrades are confirmed',9,muted)]);
    return panel;
  }
  if(stock.reward && floor===30 && !run.evolution){
    const panel=scene.add.container(0,0).setDepth(55);
    panel.add([scene.add.rectangle(240,135,480,270,0x100e20),
      label(scene,240,22,'EVOLVE  •  '+heroName(run).toUpperCase(),16,gold),
      label(scene,240,44,'Pick a path for this run. Your boss reward comes next.',10)]);
    let selected=-1;
    const frames:Phaser.GameObjects.Rectangle[]=[];
    const confirm=button(scene,240,240,204,'Confirm evolution',()=>{
      if(selected>=0)act({type:'evolve',index:selected});
    },true).setAlpha(.5);
    paths[heroName(run)].forEach((path,i)=>{
      const x=128+i*224;
      const [color,line1,line2]=evolutions[path];
      const frame=scene.add.rectangle(x,135,214,150,0x25203b).setInteractive({useHandCursor:true});
      frames.push(frame);
      onTap(frame,()=>{
        selected=i;
        frames.forEach((f,j)=>f.setStrokeStyle(2,j===i?parseInt(color.slice(1),16):0x433958));
        confirm.setAlpha(1);
      });
      panel.add([frame,scene.add.image(x,98,path).setScale(3),label(scene,x,137,path,14,color),
        label(scene,x,165,line1,10),label(scene,x,181,line2,10)]);
    });
    panel.add(confirm);
    return panel;
  }
  const offers = stock.offers;
  const melee = meleeWeapon(run);
  const modLabel = melee ? 'Technique' : 'Bullet mod';
  const fitLabelText = melee ? 'Fitting' : 'Attachment';
  const displayName = (offer: Offer) => offer.kind === 'mod' && melee
    ? (offer.name.startsWith('★') ? '★ ' : '') + weaponMod(offer.id, run).name : offer.name;
  const limit = modLimit(run);
  const price = (o: Offer) => o.cost ? o.cost + 'g' : 'FREE';
  const root = scene.add.container(0, 0).setDepth(50);
  root.add([
    scene.add.rectangle(240, 135, 480, 270, 0x151226),
    scene.add.rectangle(240, 18, 480, 36, 0x272039),
    touchControls() ? button(scene, 23, 17, 34, 'II', menu) : scene.add.image(24, 24, 'stall').setScale(2),
    label(scene, 281, 18, 'HP ' + Math.ceil(run.hp) + '/' + run.maxHp, 10, '#ff9b93'),
    label(scene, 355, 18, run.gold + ' GOLD', 10, gold).setFontStyle('bold'),
    button(scene, 431, 17, 64, team ? 'Builds' : 'Stats', team ?? (() => showStats(scene, run))),
  ]);
  const display=floorNumber(run);
  const map=mapForFloor(themeFloor(run,floor||1));
  if (!stock.reward && map.stage === 10) {
    const portrait = scene.add.image(59,18,floor===60?fusionTexture(scene,guardianKeys(run.route?.visited)):map.boss.key);
    portrait.setScale(27 / Math.max(portrait.width, portrait.height));
    root.add([portrait,
      label(scene, 79, 11, 'F' + display + '   ' + map.boss.name, 11, map.boss.color).setOrigin(0, 0.5).setFontStyle('bold'),
      label(scene, 79, 25, floor > 60 ? 'Joined by ' + partnerAt(floor)!.name : threat[biomeAt(run,floor)], 8, muted).setOrigin(0, 0.5)]);
  } else {
    const hat = ['forgeCap','hiveCap','frostCap','marshCap','voidCap','prismCap'][map.index];
    const keeper = scene.add.container(!online && !floor?150:222,18,[
      scene.add.image(0,0,'Merchant').setScale(1.8),
      scene.add.image(0,-10,hat??'prismCap').setScale(1.8).setTint(hat?0xffffff:parseInt(map.boss.color.slice(1),16)),
    ]);
    root.add(keeper);
    if (!reducedEffects()) {
      const nod = scene.tweens.add({ targets:keeper, angle:6, duration:360, yoyo:true, repeat:-1, repeatDelay:1850 });
      keeper.once(Phaser.GameObjects.Events.DESTROY, () => nod.stop());
    }
    const title = stock.reward ? 'Boss reward  /  F' + display : floor ? 'Before floor ' + display : 'Bazaar';
    const subtitle = heroName(run) === 'Gambler' ? wager(run).text : !floor && run.rules?modeNames[run.rules.mode]+' · T'+run.rules.tier:map.name;
    root.add([label(scene, 46, 11, title, 13, gold).setOrigin(0, 0.5).setFontStyle('bold'),
      fitLabel(label(scene,46,25,subtitle,9,muted).setOrigin(0,0.5),!online && !floor?87:158)]);
  }
  function buy(offer: Offer) {
    const index = offers.indexOf(offer);
    if (stock.sold.has(offer)) return;
    if (!canBuy(run, offer.cost)) return playSfx(scene, 'deny');
    if (offer.kind === 'item') {
      if (offer.id === 'broken' && run.modifiers.length >= limit) return wheel(0, index);
      if (!isCurse(offer.id)) return act({ type: 'buy', index });
      const dialog = scene.add.container(0, 0);
      root.add(dialog);
      dialog.add([
        scene.add.rectangle(240, 135, 480, 270, 0x090718, 0.88).setInteractive(),
        scene.add.rectangle(240, 135, 350, 136, 0x2a1931).setStrokeStyle(1, 0xff627f),
        label(scene, 240, 89, 'CURSE   /   ' + offer.name, 13, '#ff829c'),
        label(scene, 240, 116, itemEffect(offer.id, run), 11),
        label(scene, 240, 139, 'Lasts for this run. Cannot be sold.', 9, muted),
        button(scene, 162, 174, 125, 'Cancel', () => dialog.destroy()),
        button(scene, 313, 174, 145, 'Accept  ' + price(offer), () => act({ type: 'buy', index }), true),
      ]);
      return;
    }
    if (offer.kind === 'ability') {
      const dialog = scene.add.container(0, 0);
      root.add(dialog);
      dialog.add([
        scene.add.rectangle(240, 135, 480, 270, 0x090718, 0.86).setInteractive(),
        scene.add.rectangle(240, 135, 348, 154, 0x211c36).setStrokeStyle(1, 0x917099),
        label(scene, 240, 80, offer.name + '   /   ' + price(offer), 13, gearColors[2]),
        label(scene, 240, 102, 'Choose a slot. Replaced abilities stay unlocked.', 10, muted),
        button(scene, 240, 187, 110, 'Cancel', () => dialog.destroy()),
      ]);
      run.equipped.forEach((id, i) => {
        dialog.add(
          button(
            scene,
            160 + 160 * i,
            141,
            150,
            (i ? 'E' : 'Q') + '  /  ' + (id ? abilities[id][0] : 'Empty'),
            () => {
              act({ type: 'buy', index, slot: i });
            },
            true,
          ),
        );
      });
      return;
    }
    if (slotConflict(run.modifiers, offer.id, run))
      return wheel(run.modifiers.findIndex(id => isAttachment(id) === isAttachment(offer.id)), index);
    if (run.modifiers.length < limit) return act({ type: 'buy', index });
    wheel(0, index);
  }

  function wheel(selected = 0, purchase?: number) {
    const panel = scene.add.container(0, 0);
    root.add(panel);
    const points = limit === 7
      ? [[240, 50], [398, 74], [398, 137], [318, 193], [162, 193], [82, 137], [82, 74]]
      : limit === 5 ? [[240, 50], [398, 95], [345, 184], [135, 184], [82, 95]]
      : [[240, 50], [398, 84], [398, 161], [240, 195], [82, 161], [82, 84]];
    const incoming = purchase === undefined ? null : offers[purchase];
    const swapOnly = incoming?.kind === 'mod' && slotConflict(run.modifiers, incoming.id, run);
    const draw = (slot: number) => {
      panel.removeAll(true);
      const current = weaponMod(run.modifiers[slot], run);
      const lines = scene.add.graphics();
      panel.add([
        scene.add.rectangle(240, 135, 480, 270, 0x121021).setInteractive(),
        scene.add.rectangle(240, 14, 480, 28, 0x28233e),
        label(scene, 240, 14, incoming ? (incoming.id === 'broken' ? 'Broken Crown / Lose a slot for 2 legendaries' : 'Swap in ' + displayName(incoming)) + '  /  ' + price(incoming)
          : weaponOf(run).name + '  ' + run.modifiers.length + '/' + limit + '     ' + fitLabelText.toUpperCase() + 'S  ' + attachmentCount(run.modifiers) + '/' + attachmentLimit(run), 12, gold).setFontStyle('bold'),
        lines,
        scene.add.image(233, 120, weaponKey(run)).setScale(6),
      ]);
      lines.lineStyle(1, 0x48405d).beginPath().moveTo(240, 50);
      for (const [x, y] of points) lines.lineTo(x, y);
      lines.closePath().strokePath();
      points.forEach(([x, y], i) => {
        const mod = weaponMod(run.modifiers[i], run);
        const color = mod ? isAttachment(mod.id) ? '#ff9554' : gold : muted;
        const tint = parseInt(color.slice(1), 16);
        const [ax, ay] = [[230, 102], [276, 113], [296, 125], [242, 139], [209, 133], [184, 117], [210, 111]][i];
        if (mod) {
          lines.lineStyle(1, tint, i === slot ? 1 : 0.42).lineBetween(x, y, ax, ay);
          if (isAttachment(mod.id)) {
            // Stepped housings around the weapon use the equipped attachment's emblem.
            panel.add(scene.add.rectangle(ax, ay, 28, 14, 0x171525).setStrokeStyle(2, 0x0e0d18));
            panel.add(scene.add.rectangle(ax + 10, ay, 4, 10, tint));
            panel.add(scene.add.rectangle(ax - 4, ay - 7, 16, 3, 0x9b877d));
          }
          panel.add(scene.add.rectangle(ax, ay, 15, 12, 0x241f32).setStrokeStyle(1, tint));
          panel.add(icon(scene, mod.id, ax, ay, color).setScale(0.6));
        }
        const box = scene.add.rectangle(x, y, 138, 34, i === slot ? 0x443559 : 0x242037)
          .setStrokeStyle(i === slot ? 2 : 1, i === slot ? 0xffcf62 : mod ? tint : 0x534968)
          .setInteractive({ useHandCursor: true });
        onTap(box, () => draw(i));
        panel.add([box, label(scene, x + 11, y, mod?.name ?? 'Empty slot ' + (i + 1), (mod?.name.length ?? 0) > 15 ? 8 : 10, color)]);
        if (swapOnly && (!mod || isAttachment(mod.id) !== isAttachment(incoming.id))) box.setAlpha(0.25).disableInteractive();
        if (mod) panel.add(icon(scene, mod.id, x - 54, y, color));
        else panel.add(label(scene, x - 54, y, '+', 14, muted));
      });
      panel.add([
        label(scene, 240, 226, swapOnly ? (isAttachment(incoming.id) ? fitLabelText : modLabel) + ' limit reached. Replace a matching slot.' : current ? (isAttachment(current.id) ? fitLabelText : modLabel) + '  /  ' + current.desc : 'Buy a weapon mod to fill this slot.', 10, muted),
        button(scene, 126, 249, 144, incoming ? 'Cancel' : '< Shop', () => panel.destroy()),
      ]);
      if (current) panel.add(button(scene, 340, 249, 192,
        incoming ? (incoming.id === 'broken' ? 'Sacrifice ' : 'Replace ') + current.name : 'Sell for ' + Math.floor(current.cost / 2) + 'g',
        () => act(purchase === undefined ? { type: 'sell', index: slot } : { type: 'buy', index: purchase, slot }), true));
    };
    draw(selected);
  }

  let selected: Phaser.GameObjects.Rectangle | undefined;
  let confirm: Phaser.GameObjects.Container;
  function selectReward(offer: Offer, card: Phaser.GameObjects.Rectangle) {
    selected?.setStrokeStyle(1, 0x554865);
    selected = card.setStrokeStyle(2, 0xffcf62);
    confirm.destroy();
    confirm = button(scene, 240, 232, 204, 'Confirm ' + displayName(offer), () => buy(offer), true);
    root.add(confirm);
  }

  offers.forEach((offer, i) => {
    if (!offer) return;
    const x = stock.reward ? 100 + i * 140 : 69 + i * 114;
    const cursed = isCurse(offer.id);
    const color = cursed ? '#ff7097' : tiers[offer.tier];

    const sold = stock.sold.has(offer);
    const attachment = offer.kind === 'mod' && isAttachment(offer.id);
    const owner = signatures[offer.id];
    const modInfo = offer.kind === 'mod' ? weaponMod(offer.id, run) : undefined;
    const category = offer.kind === 'mod' ? 0 : offer.kind === 'item' ? 1 : 2;
    const art = icon(scene, offer.id, x - 38, owner ? 58 : 62, cursed ? color : attachment ? '#ff9554' : gearColors[category]).setScale(1.35);
    if (!sold && offer.tier>=3 && !reducedEffects()){
      const tween=scene.tweens.add({targets:art,y:art.y-2,angle:offer.tier===4?7:-4,
        duration:offer.tier===4?540:820,yoyo:true,repeat:-1,ease:'Sine.inOut'});
      art.once('destroy',()=>tween.remove());
    }
    const bg = scene.add.rectangle(x, 102, 106, 116, 0x2a233f).setStrokeStyle(1, 0x554865);
    const affordable = canBuy(run, offer.cost);
    const netCost = offer.cost - stampRefund(run, stock, offer);
    const ability = offer.kind === 'ability' ? abilityPreview(offer.id, run) : undefined;
    const detail = sold ? '' : ability?.cooldown ?? (offer.kind === 'item' ? preview(offer.id, run, netCost) : offer.kind === 'mod' ? modPreview(offer.id, run) : '');
    const diff=detail.match(/(-?[0-9.]+) > (-?[0-9.]+)/);
    const loss=diff&&Number(diff[2])<Number(diff[1]);
    const description = label(scene, x, 107, offer.kind === 'item' ? itemEffect(offer.id, run) : ability?.desc ?? modInfo?.desc ?? offer.desc, 9, muted).setWordWrapWidth(99);
    if (description.height > 33) description.setFontSize(8);
    description.setScale(Math.min(1, 33 / description.height, 100 / description.width));
    const detailLabel = label(scene, x, 131, detail, 8, loss || /capped|cap!|overrides/.test(detail) ? '#ff998b' : '#86e9c7');
    fitLabel(detailLabel, 100);
    root.add([
      bg,
      scene.add.rectangle(x, 45, 106, 2, parseInt(color.slice(1), 16)),
      art,
      label(
        scene,
        owner ? x : x + 10,
        owner ? 53 : 56,
        cursed ? 'CURSED' : [attachment ? fitLabelText.toUpperCase() : modLabel.toUpperCase(), 'ITEM', 'ABILITY'][category],
        9,
        cursed ? color : attachment ? '#ff9554' : gearColors[category],
      ).setFontStyle('bold'),
      label(scene, owner ? x : x + 10, owner ? 63 : 69, ['', offer.kind === 'mod' ? 'COMMON' : 'BASIC', 'RARE', 'EPIC', 'LEGENDARY'][offer.tier], 8, color),
      fitLabel(label(scene, x, owner ? 84 : 82, displayName(offer), 10).setFontStyle('bold'), 99),
      description, detailLabel,
      label(
        scene,
        x - (sold || stock.reward ? 0 : 23),
        147,
        sold ? '' : stock.reward ? 'FREE' : price(offer),
        11,
        sold ? muted : affordable ? gold : '#ff958f',
      ).setFontStyle('bold'),
    ]);
    if (owner) {
      const key = owner.evolution ?? owner.hero + '-head';
      root.add([
        scene.add.image(x + 37, 58, key).setScale(1.5),
        fitLabel(label(scene, x, 73, (owner.evolution ?? owner.hero) + ' only', 8, '#dac2ff'), 99),
      ]);
    }
    if (sold) {
      root.add([scene.add.rectangle(x,100,106,110,0x100e21,.73),label(scene,x,101,'SOLD',15,'#9bffcb').setAngle(-10)]);
      bg.setFillStyle(0x19162a);
      return;
    }
    if(offer.kind==='item'){
      const changes=itemDiff(offer.id,run,netCost);
      if(changes.length>1){
        const spacing = Math.min(14, 104 / changes.length);
        const height = changes.length * spacing;
        const hint=scene.add.container(x,161).setVisible(false);
        hint.add(scene.add.rectangle(0,height/2,113,height+4,0x100e21).setStrokeStyle(1,0x9d86b3));
        changes.forEach(({text,loss},i)=>{
          const line=label(scene,0,(i+.5)*spacing,text,9,loss?'#ff829b':'#86efbc');
          hint.add(line.setScale(Math.min(1,108/line.width)));
        });
        root.add(hint);
        bg.setInteractive()
          .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => root.bringToTop(hint) && hint.setVisible(true))
          .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => hint.setVisible(false));
      }
    }
    if(!reducedEffects()){
      const glint=scene.add.rectangle(x,45,22,2,0xffffff,.8);root.add(glint);
      const tween=scene.tweens.add({targets:glint,x:{from:x-41,to:x+41},alpha:{from:.1,to:.85},duration:2000-offer.tier*290,yoyo:true,repeat:-1});
      glint.once('destroy',()=>tween.remove());
    }
    if (!stock.reward) {
      const locked = !!run.locks[i];
      const lock = scene.add
        .rectangle(x + 25, 147, 46, 18, locked ? 0xffcf62 : 0x403759)
        .setInteractive({ useHandCursor: true });
      onTap(lock, () => act({ type: 'lock', index: i }));
      root.add([lock, label(scene, x + 25, 147, locked ? 'UNLOCK' : 'LOCK', 9, locked ? '#20152d' : muted)]);
      const change = lockChange.get(scene);
      const toggled = change?.floor === floor && change.index === i && locked === change.closed;
      if (change?.index === i) lockChange.delete(scene);
      if (locked || (toggled && !reducedEffects())) {
        const clasp = scene.add.graphics().setPosition(x+46,40);
        clasp.lineStyle(2,0xffe599).beginPath().arc(0,0,3,Math.PI,2*Math.PI).strokePath()
          .lineBetween(-3,0,-3,3).lineBetween(3,0,3,3);
        const body = scene.add.graphics().setPosition(x+46,43).fillStyle(0x21172c).fillRect(-6,-2,12,9)
          .fillStyle(0xffbc43).fillRect(-5,-1,10,7).fillStyle(0xffe995).fillRect(-5,-1,10,2)
          .fillStyle(0x4b303b).fillRect(-1,2,2,3);
        root.add([clasp,body]);
        if (toggled && !reducedEffects()) {
          const snap = scene.tweens.add({targets:clasp,y:{from:locked?36:40,to:locked?40:36},
            angle:{from:locked?-24:0,to:locked?0:-24},duration:160,ease:'Quad.out'});
          clasp.once('destroy',()=>snap.remove());
          if (!locked) {
            const fade = scene.tweens.add({targets:[clasp,body],alpha:0,duration:130,delay:180});
            body.once('destroy',()=>fade.remove());
          }
        }
      }
      if (locked) {bg.setStrokeStyle(2, 0xffcf62);root.add(label(scene,x,45,' HELD ',8,gold).setBackgroundColor('#211b33'))}
    }
    if (affordable) {
      bg.setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => bg.setFillStyle(0x463552))
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => bg.setFillStyle(0x2a233f));
      onTap(bg, () => stock.reward ? selectReward(offer, bg) : buy(offer));
    }
  });

  if (stock.reward) {
    confirm = offers.length ? button(scene, 240, 232, 204, 'Confirm reward', () => {}, false, false)
      : button(scene, 240, 232, 204, 'Continue', leave, true);
    root.add([
      label(scene, 240, 181, offers.length ? 'Choose one free upgrade' : 'No upgrades available', 14, gold),
      label(scene, 240, 201, 'Your locked shop cards are safe.', 10, muted),
      confirm,
    ]);
    return root;
  }
  root.add([
    button(scene, 150, 180, 268, weaponOf(run).name + '   /   ' + run.modifiers.length + ' of ' + limit + ' >', () => wheel(), false, true, gold),
    scene.add.image(40, 180, weaponKey(run)).setScale(1.5),
    button(
      scene,
      378,
      181,
      170,
      'View items  x' + itemCount(run.items),
      () => gearPanel(scene, root, run, 'items', false, redraw),
      false,
      itemCount(run.items) > 0,
      gearColors[1],
    ),
    button(
      scene,
      378,
      209,
      170,
      'Equip abilities  ' + run.abilities.length,
      () => gearPanel(scene, root, run, 'abilities', false, redraw, undefined, act),
      false,
      run.abilities.length > 0,
      gearColors[2],
    ),
  ]);
  for (let i = 0; i < limit; i++) {
    const x = 16 + (i + 0.5) * 268 / limit,
      y = 208;
    const mod = weaponMod(run.modifiers[i], run);
    const slot = scene.add.rectangle(x, y, 268 / limit - 3, 22, 0x241e36);
    slot.setInteractive({ useHandCursor: true });
    onTap(slot, () => wheel(i));
    root.add([slot, mod ? icon(scene, mod.id, x, y, isAttachment(mod.id) ? '#ff9554' : gold) : label(scene, x, y, '+', 10, muted)]);
  }
  root.add([
    button(
      scene,
      88,
      243,
      144,
      'Reroll ' + stock.refreshCost + 'g',
      () => {
        act({ type: 'reroll' });
      },
      false,
      run.gold >= stock.refreshCost && !run.locks.every(Boolean),
    ),
    button(scene, 238, 243, 140, 'Undo', () => act({ type: 'undo' }), false, stock.canUndo, '#81edc1'),
    button(
      scene,
      390,
      243,
      148,
      !floor ? 'Enter tower  >' : floorKind(floor) === 'combat' ? 'Start floor ' + display + '  >' : floor > 60 ? 'Fight duo  >' : 'Fight boss  >',
      leave,
      true,
    ),
  ]);
  return root;
}
