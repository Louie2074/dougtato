import type Phaser from 'phaser';
import { armed, armory, weaponArt } from '../art/enemyWeapons';
import type { EntityView } from '../campaign';
import { GRENADE_MS } from '../data/modifiers';
import { AXE_SPREAD, FLAIL_SAFE, attacks, BURST_MS, LUNGE_MS, SWORD_HALF_ANGLE } from '../tactics';

type Entity = Omit<EntityView,'id'>;
type Ink = Phaser.GameObjects.Graphics;
const edge = 0x291025;

export function drawBarrier(g: Ink, e: Entity) {
  const r = e.scale;
  const health = (e.hp ?? 1) / (e.maxHp ?? 1);
  if (g.name === String(health)) return;
  g.name = String(health);
  g.clear().fillStyle(0x130e24).fillCircle(0,0,r)
    .lineStyle(1,0x7fdfff,.85).strokeCircle(0,0,r);
  // Staggered basalt bricks, broken mortar and a glowing keystone.
  for (let row=-2;row<=2;row++) {
    const y = row * 6 - 2;
    const width = 2 * Math.floor(Math.sqrt(Math.max(0,r*r - (Math.abs(row*6)+3)**2))) - 2;
    for (let x=-width/2; x<width/2;) {
      const w = Math.min(width/2 - x, row%2 && x === -width/2 ? 5 : 10);
      if (w > 1) g.fillStyle(row<0 ? 0x7d7394 : 0x5d5279).fillRect(x,y,w-1,5)
        .fillStyle(row<0 ? 0xcac0d6 : 0xa195b6).fillRect(x,y,w-1,1)
        .fillStyle(0x403850).fillRect(x,y+4,w-1,1);
      x+=w;
    }
  }
  if (health < .7) g.lineStyle(2,edge).lineBetween(-4,-15,0,-8).lineBetween(0,-8,-4,-5).lineBetween(-4,-5,0,1);
  if (health < .35) g.lineStyle(2,edge).lineBetween(1,2,8,7).lineBetween(8,7,6,13);
  g.fillStyle(0x27233f).fillRect(-5,-5,10,10)
    .fillStyle(0x78eaff).fillRect(-1,-4,2,8).fillRect(-3,-2,6,4)
    .fillStyle(0x10091a).fillRect(-12,r+1,24,4)
    .fillStyle(0x92e4ff).fillRect(-11,r+2,Math.ceil(22*health),2);
}

export function mutationMark(g: Ink, e: Entity) {
  if (!e.mutation || e.alpha === 0 || e.tell === 'chest') return;
  const x = Math.round(e.x), y = Math.round(e.y - e.scale * 8) - 5;
  if (e.mutation === 'swift') {
    for (const dx of [-5,1]) {
      for (const outline of [true,false]) {
        g.lineStyle(outline ? 4 : 2,outline ? edge : 0x6ffaff)
          .lineBetween(x+dx,y-3,x+dx+4,y).lineBetween(x+dx+4,y,x+dx,y+3);
      }
    }
  } else {
    for (let i=-4;i<=4;i++) {
      const r=4-Math.abs(i);
      g.fillStyle(edge).fillRect(x-r-1,y+i,2*r+3,1)
        .fillStyle(i<0?0xf5beff:0xc15cff).fillRect(x-r,y+i,2*r+1,1);
    }
  }
}

function telegraph(g: Ink, floor: Ink, e: Entity) {
  const { x,y,tell,facing = 0,phase = 0,to,radius:r } = e;
  if (!to || !r || !tell) return;
  const u=Math.cos(facing), v=Math.sin(facing);
  const hot = tell==='build' ? 0x79e5ff : phase>.78 ? 0xff4641 : 0xff944a;
  const shine = tell==='build' ? 0xeaffff : 0xffed9a;
  const impact = tell === 'recover';
  if (tell==='slash' || (impact && e.key==='swordsman' && phase<.18)) {
    const a = facing-SWORD_HALF_ANGLE, b=facing+SWORD_HALF_ANGLE;
    if (impact) {
      g.lineStyle(5,shine,1-phase/.18).beginPath().arc(x,y,r,a,b).strokePath();
      return;
    }
    floor.fillStyle(hot,.22).beginPath().moveTo(x,y).arc(x,y,r,a,b).closePath().fillPath();
    for (const side of [a,b]) {
      const dx = Math.cos(side), dy = Math.sin(side);
      g.lineStyle(1.5,hot).lineBetween(x+10*dx,y+10*dy,x+r*dx,y+r*dy);
    }
    g.lineStyle(4,edge,.8).beginPath().arc(x,y,r,a,b).strokePath()
      .lineStyle(2,hot).beginPath().arc(x,y,r,a,b).strokePath()
      .lineStyle(2,shine).beginPath().arc(x,y,10+(r-10)*phase,a,b).strokePath();
    return;
  }
  if (tell==='flail' || (impact && e.key==='brute' && phase<.16)) {
    const mid=(r+FLAIL_SAFE)/2;
    floor.lineStyle(r-FLAIL_SAFE,hot,impact?.56:.19).strokeCircle(x,y,mid);
    for (const radius of [FLAIL_SAFE,r])
      g.lineStyle(3,edge,.8).strokeCircle(x,y,radius).lineStyle(1,hot).strokeCircle(x,y,radius);
    g.lineStyle(2,shine).beginPath().arc(x,y,mid,facing,facing+phase*Math.PI*2).strokePath();
    return;
  }
  if (impact) return;
  if (tell==='axes') {
    for (const turn of [-AXE_SPREAD,0,AXE_SPREAD]) {
      const dx=Math.cos(facing+turn), dy=Math.sin(facing+turn);
      const reach=attacks.warlord.reach;
      floor.lineStyle(3,hot,.52).lineBetween(x,y,x+dx*reach,y+dy*reach);
      const tip=20+phase*(reach-20);
      g.lineStyle(2,shine).lineBetween(x+dx*(tip-9),y+dy*(tip-9),x+dx*tip,y+dy*tip);
    }
    return;
  }
  if (tell==='warp') {
    floor.fillStyle(0xd075ff,.23).fillCircle(to.x,to.y,r);
    g.lineStyle(2,0xeb97ff).strokeCircle(to.x,to.y,r)
      .lineStyle(1,shine).strokeCircle(to.x,to.y,Math.max(1,(1-phase)*r));
    for (let i=0;i<4;i++) {
      const a=i*Math.PI/2+phase*1.5;
      g.fillStyle(hot).fillRect(to.x+r*Math.cos(a)-2,to.y+r*Math.sin(a)-2,4,4);
    }
    return;
  }
  if (tell==='bomb' || tell==='hammer' || tell==='build') {
    const {x:a,y:b} = to;
    floor.fillStyle(hot,.18).fillCircle(a,b,r);
    g.lineStyle(4,edge,.8).strokeCircle(a,b,r).lineStyle(2,hot).strokeCircle(a,b,r)
      .lineStyle(1.5,shine).strokeCircle(a,b,Math.max(1,r*phase));
    if (tell==='build') g.lineStyle(2,shine).strokeRect(a-7,b-4,14,8).lineBetween(a-7,b,a+7,b)
      .lineBetween(a-3,b-4,a-3,b).lineBetween(a+3,b,a+3,b+4);
    else if (tell==='bomb') {
      for(const d of [-1,1]) g.lineStyle(2,shine).lineBetween(a+d*(r-4),b,a+d*(r+3),b)
        .lineBetween(a,b+d*(r-4),a,b+d*(r+3));
      g.fillStyle(shine).fillRect(a-1,b-6,2,7).fillRect(a-1,b+3,2,2);
    } else g.lineStyle(2,shine).lineBetween(a-5,b-5,a+5,b+5).lineBetween(a+5,b-5,a-5,b+5);
    return;
  }
  const dx = to.x - x, dy = to.y - y, length = Math.hypot(dx,dy);
  if (length<1) return;
  const line = tell==='ram' || tell==='lunge' || tell==='flank';
  const ux = dx/length, uy = dy/length;
  const from = Math.min(length,e.scale*7);
  const startX = x+ux*from, startY = y+uy*from;
  if (line) {
    floor.lineStyle(2*r,hot,.28).lineBetween(x,y,to.x,to.y);
    for(const d of [-r,r]) g.lineStyle(1.5,hot).lineBetween(startX-d*uy,startY+d*ux,to.x-d*uy,to.y+d*ux);
  } else {
    floor.lineStyle(r*2,edge,.4).lineBetween(x,y,to.x,to.y);
    g.lineStyle(1.5,hot,.85).lineBetween(startX,startY,to.x,to.y);
  }
  // Traveling arrowheads indicate time left and the direction of the strike.
  const count = (tell==='burst' ? 3 : 1) + Number(!line && e.tint===0xff62ee);
  const lead = Math.min(length,from + 6 + (count-1)*8);
  for (let j=0;j<count;j++) {
    const t = lead + (length-lead)*phase - j*8;
    const a=x+t*ux,b=y+t*uy;
    for (const d of [-4,4]) g.lineStyle(2,shine).lineBetween(a,b,a-5*u-d*v,b-5*v+d*u);
  }
}

// The simulation advances these poses. Pauses and network snapshots cannot
// desynchronize a local tween from the damage frame.
export function enemyArms(scene: Phaser.Scene) {
  const blades: Phaser.GameObjects.Image[] = [];
  let n = 0;
  return {
    reset() {
      for(let i=0;i<n;i++) blades[i].setVisible(false);
      n=0;
    },
    draw(g: Ink, ground: Ink, e: Entity, floor: number) {
      const { key, tell, phase=0, facing=0, scale } = e;
      if (!armed(key) || e.ally || e.alpha===0) return;
      if (tell && key!=='shield') telegraph(g,ground,e);
      const recover = tell==='recover';
      const load = recover ? 0 : tell ? phase : 0;
      const strike = key==='spearman' || key==='flanker' || key==='charger' ? LUNGE_MS / attacks[key].recovery : .2;
      const active = recover ? Math.max(0,1-phase/strike) : 0;
      const flip = Math.cos(facing)<0 ? -1 : 1;
      let turn = 0, extension = 0, offset = 3;
      if (key==='shield') {
        extension = tell==='guard' ? 6 : 3;
        offset = tell==='guard' ? 0 : 6;
      } else if (key==='swordsman' || key==='flanker') {
        turn = -.38 - load*1.09 + active*1.3;
        extension = 7*active;
      } else if (key==='brute') {
        turn=load*Math.PI*2+active*3;
        extension=active*20;
      } else if (key==='warlord' || key==='blinker') {
        turn=-.5-1.25*load+active;
        extension=active*5;
      } else if (key==='spearman' || key==='charger') {
        extension = 7*active - 7*load;
      } else if (key==='mauler' || key==='mason') {
        turn = -.42 - load*1.22 + .74*active;
        extension = 6*active;
      } else if (key==='rifleman' && recover) {
        const ms = phase * attacks.rifleman.recovery;
        const count = e.tint===0xff62ee ? 4 : 3;
        if (ms<BURST_MS*count) extension = -4 * Math.max(0,1-(ms%BURST_MS)/90);
      } else if (key==='grenadier') {
        if (recover || (tell==='bomb' && phase >= 1-GRENADE_MS/attacks.grenadier.windup)) return;
        offset=2-12*load;
      }
      const texture = weaponArt(scene,floor,key,key==='archer' ? Math.round(2*load) : 0);
      const w = blades[n] ??= scene.add.image(0,0,texture).setDepth(9);
      n++;
      if (w.texture.key!==texture) w.setTexture(texture);
      const u = Math.cos(facing), v=Math.sin(facing), reach=5*scale+extension;
      w.setVisible(true).setOrigin((armory[key][0]+1.5)/w.width,.5).setScale(scale*.93).setFlipY(flip<0)
        .setPosition(e.x+reach*u-offset*v*flip,e.y+reach*v+offset*u*flip)
        .setRotation(key==='grenadier'?0:facing+turn*flip)
        .setAlpha(e.alpha??1).setTint(recover && !active ? 0x9988b0 : 0xffffff);
    },
  };
}

// The dark edge remains legible on ice and in the Void. The light band
// fills the exact footprint up to the server's impact frame.
export function drawSealStrike(g: Ink, e: Entity) {
  const half = e.radius!, length = e.scale, ink = e.tint!, active=e.state==='active';
  const phase=e.phase??0, strength=active?1-phase:1;
  const light=active?0xfff6d6:phase>.78?0xff5546:ink;
  g.clear().setRotation(e.angle??0).setAlpha(strength);
  if (e.key==='sealRing') {
    g.lineStyle(2*half,ink,active?.64:.16).strokeCircle(0,0,length);
    for(const r of [length-half,length+half])
      g.lineStyle(3,edge,.85).strokeCircle(0,0,r).lineStyle(1.5,light).strokeCircle(0,0,r);
    if (!active) g.lineStyle(2,0xffefb9).strokeCircle(0,0,length-half+2*half*phase);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      g.fillStyle(light).fillRect(Math.round(length*Math.cos(a))-2,Math.round(length*Math.sin(a))-2,4,4);
    }
  } else {
    const x=-length/2;
    g.fillStyle(ink,active?.66:.17).fillRect(x,-half,length,2*half)
      .lineStyle(4,edge,.75).strokeRect(x,-half,length,2*half)
      .lineStyle(1.5,light).strokeRect(x,-half,length,2*half);
    for (const sign of [-1,1]) {
      const y=sign*half*(1-phase);
      g.lineStyle(2,0xffefb9).lineBetween(x,y,-x,y);
      for(let i=x+10;i<-x;i+=24)g.fillStyle(light).fillTriangle(i-4,sign*half,i+4,sign*half,i,sign*(half-5));
    }
  }
}
