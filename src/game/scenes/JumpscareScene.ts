import Phaser from 'phaser';
import { isSfxOn } from '../audio/sfx';

export class JumpscareScene extends Phaser.Scene {
  constructor() {
    super('JumpscareScene');
  }

  create({ won }: { won: boolean }): void {
    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, 'floor-jumpscare').setDisplaySize(width, height);
    const key = 'floor-jumpscare';

    if (isSfxOn() && !this.sound.locked && this.cache.audio.exists(key)) {
      this.sound.play(key, { volume: 0.48 });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.sound.removeByKey(key));
    }

    this.time.delayedCall(1250, () => {
      if (won) {
        this.scene.start('EndScene', { won: true });
      } else {
        this.scene.start('TowerScene', {});
      }
    });
  }
}
