import Phaser from 'phaser';
import { createPixelTextures } from '../art/pixels';
import { loadChipAudio } from '../audio/sfx';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    createPixelTextures(this);
    loadChipAudio(this, () => this.scene.start('MenuScene'));
  }
}
