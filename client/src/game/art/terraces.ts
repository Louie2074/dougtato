import { paintLands } from './newLands';
import type Phaser from 'phaser';
import type { mapForFloor } from '../data/maps';

// Sky, horizon, distant ridge, shaded ground, turf, foliage, rim light, flowers.
const colors = [
  [
    '488aa4 b9edbf 467479 203835 305343 40834a 9ec957 ffd57a',
    '305176 91ccc1 33536a 142c33 23433f 24705d 72c979 ff9966',
    '756799 ffa876 635674 162e43 255365 9b5536 f4a03d ffe58d',
    '995678 ffc082 724762 362833 553c39 9b4932 ed8753 ffcc6c',
    '772d52 ff8642 572943 2c2131 503038 9d4435 fa6934 ffd778',
  ],
  [
    '6594b1 ffe3a1 63857a 343723 505829 89a238 ead55b fffac9',
    'b46795 ffd7a6 a66377 392635 503746 ad4971 ff9385 ffe6b0',
    '7496a3 ffe09b 728869 243d42 34595b a47429 f6b736 fff191',
    'd57652 ffe893 88604a 3f3226 665031 b67a1e ffd447 fff6b1',
    'ae5b41 ffce61 754638 342438 593632 9c5a1d ffad22 fff580',
  ],
  [
    '456997 dcfaff 637cad 1d3850 365673 53899e b1e8eb ffffe0',
    '294579 a1ede3 466789 172f51 255175 5398be 91fafa f4ffff',
    '8178a3 f8dafa 697ca4 233453 355278 709ad4 c8e7ff fffdff',
    '643f87 f3adce 60508e 2e3256 494671 808ad2 e8caff fff1ff',
    '203964 72d7ed 38567c 192843 253d62 356fa1 87ecff dcffff',
  ],
  [
    '346867 c6d87b 557453 17382e 2b4933 46933c bbdf4d ffc975',
    '274059 8fd7aa 32605c 132e38 1b4646 3c7c51 9fd466 ff92c9',
    '41556a b1d78d 4b6957 1d3334 2b5048 56733f b2d263 fce98b',
    '398e84 e7ffa4 358069 0c3029 21533d 368e46 91d94a ff8357',
    '344934 c3d65e 4e5d3d 182b2d 2d4434 58772c b2dc38 ffe991',
  ],
  [
    '372454 ee86ad 603964 211f3c 392951 693d8a d279de ffa595',
    '443381 fbc0e1 735395 222449 333d67 8862b0 d8a9ff 81fbea',
    '151a44 8561cb 423776 191e3e 2b2958 4c50b4 9899ff 73fbff',
    '342061 e17adc 69388e 24183e 41235d 913ca4 ff92fc 91ffff',
    '1d123d ab3ae3 4d246a 221333 321c50 6d32a0 ca69ff fbdcfe',
  ],
  [
    '59294a ff775a 713554 292133 433046 a14254 ec765a ffdfab',
    '32244b fcd18f 66516b 271d36 473043 955037 eba53e fff1a1',
    '162658 76c8ff 41487e 181d40 283760 5266ac 75e9fa f5ffff',
    '240f46 f45091 672064 251939 3a2056 702b88 fb57ae 93f4ef',
    '191436 e2a5ff 554487 1a1931 30294f 56499d 9f86ff ffeeba',
  ],
];

type Theme = ReturnType<typeof mapForFloor>;

export function paintTerrace(ctx: CanvasRenderingContext2D, theme: Theme, rng: Phaser.Math.RandomDataGenerator) {
  if (theme.index >= 6) return paintLands(ctx,theme,rng);
  const { index: region, stage } = theme;
  const [sky, dawn, ridge, dark, turf, leaf, light, petal] = colors[region][stage - 1]
    .split(' ')
    .map((hex) => '#' + hex);
  const jungle = region === 3 && stage === 4;
  const [ink, stone, bevel] = jungle ? ['#08221f', '#395c4d', '#94a864'] : ['#151627', '#514859', '#958087'];
  const roll = (n: number) => rng.between(0, n - 1);
  function box(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function oval(x: number, y: number, w: number, h: number, c: string) {
    for (let j = -h; j <= h; j++) {
      const a = Math.round(w * Math.sqrt(1 - (j / (h + 0.4)) ** 2));
      box(x - a, y + j, 2 * a + 1, 1, c);
    }
  }
  function bush(x: number, y: number, r: number) {
    oval(x, y + 1, r + 1, r, ink);
    oval(x, y, r, r, dark);
    for (let i = 0; i < 12; i++) {
      const a = x + roll(2 * r) - r,
        b = y - roll(r + 1);
      box(a, b, 3, 2, leaf);
      if (i % 2) box(a, b - 1, 2, 1, light);
    }
  }
  function crystal(x: number, y: number, h: number) {
    for (let i = 0; i < h; i++) {
      const w = Math.min(3, i + 1, h - i);
      box(x - w, y - i, w, 1, leaf);
      box(x, y - i, w, 1, light);
    }
    box(x, y - h + 1, 1, 3, petal);
  }
  function pillar(x: number, y: number, height: number) {
    box(x - 4, y - height, 9, height, ink);
    for (let j = 0; j < height; j += 5) {
      box(x - 3, y - j - 5, 7, 4, stone);
      box(x - 3, y - j - 5, 1, 4, bevel);
      box(x + 2, y - j - 5, 2, 4, '#312c42');
    }
    for (const b of [y - height, y - 2]) {
      box(x - 6, b, 13, 4, ink);
      box(x - 5, b, 11, 2, stone);
      box(x - 5, b, 11, 1, bevel);
    }
    for (let j = 0; j < 4; j++) box(x + roll(7) - 3, y - height + 1, 1, roll(7) + 1, leaf);
  }

  // A view through the upper arcade, with tiered mountain silhouettes.
  box(0, 0, 360, 203, turf);
  box(0, 0, 360, 28, sky);
  for (let y = 0; y < 26; y++) {
    ctx.globalAlpha = Math.floor(y / 3) / 8;
    box(0, y, 360, 1, dawn);
  }
  ctx.globalAlpha = 1;
  oval(209, 11, 7, 7, dawn);
  oval(209, 11, 5, 5, '#fff5cb');
  if (region >= 4) oval(211, 9, 5, 5, sky);
  for (let j = 0; j < 40; j++) box(roll(360), roll(15), region < 4 ? roll(14) + 3 : 1, 1, '#fff4da75');
  for (let layer = 0; layer < 2; layer++) {
    for (let x = 0; x < 360; x++) {
      const y = Math.floor(15 + layer * 5 + 4 * Math.sin(x / 13 + stage + layer) + 2 * Math.sin(x / 4)) + roll(2);
      box(x, y, 1, 27 - y, layer ? dark : ridge);
      if (region === 2 && !layer) box(x, y, 1, roll(3) + 1, '#dbfbff');
    }
  }
  const ruins = region === 5 || (region === 4 && stage === 2);
  for (let x = 6; x < 360; x += 16 + roll(8)) {
    const h = 6 + roll(9);
    if ((stage >= 4 && region === 0) || stage === 5) {
      box(x, 24 - h, 8, h, dark);
      box(x - 1, 23 - h, 10, 2, ink);
      if (region === 0) box(x + 3, 17 - h, 3, 7, dark);
      for (let j = 0; j < 3; j++) box(x + 2 + roll(5), 26 - h + roll(6), 1, 2, petal);
    } else if (ruins) {
      const y = roll(9) + 6;
      for (let i = 0; i < 6; i++) box(x + i, y + i, 13 - i * 2, 1, dark);
      box(x, y, 13, 1, light);
      box(x + 7, y - 4, 2, 4, ridge);
    } else if (region === 2 || stage === 2) {
      for (let j = 0; j < h; j++) {
        const r = Math.floor(j / 4) + (j % 3);
        box(x - r, 25 - h + j, 2 * r + 1, 1, dark);
        if (region === 2) box(x - r, 25 - h + j, 1, 1, light);
      }
    } else bush(x, 25, 3 + roll(3));
  }
  // Low contrast in the arena, full colour at the rim. All ground is traversable.
  const id = region * 10 + stage;
  const sin = Math.sin,
    cos = Math.cos;
  const point = (x: number, y: number, c: string) => box(x, y, 1, 1, c);
  function line(x: number, y: number, u: number, v: number, c: string, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))));
    for (let i = 0; i <= n; i++) box(x + ((u - x) * i) / n, y + ((v - y) * i) / n, w, w, c);
  }
  function ring(x: number, y: number, w: number, h: number, c: string) {
    for (let a = 0; a < 6.29; a += 0.8 / Math.max(w, h)) point(x + w * cos(a), y + h * sin(a), c);
  }
  function flower(x: number, y: number, c: string) {
    box(x - 2, y, 5, 1, c);
    box(x - 1, y - 1, 3, 3, c);
    point(x, y, '#ffce60');
  }
  function pine(x: number, y: number, h: number) {
    box(x - 1, y - h, 3, h, ink);
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < h / 2 - k; i++) {
        const w = Math.floor(i * 0.8),
          top = y - h / 2 - (k * h) / 4 + i;
        box(x - w, top, w * 2 + 1, 1, i < 3 ? light : i < h / 3 ? leaf : dark);
        box(x - w, top, 1, 1, region === 2 ? '#e1f5ff' : bevel);
      }
  }
  function pool(x: number, y: number, w: number, h: number, c: string) {
    oval(x, y + 2, w + 2, h + 1, dark);
    oval(x, y, w, h, c);
    for (let i = 0; i < w; i++) {
      const a = roll(630) / 100,
        r = roll(95) / 100;
      box(x + cos(a) * w * r, y + sin(a) * h * r, roll(6) + 1, 1, '#c9fcff30');
    }
  }
  function honeycomb(x: number, y: number, r: number, c: string) {
    for (let j = -r; j <= r; j++) {
      const span = r - Math.floor(Math.abs(j) * 0.5);
      box(x - span, y + j, span * 2 + 1, 1, Math.abs(j) === r ? edgeGold : c);
      point(x - span, y + j, edgeGold);
      point(x + span, y + j, edgeGold);
    }
  }
  const edgeGold = '#bc802f';
  for (let i = 0; i < 220; i++) oval(roll(360), 30 + roll(172), 4 + roll(17), 1 + roll(6), '#090b221d');
  // A natural skyline on open floors, with architecture reserved for settlements.
  for (let x = 0; x < 360; x += 5) {
    const y = 26 + roll(3);
    box(x, y, 5, 4, dark);
    box(x, y, 5, 1, region === 2 ? light : leaf);
  }
  switch (id) {
    case 1: // Stepping stones between concentric beds of wildflowers.
      for (const [x, y, r] of [
        [82, 83, 55],
        [252, 141, 81],
        [301, 53, 32],
        [38, 180, 50],
      ]) {
        oval(x, y, r, Math.floor(r * 0.58), '#50844c44');
        for (let a = 0; a < 6.3; a += 0.09) {
          const u = x + cos(a) * r,
            v = y + sin(a) * r * 0.58;
          if (roll(3)) oval(u, v, 3, 2, '#597461');
          else flower(u, v, roll(2) ? petal : '#f6b095');
        }
      }
      break;
    case 2: // Giant cut trunks and root fans.
      for (const [x, y] of [
        [0, 74],
        [357, 143],
        [91, 201],
        [233, 28],
      ]) {
        for (let i = 0; i < 12; i++) {
          const a = i * 0.53;
          for (let j = 0; j < 80; j++) {
            const u = x + j * cos(a) + 5 * sin(j / 8),
              v = y + j * sin(a);
            if (v < 29) continue;
            box(u, v, 8 - j / 11, 3, dark);
            point(u, v, '#94654b');
          }
        }
        for (let j = 38; j > 0; j -= 4) oval(x, y, j, Math.ceil(j * 0.55), j % 8 === 2 ? '#654744' : '#503739');
      }
      break;
    case 3: // Sunken courtyards with a broken causeway crossing the shallows.
      box(0, 30, 360, 173, '#24536a');
      for (let i = 0; i < 580; i++) box(roll(360), 31 + roll(168), roll(9) + 2, 1, '#81cad82b');
      for (let y = 35; y < 201; y += 11)
        for (let x = 12; x < 351; x += 17) {
          if (Math.abs(y - 140 + x * 0.2) > 18 && Math.abs(x - 85) > 22 && roll(9)) continue;
          if (roll(8)) {
            box(x, y, 16, 10, dark);
            box(x, y, 15, 8, '#476071');
            box(x, y, 15, 1, '#70888b');
          }
        }
      for (const x of [68, 115, 235, 282]) pillar(x, 38, 18 + roll(13));
      break;
    case 4: // Copper tram junction.
      for (let y = 32; y < 203; y += 8) for (let x = -8 + (y % 16); x < 360; x += 16) box(x, y, 15, 7, '#8d604438');
      for (const a of [-0.26, 0.26])
        for (let x = 0; x < 360; x += 6) {
          const y = 117 + a * (x - 180);
          box(x, y - 8, 3, 17, dark);
          for (const d of [-5, 5]) line(x, y + d, x + 6, y + d + 6 * a, '#ab7852');
        }
      break;
    case 11: // Wind-shaped strips of daisies.
      for (let i = 0; i < 740; i++) {
        const x = roll(360),
          y = 56 + roll(4) * 39 + 14 * sin(x / 36) + roll(12);
        if (i % 8) box(x, y, 2, 2, roll(2) ? '#898e47' : '#717543');
        else flower(x, y, '#fff3c2');
      }
      break;
    case 12: // Petal labyrinth and rose trellises.
      for (let r = 22; r < 165; r += 21)
        for (let a = 0; a < 6.3; a += 0.03) {
          if (sin(a * 4 + r) < -0.57) continue;
          const x = 180 + r * cos(a),
            y = 117 + 0.54 * r * sin(a);
          box(x, y, 4, 3, '#743953');
          if (!roll(9)) flower(x, y, '#de7491');
        }
      for (const x of [26, 90, 270, 334]) {
        for (const d of [-14, 14]) box(x + d, 7, 3, 27, ink);
        for (let j = -16; j <= 16; j += 4) {
          bush(x + j, 5 + (j * j) / 38, 5);
          flower(x + j, 5 + (j * j) / 38, petal);
        }
      }
      break;
    case 13: // Single amber spill, flowing east through honeycomb shelves.
      for (let x = 79; x < 360; x++) {
        const y = 38 + 78 * (1 - Math.exp(-(x - 79) / 44)) + 30 * sin((x - 79) / 34) + 2 * sin(x / 7);
        box(x, y - 13 + roll(3), 1, 29, '#79442a');
        box(x, y - 9, 1, 19, '#ab662a');
        if (!roll(5)) oval(x, y + (roll(2) ? 1 : -1) * (12 + roll(5)), 2 + roll(3), 1 + roll(2), '#98602c');
        if (x % 4 === 0) box(x, y + roll(15) - 8, 4, 1, '#e6b13d');
      }
      for (const x of [30, 295])
        for (let j = 0; j < 9; j++)
          honeycomb(x + (j % 3) * 14, 48 + Math.floor(j / 3) * 16 + (j % 2) * 8, 8, '#81532b');
      break;
    case 14: // Irrigated orchard terraces.
      for (let j = 0; j < 5; j++) {
        const y = 42 + j * 36;
        box(0, y, 360, 6, dark);
        box(0, y, 360, 1, '#997938');
        for (let x = 28 + (j % 2) * 38; x < 354; x += 76) {
          oval(x, y + 14, 23, 8, '#87773555');
          for (let i = 0; i < 8; i++) oval(x + roll(35) - 18, y + roll(9) + 9, 2, 1, '#b77834');
        }
      }
      break;
    case 21: // Snowdrifts and animal tracks.
      for (let i = 0; i < 38; i++) {
        const x = roll(360),
          y = 38 + roll(165);
        oval(x, y, 27, 6, '#294966');
        oval(x, y - 2, 27, 5, '#537795');
      }
      for (let i = 0; i < 48; i++) {
        const x = 28 + i * 6,
          y = 119 + 52 * sin(i / 9) + (i % 2) * 6;
        oval(x, y, 2, 1, dark);
        point(x + 2, y - 2, dark);
        point(x + 3, y, dark);
      }
      break;
    case 22: // Frozen lake with branching stress fractures.
      for (let j = 0; j < 7; j++) {
        const x = roll(360),
          y = 42 + roll(150);
        for (let i = 0; i < 6; i++) {
          const a = roll(630) / 100,
            u = x + 32 * cos(a),
            v = Math.max(30, y + 22 * sin(a));
          line(x, y, u, v, '#5598ac');
          line(u, v, u + 18 * cos(a + 0.5), Math.max(30, v + 12 * sin(a + 0.5)), dark);
        }
      }
      for (let i = 0; i < 45; i++) box(roll(360), 33 + roll(166), roll(28) + 4, 1, '#84d6ec38');
      break;
    case 23: // A frozen cascade above a fan of ice shards.
      for (let x = 98; x < 266; x += 3) {
        const h = roll(40) + 9;
        box(x, 11, 3, h, '#5691b0');
        box(x, 11, 1, h, '#a9deed');
        box(x, 11, 3, 2, '#ecf9ff');
      }
      for (let i = 0; i < 130; i++) {
        const x = roll(360),
          y = 41 + roll(156);
        line(x, y, x + (x - 180) * 0.15, y + 14, '#93caff36', 2);
      }
      break;
    case 24: // Peaks cast long violet shadows over a high pass.
      for (let x = 0; x < 360; x++) {
        const h = 12 + Math.abs(((x + 17) % 78) - 39) * (1.1 + 0.38 * sin(x / 26)) + 3 * sin(x / 4) + roll(4);
        box(x, 29, 1, h, '#302846');
        box(x, 29 + h, 1, 4, '#85739a');
        const z = 185 - h * 0.72 + 11 * sin(x / 23);
        box(x, z, 1, 204 - z, '#49355c');
        box(x, z, 1, 3, '#b1a5b9');
        for (let j = 0; j < 4; j++) {
          const a = roll(Math.floor(h * 0.56));
          box(x, 29 + h - a, 1, 2, '#554375');
          box(x, z + a, 1, 2, '#674f81');
        }
        if (!(x % 9)) line(x, 29 + h, x - 9, 40 + h, '#66577f');
      }
      break;
    case 31:
      for (let i = 0; i < 58; i++) {
        const x = roll(360),
          y = 38 + roll(155);
        oval(x, y + 2, 11, 3, dark);
        for (let j = -3; j <= 3; j++) {
          const u = x + j * 4,
            v = y - 7 + Math.abs(j) * 2 - roll(4);
          line(x, y, u, v, '#3d723f', 2);
          line(x, y, u, v, leaf);
          point(u, v, light);
        }
      }
      break;
    case 32: // Lotus ponds.
      for (const [x, y, w] of [
        [70, 60, 68],
        [151, 132, 65],
        [295, 78, 77],
        [314, 169, 44],
        [39, 172, 54],
      ]) {
        pool(x, y, w, 30, '#225367');
        for (let i = 0; i < 15; i++) {
          const u = x + roll(w) - w / 2,
            v = y + roll(38) - 19;
          oval(u, v, 6, 3, '#388166');
          box(u, v, 6, 1, '#214b58');
          if (i % 5 === 0) flower(u, v, petal);
        }
      }
      break;
    case 33: // Two elevated horizontal channels with broken arches.
      for (const y of [57, 165]) {
        box(0, y, 360, 20, dark);
        box(0, y + 3, 360, 14, '#217174');
        for (let x = 12; x < 360; x += 47) {
          pillar(x, y + 7, 22);
          for (let i = 0; i < 42; i++) box(x + i, y + 1 - 13 * sin((i / 42) * Math.PI), 2, 4, stone);
          box(x, y + 19, 40, 1, bevel);
        }
      }
      break;
    case 34:
      for (let i = 0; i < 50; i++) {
        const x = roll(360),
          y = 42 + roll(144);
        oval(x, y, 12, 4, '#0e3e31');
        oval(x, y - 1, 10, 3, '#356345');
      }
      for (let x = 0; x < 360; x += 4) {
        for (let j = 0, len = roll(13) + 9; j < len; j++) {
          point(x + 2 * sin(j / 3), j, dark);
          if (j % 4 === 0) box(x, j, 3, 2, leaf);
        }
        bush(x, 1, 5);
      }
      break;
    case 41: // Moonlit glades.
      for (let i = 0; i < 29; i++) {
        const x = roll(360),
          y = 50 + roll(130);
        for (let j = 0; j < 10; j++) oval(x + j * 2, y + j, 13, 4, '#17162e35');
        ring(x, y, 13, 5, '#9565a3');
        for (let j = 0; j < 5; j++) point(x + roll(20) - 10, y + roll(8) - 4, petal);
      }
      break;
    case 42: // Islands suspended over deep clouds.
      box(0, 29, 360, 174, dark);
      for (let i = 0; i < 88; i++) oval(roll(360), 42 + roll(148), 19, 6, '#59509d66');
      for (const [x, y, r] of [
        [67, 66, 58],
        [175, 132, 85],
        [264, 75, 53],
        [326, 165, 42],
        [32, 165, 46],
      ]) {
        for (let j = -r; j <= r; j += 4) {
          const depth = Math.sqrt(1 - (j / r) ** 2);
          const h = Math.round(depth * (r * 0.78 + roll(23)));
          box(x + j, y, 4, h, ink);
          box(x + j, y, 1, h - 2, '#403352');
          if (roll(5) === 0) box(x + j, y + h, 1, roll(13), leaf);
        }
        oval(x, y, r, Math.floor(r * 0.44), leaf);
        oval(x, y, r - 3, Math.floor(r * 0.44) - 2, turf);
        for (let j = 0; j < r; j++) {
          const a = roll(630) / 100,
            u = x + cos(a) * (r - 4),
            v = y + sin(a) * (r * 0.44 - 2);
          oval(u, v, 3, 2, roll(2) ? '#57417a' : '#4a4685');
          if (!roll(10)) crystal(u, v, roll(9) + 4);
        }
        ring(x, y, Math.floor(r * 0.6), Math.floor(r * 0.24), '#64578d');
      }
      break;
    case 43: // Meteor shower reflected in a star field.
      for (let i = 0; i < 600; i++) point(roll(360), 29 + roll(173), i % 8 ? leaf : light);
      for (let i = 0; i < 18; i++) {
        const x = roll(360),
          y = 66 + roll(134);
        for (let j = 0; j < 28; j++) box(x + j * 2, y - j, 3, 1, j < 10 ? '#6758ac' : '#413971');
        crystal(x, y, 4);
      }
      break;
    case 44:
      for (const [x, y, r] of [
        [91, 91, 55],
        [246, 149, 38],
        [311, 63, 23],
      ]) {
        oval(x, y, r, r, dark);
        oval(x + 9, y - 3, r - 2, r - 2, turf);
        for (let j = 0; j < 18; j++) crystal(x + roll(r) - r, y + roll(r) - r / 2, roll(7) + 2);
      }
      break;
    case 51: // Ash craters under charred boughs.
      for (let i = 0; i < 33; i++) {
        const x = roll(360),
          y = 50 + roll(135),
          r = roll(17) + 4;
        oval(x, y, r, Math.ceil(r / 2), '#72414a');
        oval(x, y - 2, r - 2, Math.ceil(r / 2), dark);
        for (let j = 0; j < 5; j++) box(x + roll(r) - r / 2, y + roll(4), 2, 1, '#bf6348');
      }
      break;
    case 52:
      for (let x = 0; x < 360; x += 23)
        for (let y = 48; y < 193; y += 27) {
          if (roll(3)) honeycomb(x, y + (x % 2) * 13, 13, roll(4) ? '#654034' : dark);
        }
      break;
    case 53: // Fractured mirrored ice.
      for (let j = 0; j < 16; j++) {
        const x = roll(360),
          y = 30 + roll(54);
        for (let i = 0; i < 36; i++) {
          const w = 36 - i;
          box(x - w, y + i, w * 2, 1, '#394883');
          box(x - w, 220 - y - i, w * 2, 1, dark);
          point(x - w, y + i, light);
          point(x + w, 220 - y - i, leaf);
        }
      }
      break;
    case 54:
      for (let y = 29; y < 200; y++) {
        const x = 180 + 50 * sin(y / 28);
        box(0, y, x, 1, '#26335c');
        box(x - 3, y, 7, 1, ink);
        box(x, y, 1, 1, petal);
        for (let i = 0; i < 6; i++) point(roll(360), y, roll(2) ? leaf : light);
      }
      break;
  }
  // Six distinct thresholds into the dungeons.
  if (stage === 5) {
    for (let i = 0; i < 5; i++) {
      const y = 28 + i * 4;
      box(145 - i * 5, y, 70 + i * 10, 4, ink);
      box(145 - i * 5, y, 70 + i * 10, 2, bevel);
    }
    switch (region) {
      case 0:
        box(145, 1, 70, 28, stone);
        box(154, 5, 52, 24, ink);
        for (let x = 157; x < 205; x += 6) {
          box(x, 8, 4, 21, '#f46a2c');
          box(x, 22, 4, 7, '#ffbf53');
        }
        for (let y = 51; y < 203; y += 9)
          for (const x of [100, 240]) {
            box(x, y, 20, 8, dark);
            box(x + 1, y + 1, 18, 1, bevel);
            box(x + 5, y + 4, 10, 2, '#c5592e');
          }
        break;
      case 1:
        for (let j = 5; j > 0; j--) honeycomb(180, 22, j * 5, j === 1 ? petal : j % 2 ? dark : leaf);
        for (let i = 0; i < 8; i++)
          for (const d of [-1, 1]) honeycomb(180 + d * (32 + 18 * i), 60 + i * 16, 10, '#734622');
        break;
      case 2:
        for (let i = -5; i <= 5; i++) crystal(180 + i * 8, 31, 33 - Math.abs(i) * 3);
        for (let i = 0; i < 9; i++)
          for (const d of [-1, 1]) line(180, 51 + i * 18, 180 + d * 150, 119 + i * 18, '#6798c160', 3);
        break;
      case 3:
        for (let i = 0; i < 12; i++) {
          const x = 132 + 8 * i;
          bush(x, 8 + Math.abs(i - 6) * 2, 10);
          for (let j = 0; j < 22; j++) box(x + 3 * sin(j / 4), 5 + j, 2, 1, dark);
        }
        for (let i = 0; i < 12; i++) pool(roll(360), 53 + roll(130), 17, 7, '#3a6035');
        for (const d of [-1, 1])
          for (let j = 0; j < 143; j++) {
            const x = 180 + d * (36 + j * 0.62 + 12 * sin(j / 14));
            box(x, 48 + j, 6, 2, dark);
            box(x + 2, 48 + j, 3, 1, '#486832');
            if (j % 13 === 0) line(x, 48 + j, x - d * 16, 59 + j, '#547039', 2);
          }
        break;
      case 4:
        for (let i = 24; i > 0; i--) oval(180, 22, i, i, i > 21 ? light : i > 16 ? leaf : ink);
        for (let i = 0; i < 9; i++) ring(180, 114, 25 + i * 20, 10 + i * 8, '#8c4cb4');
        break;
      case 5:
        for (let i = 0; i < 5; i++) {
          const c = ['#ed7244', '#ffd455', '#83e5ff', '#9ce579', '#de88ff'][i];
          crystal(144 + i * 18, 28, 21);
          box(143 + i * 18, 12, 3, 16, c);
          ctx.globalAlpha = 0.23;
          line(145 + i * 18, 49, 30 + i * 74, 198, c, 4);
          ctx.globalAlpha = 1;
        }
        break;
    }
  }
  for (const x of theme.waterfalls) {
    const syrup = region === 1;
    const w = syrup ? 12 : 8;
    box(x - w, 12, 2 * w, 22, dark);
    for (let j = 1 - w; j < w; j++)
      box(x + j, 13, 1, 23, roll(4) ? (syrup ? '#e7932d' : '#39a492') : syrup ? '#ffe597' : '#92eacb');
    oval(x, 35, w + 7, 4, syrup ? '#b66523' : '#217466');
    oval(x, 34, w + 2, 2, syrup ? '#ffdd75' : '#adffdf');
  }
  for (let i = 0; i < 1700; i++) {
    const x = roll(360),
      y = 30 + roll(171);
    box(x, y, roll(3) + 1, 1, i % 2 ? '#fff6de19' : '#0a0c2533');
  }
  // Each biome owns the frame of the playfield.
  for (const side of [0, 1]) {
    const dir = side ? -1 : 1;
    for (let y = 32; y < 211; y += 13) {
      const x = side ? 351 : 8;
      const h = 12 + roll(13);
      if (id === 4) {
        box(x - 8, y - 11, 17, 14, stone);
        box(x - 5, y - 8, 4, 4, petal);
        box(x + 2, y - 8, 4, 4, petal);
        for (let j = 0; j < 9; j++) box(x - j, y - 19 + j, j * 2 + 1, 1, j % 3 ? leaf : light);
      } else if (id === 2 || id === 21) pine(x + dir * roll(10), y + 8, h);
      else if (id === 51) {
        line(x, y, x, y - h, ink, 3);
        line(x, y - 5, x + dir * 9, y - 14, ink, 2);
        box(x + dir * 9, y - 14, 2, 2, petal);
      } else if ([24, 43, 54].includes(id)) {
        if (roll(2)) crystal(x + dir * roll(8), y, h);
      } else if (id === 42 || id === 53 || id === 55) {
        if (y % 2 === 0) pillar(x + dir * 3, y + 6, h);
      } else if (region === 2 || (region === 4 && id !== 41)) {
        for (let j = -1; j <= 1; j++) crystal(x + j * 6, y + 4, j ? roll(9) + 4 : h);
      } else if (id === 15 || id === 52) {
        honeycomb(x, y, 7, roll(3) ? leaf : petal);
      } else if (id === 3 || id === 5 || id === 33) {
        if (y % 2 === 0) pillar(x, y + 6, h);
      } else {
        bush(x, y, 9 + roll(5));
        if (region === 1 || jungle)
          for (let j = 0; j < 4; j++) flower(x + roll(16) - 8, y - roll(9), id === 14 ? '#ff7543' : petal);
        if (jungle) for (let j = 0; j < 24; j++) box(x + dir * j, y - 6 * sin(j / 6), 2, 3, leaf);
      }
    }
  }
  for (let x = 0; x < 360; x += 8) {
    const h = roll(4) + 3;
    box(x, 203 - h, 8, h, ink);
    box(x, 203 - h, 7, 2, region >= 4 ? leaf : bevel);
    if ((region === 1 || region === 3 || id <= 2) && roll(3)) bush(x, 204, 4 + roll(4));
  }
}
