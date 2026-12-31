import type Phaser from 'phaser';
import { guardians, minibosses } from '../data/minibosses';

const byKey = new Map(Object.values(guardians).map(g => [g.key as string,g]));
export function components(keys: readonly string[] = []) {
  const chosen = keys.map(key=>byKey.get(key));
  return chosen.length === 5 && new Set(chosen).size === 5 && chosen.every(g=>!!g)
    ? chosen as NonNullable<typeof chosen[number]>[] : Object.values(minibosses);
}

// Each guardian leaves a crest on its piece of armour. Keep their native
// pixels intact, especially the narrow horns and eyes on the older masks.
const shell = [
  '..................',
  '..................',
  '........k.........',
  '........kwk.......',
  '....k...klwk......',
  '....kk..kcllkk....',
  '...klck..kcccckkkk',
  '...klcsk.ksssscccc',
  '..kllccskklkkkkkkk',
  '.kllccsskkclwwwwkk',
  '.klcsskkkskccwwllk',
  '..kskklcckskksskkk',
  '...kkccsssklckkwwk',
  '...ksskksckksckkkk',
  '..kkkkkkksskkcllll',
  '.klcccllkkksckkkkk',
  'klcscsscck.kssklll',
  'klcsssscck..kklccc',
  'klcsssscck..klccss',
  'kccsssscck..klcssk',
  'ksccssccsk.kcklccs',
  '.ksccccsk.klskkcll',
  '.klkllklk.kckcckkk',
  '.kwkwwkwkkckklcccs',
  '.klkllklkkk.kksscl',
  '.kk.kk.kk..klckkss',
  '..........klck.klc',
  '.........kcck..kcs',
  '.........ksk..klck',
  '.........kk...kck.',
  '.............klk..',
  '.............kk...',
];
export function fusionArt(keys: readonly string[], phase = 0) {
  const parts = components(keys);
  const ink = '#100b24', white = '#fffbea';
  const colors = parts.map(g => ({k:ink,w:white,s:g.shade,c:g.color,l:g.light} as Record<string,string>));
  const rows = shell.map((row,y)=>[...row,...[...row].reverse()].map((p,x)=>{
    const arm = x<9 || x>26;
    const part = arm && y<26 ? (x<9 ? 1 : 2) : y<14 ? 0 : y>=22 || x<12 || x>23 ? 3 : 4;
    return colors[part][p] ?? '';
  }));
  const crest = (part:number,x:number,y:number,w:number,h:number) => {
    const art=parts[part].art;
    for(let j=0;j<h;j++) for(let k=0;k<w;k++){
      const p=art[j][9-k];
      const c = colors[part][p];
      if(c)rows[y+j][x-k-1]=rows[y+j][x+k]=c;
    }
  };
  crest(0,18,0,6,8);
  crest(1,5,14,4,6);
  crest(2,31,14,4,6);
  crest(3,18,23,3,5);
  crest(4,18,15,4,4);

  // Open the blades and reveal the eye in the breastplate in two steps.
  for (const side of [0,1]) {
    const arm = colors[side+1];
    const put=(x:number,y:number,c:string)=>{rows[y][side ? 35-x : x]=c;};
    for(let j=0;j<phase*3;j++) {
      const x=Math.floor((j+1)*.65);
      put(x,j+7-phase*3,arm.l);
      put(x+1,j+8-phase*3,arm.c);
      put(x+2,j+9-phase*3,arm.s);
    }
    for(let y=-phase-1;y<=phase+1;y++) {
      const width=2+phase-Math.abs(y);
      for(let x=0;x<=width;x++)put(17-x,19+y,x===width ? ink :
        x===0 && phase!==2 ? colors[4].s : Math.abs(y)+x<phase+1 ? white : colors[4].l);
    }
  }
  return rows;
}

export function fusionTexture(scene: Phaser.Scene, keys: readonly string[]=[], phase=0) {
  if (keys.length!==5) return 'boss';
  const key = 'convergence-' + keys.join('-') + '-' + phase;
  if (scene.textures.exists(key)) return key;
  const canvas = scene.textures.createCanvas(key,36,32)!;
  const ctx = canvas.context;
  fusionArt(keys,phase).forEach((row,y)=>row.forEach((color,x)=>{
    if (color) {ctx.fillStyle=color;ctx.fillRect(x,y,1,1);}
  }));
  canvas.refresh();
  return key;
}
