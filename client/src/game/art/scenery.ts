import type { mapForFloor } from '../data/maps';

// Stone shadow, face, rim, local light, highlight. The same material reappears
// inside the threshold, even when a route puts the district earlier or later.
const masonry = [
  '351929 633642 986055 ff6527 ffd688', '542333 9f4420 e48326 ffc13e fff1a2',
  '162b56 275990 469dc0 8ceaff efffff', '11232a 245046 598343 a4d94a edff94',
  '1c123d 37205b 673998 bc77fd fbedff', '1c1b3b 394164 786fa2 f6be68 fff6c8',
  '10243e 1c5264 328d94 62e4d8 e2fff0', '221f46 46447b 8273ad f9cd62 fffac5',
  '482034 9d4835 cf8036 f9ca65 fff3b4', '1d2024 664333 956033 78b841 e5f489',
  '281934 533748 9f6047 e6a441 ffebb2', '2c122a 622039 a23b50 ff6872 ffe491',
  '11152b 304060 697b8c 68e5be e9ffd6',
];
const black='#100e21', leaf='#367044', lime='#95c952', snow='#e9faff', bark='#62343a';
const sides=[-1,1];
const spectrum=['#fa6431','#ffbd31','#79dfff','#a1df57','#c56ef3'];

export function scenery(ctx:CanvasRenderingContext2D, {index,stage,waterfalls}:ReturnType<typeof mapForFloor>) {
  const [shade,wall,trim,light,shine]=masonry[index===5 && stage===1?0:index].split(' ').map(c=>'#'+c);
  // Composite each floor illustration once. This prevents overlapping strokes
  // from turning into bright objects on walkable ground.
  const layer=document.createElement('canvas');
  layer.width=360; layer.height=203;
  const g=layer.getContext('2d')!;
  function flush(opacity=1) {
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.drawImage(layer,0,0);
    ctx.restore();
    g.clearRect(0,0,360,203);
  }
  const round=Math.round;
  function box(x:number,y:number,w:number,h:number,c:string){
    g.fillStyle=c;
    g.fillRect(round(x),round(y),round(w),round(h));
  }
  function line(x:number,y:number,u:number,v:number,c:string,size=1){
    const n=Math.ceil(Math.max(1,Math.abs(u-x),Math.abs(v-y)));
    for(let j=0;j<=n;j++)box(x+(u-x)*j/n,y+(v-y)*j/n,size,size,c);
  }
  function oval(x:number,y:number,w:number,h:number,c:string){
    for(let j=-h;j<=h;j++){
      const r=round(w*Math.sqrt(1-(j/(h+.25))**2));
      box(x-r,y+j,2*r+1,1,c);
    }
  }
  function peak(x:number,y:number,w:number,h:number,c:string,side=shade){
    for(let j=0;j<h;j++){
      const r=round(w*(1-j/h));
      box(x-r,y-j,r+1,1,c); box(x+1,y-j,r,1,side);
    }
  }
  function arch(x:number,y:number,r:number,h:number,c:string){
    oval(x,y-h+r,r,r,c);
    box(x-r,y-h+r,2*r+1,h-r+1,c);
  }
  function post(x:number,y:number,h:number){
    box(x-4,y-h,9,h,shade);box(x-3,y-h,5,h,wall);box(x-3,y-h,1,h,trim);
    for(const v of [y-h,y-4]){
      box(x-6,v,13,4,shade);box(x-5,v,11,2,trim);box(x-5,v,6,1,light);
    }
  }
  function cell(x:number,y:number,r:number,c:string){
    for(let j=-r;j<=r;j++){
      const w=r-Math.floor(Math.abs(j)*.55);
      box(x-w,y+j,2*w+1,1,c);
    }
  }
  function honey(x:number,y:number,r:number){
    cell(x,y,r,'#672531');cell(x,y,r-1,'#ee8c27');cell(x,y,r-2,'#983521');
    box(x-2,y-r+1,5,1,'#ffda68');box(x-1,y+r-2,3,1,'#ffb227');
  }
  function drip(x:number,y:number,h:number){
    box(x-1,y,3,h,'#dc6218');box(x-1,y,2,h,'#ffb322');
    oval(x,y+h,2,2,'#f99112');box(x-1,y+h-1,1,2,'#ffec87');
  }
  function gem(x:number,y:number,h:number,c=light){
    peak(x,y-5,4,h-5,c,trim);box(x-4,y-5,9,6,wall);box(x-4,y-5,4,5,c);
    line(x,y-h+3,x-3,y-5,shine);box(x,y-h+5,1,h-6,light);
  }
  function gear(x:number,y:number,r:number){
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
      box(x+dx*r-1,y+dy*r-1,3,3,light);
    }
    oval(x,y,r,r,trim);oval(x,y-1,r-1,r-1,light);oval(x,y,r-2,r-2,shade);
    for(let j=0;j<3;j++){
      const dx=Math.cos(j*1.047)*(r-1),dy=Math.sin(j*1.047)*(r-1);
      line(x-dx,y-dy,x+dx,y+dy,trim,2);
    }
    oval(x,y,2,2,shine);box(x,y,2,2,wall);
  }
  function crown(x:number,y:number,c=light){
    box(x-7,y-4,15,5,c);
    for(const d of [-1,0,1]){
      peak(x+d*6,y-4,3,d?5:8,c,trim);box(x+d*6-1,y-3,2,2,shade);
    }
    box(x-7,y,15,1,shine);
  }
  function bloom(x:number,y:number,c:string,r=3){
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3;
      oval(x+Math.cos(a)*r,y+Math.sin(a)*r,r-1,r-1,c);
    }
    oval(x,y,r-1,r-1,'#ffae29');box(x-1,y-1,2,1,'#fff595');
  }
  function frond(x:number,y:number,c=leaf){
    for(let k=-2;k<=2;k++){
      const u=x+k*6,v=y-13+k*k*2;
      line(x,y,u,v,c,2);
      for(let j=1;j<5;j++){
        const a=x+(u-x)*j/5,b=y+(v-y)*j/5;
        line(a-2,b-2,a,b,c);line(a,b,a+3,b-2,lime);
      }
    }
  }
  function tree(x:number,y:number,c:string,fruit?:string){
    box(x-3,y-20,7,21,black);box(x-2,y-19,3,20,bark);
    for(const d of sides){
      line(x,y-6,x+d*8,y,black,2);line(x,y-8,x+d*7,y-15,bark,2);
    }
    for(const d of [-1,1,0]){
      const u=x+d*7,v=y-21+Math.abs(d)*5;
      oval(u,v,8,7,shade);oval(u,v-2,8,6,c);oval(u-2,v-5,5,2,lime);
      if(fruit)for(const j of [-3,2])oval(u+j,v+j%3,2,2,fruit);
    }
  }
  function pine(x:number,y:number){
    box(x-2,y-12,5,12,bark);
    for(let j=0;j<3;j++){
      peak(x,y-3-j*6,10-j*2,12,'#29636a');
      peak(x,y-6-j*6,8-j*2,10,snow,'#96c7e4');
    }
  }
  function skull(x:number,y:number,r:number){
    oval(x,y-r,r,r,trim);oval(x-1,y-r-1,r-1,r-1,shine);
    box(x-r/2,y-3,r+1,5,trim);
    for(let j=-1;j<=1;j++)box(x+j*3-1,y-2,2,4,shine);
    for(const d of sides){
      oval(x+d*r*.45,y-r,r>>2,r>>2,black);
      box(x+d*r*.45-1,y-r,2,1,light);
    }
    box(x-1,y-r*.6,3,2,shade);
  }
  function bolt(x:number,y:number){
    line(x+4,y,x-3,y+9,light,3);box(x-3,y+9,9,3,light);
    line(x+3,y+10,x-4,y+19,light,3);
    line(x+5,y,x-2,y+10,shine);line(x+4,y+10,x-4,y+20,shine);
  }
  function hive(x:number,y:number){
    for(let j=0;j<5;j++){
      oval(x,y-j*4,12-j,4,'#763026');
      oval(x,y-j*4-1,11-j,3,'#e58222');box(x-8+j,y-j*4-3,9,1,'#ffd45a');
    }
    arch(x,y+1,4,9,black);drip(x+7,y,4);
  }
  function flame(x:number,y:number){
    peak(x,y,6,11,trim,wall);peak(x+2,y,3,16,light,trim);
    peak(x-1,y,4,9,light,shine);peak(x,y,2,5,shine,shine);
  }
  function glass(x:number,y:number,r:number){
    oval(x,y,r+1,r+1,black);oval(x,y,r,r,trim);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      oval(x+Math.cos(a)*r*.62,y+Math.sin(a)*r*.62,r>>2,r>>2,i%2?light:shine);
    }
    oval(x,y,2,2,shade);box(x,y,1,1,shine);
  }
  function bell(x:number,y:number){
    oval(x,y+1,2,2,light);
    arch(x,y-1,6,12,'#a1522b');box(x-4,y-10,3,8,'#ffb835');
    box(x-8,y-2,17,3,'#f8ad38');box(x-6,y-2,6,1,'#fff6b9');
    box(x-1,y-15,3,3,'#faaa39');
  }
  function spire(x:number,y:number){
    box(x-7,y-17,15,18,shade);box(x-6,y-17,9,16,wall);
    peak(x,y-17,9,10,trim,wall);line(x-9,y-17,x,y-26,light);
    for(const d of sides)arch(x+d*3,y-6,1,7,light);
    box(x-8,y-17,17,1,light);
  }
  function cliff(x:number,y:number,h:number){
    for(let j=0;j<6;j++){
      const u=x-18+j*6,v=y-h+(j*17+index)%9;
      box(u,v,7,y-v+1,shade);box(u,v,4,y-v-2,wall);
      box(u,v,6,2,trim);box(u,v+3,1,6,trim);
    }
  }

  // The sill sits exactly at the outdoor walk limit (row 29). Only the
  // shallow approach and the cast shadow extend onto the playable ground.
  function threshold(){
    const x=180;
    oval(x,30,68,6,'#110d2066');
    for(let j=0;j<5;j++){
      const w=21+j*5;
      box(x-w,28+j*2,2*w+1,3,shade);box(x-w,28+j*2,2*w,1,trim);
      box(x-w/2,28+j*2,w,1,light+'75');
    }
    for(const d of sides){
      const u=x+d*46;
      if([1,3,7,9,12].includes(index)){
        cliff(u,28,26);cliff(u+d*27,28,18);
      }else{
        for(let j=0;j<5;j++){
          const w=79-j*10;
          box(x-w,25-j*4,w*2+1,4,shade);
          for(let k=0;k<2*w-9;k+=10)box(x-w+k,25-j*4,9,3,wall);
        }
        break;
      }
    }
    box(x-30,9,61,20,shade);
    for(const d of sides){
      const u=x+d*42;
      switch(index){
        case 0: // Smelter stacks, iron shutters and twin pouring spouts.
          for(let j=0;j<3;j++){
            const v=u+j*14*d;
            post(v,26,25-j*4);box(v-5,4+j*4,11,2,black);
            for(let n=0;n<4;n++)box(v-3,12+j*3+n*3,7,2,light);
          }
          box(u-12,16,24,5,black);box(u-3,19,7,11,light);box(u-2,19,3,11,shine);
          oval(u,30,9,2,light);break;
        case 1:
          hive(x+99*d,23);
          for(let j=0;j<5;j++)for(let k=0;k<2;k++){
            const v=x+d*(21+9*j),y=7+k*11+(j%2)*5;
            honey(v,y,5);
            if(k && j%2)drip(v,y+4,4+j);
          }
          for(let j=0;j<3;j++)gem(x+d*(68+j*5),29,10+j*4);
          bloom(u+d*19,26,'#ffeccc',4);bloom(u+d*14,30,'#ff8b52');
          break;
        case 2:
          for(let j=0;j<3;j++)spire(u+d*j*17,26+j*4);
          for(let j=0;j<4;j++)gem(x+d*(23+j*5),30,25-j*4);
          break;
        case 3: case 9:
          tree(u,27,index===3?'#397643':'#498031');
          for(let j=0;j<9;j++){
            const v=x+d*(14+j*6);
            line(v,6,v+d*2,11+(j*7)%16,leaf,2);
            oval(v,7,6,4,leaf);oval(v-2,4,4,2,lime);
          }
          frond(u+14*d,31);
          if(index===3){skull(u,25,7);oval(u,29,13,2,light);}
          else for(let j=0;j<3;j++)line(u,14,u+d*(j*11-10),30,bark,4);
          break;
        case 4:
          for(let j=0;j<3;j++)gem(u+d*j*14,28,25-j*6);
          line(u+33*d,23,u,6,light);line(u,6,x,17,light);
          break;
        case 5:
          for(let j=0;j<5;j++)gem(x+d*(28+j*10),28,26-j*3,spectrum[d===1?j:4-j]);
          break;
        case 6:
          for(let j=0;j<4;j++)post(x+d*(25+j*13),28,25-j*3);
          for(let j=0;j<3;j++)line(u+(j-1)*5,4,u+(j-1)*5,14,light,2);
          box(u-5,14,12,2,light);box(u,14,2,15,light);frond(u+d*19,30,trim);
          break;
        case 7:
          spire(u,29);flame(u,15);bolt(u+d*24,5);
          for(let j=0;j<3;j++)line(x+d*19,12+j*4,u,4+j*3,shine,2);
          break;
        case 8:
          peak(u+d*28,27,34,22,trim,wall);
          for(let j=0;j<3;j++)post(u+d*(j-1)*12,28,23);
          box(u-21,3,43,5,trim);box(u-23,2,47,2,light);
          for(let j=0;j<6;j++)line(x+d*9,10+j*2,u,5+j,light);
          break;
        case 10:
          gear(u,15,12);gear(u+d*18,21,7);
          for(let j=0;j<2;j++)for(let k=0;k<10;k++)box(x+d*(17+j*4),k*3,2,2,light);
          break;
        case 11:
          for(let j=0;j<3;j++)spire(u+d*j*15,27+j*3);
          glass(u,15,8);break;
        case 12:
          for(let j=0;j<4;j++)skull(u+d*j*9,28,4);
          flame(u+d*15,18);break;
      }
    }
    if(index===12)skull(x,28,19);
    if(index===1)for(let j=-3;j<=3;j++)honey(x+j*9,5+Math.abs(j),5);
    if(index===10)gear(x,15,18);
    for(const [r,c] of [[16,black],[15,trim],[13,light],[12,wall],[10,black]] as const){
      if(index===1){
        cell(x,16,r,c);box(x-r,16,2*r+1,13,c);
      }else if(index===8 || index===10)box(x-r,20-r,2*r+1,9+r,c);
      else if(index===12)arch(x,28,r-5,r-3,c);
      else arch(x,28,r,11+r,c);
    }
    if(index===4 || index===5){
      for(let j=0;j<5;j++)line(172+j*4,27,180,11,index===4?trim:spectrum[j]);
    }else if(index===0 || index===10){
      for(let j=-2;j<=2;j++){
        box(x+j*4-1,11,2,17,trim);box(x+j*4-1,21,2,7,light);
      }
      box(170,17,21,2,wall);
    }else{
      for(let j=0;j<3;j++)box(x-5-j*2,23+j*2,11+j*4,1,wall);
    }
    if(index===1){
      for(const j of [-8,-5,4,8])drip(x+j,9,Math.abs(j)-3);
      box(176,3,9,4,light);box(179,2,3,3,shine);
    }
    if(index===8)oval(x,5,5,5,shine);
    if(index===11)glass(x,6,6);
    if(index===12)for(const d of sides)oval(x+d*8,8,4,3,black);
    if(index===2)for(let j=-3;j<=3;j++)peak(x+j*4,10,2,8,shine,light);
  }

  function palm(x:number,y:number){
    line(x,y,x+3,y-20,bark,4);
    for(const d of sides)for(let j=0;j<3;j++){
      const u=x+3+d*(6+j*4),v=y-26+j*4;
      line(x+3,y-20,u,v,leaf,3);line(u,v,u+d*3,v+5,leaf,2);
      line(x+3,y-20,u,v,lime);
    }
    oval(x+2,y-17,2,2,bark);
  }
  function tent(x:number,y:number){
    peak(x,y,18,18,'#e49456','#ab4745');peak(x-5,y,6,13,black);
    line(x-21,y,x,y-20,shine);line(x,y-20,x+21,y,trim);
    box(x-20,y,42,2,shade);
  }
  function water(x:number,y:number,r:number){
    oval(x,y,r,6,'#15566d');oval(x,y-1,r-2,5,'#279ba7');
    box(x-9,y-4,12,1,'#a6f2dd');box(x+5,y+1,6,1,'#81e1da');
  }
  function bridge(x:number,y:number){
    for(let j=-2;j<=2;j++){
      arch(x+j*19,y,10,15,trim);arch(x+j*19,y,7,12,shade);
    }
    box(x-49,y-18,99,5,wall);box(x-49,y-18,99,1,light);
    for(let j=-2;j<3;j++)box(x+j*19-8,y-16,17,2,trim);
  }
  function stone(x:number,y:number){
    peak(x,y-21,5,7,light,trim);box(x-5,y-21,11,20,trim);box(x+1,y-21,5,20,wall);
    box(x-8,y-3,17,4,shade);box(x-8,y-4,17,2,light);
    for(let j=0;j<3;j++)box(x-3,y-17+j*4,3,2,wall);
  }
  function kelp(x:number,y:number){
    for(let j=0;j<19;j++){
      const u=x+Math.sin(j*.36)*3;
      box(u,y-j,2,1,leaf);
      if(j%3===0)line(u,y-j,u+(j%2?4:-4),y-j-4,'#4ab899',2);
    }
  }
  function shell(x:number,y:number){
    oval(x,y,13,4,trim);
    for(let j=-3;j<=3;j++)line(x,y,x+j*4,y-15+j*j,'#f199a7',3);
    oval(x,y-4,5,5,'#b5abf5');oval(x-1,y-5,4,4,snow);
  }
  function mill(x:number,y:number){
    box(x-5,y-17,11,18,trim);peak(x,y-15,8,8,shade);
    arch(x,y,2,6,shade);
    for(const d of sides)for(const v of sides){
      line(x,y-15,x+12*d,y-15+10*v,black,2);
      line(x+4*d,y-15+4*v,x+11*d,y-15+10*v,shine,3);
    }
    oval(x,y-15,2,2,wall);
  }
  function chalice(x:number,y:number){
    oval(x,y,9,2,light);box(x-1,y-12,4,13,light);
    oval(x,y-14,10,7,'#c27231');oval(x,y-18,11,4,'#ffca4c');oval(x,y-18,9,2,'#ab143c');
    line(x-6,y-14,x-3,y-10,shine,2);
  }
  function moon(x:number,y:number){
    oval(x,y-10,11,11,light);oval(x+4,y-13,10,10,shade);
    box(x+5,y-14,1,7,shine);box(x+3,y-11,5,1,shine);
  }
  function deadTree(x:number,y:number){
    line(x,y-22,x,y,black,4);
    for(const d of sides){
      line(x,y-8,x+d*10,y-18,black,3);
      line(x+d*7,y-14,x+d*6,y-22,black,2);
      line(x,y-19,x+d*4,y-26,black,2);
    }
  }
  function log(x:number,y:number){
    box(x-26,y-17,54,17,bark);
    for(let j=0;j<5;j++)box(x-25+j*5,y-14+3*j,40,1,shade);
    for(let r=9;r>=1;r-=2)oval(x-25,y-9,r,r,r%4===1?'#d78e4b':bark);
    frond(x+7,y-14);
  }
  function archway(x:number,y:number){
    arch(x,y,17,24,trim);arch(x,y,12,19,shade);
    for(const d of sides)post(x+d*15,y,14);
  }

  // Outdoor landmarks are selected by the routed location, never the run depth.
  function vista(x:number,y:number){
    switch(index*10+stage){
      case 1:
        for(let j=-1;j<=1;j++){frond(x+j*12,y);bloom(x+j*12,y-10,j?'#f6958d':snow);}
        break;
      case 2: tree(x,y,'#207461');break;
      case 3: archway(x,y);water(x,y,24);frond(x-16,y);break;
      case 4:
        for(let j=-1;j<=1;j++){
          const u=x+j*21,v=y-Math.abs(j)*5;
          box(u-9,v-12,19,13,wall);box(u+4,v-24,4,12,shade);peak(u,v-12,12,10,trim);
          for(const d of sides)box(u+d*5-2,v-9,4,5,shine);
          arch(u,v,2,6,black);
        }
        break;
      case 11:
        for(let j=-2;j<=2;j++){
          const v=y-11-(j%2)*4;
          box(x+j*9,v,2,y-v,leaf);bloom(x+j*9,v,snow,3);
        }
        break;
      case 12:
        archway(x,y);
        for(let j=-3;j<=3;j++)bloom(x+j*5,y-22+j*j,'#ed4168');
        break;
      case 13: hive(x,y-3);bloom(x-14,y,'#ffb863');break;
      case 14: tree(x,y,'#859734','#ff6e33');break;
      case 21: pine(x,y);break;
      case 22:
        oval(x,y,22,5,'#63a8cb');peak(x,y,17,12,snow,trim);peak(x+9,y,10,18,snow,light);
        break;
      case 23: for(let j=-2;j<=2;j++)gem(x+j*6,y,23-j*j*3);break;
      case 24:
        peak(x,y,33,26,wall,shade);peak(x,y-17,11,9,snow,light);
        peak(x+24,y,21,17,trim,wall);peak(x+24,y-12,6,5,snow,light);break;
      case 31: case 91:
        frond(x,y);
        for(const d of sides){
          line(x+4*d,y,x+7*d,y-17,lime,2);oval(x+10*d,y-18,4,4,lime);oval(x+10*d,y-18,2,2,leaf);
        }
        break;
      case 32:
        water(x,y,25);
        for(const d of sides){oval(x+d*10,y,9,3,leaf);bloom(x+d*10,y-4,'#ffa1c6');}
        break;
      case 33: bridge(x,y);frond(x-18,y);break;
      case 34: tree(x,y,leaf);frond(x,y);bloom(x-12,y-10,'#ff7243');break;
      case 41: deadTree(x,y);moon(x+17,y-4);break;
      case 42:
        for(let j=0;j<9;j++)box(x-17+j*4,y-13,4,13-Math.abs(j-4)*2,wall);
        oval(x,y-14,19,4,trim);gem(x+4,y-15,12);break;
      case 43:
        for(let j=-1;j<=1;j++){
          const u=x+16*j,v=y-6-j*4;
          line(u,v,u+18,v-17,trim,2);line(u,v,u+9,v-8,light);
          box(u-4,v,9,1,shine);box(u,v-4,1,9,shine);
        }
        break;
      case 44: moon(x,y);gem(x+13,y,14);break;
      case 51: deadTree(x,y);flame(x-9,y);break;
      case 52: honey(x,y-10,10);honey(x+14,y-6,6);line(x-5,y-18,x+2,y,shade,3);break;
      case 53: g.save();g.translate(0,2*y-26);g.scale(1,-1);pine(x,y);g.restore();break;
      case 54: moon(x,y);bolt(x+12,y-23);break;
      case 61: water(x,y,24);shell(x,y);break;
      case 62:
        box(x,y-25,2,21,shade);peak(x-2,y-8,12,16,shine,trim);
        for(let j=0;j<6;j++)box(x-19+j,y-6+j,39-2*j,1,j===0?light:shade);
        break;
      case 63: for(let j=-2;j<=2;j++)kelp(x+j*8,y-Math.abs(j)*2);break;
      case 64: shell(x,y);kelp(x+13,y);break;
      case 71: mill(x,y);break;
      case 72:
        tree(x,y,'#ac8dbb','#ffcf5b');
        for(let j=-1;j<=1;j++)oval(x+j*10,y-1,10,3,snow);
        break;
      case 73: peak(x-14,y,16,25,trim);peak(x+16,y,14,22,wall);bolt(x,y-24);break;
      case 74: case 92:
        for(const d of sides)post(x+d*31,y,22);
        for(let j=-30;j<=30;j++){
          const v=y-6-round(j*j/90);
          box(x+j,v,1,4,j%4?trim:shade);box(x+j,v-7,1,1,light);
          if(j%6===0)box(x+j,v-7,1,7,wall);
        }
        break;
      case 81: for(const d of sides)gem(x+d*6,y,d>0?15:22,snow);break;
      case 82: water(x,y,28);palm(x+9,y);break;
      case 83: tent(x,y);break;
      case 84: stone(x,y);break;
      case 93: log(x,y);break;
      case 94: tree(x,y,'#be7422','#ffbf38');break;
      case 101: gear(x,y-9,9);gear(x+14,y-6,6);gear(x-11,y-4,5);break;
      case 102:
        box(x-17,y-18,35,18,shade);box(x-15,y-11,31,7,black);
        for(let j=-3;j<=3;j++){
          box(x+5*j-2,y-21,5,9,j%2?'#b3344b':'#ffd983');
          oval(x+j*5,y-12,2,2,j%2?'#ee6658':shine);
        }
        gear(x,y-5,5);break;
      case 103: bridge(x,y);gear(x,y-15,6);break;
      case 104:
        box(x-23,y-12,45,10,shade);box(x-18,y-20,16,12,wall);box(x+11,y-22,6,10,shade);
        box(x-15,y-18,9,5,shine);box(x-20,y-21,20,2,trim);
        for(let j=-1;j<=1;j++)gear(x+j*14,y-4,4);
        box(x-31,y,63,2,trim);break;
      case 111: arch(x,y,10,21,shade);arch(x,y,8,20,trim);box(x-1,y-17,3,13,black);box(x-5,y-14,11,3,black);bloom(x+7,y,'#ff4960');break;
      case 112: tent(x,y);box(x-13,y-23,2,12,light);box(x-17,y-20,10,2,light);break;
      case 113: chalice(x,y);break;
      case 114: archway(x,y);bell(x,y-3);bloom(x-15,y,'#ff5972');break;
      case 121: flame(x,y);frond(x+12,y);break;
      case 122:
        cliff(x,y,13);oval(x,y-15,7,4,black);oval(x+5,y-20,4,4,black);
        box(x+7,y-21,6,2,trim);box(x+6,y-22,1,1,shine);line(x-5,y-15,x-14,y-10,black,3);break;
      case 123: skull(x,y,10);line(x+8,y-6,x+23,y-11,shine,2);break;
      case 124: for(let j=0;j<5;j++)oval(x,y-2-j*5,14-j*2,3,j%2?trim:shine);break;
    }
  }

  // Small architectural scenes inside the dungeon. On the walking surface
  // these are recessed mosaics, never collision objects or hazard indicators.
  function chamber(x:number,y:number){
    const step=stage-6;
    switch(index){
      case 0:
        if(step===0){archway(x,y);flame(x,y);}
        if(step===1){gear(x-8,y-12,10);gear(x+9,y-8,7);}
        if(step===2){
          box(x-6,y-14,13,14,wall);box(x-14,y-16,25,7,trim);
          box(x-18,y-17,30,2,shine);box(x-10,y-3,22,4,trim);
          line(x+5,y-15,x+16,y-25,light,3);line(x,y-24,x+7,y-17,shade,5);
        }
        if(step>=3){for(const d of sides)flame(x+12*d,y-5);chalice(x,y);flame(x,y-18);}
        break;
      case 1:
        if(step===0){honey(x,y-16,9);drip(x,y-10,9);oval(x,y,10,2,light);}
        if(step===1)hive(x,y);
        if(step===2){for(const d of sides)honey(x+d*8,y-7,7);honey(x,y-18,7);bloom(x,y-9,shine);}
        if(step>=3){honey(x,y-10,10);crown(x,y-5);}
        break;
      case 2:
        if(!step)for(let j=-2;j<=2;j++)gem(x+j*6,y,24-j*j*4);
        if(step===1){archway(x,y);for(let j=-2;j<=2;j++)line(x+4*j,y-21,x+4*j,y-9-j*j,light,2);}
        if(step===2){spire(x,y);glass(x,y-10,6);}
        if(step>=3){for(const d of sides)gem(x+d*10,y,23);crown(x,y-4);}
        break;
      case 3:
        if(!step){water(x,y,19);frond(x,y);}
        if(step===1)for(const d of sides){
          box(x+d*8-2,y-13,5,13,shine);oval(x+d*8,y-13,9,5,trim);
          box(x+d*8-6,y-15,3,2,light);box(x+d*8+2,y-13,2,2,light);
        }
        if(step===2){skull(x,y,11);frond(x-10,y);}
        if(step>=3){oval(x,y,17,3,light);chalice(x,y);flame(x,y-18);}
        break;
      case 4:
        if(!step)moon(x,y);
        if(step===1)for(const d of sides){gem(x+d*8,y,d===1?18:26);gem(x,y,12);}
        if(step===2){
          oval(x,y-11,12,12,trim);oval(x,y-11,9,9,black);
          line(x-21,y-5,x+20,y-18,light,2);
        }
        if(step>=3){
          oval(x,y-10,18,8,trim);oval(x,y-10,14,6,light);oval(x,y-10,4,7,black);
          box(x-2,y-14,2,2,shine);
        }
        break;
      case 5:
        for(let j=0;j<5;j++){
          const u=x+(j-2)*7;
          gem(u,y,10+([j,4-j,j%2*3,4-2*Math.abs(j-2),2][step])*4,spectrum[j]);
        }
        if(step===4)crown(x,y-11);
        break;
      case 6:
        if(!step){kelp(x-10,y);shell(x,y);}
        if(step===1){archway(x,y);kelp(x+13,y);}
        if(step===2){
          oval(x,y-22,4,4,light);oval(x,y-22,2,2,shade);
          box(x-1,y-19,3,18,light);box(x-8,y-16,17,2,light);
          for(const d of sides){line(x,y-2,x+11*d,y-8,light,2);peak(x+d*11,y-7,3,5,light);}
        }
        if(step>=3){shell(x,y);crown(x,y-13);}
        break;
      case 7:
        if(!step)mill(x,y);
        if(step===1){spire(x,y);flame(x,y-15);}
        if(step>=2){
          for(const d of sides)for(let j=0;j<5;j++)line(x+d*4,y-7-j*2,x+d*(12+j*3),y-9-j*4,j%2?light:trim,2);
          bolt(x,y-21);
        }
        break;
      case 8:
        if(!step)peak(x,y,26,22,light,trim);
        if(step===1)stone(x,y);
        if(step===2){
          arch(x,y,9,25,trim);oval(x,y-17,6,6,light);box(x-4,y-18,9,2,shade);
          for(let j=0;j<3;j++)box(x-8,y-10+4*j,17,2,wall);
        }
        if(step>=3){for(const d of sides)post(x+17*d,y,20);oval(x,y-14,10,10,light);oval(x,y-14,7,7,shine);}
        break;
      case 9:
        if(!step)log(x,y);
        if(step===1){archway(x,y);frond(x-12,y);frond(x+12,y);}
        if(step===2){tree(x,y,leaf,'#ffba42');}
        if(step>=3){tree(x,y,leaf);gem(x,y-6,15,shine);}
        break;
      case 10:
        if(!step){gear(x-9,y-11,10);gear(x+9,y-8,7);}
        if(step===1){post(x-12,y,26);post(x+12,y,26);box(x-9,y-18,19,7,trim);box(x-4,y-26,9,9,light);}
        if(step===2){box(x-1,y-25,2,18,light);gear(x,y-7,7);box(x-13,y-26,27,4,trim);}
        if(step>=3){gear(x,y-12,13);oval(x,y-12,10,10,shine);line(x,y-12,x+6,y-17,black,2);line(x,y-12,x-4,y-14,black,2);}
        break;
      case 11:
        if(!step)glass(x,y-12,12);
        if(step===1){archway(x,y);bell(x,y-2);}
        if(step===2)chalice(x,y);
        if(step>=3)for(let j=-3;j<=3;j++){post(x+6*j,y,29-5*Math.abs(j));box(x+6*j-2,y-23+5*Math.abs(j),4,2,black);}
        break;
      case 12:
        if(!step){arch(x,y,10,21,wall);box(x-1,y-16,3,12,light);box(x-5,y-12,11,3,light);}
        if(step===1){for(const d of sides)line(x-12,y-12+9*d,x+12,y-12-9*d,trim,3);skull(x,y-3,8);}
        if(step===2){skull(x,y,10);flame(x,y-17);}
        if(step>=3){skull(x,y,10);crown(x,y-16);}
        break;
    }
  }

  // Build a continuous edge out of a different material on each route.
  function bank(d:number){
    const edge=d<0?0:359;
    for(let y=28;y<202;y++){
      const w=round(9+3*Math.cos(y*.07)+4*Math.sin(y*.16+stage)+2*Math.sin(y*.37));
      const x=edge-d*w;
      box(x,y,d*(w+1),1,shade);box(x,y,d*4,1,wall);
      if(y%13<6)box(x,y,2,1,trim);
      if(y%17===0){
        if(index===6)kelp(x,y+8);
        if(index===7)for(let j=0;j<3;j++)oval(x+d*j*4,y+j*4,7,4,j?wall:trim);
        if(index===8)peak(x,y,7,8,trim,wall);
        if(index===9)frond(x,y+6);
        if(index===10)box(x-4,y,9,3,trim);
        if(index===11)bloom(x,y,'#b62c4e',3);
        if(index===12)cliff(edge,y,9);
      }
    }
  }

  function outskirts(){
    const id=index*10+stage;
    // Skylines, treelines and the occasional solitary landmark.
    if(id!==23)vista(180,27);
    if([1,2,4,11,14,21,24,31,34,42,63,71,83,84,91,94,102,111,112].includes(id)){
      for(const x of [125,242])if(!waterfalls.some(u=>Math.abs(u-x)<34))vista(x,x===125?25:29);
    }
    if(id===53)for(const x of [129,151,207,229])vista(x,27);
    if(id===41)for(const x of [103,133,146,225,266])deadTree(x,28);
    if(id===33 || id===103)for(const x of [85,275])bridge(x,27);
    if(id===104)box(0,27,360,2,trim);
    flush();
    // Shorelines and plants extend onto the playable surface in muted tones.
    for(const d of sides){
      const x=180+d*148,y=108+d*51;
      oval(x,y+2,22,4,shade);
      switch(id){
        case 1: case 11: case 12: case 14: case 21: case 31: case 34:
        case 61: case 72: case 91: case 94: case 111: case 122: case 124:
          vista(x,y);break;
        case 2: case 93: log(x,y);break;
        case 3: case 33: post(x,y,17);frond(x+9,y);break;
        case 4: case 101: case 103: case 104: gear(x,y-6,7);gear(x-10,y-4,4);break;
        case 13: case 52: honey(x,y-7,8);drip(x,y-2,6);break;
        case 22: case 23: case 24: gem(x,y,17);gem(x+6,y,10);break;
        case 32: case 82: case 92: frond(x,y);break;
        case 41: case 51: case 121: deadTree(x,y);break;
        case 42: case 43: case 44: case 53: case 54: gem(x,y,17);break;
        case 62: case 63: case 64: kelp(x,y);kelp(x+8,y+2);break;
        case 71: case 73: case 74: cliff(x,y,18);break;
        case 81: case 83: case 84: case 102: case 112: post(x,y,13);break;
        case 113: case 114: spire(x,y);bloom(x-7,y,'#ec475b');break;
        case 123: skull(x,y,7);break;
      }
    }
    flush(.64);

    // Mid-field details need to make sense even with the horizon off camera.
    if(id===1 || id===11 || id===12)for(let j=0;j<7;j++){
      const x=54+42*j,y=109+Math.cos(j*4+id)*47;
      frond(x,y);bloom(x,y-9,id===12?'#ff3d60':id===11?snow:'#ffce67');
      bloom(x+7,y-3,id===12?'#f4748a':snow,2);
    }
    if(id===21 || id===24)for(const d of sides){
      const x=180+d*89,y=110+d*42;
      oval(x,y,22,5,'#aee9ff');
      if(id===21){pine(x,y);pine(x+13,y+5);}
      else vista(x,y);
    }
    if(id===34 || id===91)for(let j=0;j<9;j++){
      const x=61+j*31,y=108+Math.cos(j*2)*47;
      if(id===91)vista(x,y);
      else {frond(x,y);bloom(x+6,y-7,'#ff8f49',2);}
    }
    if(id===82)for(const d of sides){
      const x=180+d*87,y=108+d*28;
      palm(x-44,y+20);palm(x+36,y-18);
      for(let j=-4;j<=4;j++)frond(x+j*10,y+32-j*j*.55);
    }
    if(id===81)for(let j=0;j<7;j++){
      const x=30+j*48,y=111+47*Math.sin(j*2);
      for(let k=0;k<13;k++){
        const u=x-24+k*4,v=y+Math.sin(k*.4)*4;
        box(u,v,5,3,snow);box(u,v+3,4,1,wall);
        if(k%4===0)peak(u,v,4,6,snow,'#88d0dd');
      }
    }
    if(id===61)for(let j=0;j<5;j++){
      const x=62+j*56,y=107+Math.cos(3*j)*44;
      water(x,y,30);water(x+14,y-7,21);kelp(x-22,y);shell(x+15,y);
    }
    if(id===63)for(let j=0;j<23;j++)kelp(48+j*12,103+Math.sin(3*j)*52);
    if(id===41 || id===51 || id===121)for(let j=0;j<7;j++){
      const x=44+j*44,y=116+Math.cos(3*j)*44;
      if(id===41)deadTree(x,y);
      else {oval(x,y,14,4,wall);flame(x,y);}
    }
    if(id===74)for(const y of [69,149]){
      for(let x=55;x<305;x+=6){
        const v=y+11*Math.cos((x-180)/43);
        box(x,v,5,12,trim);box(x,v,5,1,shine);
        if(x%4===1)box(x,v-7,2,19,wall);
        box(x,v-7,6,1,light);
      }
    }
    if(id===83 || id===112 || id===102)for(const d of sides) {
      const x=180+83*d,y=105+d*43;
      oval(x,y,24,5,shade);vista(x,y);
      if(id!==102)flame(x-21,y+4);
    }
    if(id===84 || id===114)for(let j=0;j<4;j++)vista(72+72*j,110+Math.cos(j*3)*40);
    if(id===111)for(let j=0;j<8;j++)vista(69+j*32,110+Math.cos(j*3)*44);
    if(id===123){
      skull(61,112,15);
      for(const d of sides)for(let j=0;j<3;j++)line(58,98,43+j*6,81+d*j*2,trim,2);
    }
    if(id===14 || id===72 || id===94)for(let j=0;j<8;j++){
      const x=66+32*j,y=113+Math.cos(j*3)*42;
      oval(x,y,17,4,shade);vista(x,y);
    }
    if(id===71)for(const d of sides){
      const x=180+d*88,y=120+d*37;
      oval(x,y,22,4,shade);mill(x,y);
      for(let k=0;k<7;k++)line(x-18,y+k*3,x+19,y+k*3,trim);
    }
    flush(.32);
  }
  function approach(){
    // Paths follow the construction of the threshold itself.
    for(const d of sides){
      for(let j=0;j<16;j++){
        const y=38+10*j, w=40+5*j,x=180+d*w;
        switch(index){
          case 0: case 10:
            box(x-7,y,15,10,shade);box(x-6,y,13,2,trim);
            if(index===0)box(x-3,y+3,7,6,light);
            else {box(x-4,y+1,9,8,light);box(x-2,y+2,5,6,wall);}
            break;
          case 1:
            for(let k=0;k<3+(j>>2);k++){
              if(k>1 && (j*7+k)%4===0)continue;
              const u=x-d*9*k;
              cell(u,y+6*(k%2)+5,5,trim);cell(u,y+6*(k%2)+5,4,k%3===0?light:wall);
            }
            break;
          case 2:
            line(x,y,x+d*5,y+10,light,2);
            line(x,y,x-d*(12+j),y+6,trim);
            if(j%3===0)line(x,y,x+d*18,y+21,shine);
            break;
          case 4:
            for(let k=0;k<4;k++)box(x+d*(12+8*k)*Math.sin(j*.5),y+k,2,2,k===0?shine:trim);
            break;
          case 6: case 8:
            if(index===6 && j%5===4)continue;
            box(180-w,y,w*2,9,wall);box(180-w,y,w*2,2,trim);
            box(x-5,y,11,9,light);box(180+14*(j%3-1),y,1,9,shade);
            break;
          case 7:
            line(x,y,x+d*5,y+10,light,2);line(180,y,x,y,wall,6);
            if(j%3===0)box(x-2,y-8,5,14,trim);
            break;
          case 9:
            for(let k=0;k<3;k++){
              const root=(n:number)=>180+d*(w+5*n+k*11+Math.sin((j+n)*.8+k)*13);
              line(root(0),y,root(1),y+10,bark,5);line(root(0),y,root(1),y+10,trim);
            }
            break;
          case 11:
            box(180,y,d*w,10,'#9d193c');
            line(x,y,x+d*5,y+10,shine,2);line(x-d*6,y,x-d,y+10,trim);
            break;
          case 12:
            if(j%2===0){
              line(x,y,x+d*23,y+4,trim,5);line(x+d*23,y+4,x+d*33,y+13,trim,4);
              line(x+d*33,y+13,x+d*25,y+18,shine,2);
            }
            break;
        }
      }
      if(index===1){
        for(const [u,y,r] of (d<0 ? [[89,62,4],[100,58,2],[123,117,3],[132,123,4]] : [[81,51,2],[114,90,5],[125,84,3],[137,158,3]])){
          const x=180+d*u;
          frond(x,y);bloom(x,y-10,r%2?shine:'#ff986a',r);
        }
      }
      if(index===9 || index===3)for(let j=0;j<5;j++)frond(180+d*(81+16*j),57+29*j);
      if(index===4)for(let j=0;j<4;j++)gem(180+d*(74+j*19),70+j*34,17+j*3);
    }
    if(index===2)for(const d of sides)for(let j=0;j<3;j++){
      const x=180+d*(74+31*j),y=74+46*j;
      oval(x,y,24,5,trim);
      for(let k=-2;k<=2;k++)gem(x+7*k,y,28-4*Math.abs(k));
      for(let k=0;k<3;k++)line(x,y,x-11-k*5,y+5+k,shine);
    }
    if(index===4)for(let j=0;j<9;j++){
      const x=180+61*Math.sin(2*j),y=47+j*16;
      box(x-3,y,7,1,light);box(x,y-3,1,7,shine);
      if(j)line(180+61*Math.sin(2*j-2),y-16,x,y,trim);
    }
    flush(index===1?.34:.24);
    threshold();flush();
  }

  function interior(){
    // Recessed bays, linked by the hall's piping, ribs or stonework.
    // Keep the guardian's engraving completely clear.
    if(stage<10){
      // Forms underfoot: coral beds, thunderbolts, the buried sun,
      // spreading roots, timing wheels, stained glass and a rib vault.
      if(index>=6)for(const d of sides){
        const x=180+d*(stage===8?55:76),y=102+d*(stage-8)*24;
        switch(index){
          case 6:
            for(let j=-2;j<=2;j++){
              oval(x+j*11,y+3*j,11,3,shade);kelp(x+j*11,y+3*j);
            }
            break;
          case 7:
            for(let j=0;j<3;j++){
              const u=x+j*11*d;
              line(u-18,y-30,u+6,y-4,light,3);line(u+6,y-4,u-4,y,trim,4);line(u-4,y,u+13,y+26,light,2);
            }
            break;
          case 8:
            for(let i=0;i<14;i++) {
              const a=i*Math.PI/7;
              line(x,y,x+28*Math.cos(a),y+22*Math.sin(a),light,2);
            }
            oval(x,y,16,14,wall);oval(x,y,13,11,light);break;
          case 9:
            for(let j=0;j<4;j++){
              const u=x+24*d,v=y+j*14-19;
              line(x+110*d,v-j*10,u,v,shade,6);line(u,v,x-23*d,v+j*6,trim,3);
              frond(x-26*d,v+j*6);
            }
            break;
          case 10:gear(x,y,19);gear(x-32*d,y+3,12);break;
          case 11:glass(x,y,21);break;
          case 12:
            for(let j=-2;j<=2;j++){
              const u=x+10*j;
              box(u,y-4,9,9,trim);
              for(const k of sides)line(u,y,u-8,y+k*(30-3*j*j),trim,3);
            }
            break;
        }
      }
      flush(.17);
      for(const d of sides){
        const x=180+d*[126,106,115,86][stage-6],y=[79,132,102,66][stage-6];
        if(stage===7){
          for(const n of [-1,1]){
            const u=x+n*17;
            line(u,0,u,203,shade,4);line(u,0,u,203,trim);
            for(let v=8;v<=203;v+=14)box(u-1,v,6,2,light);
          }
        }else if(stage===8){
          for(const n of sides){
            line(x,y,x+d*48,y+n*49,wall,6);
            line(x,y,x+d*48,y+n*49,light);
            line(x+d*48,y+n*49,180+d*180,y+n*49,trim,3);
          }
        }else if(stage===9){
          for(let j=0;j<16;j++){
            const u=x+d*2*j,v=58+9*j;
            box(u-3,v,8,9,shade);box(u-3,v,7,2,trim);box(u,v+2,2,6,light);
          }
        }
        arch(x,y,23,36,trim);arch(x,y-1,21,33,shade);
        chamber(x,y-3);box(x-25,y,51,3,wall);box(x-24,y,49,1,light);
      }
      flush(.31);
    }
    for(const d of sides){
      const x=180+d*(stage===10?119:75);
      box(x-25,0,51,26,shade);box(x-26,24,53,3,trim);
      chamber(x,24);
    }
    flush(.69);
  }

  if(index>=6 && stage<=5){
    for(const d of sides)bank(d);
    flush(.85);
  }
  if(stage<=4)outskirts();
  else if(stage===5)approach();
  else interior();
}
