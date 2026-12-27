import { touchControls } from '../preferences';
import { applyShopAction, type ShopAction } from '../data/shopActions';
import { icon } from '../art/icons';
import { preview } from '../preview';
import type { Stock, Offer } from '../data/stock';
import Phaser from 'phaser';
import { minibossAt } from '../data/minibosses';
import { MAX_MODIFIERS } from '../data/floors';
import { MODIFIER_BY_ID } from '../data/modifiers';
import { gearPanel } from './gear';
import { abilities, gearColors, itemCount } from '../data/gear';
import { refreshMaxHp, getRun } from '../run';
import { button, gold, label, muted } from './style';

const tiers = ['', '#fff0d5', '#75d5ff', '#eba1ff', '#ffba45'];

export function drawShop(
  scene: Phaser.Scene,
  floor: number,
  stock: Stock,
  onRefresh: (stock: Stock) => void,
  onRedraw: () => void,
  leave: () => void,
  menu: () => void,
  online?: { run: ReturnType<typeof getRun>; send: (action: ShopAction) => void; },
) {
  const run = online?.run ?? getRun();
  const offers = stock.offers;
  const root = scene.add.container(0, 0).setDepth(50);
  root.add([
    scene.add.rectangle(240, 135, 480, 270, 0x151226),
    scene.add.rectangle(240, 18, 480, 36, 0x272039),
    touchControls() ? button(scene, 23, 17, 34, 'II', menu) : scene.add.image(24, 24, 'stall').setScale(2),
    label(
      scene,
      46,
      18,
      stock.reward ? 'Boss reward  /  F' + floor : floor ? 'Shop  /  Floor ' + floor : 'Bazaar',
      14,
      gold,
    )
      .setOrigin(0, 0.5)
      .setFontStyle('bold'),
    label(scene, 310, 18, 'HP ' + Math.ceil(run.hp) + '/' + run.maxHp, 10, '#ff9b93'),
    label(scene, 417, 18, run.gold + ' GOLD', 11, gold).setFontStyle('bold'),
  ]);
  function act(action: ShopAction) {
    if (online) {
      online.send(action);
      return;
    }
    const updated = applyShopAction(run, stock, action);
    if (!updated) return;
    if (stock.reward && action.type === 'buy') leave();
    else if (action.type === 'reroll') onRefresh(updated);
    else onRedraw();
  }
  function buy(offer: Offer) {
    const index = offers.indexOf(offer);
    if (stock.sold.has(offer) || run.gold < offer.cost) return;
    if (offer.kind === 'item') return act({ type: 'buy', index });
    if (offer.kind === 'ability') {
      const dialog = scene.add.container(0, 0);
      root.add(dialog);
      dialog.add([
        scene.add.rectangle(240, 135, 480, 270, 0x090718, 0.86).setInteractive(),
        scene.add.rectangle(240, 135, 348, 154, 0x211c36).setStrokeStyle(1, 0x917099),
        label(scene, 240, 80, offer.name + '   /   ' + offer.cost + 'g', 13, gearColors[2]),
        label(scene, 240, 102, 'Choose a slot. Replaced abilities stay unlocked.', 10, muted),
        button(scene, 240, 187, 110, 'Cancel', () => dialog.destroy()),
      ]);
      run.equipped.forEach((id, i) => {
        dialog.add(
          button(
            scene,
            160 + 160 * i,
            141,
            150,
            (i ? 'E' : 'Q') + '  /  ' + (id ? abilities[id][0] : 'Empty'),
            () => {
              act({ type: 'buy', index, slot: i });
            },
            true,
          ),
        );
      });
      return;
    }
    if (run.modifiers.length < MAX_MODIFIERS) return act({ type: 'buy', index });
    wheel(0, index);
  }

  function wheel(selected = 0, purchase?: number) {
    const panel = scene.add.container(0, 0);
    root.add(panel);
    const points = [[240, 50], [398, 84], [398, 161], [240, 195], [82, 161], [82, 84]];
    const incoming = purchase === undefined ? null : offers[purchase];
    const draw = (slot: number) => {
      panel.removeAll(true);
      const current = MODIFIER_BY_ID[run.modifiers[slot]];
      const lines = scene.add.graphics();
      panel.add([
        scene.add.rectangle(240, 135, 480, 270, 0x121021).setInteractive(),
        scene.add.rectangle(240, 14, 480, 28, 0x28233e),
        label(scene, 240, 14, incoming ? 'Swap in ' + incoming.name + '  /  ' + incoming.cost + 'g'
          : 'RIFLE   /   ' + run.modifiers.length + ' OF 6 ATTACHMENTS', 12, gold).setFontStyle('bold'),
        lines,
        scene.add.image(233, 120, 'gun').setScale(6),
      ]);
      lines.lineStyle(1, 0x48405d).beginPath().moveTo(240, 50);
      for (const [x, y] of points) lines.lineTo(x, y);
      lines.closePath().strokePath();
      points.forEach(([x, y], i) => {
        const mod = MODIFIER_BY_ID[run.modifiers[i]];
        const color = mod ? tiers[mod.tier] : muted;
        const tint = parseInt(color.slice(1), 16);
        const [ax, ay] = [[230, 102], [276, 113], [296, 125], [242, 139], [209, 133], [184, 117]][i];
        if (mod) {
          lines.lineStyle(1, tint, i === slot ? 1 : 0.42).lineBetween(x, y, ax, ay);
          panel.add(scene.add.rectangle(ax, ay, 12, 6, tint).setStrokeStyle(1, 0x151226));
        }
        const box = scene.add.rectangle(x, y, 138, 34, i === slot ? 0x443559 : 0x242037)
          .setStrokeStyle(i === slot ? 2 : 1, i === slot ? 0xffcf62 : mod ? tint : 0x534968)
          .setInteractive({ useHandCursor: true }).on('pointerup', () => draw(i));
        panel.add([box, label(scene, x + 11, y, mod?.name ?? 'Empty slot ' + (i + 1), 10, color)]);
        if (mod) panel.add(icon(scene, mod.id, x - 54, y, color));
        else panel.add(label(scene, x - 54, y, '+', 14, muted));
      });
      panel.add([
        label(scene, 240, 226, current?.desc ?? 'Buy a rifle mod in the shop to fill this slot.', 10, muted),
        button(scene, 126, 249, 144, incoming ? 'Cancel' : '< Shop', () => panel.destroy()),
      ]);
      if (current) panel.add(button(scene, 340, 249, 192,
        incoming ? 'Replace ' + current.name : 'Sell for ' + Math.floor(current.cost / 2) + 'g',
        () => act(purchase === undefined ? { type: 'sell', index: slot } : { type: 'buy', index: purchase, slot }), true));
    };
    draw(selected);
  }

  offers.forEach((offer, i) => {
    if (!offer) return;
    const x = stock.reward ? 100 + i * 140 : 69 + i * 114;
    const color = tiers[offer.tier];

    const sold = stock.sold.has(offer);
    const category = offer.kind === 'mod' ? 0 : offer.kind === 'item' ? 1 : 2;
    const bg = scene.add.rectangle(x, 102, 106, 116, 0x2a233f).setStrokeStyle(1, 0x554865);
    const affordable = run.gold >= offer.cost;
    const detail =
      offer.kind === 'ability'
        ? offer.seconds + 's cooldown'
        : offer.kind === 'item'
          ? preview(offer.id, run)
          : '';
    root.add([
      bg,
      scene.add.rectangle(x, 45, 106, 2, parseInt(color.slice(1), 16)),
      icon(scene, offer.id, x - 38, 62, gearColors[category]),
      label(
        scene,
        x + 10,
        56,
        ['RIFLE MOD', 'ITEM', 'ABILITY'][category],
        9,
        gearColors[category],
      ).setFontStyle('bold'),
      label(scene, x + 10, 69, ['', 'BASIC', 'RARE', 'EPIC', 'LEGENDARY'][offer.tier], 8, color),
      label(scene, x, 84, offer.name, offer.name.length > 15 ? 9 : 10).setFontStyle('bold'),
      label(scene, x, 107, offer.desc, 9, muted).setWordWrapWidth(98),
      label(scene, x, 130, detail, detail.length > 20 ? 7 : 8, muted),
      label(
        scene,
        x - (sold || stock.reward ? 0 : 23),
        147,
        sold ? 'SOLD' : stock.reward ? 'FREE' : offer.cost + 'g',
        11,
        sold ? muted : affordable ? gold : '#ff958f',
      ).setFontStyle('bold'),
    ]);
    if (sold) {
      bg.setFillStyle(0x19162a);
      return;
    }
    if (!stock.reward) {
      const locked = !!run.locks[i];
      const lock = scene.add
        .rectangle(x + 25, 147, 46, 18, locked ? 0xffcf62 : 0x403759)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          act({ type: 'lock', index: i });
        });
      root.add([lock, label(scene, x + 25, 147, locked ? 'UNLOCK' : 'LOCK', 9, locked ? '#20152d' : muted)]);
      if (locked) bg.setStrokeStyle(2, 0xffcf62);
    }
    if (affordable) {
      bg.setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => bg.setFillStyle(0x463552))
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => bg.setFillStyle(0x2a233f))
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => buy(offer));
    }
  });

  if (stock.reward) {
    root.add([
      label(scene, 240, 191, 'Choose one free upgrade', 14, gold),
      label(scene, 240, 217, 'Your locked shop cards are safe.', 10, muted),
    ]);
    return root;
  }
  root.add([
    button(scene, 150, 180, 268, 'Inspect rifle   /   ' + run.modifiers.length + ' of 6 >', () => wheel(), false, true, gold),
    scene.add.image(40, 180, 'gun').setScale(1.5),
    button(
      scene,
      378,
      181,
      170,
      'View items  x' + itemCount(run.items),
      () => gearPanel(scene, root, run, 'items', false, onRedraw, refreshMaxHp),
      false,
      itemCount(run.items) > 0,
      gearColors[1],
    ),
    button(
      scene,
      378,
      209,
      170,
      'Equip abilities  ' + run.abilities.length,
      () => gearPanel(scene, root, run, 'abilities', false, onRedraw, refreshMaxHp, online?.send),
      false,
      run.abilities.length > 0,
      gearColors[2],
    ),
  ]);
  for (let i = 0; i < MAX_MODIFIERS; i++) {
    const x = 37 + i * 45,
      y = 208;
    const mod = MODIFIER_BY_ID[run.modifiers[i]];
    const slot = scene.add.rectangle(x, y, 42, 22, 0x241e36);
    slot.setInteractive({ useHandCursor: true }).on('pointerup', () => wheel(i));
    root.add([slot, mod ? icon(scene, mod.id, x, y, tiers[mod.tier]) : label(scene, x, y, '+', 10, muted)]);
  }
  root.add([
    button(
      scene,
      78,
      243,
      124,
      'Reroll ' + stock.refreshCost + 'g',
      () => {
        act({ type: 'reroll' });
      },
      false,
      run.gold >= stock.refreshCost && !run.locks.every(Boolean),
    ),
    button(
      scene,
      218,
      243,
      136,
      run.hp >= run.maxHp ? 'Full health' : 'Heal +20  15g',
      () => {
        act({ type: 'heal' });
      },
      false,
      run.hp < run.maxHp && run.gold >= 15,
    ),
    button(
      scene,
      380,
      243,
      168,
      minibossAt(floor) ? 'Fight Warden  >' : floor ? 'Climb  >' : 'Enter tower  >',
      leave,
      true,
    ),
  ]);
  return root;
}
