import { textStyle } from '../display';
import Phaser from 'phaser';
import { mapForFloor } from '../data/maps';
import { paintArena } from '../art/arena';

export function drawArena(
  scene: Phaser.Scene,
  floor: number,
  boss: boolean,
  ground?: Phaser.GameObjects.Container,
) {
  const theme = mapForFloor(floor);
  // Both modes use the same floor seed. Repaint one half-resolution texture on floor changes.
  const key = 'arena-ground';
  const texture = scene.textures.exists(key)
    ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(key, 240, 135)!;
  paintArena(texture.context, theme, new Phaser.Math.RandomDataGenerator(['tower-' + floor]));
  texture.refresh();
  const image = scene.add.image(0, 0, key).setOrigin(0).setScale(2);
  ground?.add(image);
  return scene.add
    .text(473, boss ? 254 : 5, theme.name + '  ' + theme.stage + '/10', {
      ...textStyle,
      fontSize: '8px',
      color: theme.boss.color,
      backgroundColor: '#141222',
      padding: { x: 3, y: 1 },
    })
    .setOrigin(1, 0)
    .setDepth(40);
}
