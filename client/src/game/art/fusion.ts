import type Phaser from 'phaser';
import { guardians, minibosses } from '../data/minibosses';

const byKey = new Map(Object.values(guardians).map(g => [g.key as string,g]));
export function components(keys: readonly string[] = []) {
  const chosen = keys.map(key=>byKey.get(key));
  return chosen.length === 5 && new Set(chosen).size === 5 && chosen.every(g=>!!g)
    ? chosen as NonNullable<typeof chosen[number]>[] : Object.values(minibosses);
}

// A crowned, five-headed chimaera. The first victory is its helm, the second
// and third form its paired fists, the fourth the tail and the fifth the heart.
export function fusionArt(keys: readonly string[], phase = 0) {
  const parts = components(keys);
  const rows = Array.from({length:32},()=>Array<string>(36).fill(''));
  const ink = '#130f26';
  const put = (x:number,y:number,c:string) => {
    if(rows[y] && x>=0 && x<36) rows[y][x]=c;
  };
  const mirror = (x:number,y:number,c:string) => {put(x,y,c);put(35-x,y,c);};
  for(let y=6;y<28;y++){
    const width = y<=12 ? 10+y-6 : 17-Math.floor((y-12)*.73);
    const g=parts[y<13 ? 0 : y<21 ? 4 : 3];
    for(let j=0;j<width;j++) {
      const c=j===width-1?ink:j===width-2?g.light:j%5===2?g.color:g.shade;
      mirror(17-j,y,c);
    }
  }
  // Phase changes unfold the wing spurs and expose the hot core.
  for(let j=0;j<5;j++)for(let k=0;k<6+phase*2;k++){
    const g = parts[j];
    const x=3+j*2+Math.floor(k*.4),y=9+j-k;
    mirror(x,y,ink);mirror(x+1,y,k<4?g.shade:g.color);mirror(x+2,y,g.light);
    if(j===1||j===2)mirror(x+2,31-y,g.color);
  }
  const sockets = [[18,6,12],[6,16,12],[30,16,12],[18,26,12],[18,16,12+2*phase]];
  parts.forEach((g,i)=>{
    const [x,y,size] = sockets[i];
    const colors: Record<string,string> = {k:ink,s:g.shade,c:g.color,l:g.light,w:'#fff9e6'};
    for(let j=0;j<size;j++) for(let k=0;k<size;k++) {
      const v=Math.floor((j+.5)*20/size),u=Math.floor((k+.5)*20/size);
      const p=g.art[v]?.[Math.min(u,19-u)];
      if(colors[p])put(x-size/2+k,y-size/2+j,colors[p]);
    }
    for(const sign of [-1,1]) {
      const px = x + (sign===1 ? 1 : -3);
      put(px,y-1,ink);put(px+1,y-1,ink);
      put(px,y,phase===2?'#fff6b6':g.light);put(px+1,y,'#ffffff');
    }
  });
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
