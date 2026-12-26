import Phaser from 'phaser';
import { isMusicOn, isSfxOn, setMusicOn, setSfxOn, stopMusic } from '../audio/sfx';
import { resetRun } from '../run';
import { button, gold, label } from '../ui/style';

export class PauseScene extends Phaser.Scene {
  private from = 'TowerScene';

  constructor() {
    super('PauseScene');
  }

  create(data: { from: string }): void {
    this.from = data.from;
    this.add.rectangle(240, 135, 480, 270, 0x090718, 0.78).setInteractive();
    this.add.rectangle(240, 135, 220, 196, 0x211c36).setStrokeStyle(1, 0x917099);
    label(this, 240, 58, 'PAUSED', 16, gold).setFontStyle('bold');

    const audio = button(this, 240, 96, 160, musicLabel(), () => {
      setMusicOn(this, !isMusicOn());
      (audio.list[2] as Phaser.GameObjects.Text).setText(musicLabel());
    });
    const sfx = button(this, 240, 128, 160, sfxLabel(), () => {
      setSfxOn(!isSfxOn());
      (sfx.list[2] as Phaser.GameObjects.Text).setText(sfxLabel());
    });
    button(this, 240, 164, 160, 'RESUME', () => this.resumeGame(), true);
    button(this, 240, 196, 160, 'LEAVE GAME', () => this.leaveGame());

    const resume = () => this.resumeGame();
    this.input.keyboard?.on('keydown-ESC', resume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', resume);
    });
  }

  private resumeGame(): void {
    this.scene.resume(this.from);
    this.scene.stop();
  }

  private leaveGame(): void {
    stopMusic(this);
    resetRun();
    this.scene.stop(this.from);
    this.scene.stop();
    this.scene.start('MenuScene');
  }
}

function musicLabel(): string {
  return isMusicOn() ? 'AUDIO  ON' : 'AUDIO  OFF';
}

function sfxLabel(): string {
  return isSfxOn() ? 'SOUND FX  ON' : 'SOUND FX  OFF';
}

export function bindPause(scene: Phaser.Scene): void {
  const open = () => {
    if (scene.scene.isPaused() || scene.scene.isActive('PauseScene')) {
      return;
    }
    scene.scene.pause();
    scene.scene.launch('PauseScene', { from: scene.scene.key });
  };
  scene.input.keyboard?.on('keydown-ESC', open);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.keyboard?.off('keydown-ESC', open);
  });
}
