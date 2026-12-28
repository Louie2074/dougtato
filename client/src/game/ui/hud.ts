import { reducedEffects } from "../preferences";
import { statusEffects } from '../evolutions';
import { levelCost } from '../data/stock';
import { textStyle } from '../display';
import Phaser from 'phaser';
import { MAX_FLOOR } from '../data/floors';
import { mapForFloor } from '../data/maps';
import { getRun, type RunState } from '../run';
import { abilities } from '../data/gear';
import { finalBoss, minibossAt, minibosses, partnerAt } from '../data/minibosses';
import { label } from './style';

const BAR_W = 66;
const BAR_H = 5;

export type HudPanel = {
  refresh: (waveSeconds?: number) => void;
  setVisible: (visible: boolean) => void;
};

export type HudStats = Pick<RunState, 'hp' | 'maxHp' | 'floor' | 'gold' | 'xp' | 'level'|'clock'|'shield'|'hexes'>;

export function createHud(scene: Phaser.Scene, read: () => HudStats = getRun): HudPanel {
  const root = scene.add.container(0, 0).setDepth(40).setScrollFactor(0);
  const xp = scene.add.rectangle(0,13,1,2,0x5ec9ff).setOrigin(0);
  const level = label(scene,273,7,'',8,'#97e2ff');
  const bg = scene.add.rectangle(240, 7, 480, 14, 0x141124);
  const border = scene.add.rectangle(240, 13, 480, 1, 0x655476);
  const heart = scene.add.image(10, 7, 'hud-heart');
  const barBack = scene.add.rectangle(19, 4, BAR_W, BAR_H, 0x422137).setOrigin(0);
  const loss = scene.add.rectangle(19, 4, BAR_W, BAR_H, 0xffe5af).setOrigin(0);
  const barFill = scene.add.rectangle(19, 4, BAR_W, BAR_H, 0xd4543c).setOrigin(0);
  const hpText = label(scene, 90, 7, '', 9).setOrigin(0, 0.5);
  const goldText = label(scene, 158, 7, '', 9, '#ffd56b').setOrigin(0, 0.5);
  const floorText = label(scene, 215, 7, '', 9, '#91caff').setOrigin(0, 0.5);
  const wave = label(scene, 471, 7, '', 9, '#ffcf62').setOrigin(1, 0.5);
  const effects=label(scene,240,24,'',9,'#ffe392').setStroke('#130e23',3);
  root.add(effects);
  const alert = label(scene, 305, 7, '', 8).setFontStyle('bold');
  const location = label(scene, 8, 263, '', 9, '#b9e5ff').setOrigin(0, 0.5);
  root.add([
    bg, border, xp, level, heart, barBack, loss, barFill, hpText,
    scene.add.image(148, 7, 'hud-coin'), goldText,
    scene.add.image(205, 7, 'hud-floor'), floorText, wave, alert,
    scene.add.rectangle(240, 263, 480, 14, 0x141124),
    scene.add.rectangle(240, 256, 480, 1, 0x655476), location,
  ]);
  const rim = scene.add.graphics().setDepth(38).setScrollFactor(0);
  for (let i = 0; i < 16; i++) {
    rim
      .lineStyle(2, 0xff223d, 0.52 * (1 - i / 16) ** 2)
      .strokeRect(1 + i * 2, 1 + i * 2, 478 - i * 4, 268 - i * 4);
  }
  let previous = 1;
  let priorXp = 0;
  let coins = -1;
  let flashUntil = 0;
  let hitAt = -Infinity;
  let lostFrom = 0;
  let lastFloor = -1;
  const refresh = (waveSeconds?: number): void => {
    wave.setVisible(waveSeconds !== undefined);
    if (waveSeconds !== undefined) {
      const clock = Math.floor(waveSeconds / 60) + ':' + String(waveSeconds % 60).padStart(2, '0');
      wave.setText(waveSeconds ? 'SURVIVE  ' + clock : 'SURVIVED')
        .setColor(!waveSeconds ? '#81edc1' : waveSeconds <= 5 ? '#ff9875' : '#ffcf62');
    }
    const run = read();
    effects.setText(statusEffects(run));
    const fraction = (run.xp ?? 0)/levelCost(run);
    if (priorXp < 1 && fraction >= 1) flashUntil = scene.time.now + 850;
    priorXp = fraction;
    xp.setAlpha(scene.time.now < flashUntil ? 0.72+0.28*Math.sin(scene.time.now/55) : 1);
    xp.width = 480*Math.min(1,fraction);
    xp.setFillStyle(fraction>=1 ? 0xffcf62 : 0x5ec9ff);
    level.setText('Lv '+(run.level ?? 1)+(fraction>=1?' +':''));
    if (lastFloor !== run.floor) {
      lastFloor = run.floor;
      const map = mapForFloor(run.floor);
      location.setText(map.name + '  /  ' + map.stage + ' of 10');
    }
    const hp = Math.max(0, Math.ceil(run.hp));
    const ratio = run.maxHp > 0 ? Phaser.Math.Clamp(run.hp / run.maxHp, 0, 1) : 0;
    const now = scene.time.now;
    const critical = ratio <= 0.15;
    const low = ratio <= 0.35;
    const beat = Math.pow((1 + Math.cos((now * 2 * Math.PI) / (critical ? 570 : 940))) / 2, 4);
    if (ratio < previous) {
      hitAt = now;
      lostFrom = previous;
    }
    previous = ratio;
    const elapsed = now - hitAt;
    const fade = Phaser.Math.Clamp(1 - (elapsed - 140) / 400, 0, 1);
    loss.width = BAR_W * (ratio + Math.max(0, lostFrom - ratio) * fade);
    loss.setVisible(fade > 0 && lostFrom > ratio);
    heart.setScale(1 + (low ? beat * (critical ? 0.48 : 0.28) : 0));
    const danger = critical ? 0.64 + 0.36 * beat : low ? 0.22 + 0.21 * beat : 0;
    rim.setAlpha(Math.max(danger, 0.75 * (1 - elapsed / 190)));
    const accent = critical ? 0xff465d : low ? 0xff9354 : 0xc4a574;
    border.setFillStyle(low ? accent : 0x655476);
    alert.setVisible(low && ratio > 0);
    if (low) {
      alert.setText(critical ? '!!' : '!');
      alert.setColor(critical ? '#ff8491' : '#ffc37a').setAlpha(0.8 + beat * 0.2);
    }
    barFill.width = Math.max(1, Math.round(BAR_W * ratio));
    barFill.setVisible(ratio > 0);
    barFill.setFillStyle(low ? accent : ratio > 0.55 ? 0x8fbf4a : 0xe0b040);
    hpText.setText(`${hp}/${run.maxHp}`);
    if(coins>=0&&run.gold!==coins&&!reducedEffects())scene.tweens.add({targets:goldText,scale:1.16,yoyo:true,duration:94});
    coins=run.gold;
    goldText.setText(run.gold < 0 ? '-' : String(run.gold));
    floorText.setText(run.floor > MAX_FLOOR ? `∞ ${run.floor}` : `${run.floor}/${MAX_FLOOR}`);
  };

  refresh();
  return { refresh, setVisible: visible => { root.setVisible(visible); rim.setVisible(visible); } };
}


export function createLoadoutHud(scene: Phaser.Scene) {
  const active=label(scene,240,36,'',9,'#94ffe2').setStroke('#130e23',3).setScrollFactor(0).setDepth(41);
  const slots = ['Q', 'E'].map((key, i) => {
    const x = 266 + 109 * i;
    const name = label(scene, x + 12, 263, '', 9).setOrigin(0, 0.5);
    const timer = label(scene, x + 96, 263, '', 8, '#85ebc5').setOrigin(1, 0.5);
    const group = scene.add.container(0, 0, [
      scene.add.rectangle(x, 263, 13, 10, 0x473660),
      label(scene, x, 263, key, 9, '#f2cfff').setFontStyle('bold'), name, timer,
    ]).setDepth(41).setScrollFactor(0);
    return { group, name, timer };
  });
  return {
    refresh({ equipped,buffs }: Pick<RunState, 'equipped'> & {buffs?:string}, cooldowns: readonly number[]) {
      active.setText(buffs??"");
      slots.forEach(({ name, timer }, i) => {
        const id = equipped[i];
        const ms = cooldowns[i] ?? 0;
        name.setText(id ? abilities[id][0] : '—');
        timer.setText(!id ? '' : ms > 0 ? Math.ceil(ms / 1000) + 's' : 'OK')
          .setColor(ms > 0 ? '#ffcf62' : '#85ebc5');
      });
    },
    setVisible(visible: boolean) { active.setVisible(visible);slots.forEach(slot => slot.group.setVisible(visible)); },
  };
}

export function createBossHud(scene: Phaser.Scene, floor: number) {
  const mini = minibossAt(floor);
  const { name, hp: max } = mini ?? finalBoss;
  const root = scene.add.container(0, 0).setDepth(42).setScrollFactor(0);
  const partner = partnerAt(floor);
  if (mini && partner) {
    const meters = [mini, partner].map((guardian, i) => {
      const x = 323 + 77 * i;
      const caption = label(scene, x + 36, 5, guardian.name.replace('The ', ''), 8, guardian.color);
      caption.setScale(Math.min(1, 72 / caption.width));
      const bar = scene.add.rectangle(x, 11, 73, 3, parseInt(guardian.color.slice(1), 16)).setOrigin(0, .5);
      root.add([caption, scene.add.rectangle(x, 11, 73, 3, 0x43354c).setOrigin(0, .5), bar]);
      return bar;
    });
    return {
      refresh(health: number, total = max, other = 0) {
        // The two guardians each start with half the encounter's total HP.
        meters[0].displayWidth = 146 * (health - other) / total;
        meters[1].displayWidth = 146 * other / total;
      },
      destroy: () => root.destroy(),
    };
  }
  const portrait=scene.add.image(312,7,(mini??finalBoss).key);portrait.setScale(13/Math.max(portrait.width,portrait.height));
  const ink=parseInt((mini??finalBoss).color.slice(1),16);
  const frame=scene.add.rectangle(398,10,154,6,0x161027).setStrokeStyle(1,ink);
  root.add([portrait,frame]);
  let last=1,lag=1;
  const title = scene.add.text(398, 5, '', { ...textStyle, fontSize: '8px', color: '#ffe5cb' }).setOrigin(0.5);
  root.add([
    scene.add.rectangle(398, 11, 150, 3, 0x43354c),
    title,
  ]);
  const loss=scene.add.rectangle(323,11,150,3,0xd64b58).setOrigin(0,.5);root.add(loss);
  const trim=scene.add.graphics();root.add(trim);
  const points=mini?Math.floor(floor/10):6;
  for(let i=0;i<points;i++)for(const side of [-1,1]){const x=398+side*(75-i*4);trim.fillStyle(ink).fillTriangle(x-2,8,x+2,8,x,4+i%2*2)}
  let left = 323;
  const bars = (mini ? [mini] : Object.values(minibosses).reverse()).map(part => {
    const width = 150 * part.hp / max;
    const bar = scene.add.rectangle(left, 11, width, 3, parseInt(part.color.slice(1), 16)).setOrigin(0, 0.5);
    root.add(bar);
    if(!mini && left>323)root.add(scene.add.rectangle(left,11,1,6,0xfff8dc));
    left += width;
    return bar;
  });
  if(mini)for(const fraction of mini.key==='plague'?[.3,.5]:[.5])
    root.add(scene.add.rectangle(323+150*fraction,11,1,6,0xfff8dc));
  return {
    refresh(health: number, total = max) {
      const hp = Math.max(0, Math.ceil(health));
      title.setText(`${name}   ${hp}/${total}`);
      const ratio=hp/total;
      if(!reducedEffects()&&[.5,.25].some(c=>last>c&&ratio<=c))scene.tweens.add({targets:portrait,angle:15,yoyo:true,repeat:2,duration:90});
      last=ratio;lag=reducedEffects()?ratio:Math.max(ratio,lag-(lag-ratio)*.055);loss.displayWidth=lag*150;
      let remaining = 150 * hp / total;
      for (const bar of bars) {
        bar.displayWidth = Phaser.Math.Clamp(remaining, 0, bar.width);
        remaining -= bar.width;
      }
    },
    destroy: () => root.destroy(),
  };
}
