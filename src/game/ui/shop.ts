import Phaser from 'phaser';
import { minibossAt } from '../data/minibosses';
import { MAX_MODIFIERS } from '../data/floors';
import { MODIFIER_BY_ID, type Modifier } from '../data/modifiers';
import { buyModifier, getRun, healPlayer, spendGold } from '../run';
import { button, gold, label, muted } from './style';

const tiers = ['', '#fff0d5', '#75d5ff', '#eba1ff'];
const cost = 15;

export function drawShop(
  scene: Phaser.Scene,
  floor: number,
  offers: Modifier[],
  onChange: (bought: Modifier) => void,
  onRefresh: () => void,
  onRedraw: () => void,
  leave: () => void,
) {
  const run = getRun();
  const root = scene.add.container(0, 0).setDepth(50);
  root.add([
    scene.add.rectangle(240, 135, 480, 270, 0x151226),
    scene.add.rectangle(240, 18, 480, 36, 0x272039),
    scene.add.image(24, 24, 'stall').setScale(2),
    label(scene, 46, 18, floor ? 'Shop  /  Floor ' + floor : 'Bazaar', 14, gold)
      .setOrigin(0, 0.5)
      .setFontStyle('bold'),
    label(scene, 310, 18, 'HP ' + Math.ceil(run.hp) + '/' + run.maxHp, 10, '#ff9b93'),
    label(scene, 417, 18, run.gold + ' GOLD', 11, gold).setFontStyle('bold'),
    label(scene, 16, 52, 'MODIFIERS', 9, muted).setOrigin(0, 0.5),
    label(
      scene,
      464,
      52,
      offers.length ? 'Click a card to buy' : 'Sold out  /  Refresh for more',
      9,
      muted,
    ).setOrigin(1, 0.5),
  ]);
  function buy(offer: Modifier) {
    if (run.modifiers.length < MAX_MODIFIERS) {
      if (buyModifier(offer.id)) onChange(offer);
      return;
    }
    const picker = scene.add.container(0, 0);
    picker.add([
      scene.add.rectangle(240, 135, 480, 270, 0x090718, 0.86).setInteractive(),
      scene.add.rectangle(240, 135, 260, 206, 0x211c36).setStrokeStyle(1, 0x917099),
      label(scene, 240, 57, 'Swap for ' + offer.name + '?', 12, gold),
      label(scene, 240, 79, 'Choose a slot to replace', 9, muted),
      button(scene, 240, 209, 114, 'Cancel', () => picker.destroy()),
    ]);
    run.modifiers.forEach((id, i) =>
      picker.add(
        button(scene, 181 + (i % 2) * 118, 106 + Math.floor(i / 2) * 31, 110, MODIFIER_BY_ID[id].name, () => {
          if (buyModifier(offer.id, i)) onChange(offer);
        }),
      ),
    );
    root.add(picker);
  }

  offers.forEach((offer, i) => {
    const x = 69 + i * 114;
    const color = tiers[offer.tier];
    const bg = scene.add.rectangle(x, 111, 106, 94, 0x2a233f).setStrokeStyle(1, 0x554865);
    const affordable = run.gold >= offer.cost;
    root.add([
      bg,
      scene.add.rectangle(x, 65, 106, 2, parseInt(color.slice(1), 16)),
      label(scene, x, 78, ['', 'BASIC', 'RARE', 'EPIC'][offer.tier], 8, color),
      label(scene, x, 95, offer.name, 11).setFontStyle('bold'),
      label(scene, x, 118, offer.desc, 9, muted).setWordWrapWidth(98),
      label(scene, x, 145, offer.cost + 'g', 11, affordable ? gold : '#ff958f').setFontStyle('bold'),
    ]);
    if (affordable) {
      bg.setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => bg.setFillStyle(0x463552))
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => bg.setFillStyle(0x2a233f))
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => buy(offer));
    }
  });
  root.add(
    label(scene, 16, 175, 'EQUIPPED   ' + run.modifiers.length + '/' + MAX_MODIFIERS, 9, muted).setOrigin(
      0,
      0.5,
    ),
  );
  for (let i = 0; i < MAX_MODIFIERS; i++) {
    const x = 88 + (i % 3) * 152,
      y = 192 + Math.floor(i / 3) * 18;
    const mod = MODIFIER_BY_ID[run.modifiers[i]];
    root.add([
      scene.add.rectangle(x, y, 144, 16, 0x241e36),
      label(scene, x - 62, y, String(i + 1), 9, muted),
      label(scene, x + 4, y, mod ? mod.name : '-', 9, mod ? tiers[mod.tier] : muted),
    ]);
  }
  root.add([
    button(
      scene,
      78,
      243,
      124,
      'Refresh  15g',
      () => {
        if (spendGold(cost)) onRefresh();
      },
      false,
      run.gold >= cost,
    ),
    button(
      scene,
      218,
      243,
      136,
      run.hp >= run.maxHp ? 'Full health' : 'Heal +20  15g',
      () => {
        if (run.hp < run.maxHp && spendGold(cost)) {
          healPlayer(20);
          onRedraw();
        }
      },
      false,
      run.hp < run.maxHp && run.gold >= cost,
    ),
    button(scene, 380, 243, 168, minibossAt(floor) ? 'Fight Warden  >' : floor ? 'Climb  >' : 'Enter tower  >', leave, true),
  ]);
  return root;
}
