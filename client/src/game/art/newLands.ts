import type Phaser from 'phaser';
import type { mapForFloor } from '../data/maps';

type Theme = ReturnType<typeof mapForFloor>;
// Sky, horizon, skyline, paving shadow, paving, secondary material, trim, light.
// Terraces have distinct times of day and paving palettes, then sink underground.
const inks = [
  [
    '217eb5 d9ffec 337592 193f52 2c6269 2d9084 7ad6b3 ffcf8a',
    '43679e ffc3ae 583f76 293450 3d536f 815c78 db8185 ffdcba',
    '067c92 76ece4 146073 0c354c 16556a 14839a 4be3e9 bbfafd',
    '453788 f48ab7 532f69 21223b 3f395c 6b507d dca1b3 feeaca',
    '0e2763 57bbe7 283f6c 132448 204266 246f93 45cbcb c4fbec',
  ],
  [
    '485990 edddeb 615d9d 302f4f 52476c 71669a cf9fe4 fff3b0',
    '0f467a c6e2ee 37587b 21344a 335468 426d85 6bb2c1 d4edff',
    '92537b ffbd94 643c65 37293b 524056 865665 e09c81 fff2bf',
    '19295b 5d9ed7 283b70 182743 264363 4969a5 8acbff e8f9ff',
    '1f194d ab72cd 3b2764 201a3b 37305b 655191 bb93ff ffe89d',
  ],
  [
    'f8865c ffe8a4 b0584f 683532 995637 b36c43 e99d55 fce09d',
    '4285ac f9f0c1 b6754a 563039 744139 9b5840 c98949 f8c96f',
    'e7644f ffb96d 983947 522540 793e40 984643 e77b5b ffcc75',
    '484280 e58f99 633e6c 412a44 63415a 80536c ba7177 f4c791',
    '2f2261 7a72b8 392e63 302442 4b3754 6f4b6a c9936b ffde91',
  ],
  [
    '246578 ffe6a5 3a7452 17382e 285845 4a8651 98c258 ffda72',
    '588abe a8ffd2 45765e 263c39 465744 819a53 9bd477 f3eeb9',
    '3f5d75 e78e81 4d7556 203531 365645 506c37 c98734 f9c871',
    'b5645b ffe27b 764c39 3a302e 545030 846730 e9aa3b ffe388',
    '352f60 be80c2 27494c 142a34 1c493e 387262 a9e861 efffd3',
  ],
  [
    '679dbe ead3af 655457 372d35 60464a 8e5c47 db8950 ffd88f',
    '2995a3 fffa97 986148 482832 68413e 956648 d9974a f7f4ad',
    'd46249 ffc775 65393f 392434 5a3142 9d4942 ff9e4a fcebc7',
    '425071 ef7966 523647 332733 4c354a 75607a f19461 fff2a6',
    '21153e db8bce 502d54 201d29 3c3549 684f59 f89753 adfeff',
  ],
  [
    'a44567 fb9c7d 632442 3c2037 62293f 8f374a ef565d ffe5b3',
    '715385 eda7ae 512949 351a30 49283a 7e344a dd4957 f6cf8c',
    '963453 f49568 5a2a48 321935 5c2639 a63345 d1555f fed28d',
    '34255c ef789b 5c2858 291a31 462542 77385b d84b89 fdd982',
    '230c37 af395f 481531 2c1721 4e1838 842949 ff3549 f9af68',
  ],
  [
    '176068 8aebcc 245859 163234 214946 456950 9bcf7b edfdcc',
    '475e85 dbe0cc 424567 282434 383853 675b72 acafd1 e6ddc7',
    '375191 b9fff0 345573 243145 315168 48697b 96e5cf ecfff8',
    '574277 b8cbca 414255 252434 373746 555361 cab7ab ffeec9',
    '20183a 77d7ae 2e4153 141c2b 203041 386464 6feaab fff0d2',
  ],
];
const relics = [
  // A trident, a split thunderbolt and a winged sun.
  ['...y...','y..y..y','y..y..y','yyyyyyy','...c...','..cyc..','...y...','...c...'],
  ['....ll.','...ll..','..ll...','.lllll.','...ll..','..ll...','.l.....'],
  ['y...l...y','cyclllcyc','.cclylcc.','..clllc..','....c....','...cyc...'],
  ['y.....y','yy.l.yy','.yyyyy.','..cyc..','y..y..y','.yylyy.','...c...'],
  ['..yyy..','.y...y.','y..l..y','y..lll.','y.....y','.y...y.','..yyy..'],
  ['y..l..y','yllllly','.yllly.','..yyy..','...y...','..yyy..'],
  ['.yyyyy.','yllllly','yl.l.ly','yll.lll','.yyyyy.','..y.y..'],
];

export function paintLands(ctx: CanvasRenderingContext2D, theme: Theme, rng: Phaser.Math.RandomDataGenerator) {
  const { stage: s, index, boss } = theme;
  const i = index-6, open = s<=5, chamber = s===10;
  const [sky, horizon, ridge, dark, tile, mid, trim, glow] = open ?
    inks[i][s-1].split(' ').map(c=>'#'+c) :
    [theme.base, theme.tile, theme.edge, theme.base, theme.tile, theme.edge, boss.color, 'light' in boss ? boss.light : '#fff'];
  const rect = (x:number,y:number,w:number,h:number,c:string) => {
    ctx.fillStyle=c;
    ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  const rand = (n:number) => rng.between(0,n);
  const oval = (x:number,y:number,a:number,b:number,c:string) => {
    for(let dy=-b;dy<=b;dy++){
      const w=Math.round(a*Math.sqrt(1-dy*dy/(b*b)));
      rect(x-w,y+dy,2*w+1,1,c);
    }
  };
  const ring=(x:number,y:number,a:number,b:number,c:string,thick=1) => {
    for(let j=0;j<7*a;j++){
      const t=j*Math.PI*2/(7*a);
      rect(x+a*Math.cos(t),y+b*Math.sin(t),thick,thick,c);
    }
  };
  const line=(x:number,y:number,u:number,v:number,c:string,w=1)=>{
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))));
    for(let k=0;k<=steps;k++)rect(x+(u-x)*k/steps,y+(v-y)*k/steps,w,w,c);
  };
  const mark=(x:number,y:number,k=1)=>{
    const pixels=relics[i];
    pixels.forEach((row,j)=>[...row].forEach((p,m)=>{
      if(p!=='.')rect(x+(m-Math.floor(row.length/2))*k,y+j*k,k,k,p==='l'?glow:p==='y'?trim:mid);
    }));
  };
  const arch=(x:number,y:number,h:number,c:string)=>{
    for(const d of [-1,1]){
      rect(x+d*7-2,y-h,5,h,c);
      rect(x+d*7-3,y-2,7,3,c);
      line(x+d*7,y-h,x,y-h-5,c,3);
    }
  };
  const pyramid=(x:number,y:number,h:number,c:string)=>{
    for(let j=0;j<h;j++) {
      rect(x-j,y-h+j,2*j+1,1,c);
      rect(x-j,y-h+j,j+1,1,'#150e282b');
    }
  };
  const sail=(x:number,y:number,c:string)=>{
    rect(x-10,y-2,21,2,c);rect(x-8,y,16,2,c);rect(x,y-14,1,14,c);
    for(let j=0;j<10;j++)rect(x+2,y-13+j,1+Math.round(j*.68),1,c);
  };
  const tower=(x:number,y:number,h:number,c:string)=>{
    rect(x-4,y-h,9,h,c);rect(x-6,y-h,13,3,c);
    pyramid(x,y-h,6,c);rect(x,y-h+4,1,3,glow);
  };
  const coral=(x:number,y:number,c:string)=>{
    rect(x,y-12,2,13,c);
    for(const d of [-1,1]){
      line(x,y-2,x+5*d,y-6,c,2);rect(x+5*d,y-10,2,5,c);rect(x+5*d,y-10,2,2,glow);
    }
  };
  const tree=(x:number,y:number,h:number,c:string)=>{
    rect(x-2,y-h,5,h,c);line(x-8,y-h+2,x,y-5,c,2);line(x+7,y-h,x,y-5,c,2);
    oval(x-5,y-h,7,5,c);oval(x+6,y-h,7,6,c);oval(x,y-h-4,8,6,c);
    rect(x-5,y-h-9,8,1,trim);
  };
  const gear=(x:number,y:number,r:number,c:string)=>{
    for(let n=0;n<12;n++){
      const a=n*Math.PI/6;
      rect(x+r*Math.cos(a)-2,y+r*Math.sin(a)-2,5,5,c);
      if(n%2===0)line(x,y,x+r*Math.cos(a),y+r*Math.sin(a),c,2);
    }
    ring(x,y,r-1,r-1,c,3);oval(x,y,4,4,c);oval(x,y,2,2,dark);
  };
  const rose=(x:number,y:number,r:number,c:string)=>{
    for(let n=0;n<8;n++){
      const a=n*Math.PI/4;
      ring(x+.6*r*Math.cos(a),y+.6*r*Math.sin(a),Math.ceil(.34*r),Math.ceil(.34*r),c);
    }
    ring(x,y,r+2,r+2,c);ring(x,y,r/3,r/3,c);oval(x,y,2,2,c);
  };
  const skull=(x:number,y:number,c:string)=>{
    oval(x,y,6,5,c);rect(x-4,y+4,9,4,c);
    for(const d of [-1,1]){rect(x+d*3-1,y,3,2,dark);rect(x+d*2,y+5,1,3,dark);}
    rect(x,y+3,1,1,dark);
  };
  const mill=(x:number,y:number,h:number,c:string)=>{
    rect(x-1,y-h,3,h,c);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2+.39;
      line(x,y-h,x+9*Math.cos(a),y-h+9*Math.sin(a),c,2);
    }
    rect(x,y-h,2,2,glow);
  };
  rect(0,0,360,203,tile);
  // Different horizons and landmarks keep each balcony identifiable.
  if(open){
    rect(0,0,360,27,sky);
    for(let j=0;j<10;j++){
      ctx.globalAlpha=.1*j;
      rect(0,j*2+6,360,2,horizon);
    }
    ctx.globalAlpha=1;
    const sun=26+((i*53+s*107)%301);
    oval(sun,12,9,9,glow);
    if(s>=4)oval(sun+4,10,8,8,sky);
    for(let j=0;j<35;j++)rect(rand(359),rand(16),rand(12)+1,1,glow+'85');
    for(let j=0;j<10;j++) {
      const x=j*40-4+rand(8), h=6+rand(13);
      if(i===0){
        if((s+j)%3===0)sail(x,22,ridge);
        else if(s===3||s===5)arch(x,26,h,ridge);
        else tower(x,26,h,ridge);
      } else if(i===1) {
        pyramid(x,26,h+4,ridge);
        pyramid(x,26-h+2,6,glow);
        if((s+j)%4===1)rect(x+13,14,16,2,horizon);
      } else if(i===2){
        if((j+s)%4===1)tower(x,26,h+1,ridge);
        else pyramid(x,26,h,ridge);
      } else if(i===3) tree(x,27,h,ridge);
      else if(i===4) {
        rect(x-18,26-h,34,h,ridge);rect(x-8,20-h,7,8,ridge);
        rect(x+5,19-h,5,8,ridge);
        for(let p=0;p<5;p++)rect(x-14+p*6,29-h,3,3,horizon);
      } else if(i===5) {
        tower(x,26,h,ridge);arch(x+15,26,8,ridge);
        rect(x-2,18-h,5,1,ridge);rect(x,15-h,1,6,ridge);
      } else {
        for(let n=0;n<5;n++)rect(x+n*5,29-h+n*2,5,h,ridge);
        if(j%2===1)skull(x+6,17,ridge);
      }
    }
    // Landmarks progress from the outskirts to the guardian gate.
    for (let n=0;n<3;n++) {
      const x=54+n*124;
      if(i===0){
        if(s===2)sail(x,22,dark);
        if(s===3)coral(x,24,dark);
        if(s===4){oval(x,19,6,5,trim);oval(x-1,17,2,2,glow);}
      }
      if(i===1 && s===1)mill(x,27,15,dark);
      if(i===1 && s===2 || i===2 && s===2)tree(x,27,10,dark);
      if(i===1 && s===4 || i===4 && s===3)for(let j=-1;j<=1;j++)arch(x+j*17,28,12,dark);
      if(i===2 && s===3 || i===5 && s===2){pyramid(x,24,12,dark);pyramid(x,24,5,trim);}
      if(i===2 && s===4 || i===1 && s===5)tower(x,24,17,dark);
      if(i===3 && s===3){rect(x-26,17,52,7,dark);oval(x,19,5,4,trim);oval(x,19,3,2,mid);}
      if(i===4 && s<=2)gear(x,17,6,dark);
      if(i===5 && (s===1||s===4))rose(x,15,6,dark);
      if(i===6 && s===4)for(let k=0;k<4;k++)oval(x,22-k*4,10-k*2,2,dark);
      if(s===5){arch(x,27,16,dark);mark(x,11);}
    }
    rect(0,24,360,4,dark);
    rect(0,24,360,1,trim);
  }
  ctx.save();
  ctx.beginPath();ctx.rect(0,open?28:0,360,203);ctx.clip();
  // The playfield stays subdued. Detailed masonry lives at the boundaries.
  ctx.globalAlpha=.55;
  if(i===0){
    // Breakers, scalloped mosaics, ruined aqueducts and spiral currents.
    for(let j=0;j<203;j+=9)for(let x=0;x<360;x+=2){
      const phase=s%3===0?Math.hypot(x-180,j-111)/13:x/(9+s)+j*.07;
      const y=j+Math.sin(phase)*3+Math.sin(x/45+s)*4;
      rect(x,y,2,1,dark);
      if(Math.sin(phase)>.45)rect(x,y+1,2,1,mid);
    }
    if(!chamber)for(let n=0;n<(s%3)+2;n++){
      const x=(51*s+127*n)%358,y=39+(s*37+n*49)%140;
      if(s===2||s===6||s===9){
        for(let j=-6;j<=6;j++)rect(x-19,y+j*5,40,4,j%2?dark:mid);
      } else for(let k=1;k<=4;k++)ring(x,y,13*k,8*k,mid);
    }
    for(let j=0;j<65;j++)rect(rand(359),rand(202),rand(9)+2,1,trim+'6a');
  } else if(i===1){
    // Slabs cut by diagonal quartz veins and arcs of the lightning rotor.
    for(let y=0;y<220;y+=18)for(let x=-(y%36);x<360;x+=40){
      rect(x,y,39,17,dark);rect(x+2,y+2,34,13,tile);
      rect(x+3,y+1,23,1,mid);rect(x+18,y+14,14,1,dark);
    }
    for(let j=0;j<4;j++){
      const x=20+((s*37+j*95)%330),y=28+((s*51+j*89)%145);
      if(s%2===0 || chamber)for(let d=0;d<3;d++)ring(x,y,22+d*3,18+d*2,mid);
      else for(let n=0;n<7;n++)line(x+n*9,y+(n%2)*9,x+n*9+9,y+9-(n%2)*9,mid,2);
    }
  } else if(i===2){
    // Wind-carved dunes and the compass rose of the buried sun.
    for(let j=-8;j<226;j+=5)for(let x=0;x<360;x+=2){
      const y=j+(s%2?1:-1)*Math.sin((x+j*.54)/(15+s*3))*9+Math.cos(x/52)*8;
      rect(x,y,2,1,j%3?mid:dark);
    }
    if(!chamber)for(let j=0;j<(s%4)+1;j++){
      const x=35+((s*79+j*177)%290), y=51+((s*61+j*53)%107);
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6;
        line(x+11*Math.cos(a),y+11*Math.sin(a),x+32*Math.cos(a),y+32*Math.sin(a),dark,2);
      }
      ring(x,y,23,23,mid,2);ring(x,y,11,11,dark);
    }
  }
  if(i===3) {
    for(let j=0;j<220;j++)oval(rand(360),rand(203),3+rand(10),1+rand(4),j%3?dark:mid);
    for(let j=0;j<16;j++){
      const x=(s*93+j*29)%362,y=rand(203);
      for(const r of [10,14,17])ring(x,y,r,r*.7,mid);
    }
  } else if(i===4){
    for(let j=0;j<6;j++)for(let k=0;k<10;k++){
      const x=k*37,y=j*38;
      rect(x,y,35,36,dark);rect(x+1,y+1,33,32,tile);rect(x+2,y+1,31,1,mid);
      for(const n of [2,31])rect(x+n,y+4,2,2,mid);
    }
    if(!chamber)for(let j=0;j<9;j++)gear((j*83+29*s)%345,(j*61+40*s)%191,8+rand(16),mid);
  } else if(i===5){
    for(let x=-220;x<580;x+=20){
      line(x,0,x+203,203,dark);line(x,0,x-203,203,dark);
    }
    for(let y=20;y<=200;y+=40)for(let x=20;x<360;x+=40)rect(x-2,y-2,4,4,mid);
    if(!chamber)for(let n=0;n<3;n++) rose(n*113+67,101+38*Math.sin(n*2+s),s*2+10,mid);
  } else if(i===6){
    for(let x=0;x<360;x+=13)for(let y=0;y<240;y+=31){
      const v=y-(x%2===0?14:0);
      rect(x,v,12,29,dark);rect(x+1,v+1,10,27,tile);rect(x+2,v+1,8,1,mid);
    }
    if(!chamber)for(let j=0;j<7;j++)skull(16+rand(315),30+rand(158),mid);
  }
  // Ruins and pilgrimage sites. These are floor inlays rather than obstacles.
  const relic=(x:number,y:number)=>{
    if(i===0) arch(x,y+8,14,mid);
    if(i===1) {pyramid(x,y+8,12,mid);line(x,y-4,x,y-14,trim,2);}
    if(i===2) {rect(x-3,y-8,7,17,mid);pyramid(x,y-8,4,trim);rect(x-6,y+8,13,3,dark);}
    if(i===3) tree(x,y+9,11,mid);
    if(i===4) gear(x,y,10,mid);
    if(i===5) rose(x,y,10,mid);
    if(i===6) skull(x,y,mid);
  };
  const dais=(x:number,y:number)=>{
    oval(x,y,32,18,dark);
    ring(x,y,30,16,mid,2);mark(x,y-7,2);
  };
  if(!chamber){
    if(s===2){
      // Wharf jetties, orchard, oasis, treetop planks, stalls, tents and crags.
      if(i===0)for(let x=54;x<=330;x+=83){
        const top=x%2?28:124;
        for(let y=top;y<top+72;y+=6){rect(x-19,y,38,5,mid);rect(x-16,y,31,1,tile);}
        for(const d of [-1,1])rect(x+17*d,top,3,72,dark);
      }
      if(i===2)for(const d of [-1,1]){
        const x=180+d*87,y=108+d*28;
        oval(x,y,62,32,dark);oval(x,y,57,28,ridge);ring(x,y,53,25,mid);
        for(let k=0;k<4;k++)tree(x+40-k*26,y+22,13,mid);
      }
      if(i===3)for(let x=0;x<=360;x+=7){
        const y=101+42*Math.sin(x/57+3);
        rect(x,y-10,6,21,dark);rect(x,y-9,5,18,mid);rect(x+1,y-4,1,7,tile);
      }
      if(i!==0&&i!==2&&i!==3)for(let j=0;j<12;j++){
        const x=41+j%6*55,y=68+78*Math.floor(j/6)+12*Math.cos(i+j);
        if(i===1)tree(x,y,14,mid);
        if(i===4){
          rect(x-17,y,35,11,dark);
          for(let k=-3;k<=3;k++)rect(x-2+k*5,y-5,5,8,k%2?mid:tile);
          gear(x,y+6,4,tile);
        }
        if(i===5){pyramid(x,y,16,mid);pyramid(x,y,7,dark);}
        if(i===6){
          for(let d=0;d<4;d++)rect(x+d*4,y-d*4,4,8+d*4,mid);
          line(x-3,y-13,x+1,y-10,trim);line(x+1,y-10,x+6,y-13,trim);
        }
      }
    } else if(s===6){
      // Encircling tidal bands, fractured vaults or intermeshed wheels.
      if(i%3===0)for(let j=0;j<3;j++){
        const x=74+j*108,y=101+52*Math.cos(j*2+i);
        for(let r=16;r<=60;r+=11)ring(x,y,r,r*.7,mid,2);
        relic(x,y);
      }
      if(i===1||i===5)for(let j=0;j<3;j++){
        for(let x=0;x<360;x+=40){
          const y=45+j*57+Math.sin((x/40+i)*2)*21;
          line(x,y,x+40,45+j*57+Math.sin((x/40+1+i)*2)*21,mid,2);
          if(x%80===0)relic(x,y);
        }
      }
      if(i===4)for(let j=0;j<5;j++)gear(35+j*72,101-31*Math.cos(j*2),34,mid);
      if(i===2)for(let j=0;j<6;j++)pyramid(26+j*61,103+36*Math.cos(j*2),41,mid);
    } else if(s===7){
      const count=6+i;
      for(let j=0;j<count;j++){
        const t=j*Math.PI*2/count+i;
        const x=180+128*Math.cos(t),y=101+70*Math.sin(t);
        line(180,101,x,y,dark,2);oval(x,y+5,17,9,dark);relic(x,y);
      }
      dais(180,101);
    } else if(s===4){
      for(let j=0;j<6;j++)for(const side of [-1,1]){
        const x=40+j*56,y=106+side*(49+15*Math.cos(j+i));
        if(i===0){
          for(const d of [-1,1])line(x,y+6,x+d*12,y-2,mid,3);
          oval(x,y-3,4,4,trim);oval(x-1,y-4,2,2,glow);
        } else if(i===1)arch(x,y+12,16,mid);
        else if(i===4) {rect(x-28,y,57,2,mid);rect(x-28,y+6,57,2,mid);gear(x,y+3,6,dark);}
        else if(i===5){oval(x,y,7,7,mid);rect(x-10,y+5,21,3,mid);oval(x,y+9,3,2,trim);}
        else if(i===6)for(let k=0;k<4;k++)oval(x,y-k*4,10-k*2,2,mid);
        else relic(x,y);
      }
    } else if(s===8){
      for(let j=0;j<5+i%3;j++){
        const x=47+j*268/(4+i%3),y=102+54*Math.cos(j*2.5+i);
        dais(x,y);
        relic(x,202-y);
      }
    } else if(s===9){
      // Processional mosaics break at the guardian seal in the next chamber.
      for(let j=0;j<12;j++){
        const t=j*Math.PI/6;
        const r=1+.4*Math.cos((i+2)*t+i);
        const x=180+100*r*Math.cos(t),y=101+57*r*Math.sin(t);
        line(180,101,x,y,dark,4);
        ring(x,y,18,10,mid,2);relic(x,y);
      }
      dais(180,101);
    } else if(s===3){
      if(i===0)for(let j=0;j<28;j++)coral(rand(360),48+rand(144),mid);
      if(i===3){
        for(let j=0;j<30;j++){
          const x=66+j*8,y=60+j*3;
          oval(x,y,20,14,dark);ring(x,y,19,14,mid);
          if(j%5===0)tree(x,y-5,19,mid);
        }
      }
      if(i===1)for(const d of [-1,1]){
        for(let j=0;j<16;j++){
          const x=180+d*(j*8+16),y=40+j*10;
          line(x,y,x-d*7,y+9,dark,4);
          line(x-d*7,y+9,x+d*8,y+10,mid,3);
        }
      }
      if(i===2)for(let n=0;n<9;n++){
        const x=40+n*35,y=110+45*Math.sin(n*2);
        pyramid(x,y,16,mid);
        pyramid(x,y,9,dark);
        line(x-19,y+1,x+19,y+1,tile,3);
      }
      if(i===4)for(const y of [65,157]){
        rect(16,y-4,328,9,dark);rect(16,y-4,328,2,mid);
        for(let x=44;x<349;x+=54)arch(x,y+32,20,mid);
      }
      if(i===5)for(let n=0;n<6;n++){
        const x=46+n*54,y=110+42*Math.sin(n*2);
        oval(x,y-8,12,8,dark);rect(x-14,y-12,29,4,mid);
        rect(x-2,y,5,12,mid);rect(x-8,y+10,17,3,mid);
      }
      if(i===6)for(let j=0;j<20;j++){
        const x=65+j*12,y=113+Math.sin(j/3)*22;
        oval(x,y,8,5,mid);
        for(const d of [-1,1])line(x,y,x+5,y+d*(21+12*Math.sin(j/5)),mid,3);
      }
    } else if(s===5){
      for(let x=24;x<360;x+=52)for(const y of [54,176])mark(x,y,2);
    }
  }
  ctx.restore();
  for(let k=0;k<1230;k++)rect(rand(359),rand(202),1+rand(1),1,k%2?'#ffffff0d':'#15062222');
  if(!open)for(let x=0;x<360;x+=18){
    rect(x,0,17,9,dark);rect(x,7,17,2,mid);
    if(x%36===0)mark(x+8,0);
  }
  for(const d of [-1,1]){
    const x=d===1?348:11;
    rect(x-2,open?26:0,5,203,dark);
    for(let j=0;j<5;j++){
      const y=39+j*36+((s+j)%3)*4;
      if(i===0){
        if(j%2===0)coral(x,y+4,trim);
        else arch(x,y+6,13,mid);
      } else if(i===1){
        pyramid(x,y+4,10,mid);line(x,y-4,x,y-17,trim,2);
        rect(x-3,y-13,8,2,trim);rect(x-1,y-19,4,4,glow);
      } else if(i===2){
        rect(x-4,y-5,9,18,mid); pyramid(x,y-5,5,trim);
        mark(x,y-4);
      } else if(i===3){
        tree(x,y+12,17,mid);oval(x-3,y-8,5,4,trim);
      } else if(i===4){
        rect(x-6,y-11,13,23,mid);
        rect(x-4,y-11,9,23,dark);
        gear(x,y,7,mid);ring(x,y,6,6,trim);oval(x,y,2,2,glow);
      }
      else if(i===5)rose(x,y,7,trim);
      else {skull(x,y,trim);rect(x-1,y-8,3,3,glow);}
    }
  }
  rect(0,198,360,5,dark);
  for(let x=0;x<360;x+=16)rect(x,199,14,2,mid);
  if(chamber && 'art' in boss){
    // Guardian floors are engraved in the stone, leaving the foreground
    // contrast for moving hazards. Each engraving follows its own geometry.
    ctx.save();
    ctx.globalAlpha=.27;
    if(i===0){
      // A nautilus shell with curling chambers.
      for(let j=0;j<640;j++){
        const a=j/32,r=14+j/5;
        rect(180+r*Math.cos(a),101+r*.61*Math.sin(a),3,2,trim);
        if(j>200 && j%17===0)line(180+r*Math.cos(a),101+r*.61*Math.sin(a),
          180+(r-39)*Math.cos(a+.2),101+(r-39)*.61*Math.sin(a+.2),mid,2);
      }
    }else if(i===1){
      // Swept pinions split by a fork of lightning.
      for(const d of [-1,1])for(let j=0;j<8;j++){
        const x=180+d*(35+j*11),y=107-j*6;
        line(x,y,x+d*33,y-27,trim,3);
        line(x,y,x+d*14,y+39,mid,5);
        line(x+d*14,y+39,x+d*26,y+21,trim,2);
      }
    }else if(i===2){
      // Sundial, with the cardinal points inlaid in turquoise.
      for(let j=0;j<24;j++){
        const t=j*Math.PI/12,r=j%3===0?89:j%2?54:67;
        for(const a of [-.11,.11])line(180+40*Math.cos(t+a),101+40*Math.sin(t+a),
          180+r*Math.cos(t),101+r*Math.sin(t),j%6===0?glow:trim,2);
      }
    }else if(i===3){
      // Growth rings around an old knot, with flared roots.
      for(let r=46;r<93;r+=8)ring(180+r%7,101,r,r*.78,mid,3);
      for(const d of [-1,1])for(const v of [-1,1]){
        line(180+d*42,101+v*9,180+d*77,101+v*16,dark,7);
        line(180+d*77,101+v*16,180+d*109,101+v*44,dark,6);
        for(const k of [-1,1]){
          const x=180+d*(133+k*17),y=101+v*(57-k*19);
          line(180+d*109,101+v*44,x,y,mid,4);
          for(let n=-1;n<=1;n++)oval(x+d*n*5,y+v*(4+5*Math.abs(n)),4,6,trim);
        }
      }
    }else if(i===4){
      gear(180,101,70,mid);
      for(const d of [-1,1]){
        gear(180+d*110,101,36,trim);
        line(180+d*110,101,180+d*125,40,mid,5);
        gear(180+d*125,40,16,trim);
      }
      for(let j=0;j<12;j++)oval(180+61*Math.cos(j*Math.PI/6),101+61*Math.sin(j*Math.PI/6),3,3,trim);
    }else if(i===5){
      rose(180,101,80,trim);
      for(const d of [-1,1]){
        const x=180+d*116;
        arch(x,154,97,mid);
        for(const k of [-1,1]){
          line(x+29*k,153,x+29*k,71,mid,3);
          line(x+29*k,71,x,38,trim,2);
        }
        rose(x,87,18,trim);
      }
    }else{
      // A giant spine with two rows of curved ribs.
      for(const d of [-1,1])for(let j=0;j<9;j++){
        const x=180+d*(46+13*j), h=26+Math.round(44*Math.sin(j*.48));
        oval(x,101,8,9,mid);oval(x,101,4,4,dark);
        for(const v of [-1,1]){
          line(x,101+v*6,x+7*d,101+v*h*.6,mid,5);
          line(x+7*d,101+v*h*.6,x-2*d,101+v*h,mid,3);
        }
      }
    }
    ctx.globalAlpha=.46;
    oval(180,101,39,39,dark);ring(180,101,39,39,trim);
    boss.art.forEach((row,y)=>[...row].forEach((p,x)=>{
      if(p!=='.')for(const d of [-1,1])rect(180+(d>0?x-10:9-x)*3,71+y*3,3,3,
        p==='k'?dark:p==='s'?mid:p==='w'||p==='l'?glow:trim);
    }));
    ctx.restore();
  }
}
