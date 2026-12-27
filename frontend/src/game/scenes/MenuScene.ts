import Phaser from 'phaser';
import { skyline } from '../art/skyline';
import { isMusicOn, isSfxOn, playMusic, setMusicOn, setSfxOn } from '../audio/sfx';
import { bests, clock } from '../records';
import { heroes, resetRun } from '../run';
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
    let hero = 0;
    const portrait = this.add.image(287, 213, 'player').setScale(4);
    const name = label(this, 133, 122, '', 11, gold).setFontStyle('bold');
    const stats = label(this, 133, 140, '', 9);
    const choose = (step: number) => {
      hero = (hero + step + heroes.length) % heroes.length;
      const h = heroes[hero];
      name.setText(h.name + ' / ' + h.desc);
      stats.setText(h.hp + ' HP    ' + h.speed + ' speed    ' + h.damage + ' damage');
      portrait.setTint(h.tint);
    };
    choose(0);
    button(this, 31, 127, 26, '<', () => choose(-1));
    button(this, 235, 127, 26, '>', () => choose(1));
    const best = bests();
    label(
      this,
      133,
      246,
      'BEST   F' + best.floor + '   ' + best.kills + ' kills   ' + best.damage + ' dmg   ' + clock(best.time),
      8,
      muted,
    );
    const start = () => {
      resetRun(hero);
      this.scene.start('BazaarScene');
    };
    button(this, 133, 171, 154, '>  SINGLE PLAYER', start, true);
    button(this, 133, 198, 154, 'ONLINE CO-OP', () => this.scene.start('CoopLobbyScene'));
    button(this, 133, 225, 154, 'HOW TO PLAY', () => this.guide());

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (!this.children.getByName('guide')) start();
    });
    let settings: Phaser.GameObjects.Container | undefined;
    const toggleSettings = () => {
      if (settings) {
        settings.destroy();
        settings = undefined;
        return;
      }
      settings = this.add.container(0, 0).setName('settings');
      settings.add([
        this.add.rectangle(240, 135, 480, 270, 0x090718, 0.8).setInteractive(),
        this.add.rectangle(240, 135, 220, 152, 0x211c36).setStrokeStyle(1, 0x917099),
        label(this, 240, 78, 'SETTINGS', 15, gold),
      ]);
      const audio = button(this, 240, 112, 160, isMusicOn() ? 'AUDIO  ON' : 'AUDIO  OFF', () => {
        setMusicOn(this, !isMusicOn());
        (audio.list[2] as Phaser.GameObjects.Text).setText(isMusicOn() ? 'AUDIO  ON' : 'AUDIO  OFF');
      });
      const sfx = button(this, 240, 145, 160, isSfxOn() ? 'SOUND FX  ON' : 'SOUND FX  OFF', () => {
        setSfxOn(!isSfxOn());
        (sfx.list[2] as Phaser.GameObjects.Text).setText(isSfxOn() ? 'SOUND FX  ON' : 'SOUND FX  OFF');
      });
      settings.add([audio, sfx, button(this, 240, 184, 100, 'CLOSE', toggleSettings)]);
    };
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', toggleSettings);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', toggleSettings);
    });

    this.add.image(303, 214, 'gun').setScale(3);
  }

  private guide() {
    const guide = this.add.container(0, 0).setName('guide');
    guide.add([
      this.add.rectangle(240, 135, 480, 270, 0x090718, 0.8).setInteractive(),
      this.add.rectangle(240, 135, 364, 224, 0x211c36).setStrokeStyle(1, 0x917099),
      label(this, 240, 48, 'HOW TO PLAY', 16, gold),
      label(this, 240, 78, navigator.maxTouchPoints ? 'Drag left stick to move' : 'WASD   Move     /     Mouse   Aim', 10),
      label(this, 240, 96, navigator.maxTouchPoints ? 'Drag right stick to aim and fire' : 'Hold left click to fire', 10),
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
