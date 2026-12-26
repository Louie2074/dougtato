import Phaser from 'phaser';
import { isMusicOn, isSfxOn, setMusicOn, setSfxOn, stopMusic } from '../audio/sfx';
import { MAX_FLOOR } from '../data/floors';
import { getRun, resetRun } from '../run';
import { button, gold, label } from '../ui/style';

export class PauseScene extends Phaser.Scene {
  private from = 'TowerScene';

  constructor() {
    super('PauseScene');
  }

  create(data: { from: string }): void {
    this.from = data.from;
    this.add.rectangle(240, 135, 480, 270, 0x090718, 0.78).setInteractive();
    this.add.rectangle(240, 135, 220, 218, 0x211c36).setStrokeStyle(1, 0x917099);
    label(this, 240, 48, 'PAUSED', 16, gold).setFontStyle('bold');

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
    button(this, 240, 142, 160, 'PLAYTEST  >', () => {
      picker = this.floorPicker(back);
    });

    const resume = () => picker ? back() : this.resumeGame();
    this.input.keyboard?.on('keydown-ESC', resume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', resume);
    });
  }

  private floorPicker(back: () => void): Phaser.GameObjects.Container {
    const panel = this.add.container(0, 0);
    panel.add([
      this.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive(),
      label(this, 240, 18, 'PLAYTEST  /  JUMP TO FLOOR', 14, gold).setFontStyle('bold'),
      label(this, 240, 39, '1,000 gold   /   Full HP   /   Keep equipped modifiers', 10),
      button(this, 240, 246, 120, 'BACK', back),
    ]);
    for (let i = 0; i < MAX_FLOOR; i++) {
      const floor = i + 1;
      const x = 42 + (i % 10) * 44;
      const y = 65 + Math.floor(i / 10) * 29;
      panel.add(button(this, x, y, 38, String(floor), () => {
        const run = getRun();
        run.floor = floor;
        run.gold = 1000;
        run.hp = run.maxHp;
        this.scene.stop(this.from);
        this.scene.start('TowerScene', { shopped: false });
      }, floor % 10 === 0));
    }
    return panel;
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
