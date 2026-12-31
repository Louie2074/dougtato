import type Phaser from 'phaser';
import { LEFT, RIGHT, BOTTOM } from '../field';
import { waveRules, type WaveId, type WaveView } from '../waves';
import { label, fitLabel } from './style';

const colors:Record<WaveId,number> = {
  procession:0x70ebcc, swarm:0xc4f67c, eliteHunt:0xffb291, stampede:0xffcf76, lastStand:0xffce5c, doubleTrouble:0xe3a2ff,
  treasureRush:0xffde68, siege:0xfda593, nightfall:0x98cbff, mutations:0x87efff, survival:0x88ecc2,
};

export function specialWaveHud(scene:Phaser.Scene) {
  const panel=scene.add.container(240,76).setScrollFactor(0).setDepth(44).setVisible(false);
  const edge=scene.add.graphics();
  const title=label(scene,0,-9,'',14).setFontStyle('bold');
  const rule=label(scene,0,10,'',10);
  panel.add([edge,title,rule]);
  // Paint behind all arrival rings, actors, hostile shots and combat warnings.
  const field=scene.add.graphics().setDepth(3.25);
  let last: WaveView | undefined;
  return (wave?:WaveView) => {
    if (wave?.id===last?.id && wave?.opening===last?.opening && wave?.inset===last?.inset)return;
    last=wave;
    field.clear();
    panel.setVisible(!!wave?.opening);
    if(!wave)return;
    const accent=colors[wave.id];
    if(wave.opening) {
      const {name,rule:tip}=waveRules[wave.id];
      edge.clear().fillStyle(0x100e20,.96).fillRect(-184,-24,368,48)
        .fillStyle(accent).fillRect(-184,-24,3,48).fillRect(181,-24,3,48);
      for (const sign of [-1,1]) for(let j=0;j<3;j++){
        const x=sign*(140+j*8);
        edge.lineStyle(2,accent,1-j*.27).lineBetween(x,-15,x-5*sign,-9).lineBetween(x-5*sign,-9,x,-3);
      }
      title.setText(name.toUpperCase()).setColor('#'+accent.toString(16));
      fitLabel(rule.setText(tip),348);
    }
    if(wave.id==='nightfall') {
      field.fillStyle(0x07062c,.57).fillRect(LEFT,-48,RIGHT-LEFT,BOTTOM+48);
      for(let i=0;i<42;i++){
        const x=LEFT+(113*i)%(RIGHT-LEFT),y=-43+(157*i)%350;
        field.fillStyle(0x90c8ff,.66).fillRect(x,y,i%3?1:2,1);
      }
    }
    if(wave.id==='lastStand') {
      const top=wave.top!, i=wave.inset!, x=LEFT+2*i,y=top+i,w=RIGHT-LEFT-4*i,h=BOTTOM-top-2*i;
      field.fillStyle(0x8c163e,.55)
        .fillRect(LEFT,top,RIGHT-LEFT,i).fillRect(LEFT,y+h,RIGHT-LEFT,i)
        .fillRect(LEFT,y,2*i,h).fillRect(x+w,y,2*i,h)
        .lineStyle(2,accent).strokeRect(x,y,w,h);
      // Inward triangles keep the safe side obvious even when the opposite edge is offscreen.
      field.fillStyle(accent,.9);
      for(const dir of [-1,1]){
        const left=dir>0?x:x+w, upper=dir>0?y:y+h;
        for(let k=20;k<w;k+=44)field.fillTriangle(x+k-4,upper,x+k+4,upper,x+k,upper+dir*6);
        for(let k=20;k<h;k+=44)field.fillTriangle(left,y+k-4,left,y+k+4,left+dir*6,y+k);
      }
    }
  };
}
