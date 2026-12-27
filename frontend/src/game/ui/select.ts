import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { heroes, heroTexture } from '../run';
import { gold, label, muted } from './style';

export function heroLine(hero: number) {
  const h = heroes[hero];
  const damage = h.name === 'Engineer' || h.name === 'Gunslinger' ? 8 : h.damage;
  return {
    name: h.name,
    desc: h.desc,
    stats: h.name === 'Gambler' ? '75–125 HP · 63–93 speed · 7–13 dmg'
      : h.hp + ' HP · ' + h.speed + ' speed · ' + damage + ' damage',
  };
}

export function characterGrid(
  scene: Phaser.Scene,
  selected: number,
  onPick: (hero: number) => void,
  top = 34,
  descY = 156,
) {
  const boxes: Phaser.GameObjects.Rectangle[] = [];
  const root = scene.add.container(0, 0);
  heroes.forEach((_, i) => {
    const x = 168 + (i % 3) * 72;
    const y = top + Math.floor(i / 3) * 34;
    const box = scene.add.rectangle(x, y, 32, 32, 0x211c36).setStrokeStyle(1, 0x78658c);
    const head = scene.add.image(x, y, heroTexture(i) + '-head').setScale(2);
    box.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      playSfx(scene, 'click');
      onPick(i);
    });
    boxes.push(box);
    root.add([box, head]);
  });
  const panel = scene.add.rectangle(240, descY + 15, 292, 50, 0x120e1c, 0.82);
  const name = label(scene, 240, descY, '', 12, gold);
  const desc = label(scene, 240, descY + 16, '', 9, '#8cedce');
  const stats = label(scene, 240, descY + 30, '', 8, muted);
  root.add([panel, name, desc, stats]);
  const setSelected = (hero: number) => {
    boxes.forEach((box, i) => box.setStrokeStyle(i === hero ? 2 : 1, i === hero ? 0xffcf62 : 0x78658c));
    const line = heroLine(hero);
    name.setText(line.name);
    desc.setText(line.desc);
    stats.setText(line.stats);
  };
  setSelected(selected);
  return { root, setSelected, name, desc, stats };
}
