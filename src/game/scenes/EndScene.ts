import Phaser from 'phaser';
import { getRun, resetRun } from '../run';
import { playSfx, stopMusic } from '../audio/sfx';
import { skyline } from '../art/skyline';
import { button, gold, label } from '../ui/style';

export class EndScene extends Phaser.Scene {
  constructor() {
    super('EndScene');
  }

  create(data: { won?: boolean }) {
    stopMusic(this);
    playSfx(this, data.won ? 'win' : 'lose', 0.4);
    skyline(this);
    const run = getRun();
    label(this, 135, 64, data.won ? 'TOWER CLEARED' : 'RUN OVER', 22, gold).setFontStyle('bold');
    label(this, 135, 99, `Floor ${run.floor}/60   /   ${run.gold} gold`, 11);
    button(
      this,
      135,
      148,
      150,
      'NEW RUN',
      () => {
        resetRun();
        this.scene.start('BazaarScene');
      },
      true,
    );
    button(this, 135, 181, 150, 'MAIN MENU', () => this.scene.start('MenuScene'));
  }
}
