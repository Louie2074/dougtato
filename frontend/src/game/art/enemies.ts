import type Phaser from 'phaser';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { mapForFloor } from '../data/maps';

type District = ReturnType<typeof mapForFloor>['boss']['key'];

// Left halves of 16px sprites. Each district supplies a silhouette and each
// combat role adds equipment in the same place across all six districts.
const bodies: Record<District, string[]> = {
  butcher: [
    '........',
    '..w.....',
    '..wl....',
    '..ww.ccc',
    '...slccl',
    '...scsss',
    '...sckkk',
    '...skwwk',
    '..ccskkl',
    '..lcsscc',
    '..sc.kss',
    '..kk.clc',
    '....sscs',
    '....cc..',
    '...sss..',
  ],
  hive: [
    '........',
    '....l...',
    '.....k..',
    '.ww...cc',
    '.waawcll',
    '.aawcccl',
    '..aackkc',
    '...skwwk',
    '.wwackkc',
    '.aawsccs',
    '..as.kkk',
    '....lccc',
    '....kssk',
    '......cc',
    '.......k',
  ],
  warden: [
    '........',
    '.......w',
    '...l..lc',
    '...wc.cc',
    '...lcccs',
    '....cssl',
    '....kkkl',
    '...skwwl',
    '..lccskc',
    '.wllsscl',
    '.ccs.clw',
    '..s..scl',
    '....ccss',
    '....ss..',
    '...clc..',
  ],
  plague: [
    '........',
    '......cc',
    '....cllc',
    '...cclcc',
    '..lcaccs',
    '.ccccssc',
    '.sssssss',
    '...skllk',
    '...ckkkc',
    '....casc',
    '..c.sccs',
    '..scsscs',
    '...sc.ss',
    '..cs..s.',
    '.....cc.',
  ],
  void: [
    '........',
    '...l....',
    '...lc..l',
    '...cc.sc',
    '....ccls',
    '....scck',
    '....skka',
    '..c.kaww',
    '..lcskka',
    '...scsks',
    '.....csc',
    '...c.scs',
    '.....sc.',
    '....s..c',
    '......l.',
  ],
  boss: [
    '........',
    '...l...w',
    '...c..lc',
    '.w.clccs',
    '..ascssc',
    '...cckkc',
    '.a.skkkw',
    '..acswwa',
    '...csksc',
    '..w.clcc',
    '.ls.sawc',
    '...ccsac',
    '..ss..sc',
    '.....c.s',
    '.......l',
  ],
};

// A space preserves the body underneath. A dot cuts the silhouette.
const gear: Record<EnemyId, [number, ...string[]]> = {
  shambler: [10, '   c   k', '   sc  s', '   s    '],
  runner: [
    2,
    ' l......',
    ' cll....',
    '  scccll',
    '   ssscc',
    '    skkk',
    '    kllk',
    '        ',
    '  ..  cs',
    ' ... .cc',
    '  ..  ss',
    '   . c..',
    '   .c...',
    '  ls....',
  ],
  swarmling: [
    0,
    '........',
    '........',
    '........',
    '....l...',
    '.....c..',
    '...  ccl',
    '...  kks',
    '...  ww ',
    '...  kk ',
    '   s  cc',
    '.... kss',
    '......c.',
    '.....s..',
    '........',
    '........',
  ],
  spitter: [8, '     ssl', '    scll', '     lkk', '     lkk', '      sl'],
  brute: [
    4,
    '  lcsscc',
    '  scllll',
    '  sskskk',
    '  cc    ',
    ' lllc   ',
    ' cccs  s',
    ' sssc cc',
    ' lllc ss',
    ' sccs cc',
    ' ss. cc.',
    '    sss.',
  ],
  bomber: [
    0,
    '......lo',
    '.....ooo',
    '......ok',
    '       k',
    '       s',
    '       s',
    '        ',
    '        ',
    '      kk',
    '     soo',
    '     orl',
    '     soo',
    '      kk',
  ],
  splitter: [
    3,
    '      l.',
    '     lc.',
    '      .c',
    '      k.',
    '    kwa.',
    '      .c',
    '     s.c',
    '      s.',
    '     c .',
    '      l.',
  ],
  charger: [
    3,
    ' w      ',
    ' wl     ',
    '  lw    ',
    '  sal   ',
    '   ss   ',
    '      ww',
    '     wlc',
    '      lc',
    '       c',
  ],
  plated: [8, '  slllll', '  lcaaaa', '  lcaccc', '  scacll', '   scacc', '    ssaa', '      ss'],
  nest: [8, '   clllc', '  clkskc', '  cckskc', '  clcccl', '  cskckc', '  sscccs', ' s sss s'],
  mender: [
    1,
    '       w',
    '      ww',
    '       w',
    '        ',
    '        ',
    '        ',
    '        ',
    '      kk',
    '     kkw',
    '     kww',
    '     kkw',
    '      kk',
  ],
  blinker: [
    4,
    ' l      ',
    '  a     ',
    ' . .   a',
    'a..    w',
    ' . .   a',
    '  a     ',
    ' l      ',
    '........',
    '   c   l',
    '......s.',
    '    a...',
  ],
  bulwark: [
    7,
    ' llc    ',
    ' wllc   ',
    ' casllll',
    ' casccca',
    ' casllla',
    ' casscca',
    ' sss ss ',
    ' ss  ss ',
  ],
  bloater: [8, '  ccclll', ' clllccc', ' lcccsoo', ' ccssorr', ' sclcsoo', '  sscccs', '   ss.ss'],
  warlord: [
    1,
    '  l    w',
    '  c l  l',
    '  clcllc',
    '   sccaa',
    '        ',
    '        ',
    ' ll     ',
    ' wlc    ',
    ' assc  a',
    ' ss.c aw',
    '  s.caac',
    '   sascc',
    '   ss s ',
    '   s  s ',
  ],
};

const accents: Record<District, string> = {
  butcher: '#adadb8',
  hive: '#9ee5ff',
  warden: '#759afa',
  plague: '#ea86c7',
  void: '#72edff',
  boss: '#76eaff',
};

export function enemyTexture(scene: Phaser.Scene, floor: number, key: string) {
  if (!Object.hasOwn(ENEMIES, key)) return key;
  const boss = mapForFloor(floor).boss;
  const textureKey = boss.key + '-' + key;
  if (scene.textures.exists(textureKey)) return textureKey;

  const [start, ...equipment] = gear[key as EnemyId];
  const palette: Record<string, string> = {
    k: '#171021',
    w: '#fffcf0',
    r: '#ff3e42',
    o: '#ff942c',
    a: accents[boss.key],
    c: boss.color,
    s: 'shade' in boss ? boss.shade : '#9850e5',
    l: 'light' in boss ? boss.light : '#ff7894',
  };
  const texture = scene.textures.createCanvas(textureKey, 16, 16)!;
  const ctx = texture.context;
  const pixels: [number, number, string][] = [];
  bodies[boss.key].forEach((row, y) => {
    for (let x = 0; x < 8; x++) {
      const overlay = equipment[y - start]?.[x];
      const ink = palette[overlay && overlay !== ' ' ? overlay : row[x]];
      if (ink) pixels.push([x, y, ink], [15 - x, y, ink]);
    }
  });
  ctx.fillStyle = palette.k;
  for (const [x, y] of pixels) {
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
  }
  for (const [x, y, ink] of pixels) {
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, 1, 1);
  }
  texture.refresh();
  return textureKey;
}
