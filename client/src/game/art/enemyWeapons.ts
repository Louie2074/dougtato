import type Phaser from 'phaser';
import { mapForFloor } from '../data/maps';
import { enemyTexture } from './enemies';

// Weapons point right. The first number is the pivot at the gripping hand.
// A regional inlay sits between bone-white steel and a warm hostile edge.
export const armory = {
  brute: [3,
    '................w...', '..............oaya..', '.............owwwao.', '.............olcaar.',
    'syyyyyyoowowoyclccyo', 'oossssos.s.s.rcacso.', '.............orssso.', '..............srys..', '................o...'],
  charger: [4,
    '......y..w', '.....yo..awl', '.....yss.cclwa', '....oyyooyyyllww', 'yyyyywwwwaaaaaaaww',
    'sssooyycoyyyllww', '.....yss.cclwa', '.....ro..awl', '......r..w'],
  blinker: [3,
    '......wwwaa..','....wll...cc.', '...wa...w...c', '..ow..wa...aw', 'syyollllcclw.',
    '..oy...cca...', '...lww..s....', '.....allww...'],
  warlord: [4,
    '.........yy..w', '........oyywllw','.........wlccllw','.........yaaacclw','.........yy..aacl',
    'oyyssyyssyyo..kcw','.........yy..aacl','.........yaaacclw','.........wlccllw','........oyywllw','.........yy..w'],

  swordsman: [3,
    '....o', '....y.wwwwwwwwwww', 'oosoyoaaaalllllllw', '....y.rrccccccco', '....o'],
  spearman: [7,
    '.......r...........w', '........rr.......wwwll', 'yyyyyyoooyyyyyyyyaacccww',
    'sssssssooosssssss..loo', '.......r..........o', '......rr'],
  mauler: [4,
    '...........oaaaaao', '..........ywwwwwwy', '..........owalllao', '...........kcccca',
    'oyyyyyyooyoocyyco', 'ossccsscossoorrok', '...........kcccca', '..........oaaallao', '..........yccccccy', '...........ossssso'],
  archer: [7,
    '..y','..swo','..s..w','..s...a','..s....a','..s....o....y','r.y....y...wy',
    '.oyyyyyoyyyyww','r.y....y...wo','..s....o....o','..s....a','..s...a','..s..w','..swo','..y'],
  rifleman: [4,
    '.......krrr', '.......lkaaa....l', '....olaaaaaaawwway', 'yyoooccccooooosscy', 'oos.sscakkca',
    '....yo..sscs', '....os....cs'],
  grenadier: [5,
    '.......y.r','........o','......ys.r','....ooo','...lwwaa','..lwcccss','..lccrcas',
    '..ccrrrcs','..sccrcss','...sccss','....sss'],
  flanker: [2,
    '...........w','........wwwl','..oy..wlllc','ooyyyacccr','...o..rr'],
  mason: [4,
    '...........y','...........oww','...........oaww','..o......yyoalww','oyssoooooooocclww',
    'osscccscsssoaaaw','..o......yyoaaw','...........os','...........o'],
  shield: [3,
    '...o','..yyo','..ylco','..olcco','.oowcco','.ooawco','.oowwco','.ooawco','.oowcco','..olcco','..ylco','..yyo','...o'],
} as const;
export type Armed = keyof typeof armory;
export const armed = (key: string): key is Armed => Object.hasOwn(armory, key);

export function weaponArt(scene: Phaser.Scene, floor: number, key: Armed, draw = 0) {
  const { boss, stage } = mapForFloor(floor);
  const name = 'hostile-' + key + '-' + boss.key + (stage <= 5 ? '-wild' : '') + draw;
  if (scene.textures.exists(name)) return name;
  const [, ...rows] = armory[key];
  const palette: Record<string, string> = {
    k: '#150e22', w: '#fffcf0', a: '#9caccc', s: '#563047',
    r: '#fb343e', o: '#eb702c', y: '#ffda71', c: boss.color,
    l: stage <= 5 ? '#fff19a' : 'light' in boss ? boss.light : '#ff98cf',
  };
  const texture = scene.textures.createCanvas(name, Math.max(...rows.map(row => row.length)) + 2, rows.length + 2)!;
  const ctx = texture.context;
  for (const outline of [true,false]) {
    rows.forEach((row,y) => {
      for (let x=0; x<row.length; x++) {
        if (row[x] === '.') continue;
        const px = 1 + x - (key === 'archer' && x <= 3 ? Math.round(draw * (1-Math.abs(y-7)/7)) : 0);
        ctx.fillStyle = outline ? palette.k : palette[row[x]];
        if (outline) {
          ctx.fillRect(px-1,y+1,3,1);
          ctx.fillRect(px,y,1,3);
        } else ctx.fillRect(px,y+1,1,1);
      }
    });
  }
  texture.refresh();
  return name;
}

// Use the same blade and body as the field sprite, framed together for the book.
export function enemyPortrait(scene: Phaser.Scene, floor: number, key: string) {
  const body = enemyTexture(scene, floor, key);
  if (!armed(key)) return body;
  const name = body + '-portrait';
  if (scene.textures.exists(name)) return name;
  const texture = scene.textures.createCanvas(name, 26, 23)!;
  const ctx = texture.context;
  const weapon = scene.textures.get(weaponArt(scene, floor, key)).getSourceImage() as HTMLCanvasElement;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene.textures.get(body).getSourceImage() as HTMLCanvasElement, 1,6);
  ctx.translate(16,16);
  ctx.rotate(key === 'shield' || key === 'archer' ? -.23 : -1.02);
  ctx.drawImage(weapon,-1-armory[key][0],-Math.floor(weapon.height/2));
  texture.refresh();
  return name;
}
