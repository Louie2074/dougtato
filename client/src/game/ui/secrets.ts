import { playSfx, playMusic } from '../audio/sfx';
import type Phaser from 'phaser';
import { abilityIds, abilities } from '../data/gear';
import { icon } from '../art/icons';
import { type RoomResult, type RoomReward, SECRET_REVEAL_MS, category, trial, rooms, descriptions } from '../secrets';
import { button, fitLabel, label, gold } from './style';
import { reducedEffects } from '../preferences';
import { fusionTexture } from '../art/fusion';
import { signaturesFor, guardianKeys, threat } from '../journey';
import type { Biome } from '../route';
import { districtFor } from '../data/floors';
import { minibossAt, finalBoss, partnerAt } from '../data/minibosses';
import { muralPoint } from '../art/arena';
import { lineup, type Victor } from './victory';
import { skyline } from '../art/skyline';

const colors = [0xff4159, 0x44d6ff, 0xad68ff, 0xff8e42, 0xffce49, 0x64ffbd, 0xaff45e, 0x96adff];
const icons = [
  '....+..../...+++.../..+++++../.++*++++./.++*++++./..+++++../...+++.../=========/#..###..#',
  '....+..../..=====../.#.....#./.#..*..#./.#..#..#./=========/#+++++++#/.#=#=#=#./.=======.',
  '..+++++../.+*****+./+=======+/#########/====*====/###+*+###/#++###++#/#+++++++#/=========',
  '....##.../...####../..####.../...=...../..=....../=========/..#####../...###.../..=====..',
  '..=====../.=+++++=./=++*++++=/=+++++++=/=+++*+++=/=+++++++=/=+++++*+=/.=+++++=./..=====..',
  '....*..../.*..+..*./..+...+../===...===/#**===**#/#=**#**=#/#**=#=**#/#===#===#/...###...',
  '....#++../...+#++../....#..../...+++.../..+*+++../.+*+++++./.+*+++++./..+++++../...===...',
  '....*..../...+*+.../...+*+.../.++***++./*********/.++***++./...+*+.../...+*+.../....*....',
  '..==.==../...===.../..#####../..+++++../.++===++./.++=++++./.+++==++./.++===++./..#####..',
  '.=======./==#####==/#+*+++*+#/=========/.*.*.*.*./.#######./..*.*.*../=+++++++=/.=======.',
  '...###.../...*+*.../...#+#.../..#...#../.#..+..#./#..+++..#/#++*++++#/#+++++*+#/.#######.',
  '++.....++/+++...+++/+*+++++*+/.+++++++./..##=##../.##===##./..#===#../..#...#../.##...##.',
  '....+..../...++*.../...+==+../...#++.../..=====../..#...#../..#.*.#../..#...#../.=======.',
  '.+.....+./..+...+../...+++.../.++#*#++./+*++=++*+/..++=++../.+++=+++./+..+=+..+/....+....',
  '...===.../.==.#.==./.=++#++=./=..+#+..=/=##.*.##=/=..+#+..=/.=++#++=./.==.#.==./...===...',
  '..##.##../.#+++++#./#+++++++#/#+**+**+#/#+##+##+#/.+++#+++./..#+++#../..+.+.+../..#.#.#..',
  '....#..../...#+#.../..#+++#../.#+***+#./.#*#+#*#./.#+++++#./..#####../.#+###+#./##.....##',
  '===...===/=##...##=/=..+.+..=/..+.=.+../...=*=.../..+.=.+../=..+.+..=/=##...##=/===...===',
  '..==.==../.=++=++=./=+*+++++=/=+++++++=/.=+++++=./..=+++=../...=+=.../....=..../....+....',
  '...***.../...*+*.../..*+++*../..*+*+*../..*++*+../..*++*+../..====.../..####.../..====...',
  '.##...##./#==###==#/#+++=+++#/#+++=+++#/.#++=++#./.#++=++#./..#+=+#../..#===#../...###...',
  '=...*...=/==.===.==/=#=====#=/=**===**=/==#####==/.=======./..=###=../.==###==./=========',
  '++.....++/+++...+++/+**+++**+/.*#+++#*./.*#...#*./.*.....*./...+.+.../....+..../....+....',
  '..+...+../..*...*../..=...=../..=...=../..#...#../.#######./.+=+=+=+./.#######./...###...',
  '....*..../...+++.../..++*++../...+++.../=========/.###+###./..##+##../.###+###./=========',
  '.=======./.=+++++#./.=+#*#+#./.=+***+#./.=+#*#+#./.=+++++#./.=======./.*******./.=======.',
  '..=====../...#.#.../...#.#.../..#...#../.#++*++#./#+++*+++#/#++***++#/#+++*+++#/.#######.',
  '=========/.*####*../..*==*.../...**..../....=..../...**..../..*==*.../.*====*../=========',
  '..=====../.=#####=./=##===##=/=#=+*+=#=/=#=*#*=#=/=#=+*+=#=/=##===##=/.=#####=./..=====..',
  '...===.../..=+**=../.=+**++=./.=**+++=./.=*++++=./..=+++=../...===.../....=..../...===...',
  '...+++.../.++***++./.+*+++*+./+*+***+*+/+*+*+*+*+/+*+***+*+/.+*+++*+./.++***++./...+++...',
  '...+++.../+..+=+..+/+++++++++/++**+**++/.+##+##+./.+++=+++./..+===+../..+*+*+../...+++...',
  '.++...++./+**+.+**+/+**+.+**+/.+++=+++./...===.../.+++=+++./+**+.+**+/+**+.+**+/.++.+.++.',
  '..=...=../..=+++=../..#####../...###.../..#===#../.#.=*=.#./#..===..#/....+..../...+++...',
  '....*..../..+.*.+../.+.+++.+./+...+...+/=========/..#+++#../...#+#.../...#+#.../.=======.',
  '...===.../..=...=../.#######./#+++++++#/#+=====+#/#+=***=+#/#+++=+++#/#+=====+#/.#######.',
  '*...*...*/=..===..=/==.===.==/=+=====+=/=++===++=/=========/.#*#*#*#./.=======./..#####..',
  '......*../.....+*+./...++***+/..++=+*+./.++==.+../.+=*++.../+=*++..../=*++...../++.......',
];
export function shrine(
  s: Phaser.Scene,
  k: number,
  options: string[],
  choose: (i: number) => void,
  { note, voting, done, online, cost = '', canContinue, previews }: {
    previews?: (RoomReward | null)[];
    note: RoomResult;
    voting?: boolean;
    done?: boolean;
    online?: boolean;
    cost?: string;
    canContinue?: boolean;
  },
) {
  playMusic(s, 'music-secret');
  if (!done) playSfx(s, 'secret');
  const root = s.add.container(0, 0).setDepth(90).setScrollFactor(0);
  const group = category(k);
  const tint = colors[k] ?? [0x56ffc2, 0xffc65a, 0xff5569][group];
  root.add(s.add.rectangle(240, 135, 480, 270, 0x100d20).setScrollFactor(0).setInteractive());
  const g = s.add.graphics();
  root.add(g);
  for (let y = 0; y < 16; y++)
    for (let x = -1; x < 16; x++)
      g.fillStyle((x + y) % 3 ? 0x201b32 : 0x252039).fillRect(x * 32 + (y % 2) * 16, y * 17, 31, 16);
  for (const x of [32, 85, 395, 448]) {
    g.fillStyle(0x100f20).fillRect(x - 14, 0, 28, 270);
    for (let j = 0; j < 10; j++)
      g.fillStyle(tint, 0.26)
        .fillRect(x - 10, j * 28, 20, 24)
        .fillStyle(tint, 0.4)
        .fillRect(x - 9, j * 28, 3, 24);
    g.fillStyle(tint)
      .fillRect(x - 4, 89, 8, 17)
      .fillRect(x - 7, 96, 14, 6);
  }
  for (const side of [-1, 1]) {
    const x = 240 + side * 102;
    if (k >= 8) {
      const height = 32 + (k % 5) * 6;
      g.fillStyle(tint, 0.32)
        .fillRect(x - 18, 36, 36, height)
        .fillTriangle(x - 18, 36 + height, x + 18, 36 + height, x, 50 + height);
      g.fillStyle(0xffcc67).fillRect(x - 22, 32, 44, 4);
      icons[k].split('/').forEach((row, j) =>
        [...row].forEach((c, i) => {
          if (c !== '.')
            g.fillStyle(c === '*' ? 0xffffff : c === '#' ? 0x24182e : tint).fillRect(x - 9 + i * 2, 45 + j * 2, 2, 2);
        }),
      );
    } else if (k === 0) {
      for (let i = 0; i < 10; i++) g.lineStyle(2, 0x8e5360).strokeRect(x - (i % 2 ? 3 : 1), i * 8, i % 2 ? 6 : 2, 10);
      g.fillStyle(0xff5757).fillTriangle(x, 99, x - 8, 80, x + 8, 80);
    } else if (k === 1) {
      for (let i = 0; i < 6; i++)
        g.fillStyle(i % 2 ? 0x3c9ddd : 0x59faff, 0.55).fillRect(x - 12 + i * 4, 0, 4, 93 - (i % 3) * 4);
      for (let i = 0; i < 3; i++) g.fillStyle(0x5fbde2, 0.55).fillRect(x - 22 + i * 5, 94 + i * 4, 44 - i * 10, 2);
    } else if (k === 2) {
      for (let i = 0; i < 5; i++) {
        const px = x + i * 6 - 13;
        g.fillStyle(i % 2 ? 0x7741bf : 0xaf7fed).fillTriangle(px, 105, px + 9, 105, px + 4, 52 + (i % 3) * 14);
      }
    } else if (k === 3) {
      g.fillStyle(0x140e22).fillRect(x - 19, 51, 38, 58);
      for (let i = 0; i < 7; i++)
        g.fillStyle(i % 2 ? 0xfe6438 : 0xffb92d).fillRect(x - 17 + i * 5, 76 + (i % 3) * 8, 5, 30 - (i % 3) * 8);
      for (let i = 0; i < 4; i++) g.fillStyle(0x614659).fillRect(x - 17 + i * 10, 50, 3, 57);
    } else if (k === 4) {
      g.fillStyle(0xfde6b1).fillRoundedRect(x - 15, 60, 30, 30, 4);
      for (const d of [-8, 0, 8]) g.fillStyle(0x631d40).fillCircle(x + d, 75 + d, 3);
      if (side > 0) for (const d of [-8, 8]) g.fillCircle(x - d, 75 + d, 3);
    } else if (k === 6) {
      g.fillStyle(0x754644).fillRect(x - 5, 56, 10, 49);
      for (const dx of [-13, 13, 0]) {
        const y = dx ? 60 : 43;
        g.fillStyle(0x245441)
          .fillRect(x + dx - 15, y - 9, 30, 26)
          .fillStyle(0x4f994b)
          .fillRect(x + dx - 12, y - 14, 24, 20)
          .fillStyle(tint)
          .fillRect(x + dx - 6, y - 14, 12, 4)
          .fillStyle(0xffcd52)
          .fillRect(x + dx - 3, y + 5, 6, 7);
      }
    } else if (k === 7) {
      g.lineStyle(1, tint, 0.5).strokeCircle(x, 65, 28).strokeCircle(x, 65, 19);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05,
          d = i % 2 ? 19 : 28;
        const px = x + Math.round(Math.cos(a) * d),
          py = 65 + Math.round(Math.sin(a) * d);
        g.fillStyle(0xffeda4)
          .fillRect(px - 1, py - 4, 2, 8)
          .fillRect(px - 4, py - 1, 8, 2);
      }
      g.fillStyle(tint)
        .fillCircle(x, 65, 10)
        .fillStyle(0x201b32)
        .fillCircle(x - 4, 62, 9);
    } else {
      for (let j = 0; j < 4; j++) {
        const y = 29 + j * 20;
        g.fillStyle(0x704450).fillRect(x - 28, y, 56, 4);
        for (let i = 0; i < 9; i++) {
          const h = 9 + ((i + j * 3) % 7);
          g.fillStyle(colors[(i + j) % 6], 0.7).fillRect(x - 26 + i * 6, y - h, 5, h);
          g.fillStyle(0xffd97c).fillRect(x - 26 + i * 6, y - 4, 5, 1);
        }
      }
    }
  }
  for (let i = 4; i > 0; i--) g.fillStyle(tint, 0.07).fillCircle(240, 84, 16 * i);
  icons[k].split('/').forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c !== '.')
        g.fillStyle(c === '*' ? 0xfff9d2 : c === '=' ? 0xffca66 : c === '#' ? 0x675377 : tint).fillRect(
          213 + x * 6,
          56 + y * 6,
          6,
          6,
        );
    }),
  );
  const list = options.map((name, i) => ({ name, i })).filter((o) => o.name);
  const ability = k === 5 && list.length ? abilities[abilityIds[list[0].i]] : undefined;
  const automatic = group === 2 || trial(k);
  const detail =
    cost ||
    (automatic && !done
      ? 'Starts automatically'
      : ability
        ? ability[0] + '  •  ' + ability[1] + '  •  ' + ability[2] + 's base cooldown'
        : !done && !list.length
          ? ([
              'Need more max HP',
              'Need 35 gold',
              '',
              'Need 45 gold and an unupgraded mod',
              'Need 25 gold',
              'All abilities learned',
            ][k] ?? 'Required equipment unavailable')
          : k === 3 && !done
            ? 'Removing the mod suspends its bonus. Each mod can be upgraded once.'
            : '');
  const line = (y: number, message: string, color: string, size = 10) => {
    const t = label(s, 240, y, message, size, color);
    fitLabel(t, 445);
    root.add(t);
  };
  line(23, rooms[k].toUpperCase(), gold, 15);
  if (typeof note !== 'string') {
    const rarity = ['', 'COMMON', 'RARE', 'EPIC', 'LEGENDARY'][note.tier];
    const accent = ['', '#83f5bd', '#77caff', '#d9a0ff', gold][note.tier];
    const edge = parseInt(accent.slice(1), 16);
    root.add(s.add.rectangle(240, 132, 448, 184, 0x141125).setStrokeStyle(2, edge));
    root.add(s.add.rectangle(240, 85, 48, 48, 0x28223c).setStrokeStyle(1, edge));
    root.add(icon(s, note.id, 240, 85, accent).setScale(2));
    if(note.tier===4 && !reducedEffects()){
      const glint=s.add.rectangle(240,85,51,51).setStrokeStyle(2,0xffdc69);
      root.add(glint);
      s.tweens.add({targets:glint,alpha:0,scale:1.5,duration:600,repeat:1});
    }
    line(52, rarity + ' ' + note.kind.toUpperCase() + ' RECEIVED', accent, 10);
    line(126, note.title, accent, 17);
    line(152, note.effect, '#fff3d5', 13);
    line(175, note.detail, '#9ae9ff', 11);
    const paid = k === 0 ? 'Cost  •  −15% max HP' : k === 1 ? 'Paid 35 gold' : k === 3 ? 'Paid 45 gold'
      : k === 24 || k === 26 ? 'Traded  •  ' + cost.split(' → ')[0] : '';
    if (paid) line(201, paid, '#f7b8ad');
    if (!online || canContinue) root.add(button(s,240,247,148,'Continue',()=>choose(-1),true));
    else line(247, 'Waiting for team…', gold);
    return root;
  }
  line(125, descriptions[k], '#fff0d5');
  line(144, detail, gold);
  line(164, note, '#97eacc', done ? 12 : 10);
  function inspect(i: number) {
    const reward = previews?.[i];
    if (!reward) return choose(i);
    const panel = s.add.container(0,0);
    root.add(panel);
    const accent = ['', '#83f5bd', '#77caff', '#d9a0ff', gold][reward.tier];
    const text = (y:number, value:string, color:string, size=11) => {
      const t = label(s,240,y,value,size,color);
      fitLabel(t,416);
      panel.add(t);
    };
    panel.add([
      s.add.rectangle(240,135,480,270,0x090611,.93).setInteractive(),
      s.add.rectangle(240,135,440,236,0x171529).setStrokeStyle(2,parseInt(accent.slice(1),16)),
      icon(s,reward.id,240,65,accent).setScale(2),
    ]);
    text(34,['','COMMON','RARE','EPIC','LEGENDARY'][reward.tier]+' '+reward.kind.toUpperCase(),accent);
    text(100,reward.title,accent,16);
    text(125,reward.effect,'#fff5d8',13);
    text(147,reward.detail.replace('+1 added to inventory','+1 to inventory').replace('Owned ×','After ×').replace('Equipped on','Will equip on').replace('Learned • ',''),'#aceaff');
    text(176,cost || descriptions[k],gold);
    panel.add([
      button(s,151,219,148,'Back',()=>panel.destroy()),
      button(s,329,219,148,'Confirm',()=>{panel.destroy();choose(i);},true),
    ]);
  }
  const cols = Math.min(4, list.length);
  list.forEach(({ name, i }, j) => {
    const rowSize = Math.min(cols, list.length - Math.floor(j / cols) * cols);
    const w = cols <= 2 ? 155 : 111;
    root.add(
      button(
        s,
        240 + ((j % cols) - (rowSize - 1) / 2) * w,
        189 + Math.floor(j / cols) * 28,
        w - 6,
        name,
        () => inspect(i),
        true,
      ),
    );
  });
  if (canContinue) root.add(button(s,240,247,148,'Continue',()=>choose(-1),true));
  else if ((!automatic && !done) || (done && !online))
    root.add(button(s, 240, 250, 145, voting ? 'Vote to skip' : done ? 'Continue' : 'Skip room', () => choose(-1)));
  if (!done) revealDoor(s, root, group);
  return root;
}

function revealDoor(s: Phaser.Scene, root: Phaser.GameObjects.Container, group: number) {
  const calm = reducedEffects();
  const color = [0x62ffbc, 0xffca66, 0xff5278][group];
  const overlay = s.add.container(240, 135);
  root.add(overlay);
  const shade = s.add.rectangle(0, 0, 480, 270, 0x090611).setInteractive();
  overlay.add(shade);
  const doors = [-1, 1].map(side => {
    const door = s.add.graphics();
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 6; col++) {
        const x = side * (col * 46 + 23 - (row % 2) * 23);
        door.fillStyle((row + col) % 3 ? 0x211c35 : 0x29213e)
          .fillRect(x - 22, row * 28 - 138, 44, 26)
          .fillStyle(0x403454).fillRect(x - 22, row * 28 - 138, 44, 2);
      }
    }
    door.fillStyle(0x100e20).fillRect(side * 9 - 12, -135, 24, 270)
      .fillStyle(color).fillRect(side * 5 - 1, -135, 2, 270);
    for (let i = -4; i <= 4; i++) {
      const x = side * 14, y = i * 30;
      door.fillStyle(color,.75).fillRect(x - 3,y - 1,6,2).fillRect(x - 1,y - 3,2,6);
    }
    overlay.add(door);
    return door;
  });
  const seal = s.add.container(0,0);
  overlay.add(seal);
  seal.add([
    s.add.rectangle(0,0,68,68,0x100d20).setStrokeStyle(3,color).setAngle(45),
    s.add.rectangle(0,0,56,56,0x261d38).setStrokeStyle(1,color).setAngle(45),
    label(s,0,0,'?',38,'#fff4cf'),
    label(s,0,71,'SECRET ROOM',13,'#fff4cf').setPadding(10,4).setBackgroundColor('#100d20'),
  ]);
  const tween = s.tweens.addCounter({
    from:0, to:1, duration:SECRET_REVEAL_MS,
    onUpdate: animation => {
      const t = animation.getValue() ?? 0;
      const open = Math.max(0,(t-.5)*2);
      if (calm) overlay.setAlpha(1-open);
      else {
        seal.setScale(1 + .1 * Math.sin(t * Math.PI)).setAlpha(Math.max(0,1-open*3));
        shade.setAlpha(1-open);
        const offset = Math.round(270 * open * open * (3-2*open));
        doors[0].x = -offset;
        doors[1].x = offset;
      }
    },
    onComplete: () => overlay.destroy(),
  });
  root.once('destroy', () => tween.remove());
}

export function intro(s: Phaser.Scene, floor: number, theme=floor, visited?:Biome[], display=floor) {
  const guardians=signaturesFor(visited);
  const i = districtFor(theme),
    b = minibossAt(theme)??finalBoss,
    c = parseInt(b.color.slice(1), 16);
  playSfx(s, 'boss-' + b.key, 0.46);
  const banner = s.add.container(240, 76).setDepth(65).setScrollFactor(0);
  if (!reducedEffects()) {
    for(const side of [-1,1]){
      const rail=s.add.rectangle(240+side*120,135,240,270,0x08071a,.78).setDepth(64).setScrollFactor(0);
      s.tweens.add({targets:rail,x:240+side*365,duration:690,ease:"Cubic.Out",onComplete:()=>rail.destroy()});
    }
    const crest=s.add.image(240,137,floor===60?fusionTexture(s,guardianKeys(visited)):b.key).setDepth(64).setScrollFactor(0).setTint(c);
    s.tweens.add({targets:crest,scale:{from:7,to:2},alpha:{from:.72,to:0},duration:650,onComplete:()=>crest.destroy()});
  }
  banner.add([
    s.add.rectangle(0, 0, 284, 44, 0x130e20, 0.96).setStrokeStyle(2, c),
    label(s, 0, -10, 'FLOOR ' + display, 8, gold).setVisible(i<6),
    fitLabel(label(s, 0, 7, floor > 60 ? b.name.toUpperCase() + ' + ' + partnerAt(floor)!.name.toUpperCase() : b.name.toUpperCase(), floor > 60 ? 11 : 15, b.color),196),
  ]);
  if (i===5) {
    guardians.forEach((guardian,n)=>{
      const x=(n-2)*24;
      const face=s.add.image(x,-30,guardian.key);
      face.setScale(18/Math.max(face.width,face.height));
      banner.add([s.add.rectangle(x,-30,21,21,0x130e20).setStrokeStyle(1,parseInt(guardian.color.slice(1),16)),face]);
      if(!reducedEffects())s.tweens.add({targets:face,alpha:{from:0,to:1},delay:n*90,duration:250});
    });
  } else if(i>=6){
    banner.add(fitLabel(label(s,0,-10,'FLOOR '+display+'  •  '+threat[((i+1)*10) as Biome],9,gold),260));
  }
  for (const side of [-1, 1])
    for (let n = 0; n < 8; n++) {
      const x = side * (106 + n * 9),
        y = Math.round(Math.sin(n * 1.5) * 6);
      const part = s.add
        .rectangle(
          x,
          y,
          i === 0 ? 13 : 7,
          i === 1 ? 8 + n * 3 : i === 2 ? 22 : 9,
          i === 5 ? parseInt(guardians[n % 5].color.slice(1), 16) : c,
        )
        .setAngle(i === 0 ? (n % 2) * 90 : i === 3 ? side * 38 : 45);
      if (i === 0 || i === 4) part.setFillStyle(0x110d22).setStrokeStyle(2, c);
      banner.add(part);
      if (i === 1) part.setOrigin(0.5, 0);
      if (i === 2) part.setAngle(side * (n - 4) * 10);
      if (i === 4) part.setAngle(45 + n * 11).setScale(1 + n / 12);
      if (i===6) part.setAngle(0).setDisplaySize(10,5).setStrokeStyle(1,0xb7ffea);
      if (i===7) part.setAngle((n%2?40:-40)*side).setDisplaySize(5,16);
      if (i===8) part.setScale(.4+n*.13).setStrokeStyle(1,0xfff4b7);
      if (i===9) part.setAngle(side*(n%2?35:-35)).setDisplaySize(6,20).setFillStyle(n%2?c:0x6e8b3e);
      if (i===10) part.setAngle(0).setDisplaySize(6,n%2?8:17).setStrokeStyle(1,0xc4925b);
      if (i===11) part.setDisplaySize(n%2?6:12,n%2?6:12).setFillStyle(0x52132b).setStrokeStyle(2,c);
      if (i===12) part.setAngle(n%2?45:-45).setDisplaySize(5,16).setFillStyle(n%2?c:0xeee2ba);
      if (!reducedEffects())
        s.tweens.add({
          targets: part,
          x: { from: side * 250, to: x },
          y: { from: i === 1 ? -90 : i === 3 ? 130 : 0, to: y },
          duration: 370,
          delay: n * 38,
          ease: 'Quad.out',
        });
    }
  s.tweens.add({
    targets: banner,
    alpha: { from: 0, to: 1 },
    duration: 260,
    hold: 1400,
    yoyo: true,
    onComplete: () => banner.destroy(),
  });
}

export function finale(s: Phaser.Scene, party: Victor[], done: () => void,visited?:Biome[]) {
  playMusic(s, 'music-summit');
  playSfx(s, 'win', .4);
  const guardians=signaturesFor(visited);
  document.body.classList.add('tower-finale');
  const restore = () => document.body.classList.remove('tower-finale');
  s.events.once('shutdown', restore);
  const root = s.add.container(0, 0).setDepth(120).setScrollFactor(0);
  root.add(s.add.rectangle(240, 135, 480, 270, 0x110d21, 0.96).setScrollFactor(0).setInteractive());
  const core = s.add.image(240,135,fusionTexture(s,guardianKeys(visited))).setScale(3);
  root.add(core);
  const skip = button(s, 432, 249, 78, 'Skip', finish).setDepth(130).setScrollFactor(0);
  let ended = false;
  const timers: Phaser.Time.TimerEvent[] = [];
  function after(ms: number, cb: () => void) {
    timers.push(s.time.delayedCall(ms, cb));
  }
  function finish() {
    if (ended) return;
    ended = true;
    restore();
    timers.forEach((t) => t.remove());
    root.destroy();
    skip.destroy();
    done();
  }
  guardians.forEach((b, i) =>
    after(420 + i * 740, () => {
      playSfx(s, 'attack-' + b.key);
      const { dx, dy } = muralPoint(i),
        x = 240 + 2 * dx,
        y = 135 + 2 * dy,
        c = parseInt(b.color.slice(1), 16);
      const beam = s.add.rectangle(x, y, 1, 4, c).setOrigin(0, 0.5).setRotation(Math.atan2(-dy, -dx));
      root.add([beam, s.add.image(x, y, b.key).setScale(1.5)]);
      s.tweens.add({ targets: beam, width: 2 * Math.hypot(dx, dy), duration: 440 });
      after(440, () => {
        core.setTint(c);
        root.add(s.add.rectangle(234 + i * 3, 135, 2, 28, 0xffffcc).setAngle(i % 2 ? 24 : -24));
        if (!reducedEffects()) s.cameras.main.shake(150, 0.004);
      });
    }),
  );
  after(4300, () => {
    playSfx(s, 'boss-boss', 0.48);
    core.setVisible(false);
    for (let i = 0; i < (reducedEffects() ? 6 : 38); i++) {
      const shard = s.add.rectangle(240, 135, 5, 8, colors[i % 5]);
      root.add(shard);
      s.tweens.add({
        targets: shard,
        x: 240 + 225 * Math.cos(i),
        y: 135 + 158 * Math.sin(i),
        angle: 220,
        alpha: 0,
        duration: 800,
      });
    }
  });
  after(5200, () => {
    root.removeAll(true);
    const start = s.children.length;
    skyline(s);
    root.add(s.children.list.slice(start));
    root.add(s.add.rectangle(240, 236, 480, 68, 0x171328));
    for (let j = 0; j < 24; j++) root.add(s.add.rectangle(j * 21, 207, 20, 10, 0x564266));
    lineup(s,root,party,60,visited);
    const title = label(s, 282, 76, 'TOWER CONQUERED', 24, gold).setShadow(2, 3, '#431835');
    root.add([s.add.rectangle(282, 76, 300, 42, 0x160c24, 0.82).setStrokeStyle(1, 0xffbd56), title]);
    s.tweens.add({
      targets: title,
      y: { from: 20, to: 76 },
      alpha: { from: 0, to: 1 },
      duration: 950,
      ease: 'Quad.out',
    });
  });
  after(9800, finish);
}
