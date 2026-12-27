import { resolution } from './display';
import { MenuScene } from './scenes/MenuScene';
import Phaser from 'phaser';
import { BazaarScene } from './scenes/BazaarScene';
import { BootScene } from './scenes/BootScene';
import { SelectScene } from './scenes/SelectScene';
import { EndScene } from './scenes/EndScene';
import { PauseScene } from './scenes/PauseScene';
import { TowerScene } from './scenes/TowerScene';
import { CoopLobbyScene } from './scenes/CoopLobbyScene';
import { CoopArenaScene, CoopResultScene } from './scenes/CoopArenaScene';

export function startGame(parent: string): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    width: 480 * resolution,
    height: 270 * resolution,
    parent,
    backgroundColor: '#1a1a1a',
    pixelArt: true,
    input: { activePointers: 3 },
    scene: [BootScene, MenuScene, SelectScene, BazaarScene, TowerScene, EndScene, PauseScene, CoopLobbyScene, CoopArenaScene, CoopResultScene],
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
