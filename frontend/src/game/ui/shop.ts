import type { ShopAction } from '../data/shopActions';
import { icon } from '../art/icons';
import { preview } from '../preview';
import type { Stock, Offer } from '../data/stock';
import Phaser from 'phaser';
import { minibossAt } from '../data/minibosses';
import { MAX_MODIFIERS } from '../data/floors';
import { MODIFIER_BY_ID } from '../data/modifiers';
import { gearPanel } from './gear';
import { abilities, gearColors, itemCount } from '../data/gear';
import { refreshMaxHp, buyModifier, getRun, healPlayer, spendGold } from '../run';
import { button, gold, label, muted } from './style';

const tiers = ['', '#fff0d5', '#75d5ff', '#eba1ff', '#ffba45'];
const cost = 15;

export function drawShop(
  scene: Phaser.Scene,
  floor: number,
  stock: Stock,
  onRefresh: () => void,
  onRedraw: () => void,
  leave: () => void,
  online?: { run: ReturnType<typeof getRun>; send: (action: ShopAction) => void; },
) {
  const run = online?.run ?? getRun();
  const offers = stock.offers;
  const root = scene.add.container(0, 0).setDepth(50);
  root.add([
    scene.add.rectangle(240, 135, 480, 270, 0x151226),
    scene.add.rectangle(240, 18, 480, 36, 0x272039),
    scene.add.image(24, 24, 'stall').setScale(2),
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
  function finish(offer: Offer) {
    if (stock.reward) {
      leave();
      return;
    }
    run.locks[offers.indexOf(offer)] = null;
    stock.sold.add(offer);
    onRedraw();
  }
  function buy(offer: Offer) {
    const index = offers.indexOf(offer);
    if (stock.sold.has(offer) || run.gold < offer.cost) return;
    if (offer.kind === 'item') {
      if (online) return online.send({ type: 'buy', index });
      if (!spendGold(offer.cost)) return;
      run.items[offer.id] = (run.items[offer.id] ?? 0) + 1;
      refreshMaxHp();
      finish(offer);
      return;
    }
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
              if (online) return online.send({ type: 'buy', index, slot: i });
              if (run.abilities.includes(offer.id) || !spendGold(offer.cost)) return;
              run.abilities.push(offer.id);
              run.equipped[i] = offer.id;
              finish(offer);
            },
            true,
          ),
        );
      });
      return;
    }
    if (run.modifiers.length < MAX_MODIFIERS) {
      if (online) return online.send({ type: 'buy', index });
      if (buyModifier(offer.id, undefined, stock.reward)) finish(offer);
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
          if (online) return online.send({ type: 'buy', index, slot: i });
          if (buyModifier(offer.id, i, stock.reward)) finish(offer);
        }),
      ),
    );
    root.add(picker);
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
        ['PISTOL MOD', 'ITEM', 'ABILITY'][category],
        9,
        gearColors[category],
      ).setFontStyle('bold'),
      label(scene, x + 10, 69, ['', 'BASIC', 'RARE', 'EPIC', 'LEGENDARY'][offer.tier], 8, color),
      label(scene, x, 84, offer.name, 10).setFontStyle('bold'),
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
          if (online) return online.send({ type: 'lock', index: i });
          run.locks[i] = locked ? null : offer;
          onRedraw();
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
    label(
      scene,
      16,
      176,
      'PISTOL MODS   ' + run.modifiers.length + '/' + MAX_MODIFIERS + '   /   Click to sell',
      9,
      gold,
    ).setOrigin(0, 0.5),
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
    const x = 60 + (i % 3) * 91,
      y = 192 + Math.floor(i / 3) * 18;
    const mod = MODIFIER_BY_ID[run.modifiers[i]];
    const slot = scene.add.rectangle(x, y, 88, 16, 0x241e36);
    if (mod)
      slot.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        const dialog = scene.add.container(0, 0);
        const price = Math.floor(mod.cost / 2);
        root.add(dialog);
        dialog.add([
          scene.add.rectangle(240, 135, 480, 270, 0x090718, 0.86).setInteractive(),
          scene.add.rectangle(240, 135, 290, 102, 0x211c36).setStrokeStyle(1, 0x917099),
          label(scene, 240, 112, 'Sell ' + mod.name + ' for ' + price + 'g?', 12, gold),
          button(scene, 178, 154, 110, 'Cancel', () => dialog.destroy()),
          button(
            scene,
            302,
            154,
            110,
            'Sell',
            () => {
              if (online) return online.send({ type: 'sell', index: i });
              run.modifiers.splice(i, 1);
              run.gold += price;
              onRedraw();
            },
            true,
          ),
        ]);
      });
    root.add([slot, label(scene, x, y, mod ? mod.name : '-', 8, mod ? tiers[mod.tier] : muted)]);
  }
  root.add([
    button(
      scene,
      78,
      243,
      124,
      'Reroll ' + stock.refreshCost + 'g',
      () => {
        if (online) return online.send({ type: 'reroll' });
        if (spendGold(stock.refreshCost)) onRefresh();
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
        if (online) return online.send({ type: 'heal' });
        if (run.hp < run.maxHp && spendGold(cost)) {
          healPlayer(20);
          onRedraw();
        }
      },
      false,
      run.hp < run.maxHp && run.gold >= cost,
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
