import { fieldFamilies, vaultFamilies } from './families';
import type Phaser from 'phaser';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { mapForFloor } from '../data/maps';

type District = ReturnType<typeof mapForFloor>['boss']['key'];

// Left halves of 16px sprites. Each district supplies a silhouette and each
// combat role adds equipment in the same place across districts.
const bodies: Record<District, string[]> = {
  ...vaultFamilies,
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
  // Crests and helmets leave the regional ears, legs and wings visible.
  swordsman: [0, '       r', '      ry', '     rrk', '    lwww', '   llasc', '   kwwac', '    kkkc', '    rwkk', '     kkk', '     laa', '     kca'],
  spearman: [0, '       w', '      wl', '     wlc', '    wlcs', '   kcccc', '   yyooo', '    kkkk', '    yyrk', '     kks', '    lllc', '    lscs'],
  mauler: [0, '  w     ', '  lw  ll', '  alllcc', '  ccascc', '   aaass', '  wcclll', '  aakkkk', '  ckkrrr', '  ssakkk', '   aakww', '  laakws', '  lcskks', '  cssaka'],
  archer: [1, '  y     ', '  ry  ll', '  or llc', '   olccs', '   lcsss', '  lcckkk', '  lckwwk', '   ckyyk', '   sskkk', '  yclccc', '  o sccl', '     sol'],
  rifleman: [1, '     sss', '    llcc', '   llccc', '  lsssss', '  awwwww', '  skkkkk', '  krryrr', '  kkrork', '    kkaa', '   cckka', '    lacc', '    yssa'],
  grenadier: [0, '       y', '     y o', '      rk', '     sss', '   lwwcc', '  llaccc', '  kkkkaa', '  kyykks', '  kyokkl', '   kkkls', '   sokak', '    rswa', '    sokk'],
  flanker: [1, '  r     ', '  wr    ', '   ar  s', '    lcll', '   ccccs', ' rssskkk', '  rskkyk', '   skrok', '   sskkk', ' rrroooo', '  r sccs', '      sl'],
  mason: [1, '      yy', '   yyoyo', '  yolool', '  oollol', ' ooyyyyy', ' okskkks', '   kwwka', '   krrka', '   sskka', '   sllss', '  wooscc', '   ooyyo'],
  shield: [7, "  klllll", "  klccca", "  klcaaa", "  kscaaa", "   kscsa", "    kssc", "      ks"],
  digger: [7, "  o  rrr", "  wo kkk", "   wo ll", "    wols", "   ooowl", "  w  oow"],
  sniper: [5, "   kkkkk", "  kssrrr", "  klkrwr", "   kksrr", "     kkk", "  klls  ", " kwwcs  "],
  mimic: [4, "   ooooo", "  owlllo", "  osccco", "  oooook", "  kwwkrw", "  skkkrr", "  owkwkw", "  osscco", "   ooooo"],
  caller: [1, " o    aa", "wlw  lcc", " o   ssr", " o      ", " o    ll", " o   kkk", " o   arr", " o   akk", " ol   ss", " o   cac", " o  cacc"],
  shade: [4, "     akk", "    akss", "   akskk", "   akrrr", " w  kkkk", " lw  ass", "  lw  aa", "   lw ss", "    lw s"],
  lich: [1, "   w    ", "  ww   a", "   ww aa", "    wwwl", "    swww", "   wkkaa", "   wkrra", "   swwww", "    wkwk", " a   ass", "  a aacc", "  aaacss"],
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
  mirror: [1,'      kk','    kkww','   kawwa','  kawwac','  kwacaa','  kaacca','  kwwkaa','   kawww','    kkaa','    kkkk'],
  commander: [0,'   ok  o','   oooor','   woyyo','   kkkkk','    oorr','      kk','  kk    ',' krrk   ','krookkoo','koowkkro',' kk   kr','      ko'],
  magnet: [1,' kwkk   ',' kwwk   ',' krrk   ',' krrk   ',' krrk  w',' krrk   ','  krrkkk','   krrrr','    kkkk','    a  a','   w  w '],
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
  treant:'#eac268', automaton:'#acfffa', bishop:'#ffbf86', lichKing:'#b89eff',
  leviathan:'#fc9076', roc:'#50dfef', pharaoh:'#fff3bc',
  butcher: '#adadb8',
  hive: '#9ee5ff',
  warden: '#759afa',
  plague: '#ea86c7',
  void: '#72edff',
  boss: '#76eaff',
};

// Terrace creatures keep the same role equipment and hitboxes as dungeon foes.
// Sapling, moth, snow fox, toad, star bat, and fractured sentinel.
const wild: Record<District, string[]> = {
  ...fieldFamilies,
  butcher: [
    '........','..ll....','..lcc..s','...ccssc','....sccl','...sccll','..sckkkc','..scwwkc',
    '..sskkkc','...scllc','..scsccs','.scc.ssa','..s..scc','....sc..','....ss..',
  ],
  hive: [
    '........','...l....','....s...','..w..ssc','.wll.sll','.wllsccl','..llskkk',
    '...wskww','.lllsckk','.wlwsscc','..ll.sca','...w.scc','.....sas','....ss..','........',
  ],
  warden: [
    '........','..w.....','..wl....','..wal...','..walllc','..wcllcc','...lskkk',
    '...llwwk','..wwlskk','...wwwlc','.ll..cww','.clllclw','..cccslc','....cl..','....ss..',
  ],
  plague: [
    '........','........','........','...cccc.','..clwwwc','..clwkkc','..ccwkkc',
    '...sccll','..cllllc','..cssssk','...sllll','.cccslww','.lcc.sll','..sscccc','.ccc..ss',
  ],
  void: [
    '........','........','..l...a.','.lc..ac.','.cs..cll','.csccllc','.sscckkk',
    '..cscaww','..scckkk','.ccssccc','.s..sllc','....sccl','...s.scc','......sc','.......l',
  ],
  boss: [
    '.......a','...l..aa','..cl...c','..cs.lcc','..s.ccww','...cscll','.c.sskkk',
    '.s..kall','...scskk','..ac.scc','..cs..ac','..s..scw','....c.cs','....s..c','.......a',
  ],
};
const wildColors = [
  ['#81ca58', '#356345', '#f5de83'], ['#ffab51', '#96416b', '#fff1b4'],
  ['#6fbaff', '#424e9b', '#d3ffff'], ['#a0db54', '#427352', '#fff794'],
  ['#ae69ed', '#6438a5', '#ffa3e4'], ['#fc799f', '#673b9b', '#fff5c0'],
  ['#fc8474','#9c3961','#ffe5b8'], ['#ad8bea','#46379a','#f8ea95'], ['#58d3c1','#276580','#effcc0'],
  ['#bded6b','#407650','#ffe093'], ['#e89751','#974258','#b6eaf8'],
  ['#d9416f','#83355f','#fff886'], ['#75d7af','#345070','#ffefce'],
];

// Exposed edges on helmets echo the local creatures. These sit behind
// equipment, preserving the attack silhouette even on a heavily armed wave.
const crests: Partial<Record<District,string[]>> = {
  leviathan:['...','.l.','.cl','..c','llc','.sc','..s'],
  roc:      ['.w.','.la','..l','.lc','.cc','..s','...'],
  pharaoh:  ['...','...','..l','.lc','.ac','.cs','.as'],
  treant:   ['..a','..s','.as','.ss','..s','...','...'],
  automaton:['...','..w','.al','.ss','.cc','..s','...'],
  bishop:   ['...','...','.c.','.cl','.cc','.sc','..s'],
  lichKing: ['...','.w.','.ll','..l','..s','...','...'],
};

export function enemyTexture(scene: Phaser.Scene, floor: number, key: string, golden = false) {
  if (!Object.hasOwn(ENEMIES, key)) return key;
  const { boss, index, stage } = mapForFloor(floor);
  const outside = stage <= 5;
  const textureKey = boss.key + (outside ? '-wild-' : '-') + key + (golden ? '-gold' : '');
  if (scene.textures.exists(textureKey)) return textureKey;

  const [start, ...equipment] = gear[key as EnemyId];
  const palette: Record<string, string> = {
    k: '#171021',
    w: '#fffcf0',
    r: '#ff3e42',
    o: '#ff942c', y:'#fff097',
    a: accents[boss.key],
    c: boss.color,
    s: 'shade' in boss ? boss.shade : '#9850e5',
    l: 'light' in boss ? boss.light : '#ff7894',
  };
  const texture = scene.textures.createCanvas(textureKey, 16, 16)!;
  const ctx = texture.context;
  const pixels: [number, number, string][] = [];
  if (outside) [palette.c, palette.s, palette.l] = wildColors[index];
  if (golden) [palette.c, palette.s, palette.l, palette.a] = ['#ffc237', '#a35416', '#fff5ae', '#ffe174'];
  const body = outside ? wild : bodies;
  const crest = start <= 1 && key !== 'swarmling' && key !== 'bomber' ? crests[boss.key] : undefined;
  body[boss.key].forEach((row, y) => {
    for (let x = 0; x < 8; x++) {
      const overlay = equipment[y - start]?.[x];
      const ink = overlay && overlay !== ' ' ? palette[overlay] :
        palette[crest?.[y-1]?.[x] ?? '.'] ?? palette[row[x]];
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
