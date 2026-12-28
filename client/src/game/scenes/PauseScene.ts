import {graphicsButton} from '../ui/style';
import { showStats, closeStats } from '../ui/stats';
import { GameScene } from '../display';
import Phaser from 'phaser';
import { isMusicOn, isSfxOn, setMusicOn, setSfxOn, stopMusic } from '../audio/sfx';
import { playtest } from '../ui/playtest';
import { record } from '../records';
import { getRun, resetRun } from '../run';
import { button, gold, label } from '../ui/style';

export class PauseScene extends GameScene {
  private from = 'TowerScene';

  constructor() {
    super('PauseScene');
  }

  create(data: { from: string }): void {
    this.from = data.from;
    this.add.rectangle(240, 135, 480, 270, 0x090718, 0.78).setInteractive();
    this.add.rectangle(240, 135, 220, 218, 0x211c36).setStrokeStyle(1, 0x917099);
    label(this, 240, 48, 'PAUSED', 16, gold).setFontStyle('bold');
    graphicsButton(this,234);

    const audio = button(this, 240, 78, 160, musicLabel(), () => {
      setMusicOn(this, !isMusicOn());
      (audio.list[2] as Phaser.GameObjects.Text).setText(musicLabel());
    });
    const sfx = button(this, 240, 110, 160, sfxLabel(), () => {
      setSfxOn(!isSfxOn());
      (sfx.list[2] as Phaser.GameObjects.Text).setText(sfxLabel());
    });
    button(this, 240, 177, 160, 'RESUME', () => this.resumeGame(), true);
    button(this, 240, 209, 160, 'LEAVE GAME', () => this.leaveGame());

    let picker: Phaser.GameObjects.Container | undefined;
    const back = () => {
      picker?.destroy();
      picker = undefined;
    };
    button(this, 198, 142, 76, 'STATS', () => showStats(this, getRun()));
    button(this, 282, 142, 82, 'PLAYTEST', () => {
      picker = playtest(this, back, (direct) => {
        this.scene.stop(this.from);
        this.scene.start('TowerScene', { shopped: direct });
      });
    });

    const resume = () => closeStats(this) || (picker ? back() : this.resumeGame());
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
    // Keep the last checkpoint active until the campaign ends.
    record(getRun());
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

export function bindPause(scene: Phaser.Scene) {
  const open = () => {
    if (closeStats(scene) || scene.scene.isPaused() || scene.scene.isActive('PauseScene')) {
      return;
    }
    scene.scene.pause();
    scene.scene.launch('PauseScene', { from: scene.scene.key });
  };
  scene.input.keyboard?.on('keydown-ESC', open);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.keyboard?.off('keydown-ESC', open);
  });
  return open;
}
