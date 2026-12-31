import { tierNames } from '../modes';
import { biomes, themeFloor, type Biome } from '../route';
import { regionEnd } from '../journey';
import { waveIds, waveRules } from '../waves';
import { ENEMIES, ENEMY_IDS } from '../data/enemies';
import { biography, characterGrid } from './select';
import { applyPathBonus, type Evolution } from '../evolutions';
import { weaponPicker } from './weaponPicker';
import { weaponMod, weaponOf } from '../data/weapons';
import Phaser from 'phaser';
import { mapForFloor } from '../data/maps';
import { rooms, category, descriptions, prepareSecretTest } from '../secrets';
import { MAX_FLOOR, shopBefore } from '../data/floors';
import { guardians, finalBoss } from '../data/minibosses';
import { MODIFIERS, attachmentCount, attachmentLimit, slotConflict, isAttachment } from '../data/modifiers';
import { gearColors, itemCount } from '../data/gear';
import { gearPanel } from './gear';
import { grantLegendaries } from '../data/shopActions';
import { createRun, heroName, modLimit, getRun, refreshMaxHp } from '../run';
import { button, gold, label, fitLabel } from './style';

export function playtest(scene: Phaser.Scene, back: () => void, jump: (options: { shopped: boolean; secret?: number; ambush?: boolean; training?: boolean }) => void) {
  const run = getRun();
  const draft = structuredClone(run);
  draft.gold = 1000;
  draft.hp = draft.maxHp;
  const mods = draft.modifiers;
  // Preserve a manually selected curse when leaving the Cursed Knight.
  let starterCurse = heroName(draft) === 'Cursed Knight' && !!draft.items.devil;
  const root = scene.add.container(0, 0);
  const start = (floor: number, direct: boolean, secret?: number, ambush = false, training = false, biome?:Biome) => {
    run.testing = true;
    run.rules={mode:'tower',tier};
    run.route=undefined;
    run.practiceBiome=biome;
    run.practiceWave = draft.practiceWave;
    run.practiceEnemy = draft.practiceEnemy;
    run.practiceBossHp = draft.practiceBossHp;
    run.waveSeed = 'training';
    run.locks.fill(null);
    if (draft.items.broken && !run.items.broken) grantLegendaries(draft);
    run.hero = draft.hero;
    run.base = draft.base;
    run.evolution = draft.evolution;
    run.bonuses = draft.bonuses;
    run.weapon = draft.weapon;
    run.items = draft.items;
    run.equipped = draft.equipped;
    run.abilities = draft.abilities;
    run.modifiers = mods;
    refreshMaxHp();
    run.floor = floor;
    run.gold = draft.gold;
    run.hp = run.maxHp;
    if (secret !== undefined) prepareSecretTest(run, secret);
    jump({ shopped: direct, secret, ambush, training });
  };

  const groups = ['Rewards', 'Trades', 'Dangers'].map((name, i) => ({
    name, color: ['#85edaf', gold, '#ff8b83'][i],
    ids: rooms.map((_, k) => k).filter(k => category(k) === i),
  }));
  let group = groups[0];
  let selected = group.ids[0];
  const floors = Array.from({ length: MAX_FLOOR }, (_, i) => i + 1).filter(f => f % 10);
  let index = Math.max(0, floors.indexOf(run.floor));
  let page = 0;
  let tier=run.rules?.tier??1;
  let depth=Math.min(60,Math.max(1,draft.floor));
  const waveOptions=['normal',...waveIds] as const;
  const enemyOptions=['mixed',...ENEMY_IDS] as const;
  let waveIndex=0, enemyIndex=0, phaseIndex=0, biomeIndex=0;
  const phases=[1,.49,.24];
  const pages = Math.ceil(MODIFIERS.length / 16);
  function show(tab: string) {
    root.removeAll(true);
    root.add(scene.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive());
    if (tab === 'HERO') {
      const buttons = scene.add.container();
      const grid = characterGrid(scene, draft.hero, pick);
      root.add([grid.root, buttons, label(scene, 240, 13, 'PLAYTEST  /  Choose a hero and path', 12, gold)]);
      function pick(index: number) {
        grid.setSelected(index);
        buttons.removeAll(true);
        const { paths } = biography(index);
        function use(path?: Evolution) {
          if (draft.evolution) applyPathBonus(draft, draft.evolution, -1);
          if (index !== draft.hero) {
            const fresh = createRun(index);
            draft.hero = index;
            draft.base = fresh.base;
            if (starterCurse) delete draft.items.devil;
            starterCurse = !!fresh.items.devil && !draft.items.devil;
            Object.assign(draft.items, fresh.items);
            const chosen = mods.splice(0);
            for (const id of chosen) {
              if (mods.length < modLimit(draft) && !slotConflict(mods, id, draft)) mods.push(id);
            }
          }
          draft.evolution = path;
          if (path) applyPathBonus(draft, path);
          refreshMaxHp(draft);
          draft.hp = draft.maxHp;
          show('LOADOUT');
        }
        buttons.add(button(scene, 55, 246, 90, '< Back', () => show('LOADOUT')));
        [undefined, ...paths].forEach((path, j) => {
          buttons.add(button(scene, 165 + 123 * j, 246, 117, path ?? 'No path', () => use(path),
            index === draft.hero && draft.evolution === path));
        });
      }
      pick(draft.hero);
      return;
    }
    ['BOSSES', 'FLOORS', 'SECRET ROOMS', 'HERO', 'LOADOUT'].forEach((name, i) => {
      root.add(button(scene, 54 + i * 93, 18, 88, name === 'HERO' ? draft.evolution ?? heroName(draft) : name,
        () => show(name), name === tab));
    });
    root.add(button(scene, 65, 248, 90, 'BACK', back));
    const summary =
      '1000g    Mods ' +
      mods.length +
      '/' + modLimit(draft) + '   Items x' +
      itemCount(draft.items) +
      '   Abilities ' +
      draft.equipped.filter(Boolean).length +
      '/2';
    root.add(fitLabel(label(scene, 231, 248, summary, 9, gold), 226));
    root.add(button(scene, 410, 248, 120, 'Training room', () => start(1, true, undefined, false, true), false, true, '#7ce9ce'));

    if(tab==='ENCOUNTER'){
      const cycle=(y:number,title:string,text:string,fn:(step:number)=>void)=>{
        root.add([label(scene,75,y,title,10,gold),fitLabel(label(scene,283,y,text,11),210)]);
        for(const step of [-1,1])root.add(button(scene,283+step*138,y,42,step<0?'<':'>',()=>{fn(step);show(tab);}));
      };
      const wrap=(v:number,n:number)=>(v+n)%n;
      const wave=waveOptions[waveIndex], enemy=enemyOptions[enemyIndex];
      const biome=depth<=50?biomes[biomeIndex-1]:undefined;
      const theme=themeFloor({floor:depth,testing:true,practiceBiome:biome});
      cycle(45,'Depth','Floor '+depth+' • '+mapForFloor(theme).name,d=>depth=wrap(depth-1+d,60)+1);
      cycle(69,'Region',depth>50?'Prism Sanctum':biome?mapForFloor(regionEnd(biome)-1).name:'Original route',
        d=>{if(depth<=50)biomeIndex=wrap(biomeIndex+d,biomes.length+1);});
      cycle(93,'Event',wave==='normal'?'Standard':waveRules[wave].name,d=>waveIndex=wrap(waveIndex+d,waveOptions.length));
      cycle(117,'Enemy',enemy==='mixed'?'Mixed':ENEMIES[enemy].name,d=>enemyIndex=wrap(enemyIndex+d,enemyOptions.length));
      cycle(141,'Boss phase',Math.round(phases[phaseIndex]*100)+'% HP',d=>phaseIndex=wrap(phaseIndex+d,phases.length));
      cycle(165,'Difficulty',tier+' • '+tierNames[tier],d=>tier=wrap(tier+d,6));
      root.add([label(scene,240,188,depth%10?'Enemy selection overrides the event roster.':'Boss floors ignore event and enemy selection.',10),
        button(scene,145,209,140,'Reset',()=>{waveIndex=enemyIndex=phaseIndex=biomeIndex=0;tier=1;show(tab);}),
        button(scene,320,209,175,'Start floor '+depth,()=>{
          draft.practiceEnemy=enemy==='mixed'?undefined:enemy;
          draft.practiceWave=wave;
          draft.practiceBossHp=phases[phaseIndex];
          start(depth,true,undefined,false,false,biome);
        },true)]);
    } else if (tab === 'FLOORS') {
      root.add([
        label(scene, 198, 43, 'OUTDOORS', 9),
        label(scene, 360, 43, 'DUNGEON', 9),
        label(scene, 450, 43, 'BOSS', 9, gold),
        button(scene,240,219,300,'Encounter lab • Regions, waves and phases',()=>show('ENCOUNTER'),true),
      ]);
      const colors = ['#ff8970', '#ffcd54', '#7edfff', '#8beb83', '#d593ff', '#ffaddd'];
      for (let i = 0; i < MAX_FLOOR; i++) {
        const row = Math.floor(i / 10);
        const x = 126 + (i % 10) * 36, y = 64 + row * 28;
        const color = colors[row];
        if (i % 10 === 0) {
          root.add(fitLabel(label(scene, 57, y, mapForFloor(i + 6).name, 10, color), 94));
        }
        const floor = i + 1;
        root.add(button(scene, x, y, 32, String(floor), () => start(floor, false), false, true, color));
        if (shopBefore(floor)) root.add(scene.add.rectangle(x, y + 10, 24, 2, 0xffcf54));
      }
    } else if (tab === 'SECRET ROOMS') {
      groups.forEach((g, i) => {
        root.add(button(scene, 86 + i * 154, 46, 146, g.name, () => {
          group = g;
          selected = g.ids[0];
          show(tab);
        }, g === group, true, g.color));
      });
      group.ids.forEach((k, i) => {
        root.add(button(scene, 86 + (i % 3) * 154, 73 + Math.floor(i / 3) * 25, 146, rooms[k], () => {
          selected = k;
          show(tab);
        }, selected === k, true, group.color));
      });
      const step = (delta: number) => {
        index = (index + delta + floors.length) % floors.length;
        show(tab);
      };
      root.add([
        fitLabel(label(scene, 240, 195, descriptions[selected], 10), 454),
        button(scene, 30, 218, 34, '<', () => step(-1)),
        label(scene, 85, 218, 'Floor ' + floors[index], 10),
        button(scene, 140, 218, 34, '>', () => step(1)),
        button(scene, 240, 218, 144, 'Enter room', () => start(floors[index], true, selected), true),
        button(scene, 395, 218, 144, 'Ambush now', () => start(floors[index], true, undefined, true), false, true, '#ff8b83'),
      ]);
    } else if (tab === 'BOSSES') {
      root.add(button(scene,240,49,289,'Encounter lab • Regions, waves and phases',()=>show('ENCOUNTER'),true));
      biomes.forEach((biome,i)=>{
        const x=86+(i%3)*154,y=84+Math.floor(i/3)*35;
        const boss=guardians[biome], slot=biome<60?biome:Math.min(50,biome-60);
        const art=scene.add.image(x-61,y,boss.key);
        root.add([art.setScale(23/Math.max(art.width,art.height)),
          button(scene,x+13,y,119,boss.name+' · '+slot,()=>start(slot,true,undefined,false,false,biome),false,true,boss.light)]);
      });
      root.add(button(scene,240,219,240,finalBoss.name+' · 60',()=>start(60,true),true));
    } else {
      root.add([
        button(scene, 82, 54, 140, weaponOf(draft).name + ' ›', () => weaponPicker(scene, draft.weapon ?? 'rifle', id => {
          draft.weapon = id;
          show(tab);
        }, () => {}), false, true, gearColors[0]),
        button(scene, 240, 54, 140, 'ITEMS', () => gearPanel(scene, root, draft, 'items', true,
          () => show(tab), () => { mods.splice(modLimit(draft)); }), false, true, gearColors[1]),
        button(scene, 398, 54, 140, 'ABILITIES', () => gearPanel(scene, root, draft, 'abilities', true,
          () => show(tab)), false, true, gearColors[2]),
        label(scene, 240, 81, 'Weapon mods ' + mods.length + '/' + modLimit(draft) + '    Attachments ' + attachmentCount(mods) + '/' + attachmentLimit(draft), 9),
      ]);
      root.add(button(scene, 100, 208, 176, 'Mods   ' + (page + 1) + ' / ' + pages + '  >', () => {
        page = (page + 1) % pages;
        show(tab);
      }));
      MODIFIERS.slice(page * 16, page * 16 + 16).forEach(({ id }, i) => {
        const name = weaponMod(id, draft).name;
        const owned = mods.includes(id);
        root.add(
          button(
            scene,
            66 + (i % 4) * 116,
            104 + Math.floor(i / 4) * 26,
            112,
            name,
            () => {
              if (owned) mods.splice(mods.indexOf(id), 1);
              else mods.push(id);
              show(tab);
            },
            owned,
            owned || (mods.length < modLimit(draft) && !slotConflict(mods, id, draft)),
            isAttachment(id) ? '#ff975b' : gold,
          ),
        );
      });
      root.add(
        button(scene, 298, 208, 112, 'Clear mods', () => {
          mods.length = 0;
          show(tab);
        }),
      );
      root.add(button(scene, 414, 208, 112, 'Bosses >', () => show('BOSSES'), true));
    }
  }
  show('BOSSES');
  return root;
}
