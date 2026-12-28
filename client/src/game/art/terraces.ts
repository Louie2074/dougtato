import type Phaser from 'phaser';
import type { mapForFloor } from '../data/maps';

// Sky, horizon, distant ridge, shaded ground, turf, foliage, rim light, flowers.
const colors = [
  ['488aa4 b9edbf 467479 203835 305343 40834a 9ec957 ffd57a',
   '305176 91ccc1 33536a 142c33 23433f 24705d 72c979 ff9966',
   '756799 ffa876 635674 162e43 255365 9b5536 f4a03d ffe58d',
   '995678 ffc082 724762 362833 553c39 9b4932 ed8753 ffcc6c',
   '772d52 ff8642 572943 2c2131 503038 9d4435 fa6934 ffd778'],
  ['6594b1 ffe3a1 63857a 343723 505829 89a238 ead55b fffac9',
   'b46795 ffd7a6 a66377 392635 503746 ad4971 ff9385 ffe6b0',
   '7496a3 ffe09b 728869 243d42 34595b a47429 f6b736 fff191',
   'd57652 ffe893 88604a 3f3226 665031 b67a1e ffd447 fff6b1',
   'ae5b41 ffce61 754638 342438 593632 9c5a1d ffad22 fff580'],
  ['456997 dcfaff 637cad 1d3850 365673 53899e b1e8eb ffffe0',
   '294579 a1ede3 466789 172f51 255175 5398be 91fafa f4ffff',
   '8178a3 f8dafa 697ca4 233453 355278 709ad4 c8e7ff fffdff',
   '643f87 f3adce 60508e 2e3256 494671 808ad2 e8caff fff1ff',
   '203964 72d7ed 38567c 192843 253d62 356fa1 87ecff dcffff'],
  ['346867 c6d87b 557453 17382e 2b4933 46933c bbdf4d ffc975',
   '274059 8fd7aa 32605c 132e38 1b4646 3c7c51 9fd466 ff92c9',
   '41556a b1d78d 4b6957 1d3334 2b5048 56733f b2d263 fce98b',
   '398e84 e7ffa4 358069 0c3029 21533d 368e46 91d94a ff8357',
   '344934 c3d65e 4e5d3d 182b2d 2d4434 58772c b2dc38 ffe991'],
  ['372454 ee86ad 603964 211f3c 392951 693d8a d279de ffa595',
   '443381 fbc0e1 735395 222449 333d67 8862b0 d8a9ff 81fbea',
   '151a44 8561cb 423776 191e3e 2b2958 4c50b4 9899ff 73fbff',
   '342061 e17adc 69388e 24183e 41235d 913ca4 ff92fc 91ffff',
   '1d123d ab3ae3 4d246a 221333 321c50 6d32a0 ca69ff fbdcfe'],
  ['59294a ff775a 713554 292133 433046 a14254 ec765a ffdfab',
   '32244b fcd18f 66516b 271d36 473043 955037 eba53e fff1a1',
   '162658 76c8ff 41487e 181d40 283760 5266ac 75e9fa f5ffff',
   '240f46 f45091 672064 251939 3a2056 702b88 fb57ae 93f4ef',
   '191436 e2a5ff 554487 1a1931 30294f 56499d 9f86ff ffeeba'],
];

type Theme = ReturnType<typeof mapForFloor>;

export function paintTerrace(ctx: CanvasRenderingContext2D, theme: Theme, rng: Phaser.Math.RandomDataGenerator) {
  const { index: region, stage } = theme;
  const [sky, dawn, ridge, dark, turf, leaf, light, petal] =
    colors[region][stage - 1].split(' ').map(hex => '#' + hex);
  const jungle = region === 3 && stage === 4;
  const [ink, stone, bevel] = jungle ? ['#08221f', '#395c4d', '#94a864'] : ['#151627', '#514859', '#958087'];
  const roll = (n: number) => rng.between(0, n - 1);
  function box(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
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
      const a = x + roll(2 * r) - r, b = y - roll(r + 1);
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
  const water = stage === 3 || (stage === 2 && [2, 3].includes(region));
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
        const r = Math.floor(j / 4) + j % 3;
        box(x - r, 25 - h + j, 2 * r + 1, 1, dark);
        if (region === 2) box(x - r, 25 - h + j, 1, 1, light);
      }
    } else bush(x, 25, 3 + roll(3));
  }
  // Repeating stone arches and a recessed parapet.
  for (let x = 12; x <= 360; x += 48) {
    for (let j = 0; j < 10; j++) {
      const w = 5 + Math.floor((10 - j) ** 2 / 7);
      box(x - w, j, 2 * w, 1, ink);
      box(x - w + 1, j, 2 * w - 2, 1, stone);
    }
    pillar(x, 26, 25);
  }
  box(0, 25, 360, 4, ink);
  for (let x = 0; x < 360; x += 9) {
    box(x, 25, 8, 3, stone);
    box(x, 25, 8, 1, bevel);
  }

  // Broken paving, low-contrast grass tufts and a winding processional way.
  for (let i = 0; i < 480; i++) oval(roll(360), 32 + roll(171), 3 + roll(11), 1 + roll(4), '#100f2619');
  for (let y = 29; y < 203; y++) {
    const x = Math.round(180 + Math.sin((y - 29) / (12 + 3 * region)) * [0, 25, -31, 8, 16, 0][stage]);
    const r = 10 + Math.floor(y / 14) + roll(4);
    box(x - r, y, r * 2, 1, '#ffdfa012');
    if (y % 5 === 0) {
      for (let j = -1; j <= 1; j++) box(x + j * 10 - 5, y, 8 + roll(3), 4, '#f2d4b913');
    }
  }
  for (let j = 0; j < 3100; j++) {
    const x = roll(360), y = 29 + roll(174);
    box(x, y, roll(3) + 1, 1, j % 2 ? '#ffffff14' : '#100b252b');
    if (j % 16 === 0) {
      box(x, y - 1, 1, 2, dark);
      box(x + 2, y - 2, 1, 2, dark);
      box(x + 3, y - 3, 1, 1, '#ffffff3a');
    }
  }
  if (jungle) {
    // Water spills through the arcade into a stepped, moss-covered basin.
    for (const x of [131, 229]) {
      box(x - 6, 10, 13, 18, dark);
      box(x - 5, 10, 11, 20, '#2eaca1');
      for (const j of [-4, -3, 0, 4]) box(x + j, 11, 1, 21, '#98edbe');
      oval(x, 32, 16, 4, dark);
      oval(x, 31, 13, 3, '#268b7c');
      oval(x, 30, 8, 2, '#bdffda');
    }
    for (let x = 0; x < 365; x += 7) {
      const h = 6 + roll(13);
      for (let y = 0; y < h; y++) {
        const dx = x + 2 * Math.sin(y / 4);
        box(dx, y, 1, 1, dark);
        if (y % 4 === 0) box(dx - (y % 8 ? 2 : 0), y, 3, 2, leaf);
      }
      bush(x, -1, 3 + roll(4));
    }
    for (let i = 0; i < 36; i++) {
      const x = roll(340) + 10, y = roll(152) + 40;
      oval(x, y, 5, 2, '#0e3e31');
      box(x - 4, y - 1, 8, 1, '#42775c');
      box(x - 2, y - 1, 3, 1, '#55834b');
    }
  }
  if (water) {
    for (const x of [131, 229]) {
      box(x - 5, 13, 10, 20, '#5898ab');
      for (let j = 0; j < 8; j++) box(x - 5 + roll(10), 13, 1, 20, '#a1e7f888');
      oval(x, 34, 17, 4, '#256078');
      oval(x, 33, 9, 2, '#abe4e0');
    }
    for (let j = 0; j < 85; j++) box(roll(360), 30 + roll(168), 3 + roll(6), 1, '#aeecff29');
  }
  if (stage === 5) {
    for (let j = 0; j < 3; j++) {
      const r = 18 - j * 3;
      oval(180, 21, r, r, [ink, stone, dark][j]);
      box(180 - r, 21, r * 2 + 1, 9, [ink, stone, dark][j]);
    }
    for (let j = -10; j <= 10; j += 4) box(180 + j, 14, 2, 15, ink);
    for (let j = 0; j < 4; j++) box(166 - j, 28 + j * 2, 28 + j * 2, 2, j % 2 ? stone : bevel);
    for (const x of [161, 199]) {
      pillar(x, 30, 23);
      crystal(x, 21, 7);
    }
  }
  // Landmarks hug the walls. Low-contrast patterns on the floor stay walkable.
  if (region === 5 || (region === 4 && stage === 2)) {
    for (let i = 0; i < 9; i++) {
      let x = roll(360), y = i % 2 ? 197 : 30;
      for (let j = 0; j < 12; j++) {
        const dx = roll(7) - 3;
        box(x + Math.min(0, dx), y, Math.abs(dx) + 2, 2, dark);
        box(x, y, 1, 1, leaf);
        x += dx;
        y += i % 2 ? -2 : 2;
      }
    }
  }
  if (stage === 5 || (region === 0 && stage === 4)) {
    for (let y = 36; y < 198; y += 8) {
      for (let x = 14 + y % 16; x < 346; x += 16) {
        if (Math.abs(x - 180) < 24 || !roll(4)) continue;
        box(x, y, 15, 7, '#10072028');
        box(x, y, 14, 1, '#ffc37f22');
      }
    }
    for (const x of [144, 215]) {
      box(x, 30, 3, 168, dark);
      for (let y = 30; y < 198; y += 8) box(x + 1, y, 1, 5, leaf);
    }
  } else if (water) {
    for (const start of [131, 229]) {
      for (let y = 35; y < 198; y++) {
        const x = start + 15 * Math.sin((y - 35) / 16 + (start === 131 ? 0 : Math.PI));
        const w = 7 + roll(3) + Math.floor(3 * Math.cos(y / 6));
        box(x - w - 2, y, 2 * w + 4, 1, dark);
        box(x - w, y, 2 * w, 1, '#38739888');
        if (y % 3 === 1) box(x - w + roll(7), y, 4, 1, '#90dcea52');
      }
    }
  }
  for (const side of [0, 1]) {
    for (let n = 0; n < 6; n++) {
      const x = side ? 340 - roll(6) : 19 + roll(6), y = 42 + 25 * n + roll(4);
      oval(x, y, 10, 3, '#100f2655');
      if (stage === 5) {
        pillar(x, y, 15);
        box(x - 2, y - 11, 5, 7, ink);
        box(x - 1, y - 10, 3, 4, light);
        box(x, y - 10, 1, 3, petal);
      } else if (region === 0 && stage === 4) {
        box(x - 7, y - 10, 15, 11, ink);
        box(x - 6, y - 8, 13, 8, stone);
        box(x + 4, y - 17, 3, 8, ink);
        for (let i = 0; i < 8; i++) {
          box(x - i - 1, y - 16 + i, 2 * i + 3, 1, ink);
          box(x - i, y - 16 + i, 2 * i + 1, 1, i % 3 === 0 ? light : leaf);
        }
        box(x - 2, y - 6, 5, 7, ink);
        for (const dx of [-5, 4]) box(x + dx, y - 6, 2, 3, petal);
      } else if (jungle) {
        // Buttress roots and two rows of broad fern fronds.
        for (let j = 0; j < 20; j++) {
          const rootX = x + (side ? -j : j);
          box(rootX, y - 5 + Math.sqrt(j * 4), 2, 5 - Math.floor(j / 5), ink);
          box(rootX, y - 5 + Math.sqrt(j * 4), 2, 1, '#6c6339');
        }
        for (const dir of [-1, 1]) for (let k = 0; k < 3; k++) {
          for (let j = 0; j < 13; j++) {
            const xx = x + dir * j, yy = y - 6 - k * 4 - 5 * Math.sin(j / 5);
            box(xx, yy, 1, Math.min(j + 1, 13 - j, 6), k === 1 ? '#1e6839' : leaf);
            if (j % 3) box(xx, yy, 1, 1, light);
          }
        }
        for (const d of [-2, 2]) oval(x + d, y - 10, 2, 2, petal);
        box(x - 1, y - 12, 3, 3, '#ffdb66');
      } else if (water && region === 3) {
        for (let j = 0; j < 4; j++) {
          const a = x + (side ? -1 : 1) * (24 + roll(28)), b = y + roll(9);
          oval(a, b, 4, 2, dark);
          oval(a, b - 1, 4, 2, leaf);
          box(a, b - 1, 4, 1, turf);
          if (j === 1) box(a, b - 3, 2, 2, petal);
        }
      } else if (region === 2 && stage !== 2) {
        box(x - 1, y - 8, 3, 8, ink);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 7 - k; j++) {
          const w = j + 1;
          box(x - w, y - 10 - 4 * k + j, 2 * w + 1, 1, j < 2 ? light : j < 5 ? leaf : dark);
        }
      } else if ((region >= 4 && stage > 1) || region === 2) {
        for (const d of [-5, 4, 0]) crystal(x + d, y, d ? 5 + roll(6) : 15);
      } else {
        box(x - 2, y - 10, 5, 10, ink);
        box(x - 1, y - 9, 2, 9, '#784849');
        bush(x - 4, y - 9, 5);
        bush(x + 4, y - 10, 5);
        bush(x, y - 15, 6);
        if (region === 1) for (let k = 0; k < 6; k++) box(x + roll(13) - 6, y - 9 - roll(8), 2, 2, petal);
      }
    }
  }
  for (const side of [0, 359]) {
    const dir = side ? -1 : 1;
    box(side ? 351 : 0, 28, 9, 175, ink);
    for (let y = 30; y < 203; y += 6) box(side ? 352 : 1, y, 7, 5, stone);
    for (let y = 32; y < 203; y += 9) {
      const x = side + dir * (6 + roll(7));
      bush(x, y, 4 + roll(4));
      if (region === 2 || region >= 4) crystal(x, y, 7 + roll(9));
      else if (region === 1 || region === 3 || stage === 1) {
        oval(x, y - 4, 2, 2, petal);
        box(x - 1, y - 5, 2, 2, light);
      }
    }
    for (const y of [60, 115, 170]) pillar(side + dir * 6, y, 18);
  }
  for (let x = 0; x < 360; x += 8) {
    box(x, 198, 8, 5, ink);
    box(x, 198, 7, 3, stone);
    box(x, 198, 7, 1, bevel);
    if (roll(3)) bush(x, 204, 3 + roll(4));
  }
}
