import { playSfx } from '../audio/sfx';
import { textStyle } from '../display';
import Phaser from 'phaser';

export const gold = '#ffcf62';
export const cream = '#fff3d5';
export const muted = '#bcb7d5';

export function label(scene: Phaser.Scene, x: number, y: number, text: string, size = 10, color = cream) {
  return scene.add
    .text(x, y, text, {
      ...textStyle,
      fontSize: size + 'px',
      color,
      align: 'center',
    })
    .setOrigin(0.5);
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  title: string,
  action: () => void,
  primary = false,
  enabled = true,
  color = cream,
) {
  const base = primary ? 0xffcf62 : 0x302945;
  const box = scene.add.rectangle(0, 0, width, 22, base).setStrokeStyle(1, primary ? 0xffec9e : 0x78658c);
  const text = label(scene, 0, 0, title, 10, primary ? '#251628' : color).setFontStyle('bold');
  if (text.width > width - 8) text.setScale((width - 8) / text.width);
  const root = scene.add.container(x, y, [
    scene.add.rectangle(0, 3, width, 22, primary ? 0xc5603d : 0x0c0b19),
    box,
    text,
  ]);
  if (!enabled) return root.setAlpha(0.48);
  const events = Phaser.Input.Events;
  box
    .setScrollFactor(0).setInteractive({ useHandCursor: true })
    .on(events.GAMEOBJECT_POINTER_OVER, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch) playSfx(scene, 'hover', 0.22);
      box.setFillStyle(primary ? 0xffeb9d : 0x59446d);
    })
    .on(events.GAMEOBJECT_POINTER_OUT, () => box.setFillStyle(base))
    .on(events.GAMEOBJECT_POINTER_UP, () => {
      playSfx(scene, primary ? 'confirm' : 'click');
      action();
    });
  return root;
}

import { quality, qualities, setQuality } from '../preferences';
export function graphicsButton(scene:Phaser.Scene,y:number){
 const title=()=>'Graphics  •  '+qualities[quality];
 const b=button(scene,240,y,150,title(),()=>{
   setQuality((quality+1)%3);
   (b.list[2] as Phaser.GameObjects.Text).setText(title());
 });
 return b;
}
