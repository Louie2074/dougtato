import Phaser from 'phaser';
import { skyline } from '../art/skyline';
import { playMusic } from '../audio/sfx';
import { resetRun } from '../run';
import { button, gold, label, muted } from '../ui/style';

const letters: Record<string, string[]> = {
  D: ['11110', '11011', '11011', '11011', '11011', '11011', '11110'],
  O: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  U: ['11011', '11011', '11011', '11011', '11011', '11011', '01110'],
  G: ['01111', '11000', '11000', '11011', '11001', '11001', '01111'],
  T: ['111111', '111111', '001100', '001100', '001100', '001100', '001100'],
  A: ['01110', '11011', '11011', '11111', '11011', '11011', '11011'],
};

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    playMusic(this, 'music-menu');
    skyline(this);
    const logo = this.add.graphics();
    for (const offset of [4, 0]) {
      let left = 35;
      for (const char of 'DOUGTATO') {
        letters[char].forEach((row, y) =>
          [...row].forEach((bit, x) => {
            if (bit === '1')
              logo
                .fillStyle(offset ? 0xba4838 : y < 4 ? 0xfff1be : 0xffc458)
                .fillRect(left + x * 4, 57 + y * 5 + offset, 4, 5);
          }),
        );
        left += (letters[char][0].length + 1) * 4;
      }
    }
    label(this, 133, 111, 'ONE PISTOL   /   SIX MODS   /   60 FLOORS', 8, gold);
    const start = () => {
      resetRun();
      this.scene.start('BazaarScene');
    };
    button(this, 133, 153, 154, '>  START RUN', start, true);
    button(this, 133, 186, 154, 'HOW TO PLAY', () => this.guide());
    label(this, 133, 240, 'ENTER  /  Start run', 8, muted);
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (!this.children.getByName('guide')) start();
    });
    this.add.image(287, 213, 'player').setScale(4);
    this.add.image(303, 214, 'gun').setScale(3);
  }

  private guide() {
    const guide = this.add.container(0, 0).setName('guide');
    guide.add([
      this.add.rectangle(240, 135, 480, 270, 0x090718, 0.8).setInteractive(),
      this.add.rectangle(240, 135, 364, 224, 0x211c36).setStrokeStyle(1, 0x917099),
      label(this, 240, 48, 'HOW TO PLAY', 16, gold),
      label(this, 240, 78, 'WASD   Move     /     Mouse   Aim', 10),
      label(this, 240, 96, 'Hold left click to fire', 10),
      label(
        this,
        240,
        132,
        'Equip six pistol mods. Stack unlimited passive items.\nClear each floor and walk onto the stairs.\nDefeat the boss on floor 60 to win.',
        10,
        muted,
      ).setLineSpacing(4),
      label(this, 240, 181, 'Equip abilities in the shop. Press Q or E to cast.', 9, gold),
      button(this, 240, 216, 116, 'BACK', () => guide.destroy()),
    ]);
  }
}
