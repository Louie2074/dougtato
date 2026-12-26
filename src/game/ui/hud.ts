import Phaser from 'phaser';
import { MAX_FLOOR } from '../data/floors';
import { MODIFIER_BY_ID, TIER_COLOR } from '../data/modifiers';
import { getRun } from '../run';

const PANEL_X = 4;
const PANEL_Y = 4;
const BAR_W = 64;
const BAR_H = 6;
const ROW_H = 12;
const PAD = 4;

export type HudPanel = {
  refresh: () => void;
  readonly bottom: number;
};

export function createHud(scene: Phaser.Scene): HudPanel {
  const root = scene.add.container(PANEL_X, PANEL_Y).setDepth(40).setScrollFactor(0);
  const bg = scene.add
    .rectangle(0, 0, 240, ROW_H + PAD * 2, 0x1a1210, 0.92)
    .setOrigin(0)
    .setStrokeStyle(1, 0xc4a574);
  const heart = scene.add.image(PAD, 5, 'hud-heart').setOrigin(0);
  const barBack = scene.add.rectangle(16, 7, BAR_W, BAR_H, 0x3b2a22).setOrigin(0);
  const barFill = scene.add.rectangle(16, 7, BAR_W, BAR_H, 0xd4543c).setOrigin(0);
  const hpText = scene.add.text(84, 5, '', {
    fontFamily: 'monospace',
    fontSize: '8px',
    color: '#f4f0e6',
  });
  const coin = scene.add.image(128, 5, 'hud-coin').setOrigin(0);
  const goldText = scene.add.text(140, 5, '', {
    fontFamily: 'monospace',
    fontSize: '8px',
    color: '#f0d060',
  });
  const floorIcon = scene.add.image(172, 5, 'hud-floor').setOrigin(0);
  const floorText = scene.add.text(184, 5, '', {
    fontFamily: 'monospace',
    fontSize: '8px',
    color: '#6aa0d8',
  });
  const modsRoot = scene.add.container(PAD, 18);
  const pistol = scene.add.text(PAD, 18, 'PISTOL', {
    fontFamily: 'monospace',
    fontSize: '8px',
    color: '#ffcf62',
  });
  root.add([bg, pistol, heart, barBack, barFill, hpText, coin, goldText, floorIcon, floorText, modsRoot]);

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

  const refresh = (): void => {
    const run = getRun();
    const hp = Math.max(0, Math.ceil(run.hp));
    const ratio = run.maxHp > 0 ? Phaser.Math.Clamp(run.hp / run.maxHp, 0, 1) : 0;
    barFill.width = Math.max(1, Math.round(BAR_W * ratio));
    barFill.setVisible(ratio > 0);
    barFill.setFillStyle(ratio > 0.5 ? 0x8fbf4a : ratio > 0.25 ? 0xe0a040 : 0xd4543c);
    hpText.setText(`${hp}/${run.maxHp}`);
    goldText.setText(String(run.gold));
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
            fontFamily: 'monospace',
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
    bg.setSize(Math.max(statsW, modsW), panelH);
  };

  refresh();
  return {
    refresh,
    get bottom() {
      return PANEL_Y + panelH;
    },
  };
}
