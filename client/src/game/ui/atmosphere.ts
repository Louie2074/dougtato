import type Phaser from 'phaser';
import { quality, reducedEffects } from '../preferences';
import { WIDTH, HEIGHT } from '../field';
import { mapForFloor } from '../data/maps';
import type { PlayerView } from '../campaign';

type Ink = Phaser.GameObjects.Graphics;
export function glow(g: Ink, x: number, y: number, c: number, r: number, intensity = 0.1) {
  for (let n = 3; n > 0; n--) g.fillStyle(c, (intensity * (4 - n)) / 3).fillCircle(x, y, (r * n) / 3);
}
export function landscape(g: Ink, theme: ReturnType<typeof mapForFloor>, time: number) {
  if (reducedEffects()) return;
  const t = time / 1000,
    { index, stage } = theme;
  if (stage === 5) {
    // Bee flights stay in the cliff face above the playfield.
    if (index === 1) for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const u = t * (1.1 + j * .24) + j * 2 + side;
        const x = WIDTH/2 + side * (42 + 18*j + Math.round(14*Math.sin(u)));
        const y = 16 + 9*(j%2) + Math.round(9*Math.sin(2*u));
        g.fillStyle(0x311329).fillRect(x-3,y,7,4);
        g.fillStyle(0xffce39).fillRect(x-2,y,2,4).fillRect(x+1,y,1,4);
        g.fillStyle(0xfff8dd,.9).fillRect(x-2,y-2,Math.sin(24*u)>0?5:2,2);
      }
      for (const offset of [60,96]) {
        const x = WIDTH/2 + side*offset, u = (t*.6 + offset/50 + side*.2)%1;
        glow(g,x,46,0xffad17,15,.13);
        g.fillStyle(0xffdd64,1-u).fillRect(x-1,44+Math.floor(17*u*u),2,4);
      }
    }
    return;
  }
  if (index >= 6) {
    const c=parseInt(theme.boss.color.slice(1),16);
    if(stage<5){
      for(let i=0;i<6;i++){
        const x=Math.floor((t*(6+index)+137*i)%(WIDTH+80))-40;
        const y=12+Math.round(4*Math.sin(i*7+t));
        if(index===6 && stage===3){
          g.fillStyle(0x0c2544,.7).fillEllipse(x,37+y*.18,10,4).fillTriangle(x-3,39,x-8,37,x-8,42);
        } else if(index===7||index===8||index===10){
          g.fillStyle(c,.2).fillRect(x,y,33,3).fillRect(x+11,y-3,14,4);
        } else {
          const wing=Math.round(Math.sin(t*6+i)*3);
          g.lineStyle(1,0x190f28,.83).lineBetween(x-4,y+wing,x,y).lineBetween(x,y,x+4,y+wing);
        }
      }
    }
    for(const side of [21,WIDTH-22])for(let j=0;j<5;j++){
      const y=70+j*65,u=t*1.65+j;
      glow(g,side,y,c,16+Math.cos(u)*4,.08);
      if(index===10)for(let k=0;k<3;k++){
        const a=u+k*Math.PI/3;
        g.lineStyle(1,0xffdaad,.45).lineBetween(side-10*Math.cos(a),y-10*Math.sin(a),side+10*Math.cos(a),y+10*Math.sin(a));
      }
    }
    return;
  }
  if (stage < 5) {
    const ink=parseInt(theme.boss.color.slice(1),16);
    // Keep silhouettes inside the strip of sky above the playable floor.
    for(let i=0;i<6;i++){
      const x=Math.floor((t*5+129*i)% (WIDTH+48))-24,y=5+(i*7)%13;
      g.fillStyle(index<4?0xffecd0:0x9990ea,.2).fillRect(x-14,y,32,3).fillRect(x-8,y-3,17,4);
      glow(g,60+i*120,22,index===2?0xaff5ff:0xffd892,32,.055);
    }
    for(let i=0;i<3;i++){
      const x=Math.floor((t*19+14*i)%(WIDTH+200))-20,y=14+Math.round(3*Math.sin(t+i));
      const wing=Math.round(Math.sin(t*5+i)*2);
      g.lineStyle(1,index<4?0x251933:ink,.7).lineBetween(x-4,y+wing,x,y).lineBetween(x,y,x+4,y+wing);
    }
    return;
  }
  const color = parseInt(theme.boss.color.slice(1), 16);
  for (const x of [17, WIDTH - 17]) {
    for (let y = 34; y < HEIGHT; y += 72) {
      const pulse = Math.sin(y + 12 * t + x);
      glow(g, x, y, color, 26 + pulse * 3, 0.13);
      g.fillStyle(0xffedac, 0.88).fillRect(x - 1, y - 4, 3, 7);
      if (index === 0) {
        g.fillStyle(0xff7c24, 0.95)
          .fillRect(x - 3, y - 10, 7, 8)
          .fillRect(x - 1, y - 14 + Math.round(pulse * 3), 4, 9);
        g.fillStyle(0xfff397).fillRect(x - 1, y - 8, 3, 6);
      }
    }
  }
  if (quality < 2) return;
  if (index === 0)
    for (const x of [38, WIDTH - 38]) {
      g.fillStyle(0x170f22, 0.76).fillRect(x - 8, 0, 17, HEIGHT);
      for (let i = 0; i < 31; i++) {
        const y = Math.floor((i * 12 + t * 13) % HEIGHT);
        g.fillStyle(0x765064)
          .fillRect(x - 6, y, 13, 9)
          .fillStyle(0xb77758)
          .fillRect(x - 6, y, 13, 2);
        g.fillStyle(0x372437)
          .fillRect(x - 4, y + 3, 2, 3)
          .fillRect(x + 3, y + 3, 2, 3);
      }
    }
  if (index === 1)
    for (let i = 0; i < 20; i++) {
      const x = 32 + i * 35,
        h = 8 + ((17 * i) % 25),
        y = h + Math.floor(47 * ((t * 0.48 + i * 0.27) % 1) ** 3);
      g.fillStyle(0xe4881c, 0.84)
        .fillRect(x - 2, 0, 5, h)
        .fillCircle(x, h, 4)
        .fillCircle(x, y, 3);
      g.fillStyle(0xffdd63)
        .fillRect(x - 1, 1, 2, h - 2)
        .fillRect(x - 1, y - 1, 2, 2);
    }
  if (index === 4)
    for (let i = 0; i < 12; i++) {
      const blink = Math.max(0, Math.sin(t * 1.6 + i * 17) - 0.55);
      if (!blink) continue;
      const x = i % 2 ? 36 : WIDTH - 36,
        y = 45 + (i % 6) * 48;
      g.fillStyle(0x09091b, 0.68).fillEllipse(x, y, 29, 13);
      for (const d of [-6, 6]) g.fillStyle(0xef9cff).fillEllipse(x + d, y, 6, 9 * blink);
    }
}
// Match the five outdoor surfaces in each district, including Endless remixes.
export const surfaces = [
  ['grass', 'grass', 'water', 'dust', 'cinder'],
  ['grass', 'petal', 'water', 'pollen', 'pollen'],
  ['snow', 'ice', 'snow', 'snow', 'ice'],
  ['grass', 'water', 'water', 'grass', 'mud'],
  ['violet', 'dust', 'violet', 'violet', 'violet'],
  ['ash', 'pollen', 'ice', 'ash', 'prism'],
  ['water', 'water', 'water', 'water', 'water'],
  ['violet', 'ice', 'dust', 'ice', 'violet'],
  ['dust', 'water', 'dust', 'dust', 'dust'],
  ['grass', 'grass', 'mud', 'pollen', 'grass'],
  ['ash', 'dust', 'cinder', 'ash', 'cinder'],
  ['petal', 'ash', 'petal', 'petal', 'ash'],
  ['ash', 'ash', 'water', 'dust', 'ash'],
] as const;
export const flecks = {
  dust: 0xd09a75, cinder: 0xff9354, petal: 0xf698ae, pollen: 0xffcf60,
  mud: 0x988454, violet: 0xb695f0, ash: 0xb4a7a0, prism: 0xa4eaff, ice: 0xbbeeff,
};

const footsteps = {
  grass: 'stepGrass', petal: 'stepGrass', pollen: 'stepGrass', water: 'stepWater', snow: 'stepSnow',
  ice: 'stepIce', mud: 'stepMud', dust: 'stepDust', cinder: 'stepDust', ash: 'stepDust',
  violet: 'stepVoid', prism: 'stepVoid',
};
const dungeonSteps = ['stepMetal', 'stepMud', 'stepIce', 'stepMud', 'stepVoid', 'stepVoid',
  'stepWater', 'step', 'stepDust', 'stepGrass', 'stepMetal', 'step', 'step'];

export function footstep(floor: number) {
  const { index, stage } = mapForFloor(floor);
  return stage > 5 ? dungeonSteps[index] : footsteps[surfaces[index][stage - 1]];
}

export function tracks(scene: Phaser.Scene) {
  const marks = scene.add.graphics().setDepth(0.4);
  const last = new Map<string, { x: number; y: number; foot: number }>();
  const prints: { x: number; y: number; at: number }[] = [];
  let previousFloor = 0;
  return (floor: number, players: Record<string, PlayerView>) => {
    marks.clear();
    const { index, stage } = mapForFloor(floor);
    const disabled = stage > 5 || reducedEffects();
    if (floor !== previousFloor || disabled) {
      previousFloor = floor;
      prints.length = 0;
      last.clear();
      if (disabled) return;
    }
    const now = scene.time.now;
    const kind = surfaces[index][stage - 1];
    const lifetime = kind === 'snow' ? 1800 : 550;
    for (const [id, p] of Object.entries(players)) {
      const prev = last.get(id);
      if (p.down || (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 11)) continue;
      const foot = -(prev?.foot ?? 3);
      last.set(id, { x: p.x, y: p.y, foot });
      prints.push({ x: Math.round(p.x + foot), y: Math.round(p.y + 9), at: now });
    }
    while (prints.length > (quality === 1 ? 14 : 40) || (prints.length && now - prints[0].at >= lifetime)) prints.shift();
    for (const m of prints) {
      const { x, y } = m,
        a = (now - m.at) / lifetime;
      if (kind === 'snow')
        marks
          .fillStyle(0x254777, 0.5 * (1 - a))
          .fillRect(x - 2, y, 4, 5)
          .fillStyle(0xe2faff, 1 - a)
          .fillRect(x - 2, y + 5, 4, 1);
      else if (kind === 'water') {
        marks.lineStyle(1, 0xc0f6ff, 0.7 * (1 - a)).strokeEllipse(x, y, 6 + a * 28, 3 + a * 12);
        if (a < .5) for (const side of [-1, 1])
          marks.fillStyle(0xcffaff, .8 - a).fillRect(x + side * Math.round(2 + 13 * a), y - Math.round(6 * Math.sin(a * 6.28)), 2, 2);
      } else if (kind === 'mud') {
        marks.fillStyle(0x392433, .55 * (1 - a)).fillRect(x - 2, y, 4, 3).fillRect(x - 1, y + 4, 3, 1);
      } else if (kind !== 'grass') {
        marks.fillStyle(flecks[kind], 0.65 * (1 - a));
        for (const side of [-1, 1])
          marks.fillRect(x + side * Math.round(2 + a * 5), y - Math.round(4 * Math.sin(a * Math.PI)), 2, 2);
      } else
        for (let i = -1; i <= 1; i++)
          marks
            .lineStyle(2, i ? 0x9cbf54 : 0x71a44d, 0.78 * (1 - a))
            .lineBetween(x + i * 3, y, x + 6 * i + 4 * Math.sin(a * 6), y - 6);
    }
  };
}
