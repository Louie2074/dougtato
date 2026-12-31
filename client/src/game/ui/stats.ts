import { floorNumber, modeNames } from '../modes';
import { itemEffect, meleeWeapon, spunRate, weaponKey, weaponMod, weaponOf } from '../data/weapons';
import {abilityPreview} from '../preview';
import { levelCost, oddsFor, upgradesByStat } from '../data/stock';
import Phaser from 'phaser';
import { abilities, gearColors, itemIds, items, isCurse } from '../data/gear';
import { attachmentCount, attachmentLimit, isAttachment } from '../data/modifiers';
import { gunStats, criticalMultiplier, badgeDamagePercent, incomingDamageFactor, healingFactor, heroName, heroes, abilityPower, abilitySeconds, lifestealPercent, modLimit, stacks, type RunState } from '../run';
import { meleeReach, meleeArc, armorReduction, xpBonus, regen, reach, blastRadius, bullets, dodge, goldPercent, hitbox, lifetime, luck, rifle, targets } from '../stats';
import { button, fitLabel, label, muted, cream, gold, onTap } from './style';
import { icon } from '../art/icons';
import { touchControls } from '../preferences';

const panels = new WeakMap<Phaser.Scene, Phaser.GameObjects.Container>();
export const statsOpen = (scene: Phaser.Scene) => panels.has(scene);
export function closeStats(scene: Phaser.Scene) {
  const panel = panels.get(scene);
  panel?.destroy();
  return !!panel;
}

const mint = '#81edc1', pink = '#ff93a3', violet = '#d1aaff';
const fmt = (n: number) => String(Number(n.toFixed(2)));
type Row = [string, string | number, string?];

function sections(run: RunState, details: boolean): [string, string, Row[]][] {
  const s = rifle(run);
  const w = weaponOf(run);
  const melee = meleeWeapon(run);
  const delivery: Row[] = melee ? [
    ['Reach', fmt(meleeReach(run)) + 'px'], ['Arc', fmt(meleeArc(run) * 180 / Math.PI) + '°'],
    ['Base wind-up', w.windup + 'ms'], ['Base strike', w.active + 'ms'],
  ] : [
    ['Rounds / volley', bullets(run)], ['Targets / round', targets(run)],
    ['Bullet speed', fmt(s.bulletSpeed)], ['Lifetime', fmt(lifetime(run) / 1000) + 's'],
  ];
  const hp = run.hp, max = run.maxHp;
  const n = (id: keyof RunState['items']) => stacks(id, run);
  const has = (id: string) => heroName(run) === id;
  const cap = (capped: boolean) => capped ? gold : cream;
  if (!details) return [
    [w.name.toUpperCase(), gold, [
      ['Hit damage', s.hit], ['Attacks / sec', fmt(s.rate), cap(s.fireDelay <= Math.max(75,w.windup+w.active*.6))],
      ['Crit chance', s.critPercent + '%', cap(s.critPercent === 100)], ['Critical hit', s.critical],
      ...delivery,
      ['Blast radius', s.explode ? blastRadius(run) + 'px' : '—'], ['Est. DPS*', fmt(s.dps), mint],
    ]],
    ['DEFENSE', mint, [
      ['Health', hp + '/' + max, hp < max / 2 ? pink : mint], ['Armor', s.armor === 0 ? '0 (0%)' : s.armor+' ('+(s.armor<0?'+':'-')+fmt(Math.abs(100*armorReduction(s.armor)))+'%)'], ['Dodge', fmt(dodge(run)) + '%'],
      ['Lifesteal', fmt(lifestealPercent(run)) + '%'], ['Regen / 16s', fmt(regen(run) * healingFactor(run))],
      ['Healing', fmt(100 * healingFactor(run)) + '%'], ['Hit radius', fmt(hitbox(run)) + 'px', cap(hitbox(run) === 1.6)],
      ['Revives left', n('feather')], ['Hazard resist', n('goggles')], ['After-hit guard', 500 + n('charm') * 50 + 'ms'],
    ]],
    ['UTILITY', violet, [
      ['Move speed', fmt(s.moveSpeed)], ['Enemy gold', goldPercent(run) + '%'], ['Boss bonus', '+' + 10 * n('bounty') + 'g'],
      ['Shop discount', has('Merchant') ? '20%' : '0%'], ['Luck', '+' + luck(run) + ' pts', cap(luck(run) === 100)],
      ['Ability power', abilityPower(run)], ['Recharge', fmt(s.rechargePercent) + '%'],
      ...run.equipped.map((id, i): Row => [(i ? 'E   ' : 'Q   ') + (id ? abilities[id][0] : 'Empty'),
        id ? fmt(abilitySeconds(id, run)) + 's' : '—']),
      ['Wallet', run.gold + 'g', gold],
    ]],
  ];
  return [
    ['ON HIT', gold, [
      ['Base damage', s.damage], ['≤ 60px', '+' + n('boxing') * 4], [melee ? 'Outer 30%' : '≥ 140px', '+' + n('lens') * 4],
      ['Against elites', '+' + n('stone') * 8], ['Against bosses', '+' + n('medal') * 6],
      ['Extra on crit', '+' + n('fang') * 5], ['Foe <25% HP', '+' + n('axe') * 25 + '%'],
      ['Crit multiplier', fmt(criticalMultiplier(run)) + 'x'], ['Damage taken', fmt(100 * incomingDamageFactor(run)) + '%', n('unstableReactor') ? pink : muted],
      ['Overclock', fmt(100 * 0.85 ** n('overclock')) + '%', n('overclock') ? pink : muted],
    ]],
    ['CONDITIONS', mint, [
      ['Gold bonus', '+' + n('crown') * Math.min(50, Math.floor(run.gold / 10)) + '%'],
      ['Missing HP', '+' + fmt(100 * n('blood') * (1 - hp / max)) + '%'],
      ['Max HP bonus', '+' + n('titan') * Math.floor(max / 20)],
      ['Glass Cannon', '+' + n('glass') * 100 + '%'], ['Skull bonus', '+' + n('skull') * 30 + '%'],
      ['Rate <50% HP', '+' + n('adrenaline') * 15 + '%', n('adrenaline') && hp < max / 2 ? mint : muted],
      ['Damage <50% HP', '+' + n('starvingHeart') * 45 + '%', n('starvingHeart') && hp < max / 2 ? mint : muted],
      ['Badge damage', '+' + badgeDamagePercent(run) + '%'], ['Reactor damage', '+' + n('unstableReactor') * 28 + '%'],
      ['Hero damage', has('Gunslinger') || has('Engineer') ? '80%' : '100%'],
    ]],
    ['CURSES', pink, [
      ['Contract', n('devil') ? '+65% dmg' : '—'], ['Life drain', n('devil') ? '1 / 5s' : '—'],
      ['Shackles', n('shackles') ? '+60% gold' : '—'], ['Speed penalty', n('shackles') ? '25%' : '—'],
      ['Magazine', n('magazine') ? '2x rate' : '—'], ['Hit power', n('magazine') ? '50%' : '100%'],
      ['Slots lost', n('broken')],
    ]],
  ];
}

export function showStats(scene: Phaser.Scene, run: RunState, live?: () => RunState | undefined, inspected?:string) {
  closeStats(scene);
  const root = scene.add.container(0, 0).setDepth(130).setScrollFactor(0);
  panels.set(scene, root);
  let tab = inspected?4:0, page = 0;
  const sources: Record<string, (keyof RunState['items'])[]> = {
    'Hit damage':['whet','gloves','rounds','core','evolution','glass','skull','titan','blood','crown','heavyTrigger','collectorsBadge','unstableReactor','starvingHeart'],
    'Attacks / sec':['spring','trigger','drink','overclock','adrenaline','magazine','flywheel','heavyTrigger'],
    'Crit chance':['clover','starChart'],'Critical hit':['fang','tunnelVision'],'Bullet speed':['powder'],Lifetime:['range','tunnelVision'],
    Reach:['range','powder','tunnelVision','rangefinder'],
    Health:['vitality','reserve','vest','heart','skull','glass','carrot','secondHeart','tree','forbidden','serum','hollowBones'],
    Armor:['vest','plating','leadBoots'],Dodge:['rabbit'],Lifesteal:['vampire','parasite','vial','batFang'],
    'Regen / 16s':['bandage','heart','herbs','kit','tree','secondHeart','batFang','aid','starvingHeart','ironRoot','secondWind'],
    Healing:['aid','starvingHeart'], 'Hit radius':['tiny'],'Revives left':['feather'],'Hazard resist':['goggles'],
    'After-hit guard':['charm'],'Move speed':['boots','newboots','ultraboots','drink','socks','shackles','leadBoots','hollowBones','windSail','secondWind'],
    'Enemy gold':['penny','idol','charmLuck','purse','shackles','brokenCompass'],'Boss bonus':['bounty'],
    Luck:['coin','dice','carrot','foot','charmLuck','orbLuck','fortune','royal','brokenCompass'],
    'Ability power':['battery','reactor','spellInk'],Recharge:['clock','reactor','tuningFork'],
    'Crit multiplier':['tunnelVision'], 'Damage taken':['unstableReactor'], 'Reactor damage':['unstableReactor'],
    'Badge damage':['collectorsBadge'], 'Damage <50% HP':['starvingHeart'],
  };
  const hints: Record<string,string> = {
    'Hit damage':'One weapon hit after damage bonuses, before critical hits and range effects.',
    'Attacks / sec':run.weapon==='minigun' ? 'Starting rate. Hold fire to reach '+fmt(spunRate(gunStats(run).fireDelay))+' attacks/s before temporary boosts.' :
      fmt(Math.max(75,weaponOf(run).windup+weaponOf(run).active*.6))+' ms minimum interval. Heavy Trigger slows attacks by up to 60%.',
    'Crit chance':'Chance for a weapon hit to deal critical damage.',
    'Critical hit':'Damage of one critical hit before range and enemy bonuses.',
    'Crit multiplier':'Multiplies hit damage before Wolf Fang adds its flat bonus.',
    'Damage taken':'Incoming damage multiplier from Unstable Reactor, separate from armor.',
    'Badge damage':'One point per different common item, up to 15% per badge.',
    'Rounds / volley':'Number of forward rounds fired together.',
    'Targets / round':'Enemies a round can hit before it disappears.',
    Reach:'Effective distance from your center to the end of a swing.',
    Arc:'Total angular coverage of a normal attack.',
    'Base wind-up':'Time between committing to a direction and first impact.',
    'Base strike':'Base time spent sweeping the attack through its arc.',
    'Bullet speed':'Travel speed of a standard round in pixels per second.',
    Lifetime:'Time until a round expires. Tunnel Vision cuts lifetime by up to 60%.',
    'Blast radius':'Distance from the impact where explosions deal damage.',
    'Est. DPS*':'Base attack estimate with critical hits. Excludes secondary effects.',
    Health:'Max HP includes level choices, gear, shrines and curses.',
    Armor:'Each point cuts remaining damage by 4%. Minimum 1 damage per hit.',
    Dodge:'Chance to avoid a hit and gain brief immunity.',
    Lifesteal:'Heal from damage dealt. Capped at 3 HP/s including healing bonuses.',
    'Regen / 16s':'Average over 16 seconds, including healing bonuses and gear.',
    Healing:'First Aid Kit bonuses diminish. Starving Heart cuts healing by up to 80%.',
    'Hit radius':'Smaller hitboxes make hostile projectiles easier to dodge.',
    'Revives left':'Phoenix Feathers revive you at half health.',
    'Hazard resist':'Reduces fire and poison damage from the floor.',
    'After-hit guard':'Time you cannot be hit again after taking damage.',
    'Move speed':'Before terrain and abilities. Lead Boots slow you by up to 60%.',
    'Enemy gold':'Enemy and survival payouts. Broken Compass cuts income by up to 60%.',
    'Boss bonus':'Extra gold after a boss defeat.',
    'Shop discount':'Discount on normal cards and shop rerolls.',
    Luck:'Affects rarity and healing drops. See Progress for current odds.',
    'Ability power':'Extra damage for Shockwave and Fire Dash.',
    Recharge:'Higher recharge reduces the time between casts.',
    Wallet:'Spend gold in shops or redraw level options for 15 gold.',
  };
  const draw = () => {
    root.removeAll(true);
    const hero = heroes[run.hero];
    root.add([
      scene.add.rectangle(240, 135, 480, 270, 0x100e20, 0.98).setScrollFactor(0).setInteractive(),
      scene.add.image(25, 19, run.evolution??hero.name).setDisplaySize(25, 25),
      label(scene, 46, 13, run.evolution??hero.name, 13, gold).setOrigin(0, 0.5).setFontStyle('bold'),
      fitLabel(label(scene, 46, 28, inspected ? inspected+" • "+hero.name : hero.desc, 9, muted).setOrigin(0, 0.5),tab === 4 || tab === 2 ? 246 : 162),
      fitLabel(label(scene,345,12,(run.testing?'Playtest':modeNames[run.rules?.mode??'tower'])+' · T'+(run.rules?.tier??1),9,gold),96),
      fitLabel(label(scene,345,26,'Lv '+(run.level??1)+' • '+(run.floor?'Floor '+floorNumber(run):'Bazaar'),9,live?pink:muted),96),
      button(scene, 434, 19, 70, 'Close', () => root.destroy()),
    ]);
    ['Overview','Arsenal','Inventory'].forEach((name,i)=>root.add(button(scene,86+i*154,53,145,name,()=>{
      tab=i===1?4:i;page=0;draw();
    },(tab===4?1:tab===2?2:0)===i)));
    if(tab===4){
      const slots = modLimit(run), mods = run.modifiers;
      const weapon = weaponOf(run);
      const title = label(scene, 240, 241, weapon.name, 10, gold).setFontStyle('bold');
      const tip = label(scene, 240, 256, weapon.desc, 10, muted);
      function inspect(name: string, detail: string, color: string) {
        fitLabel(title.setText(name).setColor(color), 452);
        fitLabel(tip.setText(detail), 452);
      }
      root.add([
        scene.add.rectangle(338, 147, 260, 158, 0x211b35),
        scene.add.image(109,148,weaponKey(run)).setScale(3),
        fitLabel(label(scene,109,174,weapon.name,9,gold),99), title, tip,
        label(scene,217,79,'MOD SLOTS  '+mods.length+'/'+slots,9,'#9fe1ff').setOrigin(0,.5),
        label(scene,459,79,'ATTACHMENTS  '+attachmentCount(mods)+'/'+attachmentLimit(run),9,'#ffaf79').setOrigin(1,.5),
      ]);
      for (let i=0; i<slots; i++) {
        const a = Math.PI*2*i/slots-Math.PI/2;
        const x=109+Math.cos(a)*79,y=151+Math.sin(a)*61,id=mods[i];
        const c=id&&isAttachment(id)?'#ffaf79':'#9fe1ff';
        const slot=scene.add.circle(x,y,16,0x29233e).setStrokeStyle(2,id?parseInt(c.slice(1),16):0x504765);
        root.add([slot,id?icon(scene,id,x,y,c):label(scene,x,y,String(i+1),10,muted)]);
        if(!id)continue;
        const mod = weaponMod(id,run);
        const name = mod.name+(run.tempered?.includes(id)?' +':'');
        const show = () => inspect(name,mod.desc,c);
        const cx = 276 + i%2*124, cy = 98 + Math.floor(i/2)*21;
        const row = scene.add.rectangle(cx,cy,120,19,0x302944);
        for (const target of [slot,row]) target.setInteractive({useHandCursor:true}).on('pointerdown',show).on('pointerover',show);
        root.add([row,label(scene,cx-52,cy,String(i+1),9,muted),
          fitLabel(label(scene,cx-43,cy,name,9,c).setOrigin(0,.5),100)]);
      }
      if (!mods.length) root.add([
        label(scene,338,118,'No weapon mods yet',11,cream),
        label(scene,338,139,'Attachments also use a mod slot.',10,muted),
      ]);
      root.add(label(scene,217,182,'ABILITIES',9,gold).setOrigin(0,.5));
      const count = run.abilities.length;
      const perPage = count > 8 ? 5 : 8;
      const pages = Math.ceil(count/perPage);
      if (pages > 1) root.add(button(scene,419,208,81,'Page '+(page+1)+'/'+pages+' >',()=>{
        page=(page+1)%pages; draw();
      }));
      run.abilities.slice(page*perPage,(page+1)*perPage).forEach((id,i)=>{
        const slot=run.equipped.indexOf(id), a=abilityPreview(id,run);
        const show=()=>inspect(abilities[id][0]+'  •  '+a.cooldown,a.desc,violet);
        const x=230+i*31,y=208;
        root.add([scene.add.rectangle(x,y,28,26,0x382a4c).setStrokeStyle(1,slot>=0?0xffcf62:0x514465)
          .setInteractive({useHandCursor:true}).on('pointerdown',show).on('pointerover',show),icon(scene,id,x,y,gearColors[2])]);
        if(slot>=0)root.add(label(scene,x-9,y-7,slot?'E':'Q',8,gold).setStroke('#171328',2));
      });
      if(!count)root.add(label(scene,338,205,'No abilities yet',10,muted));
      return;
    }
    if(tab!==2)root.add(button(scene,256,18,82,['Bonuses','Progress','','Stats'][tab],()=>{tab=tab===0?1:tab===1?3:0;draw()}));
    if (tab === 3) {
      const odds = oddsFor(run.floor,luck(run));
      const text = (x:number,y:number,s:string,c=muted) => root.add(label(scene,x,y,s,10,c).setOrigin(0,0.5));
      root.add(scene.add.rectangle(118,156,214,165,0x29233e));
      text(22,89,'LEVEL '+(run.level ?? 1)+'    '+Math.floor(run.xp ?? 0)+' / '+levelCost(run)+' XP',gold);
      text(22,110,'Team XP contribution    +'+xpBonus(run)+'%');
      text(22,127,'Pickup radius    '+reach(run)+'%');
      text(22,144,'Regen    '+regen(run)+' pts  /  16s');
      text(22,166,'LUCK   '+luck(run)+' / 100',gold);
      text(22,183,'Common   '+fmt(odds[1])+'%     Rare   '+fmt(odds[2])+'%');
      text(22,200,'Epic   '+fmt(odds[3])+'%     Legendary   '+fmt(odds[4])+'%');
      text(22,221,'Roll odds before stock limits');
      text(244,89,'UPGRADES FROM LEVELS',gold);
      Object.entries(upgradesByStat).forEach(([key,[name]],i)=>{
        const value = run.bonuses?.[key as keyof typeof upgradesByStat] ?? 0;
        text(244+110*(i%2),112+21*Math.floor(i/2),name+' +'+value,value ? '#85ebc5' : muted);
      });
      root.add(label(scene,240,253,'Spend earned levels at shops and boss rewards. Luck boosts rarity and food drops.',9,muted));
      return;
    }
    if (tab === 2) {
      const entries = [
        ...itemIds.filter(id => run.items[id]).map(id => ({ id, title: (isCurse(id)?'CURSE • ':'')+items[id][0] + ' ×' + run.items[id], color: isCurse(id) ? pink : gearColors[1] })),
      ];
      const info=label(scene,167,250,'Tap an item to see its effect',9,muted);
      root.add(info);
      const pages = Math.max(1, Math.ceil(entries.length / 18));
      page = Math.min(page, pages - 1);
      entries.slice(page * 18, (page + 1) * 18).forEach(({ id, title, color }, i) => {
        const x = 86 + (i % 3) * 154, y = 85 + 26 * Math.floor(i / 3);
        const name = label(scene, x - 49, y, title, 9, color).setOrigin(0, 0.5);
        fitLabel(name, 115);
        const show = () => fitLabel(info.setText(itemEffect(id, run)).setColor(color), 310);
        root.add([scene.add.rectangle(x, y, 147, 23, isCurse(id)?0x522438:0x29233e).setInteractive().on('pointerdown',show).on('pointerover',show), icon(scene, id, x - 61, y, color), name]);
      });
      if (!entries.length) root.add(label(scene, 240, 152, 'No items yet', 12, muted));
      if (pages > 1) root.add(button(scene, 399, 249, 130, 'Page ' + (page + 1) + ' / ' + pages + '  >', () => { page = (page + 1) % pages; draw(); }));
      return;
    }
    const tip = label(scene,240,246,'Hover or tap a stat for details',9,muted);
    const from = label(scene,240,260,'',9,gold);
    sections(run, tab === 1).forEach(([title, accent, rows], i) => {
      const x = 86 + 154 * i;
      root.add([scene.add.rectangle(x, 154, 147, 166, 0x241e38),
        fitLabel(label(scene, x, 82, title, 10, accent).setFontStyle('bold'),138)]);
      rows.forEach(([key, value, color], j) => {
        const y = 99 + 14 * j;
        const val = label(scene, x + 66, y, String(value), 9, color).setOrigin(1, 0.5);
        const name = label(scene, x - 66, y, key, 9, muted).setOrigin(0, 0.5);
        fitLabel(name, 128 - val.width);
        if (j % 2 === 0) root.add(scene.add.rectangle(x, y, 143, 14, 0x302944));
        root.add([name, val]);
        const explain = () => {
          from.setText((sources[key] ?? []).filter(id=>run.items[id])
            .map(id=>items[id][0]+' ×'+run.items[id]).join('  ·  '));
          fitLabel(from, 450);
          const source = itemIds.find(id => items[id][0] === key && run.items[id]);
          tip.setText(hints[key] ?? (source ? items[source][1] : key+'  '+value));
          fitLabel(tip, 450);
        };
        root.add(scene.add.rectangle(x,y,143,14,0,0).setInteractive()
          .on('pointerover',explain).on('pointerdown',explain));
      });
    });
    root.add([tip,from]);
  };
  const switchTab=(e:KeyboardEvent)=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    const tabs=[0,4,2];page=0;tab=tabs[(Math.max(0,tabs.indexOf(tab))+(e.key==='ArrowLeft'?2:1))%3];draw();
  };
  window.addEventListener('keydown',switchTab);
  root.once('destroy',()=>window.removeEventListener('keydown',switchTab));
  draw();
  const timer = live && scene.time.addEvent({ delay: 300, loop: true, callback: () => {
    const next = live();
    if (!next) return root.destroy();
    if (Math.floor(next.xp ?? 0) !== Math.floor(run.xp ?? 0) || next.hp !== run.hp || next.gold !== run.gold || next.items.feather !== run.items.feather) { run = next; draw(); }
  } });
  root.once(Phaser.GameObjects.Events.DESTROY, () => {
    timer?.remove();
    panels.delete(scene);
  });
  return root;
}

export function bindStats(scene: Phaser.Scene, read: () => RunState | undefined, online = false) {
  const toggle = (event?: KeyboardEvent) => {
    if (event?.repeat) return;
    event?.preventDefault();
    if (closeStats(scene)) return;
    const run = read();
    if (run) showStats(scene, run, online ? read : undefined);
  };
  scene.input.keyboard?.on('keydown-TAB', toggle);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown-TAB', toggle));
  const touch = touchControls();
  const hit = scene.add.rectangle(219, touch ? 257 : 263, 68, touch ? 24 : 12, 0x392c50).setStrokeStyle(1, 0x77618d)
    .setScrollFactor(0).setInteractive({ useHandCursor: true })
    .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => hit.setFillStyle(0x57416e))
    .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => hit.setFillStyle(0x392c50));
  onTap(hit, () => toggle());
  const chart = scene.add.graphics({ x: touch ? 199 : 190, y: touch ? 261 : 267 });
  for (let i = 0; i < 3; i++) chart.fillStyle(0xffcf62).fillRect(3 * i, -4 - 2 * i, 2, 4 + 2 * i);
  const panel = scene.add.container(0, 0, [
    hit, chart, label(scene, touch ? 226 : 215, touch ? 257 : 263, 'Build', touch ? 11 : 9).setFontStyle('bold'),
  ]).setDepth(43).setScrollFactor(0);
  if (!touch) panel.add([scene.add.rectangle(240, 263, 20, 9, 0x20172e), label(scene, 240, 263, 'TAB', 8, gold)]);
  return panel;
}
