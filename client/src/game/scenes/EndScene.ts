import { modeLabel, standard } from '../ui/modePicker';
import { floorNumber, floorCount, canEndless, isAssisted, score } from '../modes';
import { setActivity } from '../../playerAuth';
import { finale } from '../ui/secrets';
import { GameScene } from '../display';
import Phaser from 'phaser';
import { record, clock, bests } from '../records';
import { themeFloor } from '../route';
import { sourceName } from '../journey';
import { mapForFloor } from '../data/maps';
import { report } from '../ui/report';
import { reducedEffects } from '../preferences';
import { heroName, heroTexture, getRun } from '../run';
import { playSfx, stopMusic } from '../audio/sfx';
import { skyline } from '../art/skyline';
import { button, gold, label, fitLabel } from '../ui/style';

export class EndScene extends GameScene {
  private records: string[] = [];
  constructor() {
    super('EndScene');
  }

  create(data: { won?: boolean; x: number; y: number; flip: boolean }) {
    this.records = record(getRun());
    setActivity('results');
    stopMusic(this);
    playSfx(this, data.won ? 'win' : 'lose', 0.4);
    if (data.won) {
      finale(this,[{ hero: getRun().hero, name: '', loadout: getRun() }],()=>this.results(true),getRun().route?.visited);
      return;
    }
    const { x, y } = data;
    const shade = this.add.rectangle(240, 135, 480, 270, 0x100919).setAlpha(0.25);
    const hero = this.add.image(x, y, heroTexture(getRun().hero)).setScale(1.6).setFlipX(data.flip);
    const landing = Phaser.Math.Clamp(y + 10, 24, 253);
    this.tweens.add({ targets: shade, alpha: 0.92, duration: 1050 });
    this.tweens.add({
      targets: hero,
      y: Math.max(12, y - 23),
      angle: data.flip ? -30 : 30,
      duration: 230,
      ease: 'Quad.out',
      onComplete: () => {
        this.tweens.add({
          targets: hero,
          y: landing,
          angle: data.flip ? -90 : 90,
          duration: 240,
          ease: 'Quad.in',
          onComplete: () => {
            hero.destroy();
            for (let i = 0; i < (reducedEffects() ? 4 : 24); i++) {
              const angle = (i * Math.PI) / 12;
              const radius = 22 + (i % 4) * 9;
              const bit = this.add.rectangle(x, landing, 3, 3, [0xff545d, 0xffcd70, 0xff9466][i % 3]);
              this.tweens.add({
                targets: bit,
                x: x + radius * Math.cos(angle),
                y: landing + radius * Math.sin(angle),
                alpha: 0,
                scale: 0.25,
                duration: 550,
                ease: 'Quad.out',
              });
            }
            const heart = this.add.image(x, landing, 'hud-heart').setScale(2);
            this.tweens.add({
              targets: heart,
              y: Math.max(10, landing - 50),
              alpha: 0,
              scale: 3,
              duration: 700,
              ease: 'Quad.out',
            });
          },
        });
      },
    });
    this.time.delayedCall(1190, () => {
      this.scene.stop('TowerScene');
      this.children.removeAll(true);
      this.results(false);
    });
  }

  private results(won: boolean) {
    skyline(this);
    const run = getRun();
    if (!won) {
      this.add.rectangle(240, 135, 480, 270, 0x170d27, 0.36);
      this.add.image(135, 31, 'hud-heart').setScale(3);
      for (const side of [-1, 1]) this.add.rectangle(135 + side * 50, 31, 54, 1, 0xff646e);
    }
    const title = label(
      this,
      135,
      64,
      won ? 'TOWER CLEARED' : 'GAME OVER',
      won ? 22 : 30,
      won ? gold : '#ff797e',
    )
      .setFontStyle('bold')
      .setShadow(2, 3, '#54152c');
    if (!won)
      this.tweens.add({ targets: title, scale: { from: 0.8, to: 1 }, duration: 280, ease: 'Back.out' });
    const daily=run.rules?.mode==='daily';
    const assisted=isAssisted(run);
    fitLabel(label(this,135,84,modeLabel(run.rules),9,'#aadeff'),222);
    label(this, 135, 100, `${run.floor > 60 ? "Endless " + run.floor : "Floor " + floorNumber(run) + "/"+floorCount(run)}   /   ${run.gold} gold`, 11);
    label(
      this,
      135,
      118,
      run.kills + ' kills   /   ' + Math.floor(run.damage) + ' dmg   /   ' + clock(run.time),
      10,
      gold,
    );
    this.add.rectangle(356, 131, 194, 178, 0x171226, 0.93).setStrokeStyle(1, 0x82658e);
    fitLabel(label(this,356,61,heroName(run).toUpperCase()+'  /  '+mapForFloor(themeFloor(run)).name,10,gold),182);
    const cause = sourceName(run.cause);
    const lines = [
      won ? 'Tower conquered' : 'Fell to ' + (cause || 'the tower'),
      run.bosses + ' bosses  /  ' + run.revives + ' revives',
      Math.round(run.taken) + ' damage taken',
      run.healing + ' HP restored',
      run.earned + 'g earned  /  ' + run.spent + 'g spent',
    ];
    lines.forEach((text, i) => label(this, 356, 85 + 18 * i, text, 9));
    button(this, 356, 192, 145, 'RUN REPORT', () => report(this, run, this.records));
    const high = bests(run.rules);
    label(
      this,
      135,
      215,
      assisted
        ? (run.testing?'PLAYTEST':'CUSTOM')+'   /   No records saved'
        : 'BEST   F' +
            high.floor +
            '   ' +
            high.kills +
            ' kills   ' +
            high.damage +
            ' dmg   ' +
            clock(high.time),
      8,
    );
    if(daily)label(this,135,234,run.rules?.day+' · Local '+score(run)+' pts',10,'#89e9d3');
    if (won && canEndless(run)) {
      button(this, 135, 149, 165, 'ENDLESS  •  F61', () => {
        run.floor = 61;
        this.scene.start('TowerScene', { shopped: true });
      }, true);
      button(this, 135, 181, 165, 'FINISH RUN', () => this.scene.start('MenuScene'));
      label(this, 135, 236, assisted?'Practice only  •  Keep your build':'Win secured  •  Keep your build', 9, gold);
      return;
    }
    button(
      this,
      135,
      148,
      150,
      'NEW RUN',
      () => this.scene.start('MenuScene',{choose:run.testing?standard:run.rules??standard}),
      true,
    );
    button(this, 135, 181, 150, 'MAIN MENU', () => this.scene.start('MenuScene'));
  }
}
