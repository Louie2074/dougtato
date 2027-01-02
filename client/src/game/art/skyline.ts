import { dressed } from './wardrobe';
import { readCollection, selectedPet } from '../collection';
import Phaser from 'phaser';

// Anchor the hoist and increase the ripple toward the tip.
function pennant(g: Phaser.GameObjects.Graphics, time: number) {
  for (let i = 0; i < 33; i++) {
    const phase = i / 5 - time * 4;
    const lift = (i / 32) * (4 * Math.sin(phase) + Math.sin(phase * 2));
    const y = 17 + Math.round(lift);
    const h = 14 - Math.floor(i / 3);
    const shade = Math.cos(phase);
    g.fillStyle(shade < -0.3 ? 0xbd2447 : shade > 0.5 ? 0xff5150 : 0xec374b)
      .fillRect(355 - i, y, 1, h)
      .fillStyle(0xff996e).fillRect(355 - i, y, 1, 1)
      .fillStyle(0x962141).fillRect(355 - i, y + h - 1, 1, 1);
  }
}

export function skyline(scene: Phaser.Scene, animated = false) {
  if (!scene.textures.exists('skyline')) {
    const texture = scene.textures.createCanvas('skyline', 480, 270)!;
    const ctx = texture.context;
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const ink = '#110f25';
    const gradient = ctx.createLinearGradient(50, 0, 125, 185);
    ['#181430', '#473368', '#a44e7a', '#ff8361', '#ffcc78'].forEach((c, i) =>
      gradient.addColorStop(i / 4, c),
    );
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 480, 270);
    const rng = new Phaser.Math.RandomDataGenerator(['sunset']);
    const rand = (a: number, b: number) => rng.between(a, b);
    for (let i = 0; i < 150; i++) {
      const x = rand(0, 480),
        y = rand(0, 105);
      rect('#ffddb2', x, y, 1, 1);
      if (i % 12 === 0) {
        rect('#fff1ce', x - 1, y, 3, 1);
        rect('#fff1ce', x, y - 2, 1, 5);
      }
    }
    for (let y = -65; y <= 65; y++) {
      const r = Math.round(Math.sqrt(65 * 65 - y * y));
      if (y < 16 || y % 7 !== 0) rect(y < 10 ? '#ffedac' : '#ffd57e', 357 - r, 112 + y, 2 * r, 1);
    }
    for (let i = 0; i < 25; i++) {
      const x = rand(0, 480),
        y = rand(69, 162);
      rect('#ffb67e', x, y, rand(15, 65), 1);
      rect('#ffb67e', x + 9, y - 2, rand(6, 23), 2);
    }
    ['#985174', '#623862', '#392958'].forEach((c, i) => {
      for (let x = 0; x < 480; x += 2) {
        const y = 160 + i * 21 + 16 * Math.sin(x / 36 + i) + 8 * Math.sin(x / 11) + rand(-2, 2);
        rect(c, x, y, 2, 120);
      }
    });
    // Stepped battlements, masonry, windows and a pennant.
    function tower(x: number, y: number, w: number, levels: number) {
      rect(ink, x - w / 2, y, w, 240 - y);
      rect('#322343', x - w / 2, y, Math.floor(w * 0.6), 240 - y);
      for (let i = 0; i < levels; i++) {
        const top = y + i * 29;
        rect(ink, x - w / 2 - 4, top, w + 8, 6);
        rect('#804059', x - w / 2 - 4, top, w + 5, 1);
        for (let j = 0; j < 10; j++) rect('#493051', x - w / 2 + rand(0, w / 2 - 4), top + rand(7, 25), 4, 2);
        for (let j = -1; j <= 1; j++) {
          rect(ink, x + j * 9 - 2, top + 11, 5, 10);
          rect(j === 1 ? '#f77848' : '#ffcf66', x + j * 9 - 1, top + 12, 2, 7);
        }
      }
      for (let j = 0; j < w + 6; j += 8) rect(ink, x - w / 2 - 4 + j, y - 6, 5, 7);
    }
    tower(316, 129, 28, 3);
    tower(398, 108, 28, 4);
    tower(357, 52, 46, 6);
    rect(ink, 356, 15, 2, 37);
    rect('#ffcf66', 355, 13, 4, 4);
    for (let x = 0; x < 480; x++) {
      const y = 229 - 31 * Math.exp(-(((x - 358) / 65) ** 2)) + 5 * Math.sin(x / 18) + rand(-2, 2);
      rect(ink, x, y, 1, 90);
      if (x % 5 === 0) rect('#33213d', x, y + rand(4, 16), rand(2, 8), 2);
    }
    for (const x of [4, 22, 45, 245, 258, 426, 442, 465, 479]) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 16; j++)
          rect(
            ink,
            x - Math.floor(j * 0.75),
            169 + 14 * Math.sin(x) + i * 12 + j,
            1 + 2 * Math.floor(j * 0.75),
            6,
          );
    }
    const shade = ctx.createLinearGradient(0, 0, 290, 0);
    shade.addColorStop(0, '#110f25fa');
    shade.addColorStop(0.68, '#19122ace');
    shade.addColorStop(1, '#19122a00');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 290, 270);
    texture.refresh();
  }
  const backdrop=scene.add.image(240, 135, 'skyline');
  if(animated){
    const equip=()=>backdrop.setTexture(dressed(scene,'skyline',readCollection().wardrobe?.sky));
    equip();
    scene.events.on('style-change',equip);
    scene.events.once('shutdown',()=>scene.events.off('style-change',equip));
  }
  if (!animated) pennant(scene.add.graphics(), 0);
}

import { reducedEffects } from '../preferences';
import { glow } from '../ui/atmosphere';
import {heroTexture} from '../run';

export function camp(scene:Phaser.Scene,hero:number,best:number){
 const g=scene.add.graphics();
 const pet = scene.add.image(419,227,'fox').setScale(2);
 const paw = scene.add.graphics();
 let petKind = '';
 const body = scene.add.image(307,211,heroTexture(hero)).setScale(3.5);
 const weapon = scene.add.image(319,221,'gun').setScale(2).setAngle(14);
 function equip(){
   const p=readCollection(), style=p.wardrobe, choice=selectedPet(p);
   body.setTexture(dressed(scene,heroTexture(hero),style?.hero));
   weapon.setTexture(dressed(scene,'gun',style?.weapon));
   petKind = choice?.key ?? '';
   pet.setVisible(!!choice);
   if(choice) pet.setTexture(dressed(scene,choice.key,style?.pet));
 }
 equip();
 scene.events.on('style-change',equip);
 scene.events.once('shutdown',()=>scene.events.off('style-change',equip));
 scene.events.on('pet-change',equip);
 scene.events.once('shutdown',()=>scene.events.off('pet-change',equip));
 const tint=[0xffad65,0xffd249,0x83eaff,0x86fcaf,0xd488ff,0xff8cc8,0xffef97][Math.min(6,Math.floor(best/10))];

 let due=0;
 function draw(time:number){
   if(time<due)return;
   const still=reducedEffects(),t=still?0:time/1000;
   due=time+(still?500:60);
   g.clear();
   if(best>=10)g.fillStyle(tint,.09).fillRect(0,0,480,197);
   for(let i=0;i<5;i++){
     const x=Math.floor((t*(4+i)+119*i)%600)-70,y=30+i*24;
     for(let n=0;n<5;n++)g.fillStyle(0xffdfed,.09).fillRect(x+n*12,y-((i+n)%3)*3,27,6+(i+n)%3*3);
   }
   for(let i=0;i<15;i++){
     const x=347+i%3*9,y=64+Math.floor(i/3)*29;
     const lit=Math.sin(i*27+t*.9)>.1;
     g.fillStyle(lit?tint:0x160e25).fillRect(x,y,3,8);
     if(lit)glow(g,x+1,y+4,tint,10,.18);
   }
   pennant(g, t);
   paw.clear();
   if(pet.visible){
     const u = Math.max(0, (t%8-6.6)/1.4), action=Math.sin(Math.PI*u);
     const stretch = petKind==='fox' ? action : 0;
     const scratch = petKind==='petWolf' ? action*Math.sin(u*Math.PI*10) : 0;
     const fly = ['petBee','petBat','petPrism','petLeviathan','petRoc','petBishop','petLichKing','petPharaoh'].includes(petKind);
     const hop = fly ? 17 : petKind==='petFrog' ? 12 : (stretch || petKind==='petWolf') ? 0 : 4;
     pet.setScale(2+stretch*.36,2-stretch*.32).setAngle(fly ? action*15*Math.sin(u*6.28) : scratch*6);
     pet.setPosition(417+Math.round(Math.sin(t*.8)*5+(fly ? action*Math.cos(u*6.28)*11 : 0)),
       227-Math.round(Math.max(0,Math.sin(t*2))*2+action*hop-stretch*2));
     pet.setFlipX(Math.cos(t*.8)>.55);
     if (scratch) paw.fillStyle(0x719ac9).fillRect(pet.x-4,pet.y-2+Math.round(4*scratch),5,5)
       .fillStyle(0xebffff).fillRect(pet.x-4,pet.y-2+Math.round(4*scratch),4,3);
   }
   glow(g,370,222,0xff6a24,68+Math.sin(t*9)*4,.13);
   for(const d of [-1,1])g.lineStyle(6,0x4a2634).lineBetween(370+d*19,238,370-d*16,230).lineStyle(2,0xc96b42).lineBetween(370+d*19,236,370-d*16,228);
   for(let i=-5;i<=5;i++){
     const h=Math.floor(28-4*Math.abs(i)+5*Math.sin(t*13+i*42));
     const x=368+i*3;
     g.fillStyle(0xf44927).fillRect(x,232-h,4,h).fillStyle(0xffaa2c).fillRect(x,232-h*.68,4,h*.68).fillStyle(0xffed84).fillRect(x,232-h*.35,4,h*.35);
     g.fillStyle(0xffca68).fillRect(x+Math.round(6*Math.sin(t+i)),198-Math.floor((t*25+i*37+200)%35),2,2);
   }
 }
 draw(0);scene.events.on('update',draw);scene.events.once('shutdown',()=>scene.events.off('update',draw));
}
