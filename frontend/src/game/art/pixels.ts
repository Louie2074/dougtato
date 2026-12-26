import { minibosses } from '../data/minibosses';
import Phaser from 'phaser';

type Palette = Record<string, string>;

const PAL: Palette = {
  k: '#1a1210',
  d: '#3b2a22',
  n: '#6b4a32',
  t: '#c4a574',
  s: '#e8d2a8',
  w: '#f4f0e6',
  g: '#7d8a4a',
  G: '#4f6b32',
  m: '#8fbf4a',
  r: '#a33b32',
  R: '#d4543c',
  o: '#e0a040',
  y: '#f0d060',
  b: '#3d6ea8',
  B: '#6aa0d8',
  p: '#7a4ea0',
  P: '#b07ad4',
  c: '#4aa8a0',
  u: '#5a5a62',
  U: '#8a8a94',
  e: '#2c241c',
  f: '#d8c8a0',
  h: '#c07050',
  i: '#88c070',
  z: '#a8b878',
  Z: '#3d3428',
  a: '#c8b090',
  q: '#4a3028',
};

function paint(
  scene: Phaser.Scene,
  key: string,
  rows: string[],
  palette: Palette = PAL,
): void {
  const height = rows.length;
  const width = rows[0].length;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) {
    return;
  }
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = palette[rows[y][x]];
      if (!color) {
        continue;
      }
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}

function paintExplosionSheet(scene: Phaser.Scene): void {
  const frames = [
    [
      '................',
      '................',
      '................',
      '......yyyy......',
      '.....ywwwwy.....',
      '.....ywwwwy.....',
      '......yyyy......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    [
      '................',
      '.......yy.......',
      '.....yyyyyy.....',
      '....yyooooyy....',
      '...yyoowwooyy...',
      '...yoowwwwooy...',
      '...yyoowwooyy...',
      '....yyooooyy....',
      '.....yyyyyy.....',
      '.......yy.......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    [
      '.......yy.......',
      '.....yyRRyy.....',
      '...yyRoooooRyy..',
      '..yRoowwwwwooRy.',
      '.yRoowwwwwwwwooR',
      '.yRoowwwwwwwwooR',
      '..yRoowwwwwooRy.',
      '...yyRoooooRyy..',
      '.....yyRRyy.....',
      '.......yy.......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    [
      '................',
      '......u..u......',
      '....uU....Uu....',
      '...u........u...',
      '..u..........u..',
      '..U..........U..',
      '...u........u...',
      '....uU....Uu....',
      '......u..u......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  ];

  const texture = scene.textures.createCanvas('boom', 64, 16);
  if (!texture) {
    return;
  }
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, 64, 16);
  frames.forEach((rows, frame) => {
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        const color = PAL[rows[y][x]];
        if (!color) {
          continue;
        }
        ctx.fillStyle = color;
        ctx.fillRect(frame * 16 + x, y, 1, 1);
      }
    }
    texture.add(frame, 0, frame * 16, 0, 16, 16);
  });
  texture.refresh();
}

export function createPixelTextures(scene: Phaser.Scene): void {
  for (const boss of Object.values(minibosses)) {
    paint(scene, boss.key, boss.art.map(row => row + [...row].reverse().join("")), {
      k: "#150f26", w: "#fff9e6", c: boss.color, s: boss.shade, l: boss.light,
    });
  }
  paint(scene, 'player', [
    '................',
    '......tttt......',
    '.....tttttt.....',
    '.....tkttkt.....',
    '.....tttttt.....',
    '......tttt......',
    '.....nnnnnn.....',
    '....n.nnnn.n....',
    '....n..uu..n....',
    '.......uu.......',
    '......d..d......',
    '......d..d......',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'gun', [
    '........',
    '..uuuuu.',
    '.uUUUUuk',
    '..uuuuu.',
    '........',
    '........',
    '........',
    '........',
  ]);

  paint(scene, 'bullet', [
    '..yy..',
    '.ywwy.',
    '.ywwy.',
    '..yy..',
  ]);

  paint(scene, 'ebullet', [
    '..rr..',
    '.rRRr.',
    '.rRRr.',
    '..rr..',
  ]);

  paint(scene, 'stairs', [
    '................',
    '..........ffff..',
    '........ffffff..',
    '......ffffffff..',
    '....ffffffffff..',
    '..ffffffffffff..',
    'ffffffffffffffff',
    'kkkkkkkkkkkkkkkk',
    '................',
    '..........ffff..',
    '........ffffff..',
    '......ffffffff..',
    '....ffffffffff..',
    '..ffffffffffff..',
    'ffffffffffffffff',
    'kkkkkkkkkkkkkkkk',
  ]);

  paint(scene, 'stall', [
    'rrrrrrrrrrrrrrrr',
    'rwwwwwwwwwwwwwwr',
    'rrrrrrrrrrrrrrrr',
    '..n..........n..',
    '..n..........n..',
    '..n...yyyy...n..',
    '..n...yyyy...n..',
    '..n..........n..',
    '..nnnnnnnnnnnn..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'tower', [
    '......uuuu......',
    '.....uUUUUu.....',
    '.....uUkkUu.....',
    '.....uUUUUu.....',
    '....uuUUUUuu....',
    '....uUUkkUUu....',
    '....uUUUUUUu....',
    '...uuUUUUUUuu...',
    '...uUUkkkkUUu...',
    '...uUUUUUUUUu...',
    '..uuUUUUUUUUuu..',
    '..uUUUkkkkUUUu..',
    '..uUUUUUUUUUUu..',
    '.uuUUUUUUUUUUuu.',
    '.uUUUUUUUUUUUUu.',
    'uuuuuuuuuuuuuuuu',
  ]);

  paint(scene, 'shambler', [
    '................',
    '.....kkkkkk.....',
    '....kzzzzzzk....',
    '....kzZzzZzk....',
    '....kzzrrzzk....',
    '....kzzzzzzk....',
    '...kz.zzzz.zk...',
    '....k.zzzz.k....',
    '......z..z......',
    '.....kz..zk.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'runner', [
    '................',
    '.......zzz......',
    '......zZkZz.....',
    '......zzzzz.....',
    '.......zz.......',
    '.....zzzzzz.....',
    '....z.zzzz......',
    '......zzzz.z....',
    '.....z....z.....',
    '....z......z....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'brute', [
    '................',
    '.....ZZZZZZ.....',
    '....ZzzzzzzZ....',
    '....ZkzzzzkZ....',
    '....ZzzrrzzZ....',
    '...ZZzzzzzzZZ...',
    '...Zz.zzzz.zZ...',
    '...Zz.zzzz.zZ...',
    '....Z.zzzz.Z....',
    '......zz.zz.....',
    '.....zz...zz....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'spitter', [
    '................',
    '......cccc......',
    '.....cBccBc.....',
    '.....cccccc.....',
    '......cwwc......',
    '.....cccccc.....',
    '....c.cccc.c....',
    '......cccc......',
    '......c..c......',
    '.....cc..cc.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'bomber', [
    '................',
    '.......yy.......',
    '......oooo......',
    '.....oRooRo.....',
    '.....oooooo.....',
    '......oooo......',
    '.....oooooo.....',
    '....o.oooo.o....',
    '......o..o......',
    '.....oo..oo.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'nest', [
    '................',
    '......pppp......',
    '.....pPppPp.....',
    '.....pppppp.....',
    '......pwwp......',
    '....pppppppp....',
    '...p.pppppp.p...',
    '...p.p.pp.p.p...',
    '......p..p......',
    '.....pp..pp.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'plated', [
    '................',
    '.....UUUUUU.....',
    '....UuuuuuuU....',
    '....UkzuuzkU....',
    '....UuzzuuuU....',
    '...UUuuuuuuUU...',
    '...Uu.uuuu.uU...',
    '....U.uuuu.U....',
    '......u..u......',
    '.....uu..uu.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'splitter', [
    '................',
    '.....hh..hh.....',
    '....hRhhhhRh....',
    '....hhkhhkhh....',
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '...h.hhhhhh.h...',
    '......hhhh......',
    '.....h....h.....',
    '....hh....hh....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'charger', [
    '................',
    '......RRRR......',
    '.....RrrrrR.....',
    '.....RkrkrR.....',
    '.....RrrrrR.....',
    '....RRrrrrRR....',
    '...R..rrrr..R...',
    '......rrrr......',
    '.....r....r.....',
    '....rr....rr....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'mender', [
    '................',
    '......iiii......',
    '.....iwiiwi.....',
    '.....iiiiii.....',
    '......iwwi......',
    '.....iiiiii.....',
    '....i.iiii.i....',
    '......iiii......',
    '......i..i......',
    '.....ii..ii.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'bulwark', [
    '................',
    '....UUUUUUUU....',
    '...UuuuuuuuuU...',
    '...UkzuuuuzkU...',
    '...UuuurruuuU...',
    '..UUUuuuuuuUUU..',
    '..Uu.uuuuuu.uU..',
    '...U.uuuuuu.U...',
    '.....uu..uu.....',
    '....uu....uu....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'blinker', [
    '................',
    '......BBBB......',
    '.....BbbbbB.....',
    '.....BkbkbB.....',
    '.....BbbbbB.....',
    '......bbbb......',
    '.....b.bb.b.....',
    '......bbbb......',
    '......b..b......',
    '.....bb..bb.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'swarmling', [
    '................',
    '................',
    '.......zz.......',
    '......zZZz......',
    '......zzzz......',
    '.....z.zz.z.....',
    '.......zz.......',
    '......z..z......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'bloater', [
    '................',
    '.....GGGGGG.....',
    '....GggggggG....',
    '....GgkggkgG....',
    '....GggmmggG....',
    '...GGggggggGG...',
    '...Gg.gggg.gG...',
    '....GggggggG....',
    '.....g....g.....',
    '....gg....gg....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'warlord', [
    '................',
    '.....qqqqqq.....',
    '....qzzzzzzq....',
    '....qkzrrzkq....',
    '....qzzzzzzq....',
    '...qqzzzzzzqq...',
    '...qz.zzzz.zq...',
    '...q..zzzz..q...',
    '......zz.zz.....',
    '.....zz...zz....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  paint(scene, 'stinger', ['.ok.....', 'kyyyyyyk', '.ok.....']);
  // Warden armor, royal crest, horned mask, honeycomb wings and a void core.
  const crown = [
    '...........g...g',
    '......k....gg.gg',
    '.....kwk...glglg',
    '.....kwwk..kgggg',
    '.yy...kwrkkksskk',
    'ywwyy.krRRRrrrrR',
    'ywywwykRrrRrrrrR',
    '.yywykkRrkkkkkkk',
    '...yykkrrkwgggkk',
    '.yykbbkkRkklggkk',
    'ywkblbbkkskwwkwk',
    'yyklbbbskskkkkkk',
    '..kbbskkbbsppppp',
    '.kssskkrkbpppkkk',
    '.kbbbkrrkppkkppp',
    '.kbwbkrRkpkkpwwp',
    '.kbbskrrkpkkpwwp',
    '..kskksskppkkppp',
    '.kwRwk.kbbpppkkk',
    'kwRRRwkksbbppppp',
    'kwRRRwk.kssbbbbb',
    'kwRRRwk.kggksssk',
    '.kwRwk.ksggskppk',
    '..kwk.kssgsk.kpk',
    '...k..kppsk..kp.',
    '.....kpkkp..kp..',
    '.....p..p...p...',
    '.......p........',
  ];
  paint(scene, 'boss', crown.map(row => row + [...row].reverse().join('')), {
    k: '#150f26', w: '#fff9e6', g: '#91ec50', l: '#cfffff', s: '#36325a',
    b: '#49caff', p: '#ce76ff', r: '#922936', R: '#ff5349', y: '#ffb324',
  });

  paint(scene, 'hud-heart', [
    '.kk..kk.',
    'kRRkkRRk',
    'kRRRRRRk',
    'kRRRRRRk',
    '.kRRRRk.',
    '..kRRk..',
    '...kk...',
    '........',
  ]);

  paint(scene, 'hud-coin', [
    '..kkkk..',
    '.kyyyyk.',
    'kyoyyoyk',
    'kyyyyyyk',
    'kyoyyoyk',
    '.kyyyyk.',
    '..kkkk..',
    '........',
  ]);

  paint(scene, 'hud-floor', [
    'kkkkkkkk',
    'kBBkkBBk',
    'kBBkkBBk',
    'kkkkkkkk',
    'kBBkkBBk',
    'kBBkkBBk',
    'kkkkkkkk',
    '........',
  ]);
}
