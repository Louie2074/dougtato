import { playSfx } from '../audio/sfx';
import { textStyle } from '../display';
import { quality, qualities, setQuality } from '../preferences';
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

export function fitLabel(text: Phaser.GameObjects.Text, width: number) {
  return text.setScale(Math.min(1, width / Math.max(1, text.width)));
}

// Require a touch to begin and end on the same control. A second thumb
// lifting from a stick or a panel that just closed must not select anything.
export function onTap(target: Phaser.GameObjects.GameObject, action: () => void) {
  let started: number | undefined;
  let finger: number | undefined;
  target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
    if (p?.wasTouch) { started = p.downTime; finger = p.id; }
  }).on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (p?: Phaser.Input.Pointer) => {
    if (p?.wasTouch && (started !== p.downTime || finger !== p.id || p.wasCanceled)) return;
    started = undefined;
    action();
  });
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  title: string | (() => string),
  action: () => void,
  primary = false,
  enabled = true,
  color = cream,
) {
  const base = primary ? 0xffcf62 : 0x302945;
  const box = scene.add.rectangle(0, 0, width, 22, base).setStrokeStyle(1, primary ? 0xffec9e : 0x78658c);
  const text = label(scene, 0, 0, typeof title === 'string' ? title : title(), 10, primary ? '#251628' : color).setFontStyle('bold');
  fitLabel(text, width - 8);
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
    .on(events.GAMEOBJECT_POINTER_OUT, () => box.setFillStyle(base));
  onTap(box, () => {
    playSfx(scene, primary ? 'confirm' : 'click');
    action();
    if (typeof title === 'function' && text.active) fitLabel(text.setText(title()), width - 8);
  });
  return root;
}

export function graphicsButton(scene: Phaser.Scene, y: number) {
  return button(scene, 240, y, 150, () => 'Graphics  •  ' + qualities[quality],
    () => setQuality((quality + 1) % 3));
}
