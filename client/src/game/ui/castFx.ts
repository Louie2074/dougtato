import type Phaser from 'phaser';
import { icon } from '../art/icons';
import type { CombatEffect } from '../campaign';
import type { Ability } from '../data/gear';
import { signatures } from '../data/signatures';
import { evolutions, type Evolution } from '../evolutions';

// The four small marks identify a family even where the floor washes out its hue.
const seals = {
  ward:   ['#ffcf58', '11111','10101','11111','01110','00100'],
  heal:   ['#69ffad', '00100','00100','11111','00100','00100'],
  wind:   ['#71f6e9', '11100','00010','11001','00010','11100'],
  frost:  ['#90ddff', '10101','01110','11111','01110','10101'],
  shadow: ['#ff739d', '10001','11111','01110','01110','00100'],
  magic:  ['#ca96ff', '00100','01110','11011','01110','00100'],
  spark:  ['#63dfff', '00110','01100','11111','00110','01100'],
  blast:  ['#ff944e', '00100','10101','01110','10101','00100'],
  wealth: ['#ffe15d', '01110','10011','10101','11001','01110'],
};
const family: Record<string,keyof typeof seals> = {
  Doug:'ward', Tank:'ward', Golem:'ward', Pacifist:'heal', Medic:'heal',
  Monk:'wind', Scout:'wind', Chronomancer:'wind', Frostborn:'frost',
  Vampire:'shadow', 'Cursed Knight':'shadow', Necromancer:'shadow',
  Summoner:'magic', Alchemist:'magic', Engineer:'spark', Gunsmith:'spark',
  Gunslinger:'blast', Demolitionist:'blast', Berserker:'blast',
  Merchant:'wealth', Gambler:'wealth', Scavenger:'wealth',
  heal:'heal', pulse:'magic', frost:'frost', dash:'blast', purge:'ward', sprint:'wind',
};

export function castFx(scene:Phaser.Scene, id:Ability, effect:CombatEffect, reduced:boolean) {
  const {x,y,radius=20,aim=0} = effect;
  const rule = signatures[id];
  const [base,...mark] = seals[family[rule?.hero ?? id] ?? 'ward'];
  const hue = rule?.evolution ? evolutions[rule.evolution as Evolution][0] : base;
  const color = parseInt(hue.slice(1),16);
  // The ring stays at the actual effect radius. Only the badge lifts away.
  const ring = scene.add.graphics({x,y}).setDepth(6.5);
  ring.lineStyle(1, color, reduced ? .65 : .92).strokeCircle(0,0,radius);
  if (!reduced) {
    for (let i=0;i<4;i++) {
      const a = aim + i * Math.PI / 2;
      const cx = Math.round(radius*Math.cos(a)), cy = Math.round(radius*Math.sin(a));
      ring.lineStyle(2,color,.47).beginPath().arc(0,0,radius-3,a-.37,a+.37).strokePath();
      ring.fillStyle(0x171125,.9).fillCircle(cx,cy,4);
      mark.forEach((row,j) => {
        for (let k=0;k<5;k++) if (row[k]==='1')
          ring.fillStyle(j<2 ? 0xfffdea : color).fillRect(cx+k-2,cy+j-2,1,1);
      });
    }
  }
  const dir = y - scene.cameras.main.scrollY < 52 ? 1 : -1;
  const frame = scene.add.graphics();
  frame.fillStyle(0x140f24,.94).fillRect(-8,-8,16,16).fillRect(-6,-9,12,18).fillRect(-9,-6,18,12);
  for(const side of [-1,1]) frame.fillStyle(color).fillRect(8*side,-5,1,10).fillRect(-5,8*side,10,1);
  const badge = scene.add.container(x,y+dir*22,[frame,icon(scene,id,0,0,hue).setScale(.84)]).setDepth(16);
  scene.tweens.add({targets:ring, alpha:0, duration:300, onComplete:()=>ring.destroy()});
  scene.tweens.add({targets:badge, alpha:0, y:badge.y+(reduced ? 0 : dir*8),
    delay:170, duration:250, onComplete:()=>badge.destroy()});
}
