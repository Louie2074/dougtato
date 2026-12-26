import { MenuScene } from './scenes/MenuScene';
import Phaser from 'phaser';
import { BazaarScene } from './scenes/BazaarScene';
import { BootScene } from './scenes/BootScene';
import { EndScene } from './scenes/EndScene';
import { JumpscareScene } from './scenes/JumpscareScene';
import { PauseScene } from './scenes/PauseScene';
import { TowerScene } from './scenes/TowerScene';

export function startGame(parent: string): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    width: 480,
    height: 270,
    parent,
    backgroundColor: '#1a1a1a',
    pixelArt: true,
    scene: [BootScene, MenuScene, BazaarScene, TowerScene, JumpscareScene, EndScene, PauseScene],
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 0 }, debug: false },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });
}
