import { textStyle } from '../display';
import Phaser from 'phaser';
import { floorsUntilShop, MAX_FLOOR } from '../data/floors';
import { MODIFIER_BY_ID, TIER_COLOR } from '../data/modifiers';
import { getRun, type RunState } from '../run';
import { abilities, itemCount } from '../data/gear';
import { finalBoss, minibossAt, minibosses } from '../data/minibosses';

const PANEL_X = 4;
const PANEL_Y = 4;
const BAR_W = 64;
const BAR_H = 6;
const ROW_H = 12;
const PAD = 4;

export type HudPanel = {
  refresh: (remaining?: number) => void;
  setVisible: (visible: boolean) => void;
};

export type HudStats = Pick<RunState, 'hp' | 'maxHp' | 'floor' | 'modifiers' | 'gold'>;

export function createHud(scene: Phaser.Scene, read: () => HudStats = getRun): HudPanel {
  const root = scene.add.container(PANEL_X, PANEL_Y).setDepth(40).setScrollFactor(0);
  const bg = scene.add
    .rectangle(0, 0, 240, ROW_H + PAD * 2, 0x1a1210, 0.92)
    .setOrigin(0)
    .setStrokeStyle(1, 0xc4a574);
  const heart = scene.add.image(PAD + 4, 10, 'hud-heart');
  const barBack = scene.add.rectangle(16, 7, BAR_W, BAR_H, 0x3b2a22).setOrigin(0);
  const loss = scene.add.rectangle(16, 7, BAR_W, BAR_H, 0xffe5af).setOrigin(0);
  const rim = scene.add.graphics().setDepth(38).setScrollFactor(0);
  for (let i = 0; i < 16; i++) {
    rim
      .lineStyle(2, 0xff223d, 0.52 * (1 - i / 16) ** 2)
      .strokeRect(1 + i * 2, 1 + i * 2, 478 - i * 4, 268 - i * 4);
  }
  const alert = scene.add.text(PAD, 0, '', {
    ...textStyle,
    fontSize: '9px',
    fontStyle: 'bold',
    backgroundColor: '#341529',
    padding: { x: 4, y: 2 },
  });
  let previous = 1;
  let hitAt = -Infinity;
  let lostFrom = 0;
  const barFill = scene.add.rectangle(16, 7, BAR_W, BAR_H, 0xd4543c).setOrigin(0);
  const hpText = scene.add.text(84, 5, '', {
    ...textStyle,
    fontSize: '8px',
    color: '#f4f0e6',
  });
  const coin = scene.add.image(128, 5, 'hud-coin').setOrigin(0);
  const goldText = scene.add.text(140, 5, '', {
    ...textStyle,
    fontSize: '8px',
    color: '#f0d060',
  });
  const floorIcon = scene.add.image(172, 5, 'hud-floor').setOrigin(0);
  const floorText = scene.add.text(184, 5, '', {
    ...textStyle,
    fontSize: '8px',
    color: '#6aa0d8',
  });
  const modsRoot = scene.add.container(PAD, 18);
  const pistol = scene.add.text(PAD, 18, 'PISTOL', {
    ...textStyle,
    fontSize: '8px',
    color: '#ffcf62',
  });
  root.add([
    bg,
    pistol,
    heart,
    barBack,
    loss,
    barFill,
    alert,
    hpText,
    coin,
    goldText,
    floorIcon,
    floorText,
    modsRoot,
  ]);

  let lastMods = '-';
  let statsW = 220;
  let modsW = 0;
  let panelH = ROW_H + PAD * 2;

  const layoutStats = (): void => {
    const goldW = Math.max(18, goldText.width);
    floorIcon.setX(140 + goldW + 10);
    floorText.setX(floorIcon.x + 12);
    statsW = Math.max(220, floorText.x + floorText.width + PAD);
  };

  const wave = scene.add.text(252, 2, '', {
    ...textStyle, fontSize: '9px', color: '#ffcf62', backgroundColor: '#141222', padding: { x: 3, y: 1 },
  });
  const shop = scene.add.text(469, 18, '', {
    ...textStyle, fontSize: '9px',
    color: '#79efbb', backgroundColor: '#141222', padding: { x: 3, y: 1 },
  }).setOrigin(1, 0);
  root.add([wave, shop]);
  let lastFloor = -1;
  const refresh = (remaining?: number): void => {
    wave.setVisible(!!remaining);
    if (remaining) wave.setText(remaining + ' LEFT');
    const run = read();
    if (lastFloor !== run.floor) {
      lastFloor = run.floor;
      const distance = floorsUntilShop(run.floor);
      shop.setY(run.floor % 10 === 0 ? 31 : 17);
      shop.setText(distance === null ? 'NO MORE SHOPS' : 'SHOP IN ' + distance + (distance === 1 ? ' FLOOR' : ' FLOORS'));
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
    bg.setStrokeStyle(1, accent);
    alert.setVisible(low && ratio > 0);
    if (low) {
      alert.setText(critical ? '!! CRITICAL' : '! LOW HP');
      alert.setColor(critical ? '#ff8491' : '#ffc37a').setAlpha(0.8 + beat * 0.2);
    }
    barFill.width = Math.max(1, Math.round(BAR_W * ratio));
    barFill.setVisible(ratio > 0);
    barFill.setFillStyle(low ? accent : ratio > 0.55 ? 0x8fbf4a : 0xe0b040);
    hpText.setText(`${hp}/${run.maxHp}`);
    goldText.setText(run.gold < 0 ? '-' : String(run.gold));
    floorText.setText(`${run.floor}/${MAX_FLOOR}`);
    layoutStats();

    const key = run.modifiers.join(',');
    if (key !== lastMods) {
      lastMods = key;
      modsRoot.removeAll(true);
      if (run.modifiers.length > 0) {
        let x = 38;
        let y = 0;
        modsW = 0;
        run.modifiers.forEach((id) => {
          const mod = MODIFIER_BY_ID[id];
          const label = scene.add.text(x, 0, mod.name, {
            ...textStyle,
            fontSize: '8px',
            color: TIER_COLOR[mod.tier],
          });
          if (x + label.width > 214) {
            x = 0;
            y += ROW_H;
          }
          label.setPosition(x, y);
          modsRoot.add(label);
          x += label.width + 8;
          modsW = Math.max(modsW, x);
        });
        panelH = 18 + y + ROW_H + PAD;
      } else {
        modsW = 0;
        panelH = 18 + ROW_H + PAD;
      }
    }
    alert.setY(panelH + 2);
    bg.setSize(Math.max(statsW, modsW), panelH);
  };

  refresh();
  return { refresh, setVisible: visible => { root.setVisible(visible); rim.setVisible(visible); } };
}


export function createLoadoutHud(scene: Phaser.Scene) {
  const text = (y: number, color: string) => scene.add.text(5, y, '', {
    ...textStyle, fontSize: '9px', color,
    backgroundColor: '#19152b', padding: { x: 4, y: 2 },
  }).setDepth(41);
  const itemsText = text(237, '#78e4b4');
  const abilitiesText = text(252, '#e3c4ff');
  return {
    refresh({ items, equipped }: Pick<RunState, 'items' | 'equipped'>, cooldowns: readonly number[]) {
      itemsText.setText('ITEMS  x' + itemCount(items));
      const slots = equipped.map((id, i) => {
        const key = i === 0 ? 'Q' : 'E';
        if (!id) return key + '  -';
        const cooldown = cooldowns[i] ?? 0;
        return key + ' ' + abilities[id][0] + ' ' + (cooldown > 0 ? Math.ceil(cooldown / 1000) + 's' : 'OK');
      });
      abilitiesText.setText('ABILITIES   ' + slots.join('   /   '));
    },
    setVisible(visible: boolean) {
      itemsText.setVisible(visible);
      abilitiesText.setVisible(visible);
    },
  };
}

export function createBossHud(scene: Phaser.Scene, floor: number) {
  const mini = minibossAt(floor);
  const { name, hp: max, color } = mini ?? finalBoss;
  const root = scene.add.container(0, 0).setDepth(39);
  const title = scene.add.text(364, 12, '', { ...textStyle, fontSize: '9px', color }).setOrigin(0.5);
  root.add([
    scene.add.rectangle(364, 18, 224, 28, 0x171328, 0.96),
    scene.add.rectangle(364, 24, 210, 6, 0x43354c),
    title,
  ]);
  let left = 259;
  const bars = (mini ? [mini] : Object.values(minibosses).reverse()).map(part => {
    const width = 210 * part.hp / max;
    const bar = scene.add.rectangle(left, 24, width, 6, parseInt(part.color.slice(1), 16)).setOrigin(0, 0.5);
    root.add(bar);
    left += width;
    return bar;
  });
  return {
    refresh(health: number, total = max) {
      const hp = Math.max(0, Math.ceil(health));
      title.setText(`${name}   ${hp}/${total}`);
      let remaining = 210 * hp / total;
      for (const bar of bars) {
        bar.displayWidth = Phaser.Math.Clamp(remaining, 0, bar.width);
        remaining -= bar.width;
      }
    },
    destroy: () => root.destroy(),
  };
}
