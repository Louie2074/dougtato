import type Phaser from 'phaser';
import type { PlayerView } from '../campaign';
import { heroTexture } from '../run';
import { regions } from '../collection';
import { minibosses, partnerAt } from '../data/minibosses';
import { reducedEffects } from '../preferences';
import { isAttachment } from '../data/modifiers';
import { icon } from '../art/icons';
import { fitLabel, gold, label } from './style';

export type Victor = Pick<PlayerView, 'hero' | 'name'> & {
  loadout?: Pick<NonNullable<PlayerView['loadout']>, 'modifiers' | 'evolution'>;
};

// Knight salute, Scout leap, Tank stomp, Engineer inspection, Vampire hover,
// Merchant bow, Gunslinger spin, Demolitionist recoil and Gambler flourish.
const poses = [
  [-6,-72,4], [15,-22,19], [0,0,8], [9,-37,2], [-12,18,14],
  [22,32,1], [-7,-48,6], [-21,-11,9], [12,-60,12],
];

export function lineup(s: Phaser.Scene, root: Phaser.GameObjects.Container, party: Victor[], floor: number) {
  const stage = Math.min(6, Math.floor(floor / 10));
  const tower = s.add.graphics();
  root.add(tower);
  tower.fillStyle(0x100e23).fillRect(18, 35, 65, 198);
  for (let j=0;j<5;j++) tower.fillRect(18+j*14,27,9,10);
  regions.forEach(({boss}, i) => {
    const y = 213 - i * 32;
    const ink = parseInt(boss.color.slice(1),16);
    tower.fillStyle(ink, i < stage ? .44 : .09).fillRect(22,y-14,57,29)
      .fillStyle(i < stage ? ink : 0x453c5c).fillRect(20,y+12,61,3);
    for (const x of [26,68]) tower.fillStyle(i < stage ? 0xffe099 : 0x433757).fillRect(x,y-6,5,10);
    const portrait = s.add.image(50,y-1,boss.key).setAlpha(i < stage ? 1 : .32);
    root.add(portrait.setScale(22 / Math.max(portrait.width, portrait.height)));
  });
  const marker = s.add.container(87,213-(stage-1)*32);
  party.forEach(({hero},i)=>marker.add(s.add.image(i*11,-i*3,heroTexture(hero)).setScale(.88)));
  root.add(marker);
  const dest = marker.y-32;
  if (reducedEffects()) marker.y = dest;
  else s.tweens.add({targets:marker,y:dest,duration:750,delay:300,ease:'Sine.inOut'});
  const center = 282;
  const y = 157;
  root.add(s.add.rectangle(center, y+28, 368, 5, 0x977b95));
  party.forEach(({hero,name,loadout}, i) => {
    const x = center + (i-(party.length-1)/2)*91;
    const [angle,aim,jump] = poses[hero];
    const actor = s.add.container(x,y).setAngle(angle);
    const art = s.add.image(0,0,loadout?.evolution ?? heroTexture(hero)).setScale(3);
    const gun = s.add.container(5,8).setAngle(aim);
    gun.add(s.add.image(7,0,'gun').setScale(1.85));
    const mods = loadout?.modifiers ?? [];
    mods.filter(isAttachment).forEach((id,j) => {
      gun.add(icon(s,id,2+j*11,j%2 ? 8 : -8,'#ffb952').setScale(.57));
    });
    actor.add([art,gun]);
    root.add([actor, fitLabel(label(s,x,y+42,name || heroTexture(hero),10,gold),82)]);
    mods.forEach((id,j) => root.add(icon(s,id,x+(j-(mods.length-1)/2)*11,y+58,isAttachment(id)?'#ffae61':'#83e4ff').setScale(.62)));
    if (!reducedEffects()) {
      const delay = i * 75;
      s.tweens.add({targets:actor, y:y-jump, angle:0, yoyo:true, duration:hero === 4 ? 900 : 280+hero*18, delay});
      s.tweens.add({targets:gun, angle:{from:hero===6 ? 312 : 12,to:aim}, duration:460, delay, ease:'Back.out'});
      if (hero === 1) s.tweens.add({targets:art, angle:360, duration:580, delay});
      if (hero === 2) s.tweens.add({targets:art, scaleY:2.45, scaleX:3.5, duration:95, delay:delay+610, yoyo:true});
      if (hero === 3) s.tweens.add({targets:gun, y:-7, duration:310, delay:delay+470, yoyo:true});
      if (hero === 5) s.tweens.add({targets:art, angle:32, duration:300, delay:delay+390, yoyo:true});
      if (hero === 7) s.tweens.add({targets:gun, x:-4, duration:100, delay:delay+540, yoyo:true});
      if (hero === 8) {
        const coin = s.add.rectangle(18,-12,7,9,0xffc23e).setStrokeStyle(1,0xfff6b4);
        actor.add(coin);
        s.tweens.add({targets:coin, y:-46, scaleX:.1, angle:360, duration:460, delay, yoyo:true});
      }
    }
  });
}

export function bossPhoto(s: Phaser.Scene, floor: number, party: Victor[], done?: () => void) {
  const root = s.add.container(0,0).setScrollFactor(0).setDepth(128);
  const back = s.add.rectangle(240,135,480,270,0x110d21,.96).setScrollFactor(0).setInteractive();
  const boss = floor > 60 ? minibosses[10] : regions[floor/10-1].boss;
  const name = floor > 60 ? boss.name + ' + ' + partnerAt(floor)!.name : boss.name;
  root.add(back);
  const ink = parseInt(boss.color.slice(1),16);
  const rays = s.add.graphics();
  for (let i=0;i<16;i++) {
    const a = i*Math.PI/8;
    rays.fillStyle(ink,.055).fillTriangle(282,155,282+220*Math.cos(a),155+150*Math.sin(a),
      282+220*Math.cos(a+.17),155+150*Math.sin(a+.17));
    rays.fillStyle(ink,.65).fillRect(111+(i*53)%348,99+(i*37)%60,2,2);
  }
  root.add([rays, label(s,282,48,'FLOOR ' + floor + ' CLEARED',17,gold),
    label(s,282,73,name + ' defeated',11,'light' in boss ? boss.light : gold),
    label(s,282,248,'Tap or click to continue',9,'#c8badc')]);
  lineup(s,root,party,floor);
  const close = () => {
    if (!root.active) return;
    root.destroy();
    done?.();
  };
  back.once('pointerup',close);
  s.time.delayedCall(2600, close);
}
