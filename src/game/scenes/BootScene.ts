import Phaser from 'phaser';
import { createPixelTextures } from '../art/pixels';
import { loadChipAudio } from '../audio/sfx';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    this.load.image('floor-jumpscare', 'assets/floor-jumpscare.jpg');
    this.load.audio('floor-jumpscare', 'assets/floor-jumpscare.mp3');
  }

  create(): void {
    createPixelTextures(this);
    loadChipAudio(this, () => this.scene.start('MenuScene'));
  }
}
