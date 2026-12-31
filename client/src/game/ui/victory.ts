import { weaponKey } from '../data/weapons';
import type Phaser from 'phaser';
import type { PlayerView } from '../campaign';
import { heroTexture } from '../run';
import { fusionTexture } from '../art/fusion';
import { guardianKeys, originalRoute } from '../journey';
import type { Biome } from '../route';
import { minibossAt, minibosses, guardians, finalBoss, partnerAt } from '../data/minibosses';
import { reducedEffects } from '../preferences';
import { isAttachment } from '../data/modifiers';
import { icon } from '../art/icons';
import { fitLabel, gold, label } from './style';

export type Victor = Pick<PlayerView, 'hero' | 'name'> & {
  loadout?: Pick<NonNullable<PlayerView['loadout']>, 'modifiers' | 'evolution' | 'weapon'>;
};

// Body lean, weapon angle and hop height. Keep every roster member covered.
const poses = {
  Doug: [-6,-72,4], Scout: [15,-22,19], Tank: [0,0,8], Engineer: [9,-37,2],
  Vampire: [-12,18,14], Merchant: [22,32,1], Gunslinger: [-7,-48,6],
  Demolitionist: [-21,-11,9], Gambler: [12,-60,12], Medic: [12,-24,7],
  Necromancer: [-5,-61,16], Summoner: [6,-50,12], Alchemist: [-14,-26,8],
  Frostborn: [-8,-39,9], Monk: [14,24,15], Gunsmith: [6,-14,4],
  Berserker: [-19,-65,20], Golem: [2,8,4], 'Cursed Knight': [-11,-46,8],
  Chronomancer: [7,-57,14], Scavenger: [-12,-2,10], Pacifist: [18,36,2],
} satisfies Record<ReturnType<typeof heroTexture>, [number, number, number]>;

export function lineup(s: Phaser.Scene, root: Phaser.GameObjects.Container, party: Victor[], floor: number,visited:readonly Biome[]=originalRoute) {
  const stage = Math.min(6, Math.floor(floor / 10));
  const tower = s.add.graphics();
  root.add(tower);
  tower.fillStyle(0x100e23).fillRect(18, 35, 65, 198);
  for (let j=0;j<5;j++) tower.fillRect(18+j*14,27,9,10);
  for(let i=0;i<6;i++){
    const boss=i===5?(visited.length===5?finalBoss:undefined):guardians[visited[i]];
    const y = 213 - i * 32;
    const ink = boss ? parseInt(boss.color.slice(1),16):0x554869;
    tower.fillStyle(ink, i < stage ? .44 : .09).fillRect(22,y-14,57,29)
      .fillStyle(i < stage ? ink : 0x453c5c).fillRect(20,y+12,61,3);
    for (const x of [26,68]) tower.fillStyle(i < stage ? 0xffe099 : 0x433757).fillRect(x,y-6,5,10);
    if(!boss){
      root.add(label(s,50,y-1,'?',12,'#887895'));
      continue;
    }
    const portrait = s.add.image(50,y-1,boss===finalBoss?fusionTexture(s,guardianKeys(visited)):boss.key).setAlpha(i < stage ? 1 : .32);
    root.add(portrait.setScale(22 / Math.max(portrait.width, portrait.height)));
  }
  const marker = s.add.container(12,213-(stage-1)*32);
  party.forEach(({hero},i)=>marker.add(s.add.image(i*7,-i*2,heroTexture(hero)).setScale(.68)));
  root.add(marker);
  const dest = marker.y-32;
  if (reducedEffects()) marker.y = dest;
  else s.tweens.add({targets:marker,y:dest,duration:750,delay:300,ease:'Sine.inOut'});
  const center = 282;
  const y = 157;
  root.add(s.add.rectangle(center, y+28, 368, 5, 0x977b95));
  party.forEach(({hero,name,loadout}, i) => {
    const x = center + (i-(party.length-1)/2)*91;
    const [angle,aim,jump] = poses[heroTexture(hero)];
    const actor = s.add.container(x,y).setAngle(angle);
    const art = s.add.image(0,0,loadout?.evolution ?? heroTexture(hero)).setScale(3);
    const gun = s.add.container(5,8).setAngle(aim);
    gun.add(s.add.image(7,0,weaponKey(loadout??{})).setScale(1.85));
    const mods = loadout?.modifiers ?? [];
    mods.filter(isAttachment).forEach((id,j) => {
      gun.add(icon(s,id,2+j*11,j%2 ? 8 : -8,'#ffb952').setScale(.57));
    });
    actor.add([art,gun]);
    root.add([actor, fitLabel(label(s,x,y+42,name || heroTexture(hero),10,gold),82)]);
    mods.forEach((id,j) => root.add(icon(s,id,x+(j-(mods.length-1)/2)*11,y+58,isAttachment(id)?'#ffae61':'#83e4ff').setScale(.62)));
    if (!reducedEffects()) {
      const delay = i * 75;
      const floating = [4,10,14,19].includes(hero);
      const duration = floating ? 850 : 280 + (hero % 9) * 18;
      s.tweens.add({targets:actor, y:y-jump, angle:0, yoyo:true, duration, delay});
      s.tweens.add({targets:gun, angle:{from:hero===6 ? 312 : 12,to:aim}, duration:460, delay, ease:'Back.out'});
      if (hero === 1) s.tweens.add({targets:art, angle:360, duration:580, delay});
      if ([2,16,17].includes(hero)) s.tweens.add({targets:art, scaleY:2.45, scaleX:3.5, duration:95, delay:delay+2*duration, yoyo:true});
      if ([3,9,15].includes(hero)) s.tweens.add({targets:gun, y:-7, duration:310, delay:delay+470, yoyo:true});
      if (hero === 5 || hero === 21) s.tweens.add({targets:art, angle:32, duration:300, delay:delay+390, yoyo:true});
      if ([7,12,20].includes(hero)) s.tweens.add({targets:gun, x:-4, duration:100, delay:delay+540, yoyo:true});
      if (hero === 8) {
        const coin = s.add.rectangle(18,-12,7,9,0xffc23e).setStrokeStyle(1,0xfff6b4);
        actor.add(coin);
        s.tweens.add({targets:coin, y:-46, scaleX:.1, angle:360, duration:460, delay, yoyo:true});
      }
    }
  });
}

export function bossPhoto(s: Phaser.Scene, floor: number, party: Victor[], done?: () => void,visited:readonly Biome[]=originalRoute,theme=floor,display=floor) {
  const root = s.add.container(0,0).setScrollFactor(0).setDepth(128);
  const back = s.add.rectangle(240,135,480,270,0x110d21,.96).setScrollFactor(0).setInteractive();
  const boss = floor > 60 ? minibossAt(theme)??minibosses[10] : guardians[visited[floor/10-1]]??finalBoss;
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
  root.add([rays, label(s,282,48,'FLOOR ' + display + ' CLEARED',17,gold),
    label(s,282,73,name + ' defeated',11,'light' in boss ? boss.light : gold),
    label(s,282,248,'Tap or click to continue',9,'#c8badc')]);
  lineup(s,root,party,floor,visited);
  const close = () => {
    if (!root.active) return;
    root.destroy();
    done?.();
  };
  back.once('pointerup',close);
  s.time.delayedCall(2600, close);
}
