import Phaser from 'phaser';
import { MAX_MODIFIERS } from '../data/floors';
import { MODIFIER_BY_ID, TIER_COLOR, type Modifier, type ModifierId } from '../data/modifiers';
import { buyModifier, getRun, healPlayer, spendGold } from '../run';

const SHOP_ACTION_COST = 15;
const HEAL_AMOUNT = 20;

export function drawShop(
  scene: Phaser.Scene,
  floor: number,
  title: string,
  offers: Modifier[],
  onChange: (bought: Modifier) => void,
  onRefresh: () => void,
  onRedraw: () => void,
): Phaser.GameObjects.Container {
  const run = getRun();
  const root = scene.add.container(0, 0).setDepth(50);
  const { width, height } = scene.scale;

  root.add(scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.72));
  root.add(
    scene.add
      .text(width / 2, 28, title, {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#f4f0e6',
      })
      .setOrigin(0.5),
  );

  const goldText = scene.add
    .text(
      width / 2,
      46,
      `HP ${Math.ceil(run.hp)}/${run.maxHp}   Gold ${run.gold}   Slots ${run.modifiers.length}/${MAX_MODIFIERS}`,
      {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f0d060',
      },
    )
    .setOrigin(0.5);
  root.add(goldText);

  offers.forEach((offer, index) => {
    const x = 70 + index * 100;
    const card = makeCard(scene, x, 120, offer, () => {
      tryBuy(scene, offer, root, onChange);
    });
    root.add(card);
  });

  const slots = run.modifiers.map((id, index) => {
    const mod = MODIFIER_BY_ID[id];
    return scene.add
      .text(16, 200 + index * 12, `${index + 1}. ${mod.name}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: TIER_COLOR[mod.tier],
      });
  });
  root.add(slots);

  root.add(
    makeActionButton(scene, width / 2 - 70, 226, `Refresh ${SHOP_ACTION_COST}g`, () => {
      if (!spendGold(SHOP_ACTION_COST)) {
        return;
      }
      onRefresh();
    }),
  );
  root.add(
    makeActionButton(scene, width / 2 + 70, 226, `Heal ${HEAL_AMOUNT} (${SHOP_ACTION_COST}g)`, () => {
      if (run.hp >= run.maxHp || !spendGold(SHOP_ACTION_COST)) {
        return;
      }
      healPlayer(HEAL_AMOUNT);
      onRedraw();
    }),
  );

  return root;
}

function makeActionButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
): Phaser.GameObjects.Text {
  const button = scene.add
    .text(x, y, label, {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#1a1210',
      backgroundColor: '#f0d060',
      padding: { x: 6, y: 3 },
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });
  button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onClick);
  return button;
}

function makeCard(
  scene: Phaser.Scene,
  x: number,
  y: number,
  offer: Modifier,
  onBuy: () => void,
): Phaser.GameObjects.Container {
  const card = scene.add.container(x, y);
  const bg = scene.add.rectangle(0, 0, 90, 88, 0x1a1210, 0.92).setStrokeStyle(1, 0xf4f0e6);
  const name = scene.add
    .text(0, -30, offer.name, {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: TIER_COLOR[offer.tier],
      align: 'center',
      wordWrap: { width: 82 },
    })
    .setOrigin(0.5);
  const desc = scene.add
    .text(0, -4, offer.desc, {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: TIER_COLOR[offer.tier],
      align: 'center',
      wordWrap: { width: 82 },
    })
    .setOrigin(0.5);
  const cost = scene.add
    .text(0, 28, `${offer.cost}g`, {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#f0d060',
    })
    .setOrigin(0.5);
  bg.setInteractive({ useHandCursor: true });
  bg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onBuy);
  card.add([bg, name, desc, cost]);
  return card;
}

function tryBuy(
  scene: Phaser.Scene,
  offer: Modifier,
  root: Phaser.GameObjects.Container,
  onChange: (bought: Modifier) => void,
): void {
  const run = getRun();
  if (run.gold < offer.cost) {
    return;
  }
  if (run.modifiers.length < MAX_MODIFIERS) {
    if (buyModifier(offer.id)) {
      onChange(offer);
    }
    return;
  }
  promptReplace(scene, offer, root, onChange);
}

function promptReplace(
  scene: Phaser.Scene,
  offer: Modifier,
  root: Phaser.GameObjects.Container,
  onChange: (bought: Modifier) => void,
): void {
  const run = getRun();
  const id = offer.id;
  const picker = scene.add.container(0, 0).setDepth(60);
  picker.add(scene.add.rectangle(scene.scale.width / 2, scene.scale.height / 2, 220, 140, 0x120e0c, 0.96).setStrokeStyle(1, 0xf4f0e6));
  picker.add(
    scene.add
      .text(scene.scale.width / 2, scene.scale.height / 2 - 54, 'Replace a modifier', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f4f0e6',
      })
      .setOrigin(0.5),
  );
  run.modifiers.forEach((owned, index) => {
    const mod = MODIFIER_BY_ID[owned];
    const row = scene.add
      .text(scene.scale.width / 2, scene.scale.height / 2 - 34 + index * 14, `${index + 1}. ${mod.name}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: TIER_COLOR[mod.tier],
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    row.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (buyModifier(id, index)) {
        picker.destroy();
        onChange(offer);
      }
    });
    picker.add(row);
  });
  root.add(picker);
}
