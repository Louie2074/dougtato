import { evolutions } from '../evolutions';
import type Phaser from 'phaser';
import {cosmetics, type Cosmetic} from '../wardrobe';

// Recolor a pose once. The old sprite still owns the silhouette, scale and grip.
function dress(ctx:CanvasRenderingContext2D,w:number,h:number,style:Cosmetic,evolved:boolean){
  const {palette:p,id,slot}=style;
  const pixels=ctx.getImageData(0,0,w,h).data;
  const paint=(x:number,y:number,ink:number,width=1,height=1)=>{
    ctx.fillStyle=p[ink];
    ctx.fillRect(x,y,width,height);
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=(x+y*w)*4;
    if(!pixels[j+3])continue;
    // Keep evolution crests and shoulder marks in their original path colors.
    if(evolved && (y<3 || (y===9||y===10) && (x===2||x===3||x===12||x===13)))continue;
    const r=pixels[j],g=pixels[j+1],b=pixels[j+2];
    const light=(r+g*2+b)/4;
    if(light<43||light>237)continue;
    const accent=slot==='weapon' ? ((x+y)%7===1 && light>110) : r>b+60 && r>g+35;
    paint(x,y,accent ? 4 : light<73?0:light<133?1:light<186?2:3);
  }
  if(evolved)return;
  const middle=Math.floor(w/2);
  function pin(mask:string[],x:number,y:number){
    mask.forEach((row,dy)=>[...row].forEach((value,dx)=>{
      if(value!=='.')paint(x+dx,y+dy,Number(value));
    }));
  }
  if(id==='glade')pin(['.43...34.','..24.42..','...232...'],middle-4,0);
  if(id==='nova')pin(['...3...','..434..','.41214.','...4...'],middle-3,0);
  if(id==='solar')pin(['3..3..3','22.2.22','1243421','..121..'],middle-3,0);
  if(id==='polar')pin(['..33..','.3223.','333333'],middle-3,0);
  if(id==='royal')pin(['3.3.3','22422','.111.'],middle-2,0);
  if(id==='fairy'){
    pin(['34..','332.','.342','..23'],0,0);
    pin(['..43','.233','243.','32..'],w-4,0);
  }
  if(slot==='weapon'){
    // Place engraved highlights only where the source has metal.
    for(let x=1;x<w-1;x++)for(let y=1;y<h-1;y++) {
      const j=(x+y*w)*4;
      if(!pixels[j+3] || !pixels[j+4*w+3] || !pixels[j-4*w+3])continue;
      if(id==='arcane' && (x===middle || x===middle-1))paint(x,y,4);
      if(id==='gilded' && (x+y)%5===0)paint(x,y,3);
      if(id==='tidal' && x>w*.56 && y===Math.floor(h/2))paint(x,y,4);
    }
  }
}

function frame(ctx:CanvasRenderingContext2D,p:readonly string[],id:string){
  const dot=(x:number,y:number,i:number,w=1,h=1)=>{
    ctx.fillStyle=p[i];
    ctx.fillRect(x,y,w,h);
  };
  for(const d of [0,1]){
    dot(3,d?21:1,1,18,2);dot(d?21:1,3,1,2,18);
    dot(5,d?22:1,2,14);dot(d?22:1,5,2,1,14);
    for(const e of [0,1]){
      const x=d?19:0,y=e?19:0;
      dot(x,y+1,0,5,3);dot(x+1,y,0,3,5);dot(x+1,y+1,2,3,3);dot(x+1,y+1,3);
      dot(x+2,y+2,4);
    }
    for(let n=0;n<3;n++){
      const x=d?22:1,y=6+5*n;
      if(id==='thorn'){
        dot(x-1,y,2,3,2);dot(x,y-1,3);dot(x,y+2,4);
      } else if(id==='frost'){
        dot(x-1,y,3,3);dot(x,y-1,3,1,4);
      } else {
        dot(x,y,3,1,2);dot(x+(d?-1:1),y+1,2);
      }
    }
  }
  if(id==='crown'){
    dot(8,2,2,8,2);dot(11,1,4,2,3);
    for(const x of [7,11,15])dot(x,0,3,2,2);
  }
}

// Keep the original tower and camp silhouettes. Paint the open sky, horizon
// and distant hills at native pixel resolution, with three different moons.
function vista(ctx:CanvasRenderingContext2D,style:Cosmetic){
  const {id,palette:p}=style;
  const colors=id==='lights'?['#121938','#124b65','#3eaf9c','#b6f8bd']:
    id==='lunar'?['#17122d','#472784','#ad4b99','#ff8194']:
    ['#492959','#bd4f65','#ff9653','#ffef9b'];
  const gradient=ctx.createLinearGradient(0,0,0,193);
  colors.forEach((c,i)=>gradient.addColorStop(i/3,c));
  const original=ctx.getImageData(0,0,480,270);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,480,214);
  for(let n=0;n<160;n++){
    ctx.fillStyle=n%3?'#fff7eab8':p[3];
    ctx.fillRect((n*177+19*n*n)%479,(n*83+7*n*n)%139,1,1);
  }
  if(id==='lights')for(let x=0;x<480;x+=2){
    const y=54+Math.floor(18*Math.cos(x/35)+13*Math.sin(x/61));
    const h=41+Math.floor(9*Math.sin(x/7)+6*Math.sin(2*x));
    for(let n=0;n<8;n++){
      ctx.fillStyle=n%3?'#82ffc634':'#7bc3ff44';
      ctx.fillRect(x,y+Math.floor(h*n/8),2,Math.ceil(h/8));
    }
    ctx.fillStyle='#96ffcb91';ctx.fillRect(x,y+h,2,2);
  }
  const x=id==='lunar'?374:id==='lights'?408:343, r=id==='lights'?28:55;
  for(let j=-r;j<=r;j++){
    const a=Math.round(Math.sqrt(r*r-j*j));
    ctx.fillStyle=j<0?'#fffae9':p[3];
    if(id!=='dawn'||j<6||j%5!==0)ctx.fillRect(x-a,87+j,1+2*a,1);
    if(id!=='dawn' && Math.abs(j)<r-3){
      const b=Math.round(Math.sqrt((r-3)**2-j*j));
      ctx.fillStyle=colors[1];ctx.fillRect(x-b-(id==='lights'?10:0),87+j,1+2*b,1);
    }
  }
  for(let i=0;i<3;i++)for(let x=0;x<480;x+=2){
    const y=151+i*20+Math.floor(24*Math.sin(x/(33+i*12))+7*Math.sin(x/8)+3*Math.sin(x/2));
    ctx.fillStyle=[p[1],p[0],'#161328'][i];
    ctx.fillRect(x,y,2,90);
  }
  const data=ctx.getImageData(0,0,480,270);
  for(let j=0;j<original.data.length;j+=4){
    const [r,g,b]=[original.data[j],original.data[j+1],original.data[j+2]];
    const ink=r*65536+g*256+b;
    if([0x110f25,0x322343,0x804059,0x493051,0xf77848,0xffcf66,0x33213d].includes(ink)){
      data.data[j]=r;data.data[j+1]=g;data.data[j+2]=b;
    }
  }
  ctx.putImageData(data,0,0);
  const shade=ctx.createLinearGradient(0,0,290,0);
  shade.addColorStop(0,'#110f25fc');shade.addColorStop(.68,'#19122ace');shade.addColorStop(1,'#19122a00');
  ctx.fillStyle=shade;ctx.fillRect(0,0,290,270);
}

export function dressed(scene:Phaser.Scene,key:string,id?:string) {
  if(!id)return key;
  const name='style-'+id+'-'+key;
  if(scene.textures.exists(name))return name;
  const style=cosmetics.find(c=>c.id===id);
  if(!style || !scene.textures.exists(key))return key;
  const source=scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  const w=style.slot==='border'?24:source.width,h=style.slot==='border'?24:source.height;
  const output=scene.textures.createCanvas(name,w,h)!;
  const ctx=output.context;
  ctx.imageSmoothingEnabled=false;
  if(style.slot==='border'){
    const scale=Math.min(16/source.width,16/source.height);
    const sw=Math.round(scale*source.width),sh=Math.round(scale*source.height);
    ctx.drawImage(source,Math.floor((24-sw)/2),Math.floor((24-sh)/2),sw,sh);
    frame(ctx,style.palette,id);
  } else {
    ctx.drawImage(source,0,0);
    if(style.slot==='sky')vista(ctx,style);
    else {
      const evolved=style.slot==='hero' && Object.keys(evolutions).some(id=>key===id||key.startsWith(id+'-'));
      dress(ctx,w,h,style,evolved);
    }
  }
  output.refresh();
  return name;
}
