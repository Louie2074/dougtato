import { flame } from './fire';
import { WIDTH, HEIGHT } from '../field';
import type Phaser from 'phaser';
import type { EntityView } from '../campaign';

const colors = { current:0x21cadc, conductive:0xb683ff, sand:0xe6ae60, bramble:0x7ac653, belt:0xf99351, blood:0xd9356b, grave:0x52deb1, lava: 0xff6438, honey: 0xffb723, ice: 0x80e6ff, poison: 0x9aef52, gravity: 0xc481ff };

export function drawPatch(g: Phaser.GameObjects.Graphics, patch: Omit<EntityView, 'id'>, calm = false) {
  const kind = patch.terrain!;
  const color = patch.tint ?? colors[kind];
  const r = patch.radius!;
  const t = patch.phase!;
  const warning = patch.state === 'warning';
  g.clear();
  if (kind === 'ice') {
    g.fillStyle(color, 0.16).fillRect(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT);
    for (let i = 0; i < 80; i++) {
      const x = (i * 133 % 688) - 344, y = (i * 79 % 340) - 170;
      g.lineStyle(1, 0xdbfbff, 0.4).lineBetween(x - 10, y + 12, x + 10, y - 12)
        .lineBetween(x, y + 7, x + 9, y - 4);
    }
    return;
  }
  g.fillStyle(0x100c24, 0.5).fillCircle(0, 0, r);
  g.fillStyle(color, warning ? 0.12 : 0.38).fillCircle(0, 0, r);
  g.lineStyle(warning ? 2 : 1, warning ? 0xffef95 : color).strokeCircle(0, 0, r);
  if (kind === 'gravity') {
    const size = Math.min(1, 1 + t);
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 28; i++) {
        const a = arm * 2.094 + t * 4 + i * 0.15;
        const d = (r - 4 - i * 2) * size;
        g.fillStyle(i > 20 ? 0xffcfff : color, 0.25 + i / 40)
          .fillRect(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 3, 3);
      }
    }
    g.fillStyle(0x090418).fillCircle(0, 0, 9 * size).lineStyle(1, color).strokeCircle(0, 0, 9 * size);
  }
  const a=patch.angle??0, dx=Math.cos(a),dy=Math.sin(a);
  const spin=calm?0:t;
  if(kind==='current'||kind==='belt'){
    if(kind==='belt' && !warning){
      for(const side of [-1,1]){
        const cx=22*dy*side,cy=-22*dx*side;
        g.fillStyle(0x342542).fillCircle(cx,cy,10);
        for(let k=0;k<8;k++){
          const phase=k*Math.PI/4+spin*side*2;
          g.fillStyle(0xffac5c).fillRect(cx+Math.round(9*Math.cos(phase))-2,cy+Math.round(9*Math.sin(phase))-2,4,4);
        }
        g.fillStyle(0xedc185).fillCircle(cx,cy,5).fillStyle(0x402f44).fillRect(cx-2,cy-2,4,4);
      }
    }
    for(let i=-2;i<=2;i++){
      const d=i*r*.32, x=Math.round(dx*d),y=Math.round(dy*d);
      const light=warning?0xffe985:kind==='belt'?0xffcf86:0xbfffff;
      g.lineStyle(2,light,.9);
      for(const sign of [-1,1])g.lineBetween(x+6*dx,y+6*dy,x-2*dx+sign*dy*8,y-2*dy-sign*dx*8);
      if(kind==='current')g.fillStyle(light,.7).fillRect(x+dy*15,y-dx*15,4,2);
      else g.lineStyle(2,0x38243b,.8).lineBetween(x+16*dy,y-16*dx,x+21*dy,y-21*dx);
    }
  }
  if (warning) {
    g.lineStyle(1, 0xffef95, 0.8).strokeCircle(0, 0, r * (1 + t));
    g.fillStyle(0xffef95).fillRect(-2, -8, 4, 10).fillRect(-2, 5, 4, 4);
    return;
  }
  switch (kind) {
    case 'sand':case 'bramble':case 'blood':case 'grave':case 'conductive': {
      if(kind==='sand'){
        // Haze stays below enemies, warning marks and incoming projectiles.
        g.fillStyle(0xe2ad61,.19).fillCircle(0,0,r*.94);
        g.fillStyle(0xfbdba1,.22).fillCircle(Math.sin(spin*2)*r*.15,0,r*.72);
      }
      for(let i=0;i<(calm?6:12);i++){
        const theta=i*2.4+spin*.45,dist=r*(.18+.06*i);
        const x=Math.round(Math.cos(theta)*dist),y=Math.round(Math.sin(theta)*dist);
        if(kind==='conductive'){
          g.lineStyle(2,0xfff7bc,.85).lineBetween(x,y,x+5,y-6).lineBetween(x+5,y-6,x+1,y-6).lineBetween(x+1,y-6,x+6,y-12);
        } else if(kind==='grave'){
          g.fillStyle(0x9efcdc,.75).fillRect(x-1,y-5,3,10).fillRect(x-4,y-2,9,2);
        } else if(kind==='blood'){
          g.fillStyle(0xff7093,.75).fillRect(x-3,y,6,3).fillRect(x-1,y-4,2,4);
        } else if(kind==='bramble'){
          g.lineStyle(2,0x294626).lineBetween(0,0,x,y);
          g.fillStyle(0xc8f774).fillRect(x-2,y-3,5,4).fillRect(x,y-6,2,3);
        } else g.fillStyle(0xffdf9e,.65).fillRect(x-4,y,9,2).fillRect(x+3,y-2,6,2);
      }
      break;
    }
    case 'lava': {
      const count = Math.round(r * (calm ? 0.26 : 0.48));
      for (let i = 0; i < count; i++) {
        const a = i * 2.4, d = Math.sqrt(i / count) * (r - 10);
        const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
        const phase = i * 4.2 + Math.abs(patch.x) % 7 + (calm ? 0 : t * 16);
        flame(g, x, y + 5, Math.min(13 + i % 6, r + y + 2), phase, calm);
      }
      break;
    }
    case 'honey': {
      g.fillStyle(0xf59213,.36).fillCircle(0,0,r-2);
      for(let i=0;i<7;i++){
        const a=i*Math.PI/3;
        const x=i?Math.round(Math.cos(a)*20):0,y=i?Math.round(Math.sin(a)*20):0;
        g.lineStyle(2,0xffde63,.82).beginPath().moveTo(x,y-11).lineTo(x+10,y-6)
          .lineTo(x+10,y+6).lineTo(x,y+11).lineTo(x-10,y+6).lineTo(x-10,y-6).closePath().strokePath();
        const rise=calm?0:Math.sin(t*6+i)*3;
        g.fillStyle(0xffef94,.88).fillRect(x-4,y-4+Math.round(rise),5,2);
      }
      break;
    }
    case 'poison':
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const d = r * i / 12;
        g.fillStyle(color, 0.55).fillCircle(Math.cos(a) * d, Math.sin(a) * d, r * (0.14 + 0.06 * Math.sin(t * 6 + i)));
      }
  }
}
