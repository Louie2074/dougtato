import { hostileRounds } from './hostileRounds';
import { allies } from './companions';
import { silhouettes, projectiles } from './weapons';
import { weaponIds, weapons } from '../data/weapons';
import { foodPalette, foodSprites } from './food';
import { colorIcons } from './icons';
import { itemPalette } from './itemIcons';
import { keepsakes } from './keepsakes';
import { rounds } from './rounds';
import {paths,evolutions} from '../evolutions';
import { portraits, heroPalette, walkingFrame } from './heroes';
import { guardians } from '../data/minibosses';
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

// One texture upload for the entire catalog. A transparent gutter prevents
// neighboring pixels bleeding into scaled or rotated cards.
function paintGear(scene: Phaser.Scene) {
  const icons = Object.entries(colorIcons);
  const texture = scene.textures.createCanvas('gear-icons', 32 * 16, Math.ceil(icons.length / 32) * 16);
  if (!texture) return;
  const ctx = texture.context;
  const palette: Palette = itemPalette;
  icons.forEach(([id, rows], i) => {
    const x = i % 32 * 16 + 1, y = Math.floor(i / 32) * 16 + 1;
    rows.forEach((row, v) => {
      for (let u = 0; u < row.length; u++) {
        if (row[u] === '.') continue;
        ctx.fillStyle = palette[row[u]];
        ctx.fillRect(x + u, y + v, 1, 1);
      }
    });
    texture.add(id, 0, x, y, 14, 14);
  });
  texture.refresh();
}

export function createPixelTextures(scene: Phaser.Scene): void {
  paintExplosionSheet(scene);
  paintGear(scene);
  foodSprites.forEach((rows, i) => paint(scene, 'food-' + i, rows, foodPalette));
  for (const [key, rows] of Object.entries(keepsakes)) paint(scene, key, rows);
  paint(scene, 'dummy', [
    '.....kkkkk.....',
    '...kkRRRRRkk...',
    '..kRRwwwwwRRk..',
    '.kRRwwRRRwwRRk.',
    '.kRwwRRRRRwwRk.',
    'kRRwRRwwwRRwRRk',
    'kRRwRRwywRRwRRk',
    'kRRwRRwwwRRwRRk',
    '.krwwRRRRRwwrk.',
    '.krrwwRRRwwrrk.',
    '..krrwwwwwrrk..',
    '...kkrrrrrkk...',
    '.....ktnnk.....',
    '.....ktnnk.....',
    '...kkttnnnkk...',
    '..kttnnnnnddk..',
  ]);
  paint(scene, 'missile', ['.kk......', '.Rkkkkkk.', 'oywwwwRRk', '.Rkkkkkk.', '.kk......']);
  paint(scene, 'plasma', [
    '.......ppp........',
    '....ppPwwwPp......',
    '..pPPp.....PPp....',
    '....pPccccccPPPp..',
    'PccccwwwwwwwwwccPp',
    '....pPccccccPPPp..',
    '..pPPp.....PPp....',
    '....ppPwwwPp......',
    '.......ppp........',
  ], { ...PAL, p: '#8e43fa', P: '#ea94ff', c: '#72faff', w: '#ffffff' });
  paint(scene, 'pocket', ['..kkk..','.kwwUuk','kUuuuuk','kuuuukk','kkuukkk','.kkUkk.','..kkk..']);
  paint(scene, 'dart', ['....U..','UwwwwwU','....U..']);
  paint(scene, 'sidecar', ['.oyo.', 'oywwy', '.oyo.']);
  paint(scene, 'scatter', ['.o.', 'oyo', '.o.']);
  paint(scene, 'spore', ['..kkk..', '.kyyyk.', 'kywwwyk', 'kywGwyk', 'kywwwyk', '.kyyyk.', '..kkk..']);
  paint(scene, 'pod', [
    '.....kk.....', '..k.klyk.k..', '..kklllykk..', '.kclwwwllck.',
    '.klwyrryylk.', 'kclwyrorylck', 'ksclwyyylcsk', 'kcsccyllcsck',
    '.klscsccslk.', '..kccsscck..', '.kskksskksk.', 'kk..kkkk..kk',
  ], { ...PAL, c: '#96db3a', s: '#246241', l: '#d2ff60' });
  for (const boss of Object.values(guardians)) {
    paint(scene, boss.key, boss.art.map(row => row + [...row].reverse().join("")), {
      k: "#150f26", w: "#fff9e6", c: boss.color, s: boss.shade, l: boss.light,
    });
  }
  // Cursed Chest silhouettes: swept ears, floating iris and hooked blades.
  const curse = { k:'#140d27', d:'#472258', p:'#aa53e2', r:'#ff477c', w:'#fff8ec', a:'#72ffed', g:'#ffbf40' };
  paint(scene, 'riftHound', [
    'k..........k','krk......krk','kprkkkkkkrpk','.kppddddppk.',
    '.kddpddpddk.','kdrwwddwwrdk','kddrrkkrrddk','.kddkrrkddk.',
    '..kwwddwwk..','.kpkwwwwkpk.','krkk.kk.kkrk','kk........kk',
  ], curse);
  paint(scene, 'hexEye', [
    '.....kk.....','..k.kggk.k..','.kpk.kk.kpk.','kpdkkkkkkdpk',
    'kdkpaaaapkdk','.kawwkwwwak.','kpaawkwwaapk','.kpaakkaapk.',
    '..kkppppkk..','.kpdkggkdpk.','..kk.kk.kk..','....kppk....',
  ], curse);
  paint(scene, 'graveHook', [
    '....kkkk....','...kgppgk...','..kppddppk..','.kkdwwwwdkk.',
    'kakdwkkwdkak','kwkdwrrwdkwk','kw.kdwwdk.wk','kak.kppk.kak',
    'kwakdggdkawk','.kwkppppkwk.','..kdkddkdk..','.kk..kk..kk.',
  ], curse);
  paint(scene, 'golden-doug', portraits.Doug.slice(0,9), {
    ...heroPalette, u:'#8f4312', s:'#db8117', l:'#ffcb32', y:'#fff797', a:'#ffffff',
  });
  paint(scene, 'ghost-doug', portraits.Doug.slice(0,9), {
    ...heroPalette, k:'#342869', u:'#4753aa', s:'#62a5da', l:'#a4efff', y:'#ffffff',
    m:'#3569c4', r:'#42dbef', o:'#68ebe7', a:'#fffafa',
  });
  const eyes: Record<string, number> = {
    Scout: 6, Tank: 6, Gambler: 8, Medic: 6, Summoner: 6, Alchemist: 5, Frostborn: 6, Monk: 6,
    Golem: 5, 'Cursed Knight': 6, Chronomancer: 6, Scavenger: 5, Pacifist: 8,
  };
  for (const [name, rows] of Object.entries(portraits)) {
    const idle = (art: readonly string[], blink: boolean) => art.map((row,y) => {
      if (blink && y === (eyes[name] ?? 7)) {
        return row.slice(0,5) + row.slice(5,11).replace(/[awyrk]/g,'u') + row.slice(11);
      }
      // Shift only the loose hem. Boots and collision position stay fixed.
      if (y >= 10 && y <= 12 && row.slice(0,5).includes('m')) return row.slice(1,5) + 'k' + row.slice(5);
      return row;
    });
    paths[name as keyof typeof paths].forEach((path,i)=>{
      const color=evolutions[path][0];
      const palette={...heroPalette,X:color,Z:'#fffddd',s:color,c:color,o:color};
      const art=rows.map((row,y)=>{
        const pixels=row.split('');
        const marks=i?[[1,2,13,14],[2,3,12,13],[3,12]]:[[4,7,10],[4,5,7,9,10],[4,5,6,7,8,9,10]];
        for(const x of marks[y]??[])pixels[x]=y===0?'Z':'X';
        if(y===9 || y===10)for(const x of [2,3,12,13])pixels[x]=y===9?'Z':'X';
        return pixels.join('');
      });
      paint(scene,path,art,palette);
      paint(scene,path+'-idle',idle(art,false),palette);
      paint(scene,path+'-blink',idle(art,true),palette);
      paint(scene,path+'-left',walkingFrame(art,false),palette);
      paint(scene,path+'-right',walkingFrame(art,true),palette);
    });
    paint(scene, name, rows, heroPalette);
    paint(scene, name+'-idle',idle(rows,false),heroPalette);
    paint(scene, name+'-blink',idle(rows,true),heroPalette);
    paint(scene, name + '-head', rows.slice(0, 9), heroPalette);
    paint(scene, name + '-left', walkingFrame(rows, false), heroPalette);
    paint(scene, name + '-right', walkingFrame(rows, true), heroPalette);
  }
  for (const [kind, rows] of Object.entries(allies)) paint(scene, 'ally-' + kind, rows);
  for (const id of weaponIds) {
    if (id === 'rifle') continue;
    const palette = { ...PAL, A: '#' + weapons[id].color.toString(16) };
    const sprite = silhouettes[id];
    const width = Math.max(...sprite.map(row => row.length));
    paint(scene, 'weapon-' + id, sprite.map(row => row.padEnd(width)), palette);
    const shot = projectiles[id];
    if (shot) paint(scene, 'shot-' + id, shot.map(row => row.padEnd(Math.max(...shot.map(s => s.length)))), palette);
  }
  paint(scene, 'gun', [
    '.........kkkkk..........',
    '.........ByyUB....k.....',
    '..kk...kkkuuukkkkkUkk...',
    '..UukkkUwwUUUUUUUUUuk.kk',
    '..uuuuuuyyyuukukukuUUUUU',
    '..ukkkuuukkkkkkkkkkkk.kk',
    '..k..kuuk..kUyk.........',
    '.....kuk....kUuk........',
    '............kkk.........',
  ]);

  paint(scene, 'bullet', [
    '..yy..',
    '.ywwy.',
    '.ywwy.',
    '..yy..',
  ]);

  for (const [color, shade, rows] of rounds) {
    paint(scene, 'round-' + color, rows, { ...PAL, a: '#' + color.toString(16), d: shade, w: '#ffffff' });
  }
  paint(scene, 'flash', [
    '...o.......',
    '...yy..y...',
    '.oywwyy....',
    'ywwwwwwyyyo',
    '.oywwyy....',
    '...yy..y...',
    '...o.......',
  ]);
  paint(scene, 'fleck', ['ww', 'ww'], { w: '#ffffff' });
  for (const [key,[color,rows]] of Object.entries(hostileRounds))
    paint(scene,'danger-'+key,[...rows],{ k:'#240e24', c:'#'+color.toString(16), w:'#fffbe7', r:'#ff382d' });
  paint(scene, 'ebullet', [
    '..kkkkk..',
    '.krrrrrk.',
    'krryyyrrk',
    'krywwwyrk',
    'krywwwyrk',
    'krywwwyrk',
    'krryyyrrk',
    '.krrrrrk.',
    '..kkkkk..',
  ], { k: '#300c2a', r: '#ff1749', y: '#ff9c5c', w: '#ffffff' });

  paint(scene, 'stairs', [
    '.......ww.......',
    '......wssw......',
    '.....wssssw.....',
    '....wwwsswww....',
    '.......ss.......',
    '....kkkkkkkk....',
    '....kwwwwwwk....',
    '...kkttttttkk...',
    '...kssssssssk...',
    '..kkttttttttkk..',
    '..kwwwwwwwwwwk..',
    '.kkttttttttttkk.',
    '.kssssssssssssk.',
    'kkttttttttttttkk',
    'kwwwwwwwwwwwwwwk',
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

  paint(scene, 'stinger', ['.kkkkkk....', 'kyyyyyykk..', 'kowwwwwyykk',
    'kowwwwwyykk', 'kyyyyyykk..', '.kkkkkk....'], heroPalette);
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
