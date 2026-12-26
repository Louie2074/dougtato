import Phaser from 'phaser';
import type { Offer } from '../data/stock';

// Eight rows of eight pixels per upgrade, high bit on the left.
const masks: Record<Offer['id'], string> = {
  feather: '0e1f3d7b766c4080',
  glass: '7e423c181824427e',
  blood: '08181c3c7e7e3c00',
  idol: '7e5a7e243c187e00',
  tiny: '00243c18183c2400',
  vitality: '663cffdb7e3c1800',
  plating: '7e81a58181422418',
  boots: '606060707e7e0000',
  newboots: 'e0a0e0f0fe827e00',
  ultraboots: 'a0e0a0ebf6fe827e',
  gloves: '2a7f7f7fbf7e3c00',
  spring: '7e0c307e0c307e00',
  powder: '183c187e5a427e00',
  clover: '6666ff3c66661810',
  fang: '7e7e3e3c1c180800',
  medal: '426624183c7e3c18',
  reserve: '183c7efff77e3c18',
  rounds: '081c3e3e3e003e00',
  trigger: '7e42524a463c0000',
  bandage: '03072e5c3a74e0c0',
  charm: '3c7effdbffffa500',
  clock: '7e423c18183c667e',
  core: '3c4299a5a599423c',
  battery: '183c243c183c243c',
  range: '0003077efee0c000',
  blink: '0048241209244800',
  shield: '7effe7dbff7e3c18',
  heal: '181818ffff181818',
  pulse: '1842819999814218',
  frost: '995a3cff3c5a9900',
  dash: '040c2e7efc5c3800',
  guard: '245a99ff7e7e4200',
  purge: '3c428181995a3c18',
  sprint: '0024120909122400',
  renew: '183c7e1818ff1818',
  rear: '00182442ff422418',
  burst: '000e70ee00700e00',
  wide: '003c7effff7e3c00',
  bounce: '010509112141ff00',
  explode: '81422c7e3c5a8100',
  poison: '3c7e5a7e183c2400',
  pierce: '101211ff11121000',
  split: '020408f008040200',
  knockback: '01091523f1231509',
  freeze: '105438fe38541000',
  homing: '1c22418189122418',
  chain: '0e11152952948870',
  blackhole: '3c429da5b981423c',
};
export function icon(scene: Phaser.Scene, id: Offer['id'], x: number, y: number, color: string) {
  const g = scene.add.graphics({ x, y });
  const mask = masks[id];
  for (let row = 0; row < 8; row++) {
    const bits = parseInt(mask.slice(row * 2, row * 2 + 2), 16);
    for (let col = 0; col < 8; col++)
      if (bits & (128 >> col))
        g.fillStyle(row < 2 ? 0xfff3d5 : parseInt(color.slice(1), 16)).fillRect(
          col * 2 - 8,
          row * 2 - 8,
          2,
          2,
        );
  }
  return g;
}
