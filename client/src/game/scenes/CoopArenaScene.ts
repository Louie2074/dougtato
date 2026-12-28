import {record} from '../records';
import {report} from '../ui/report';
import {graphicsButton} from '../ui/style';
import { watchTarget, edgeArrow, health, trackPlayer } from '../ui/tracking';
import { shopBefore } from '../data/floors';
import { trialView } from '../ui/trials';
import { trial,category } from '../secrets';
import { finale, shrine, intro } from '../ui/secrets';
import { showStats, bindStats, closeStats, statsOpen } from '../ui/stats';
import { track, see } from '../collection';
import { heroes,createRun, type RunState as ProgressRun } from '../run';
import { GameScene } from '../display';
import { RESCUE_RADIUS } from '../combat';
import { combatControls } from '../ui/controls';
import Phaser from 'phaser';
import type { CoopRoom, CoopState } from '../coop';
import { CoopMotion, interpolatePosition } from '../coopMotion';
import type { ShopView } from '../campaign';
import type { ShopAction } from '../data/shopActions';
import { playSfx, isMusicOn, isSfxOn, playMusic, setMusicOn, setSfxOn } from '../audio/sfx';
import { stageMusic } from '../data/maps';
import { createBossHud, createHud, createLoadoutHud, type HudPanel } from '../ui/hud';
import { createCombatView } from '../ui/combatView';
import { drawArena } from '../ui/arena';
import { spent,legendary,drawShop } from '../ui/shop';
import { button, gold, label } from '../ui/style';

const markerColors = [0x49ddff, 0xffcb39, 0xff72bd, 0x77f572];
const markerColor = (slot?: number) => markerColors[slot ?? 0] ?? markerColors[0];
const markerText = (slot?: number) => '#' + markerColor(slot).toString(16).padStart(6, '0');

export class CoopArenaScene extends GameScene {
  private trialScreen?: ReturnType<typeof trialView>;
  private roomPanel?:Phaser.GameObjects.Container;
  private roomKey="";
  private room!: CoopRoom;
  private state!: CoopState;
  private markers!: Phaser.GameObjects.Graphics;
  private names = new Map<string, Phaser.GameObjects.Text>();
  private combatView!: ReturnType<typeof createCombatView>;
  private controls!: ReturnType<typeof combatControls>;
  private escape!: Phaser.Input.Keyboard.Key;
  private statButton!: Phaser.GameObjects.Container;
  private shop?: Phaser.GameObjects.Container;
  private shopView?: ShopView;
  private board!: Phaser.GameObjects.Container;
  private hud!: HudPanel;
  private loadout!: ReturnType<typeof createLoadoutHud>;
  private bossHud?: ReturnType<typeof createBossHud>;
  private stairs!: Phaser.GameObjects.Text;
  private watching='';
  private spectate!:Phaser.GameObjects.Container;
  private status!: Phaser.GameObjects.Text;
  private motion = new CoopMotion();
  private previous?: CoopState;
  private previousEntities = new Map<number, CoopState['entities'][number]>();
  private received = 0;
  private leaving = false;
  private latest?: ProgressRun;
  private leavePanel?: Phaser.GameObjects.Container;

  constructor() { super('CoopArenaScene'); }

  init({ room, snapshot }: { room: CoopRoom; snapshot: CoopState }) {
    super.init();
    this.room = room;
    this.state = snapshot;
    this.bossHud = undefined;
    this.shop = undefined;
    this.shopView = undefined;
    this.leavePanel = undefined;
    this.motion.reset();
    this.previous = undefined;
    this.previousEntities.clear();
    this.leaving = false;
    this.latest = undefined;
    this.names.clear();
  }

  create() {
    this.markers = this.add.graphics().setDepth(20);
    this.combatView = createCombatView(this, () => this.state.floor, this.room.sessionId, () => !!this.state.ambush);
    this.board = this.add.container(0, 0).setDepth(-5);
    this.hud = createHud(this, () => {
      const player = this.state.players[this.room.sessionId];
      return { hexes:player?.loadout?.hexes,clock:player?.loadout?.clock,shield:player?.loadout?.shield,hp: player?.hp ?? 0, maxHp: player?.maxHp ?? 1, floor: this.state.floor,
        xp: player?.loadout?.xp, level: player?.loadout?.level,
        gold: player?.loadout?.gold ?? -1 };
    });
    this.loadout = createLoadoutHud(this);
    this.stairs = label(this, 240, 175, 'Stairs unlocked', 8, '#f0d060').setDepth(40).setVisible(false);
    this.watching='';
    this.spectate=button(this,240,54,206,'Spectate',()=>{
      this.watching=watchTarget(this.state.players,this.room.sessionId,this.watching,true);
    }).setDepth(61).setScrollFactor(0).setVisible(false);
    this.status = label(this, 240, 220, '', 11, gold).setDepth(60).setScrollFactor(0);
    this.controls = combatControls(this, () => this.toggleLeave());
    const template = createRun();
    this.statButton = bindStats(this, () => {
      if (this.state.shrine || this.state.introMs || this.leavePanel || this.state.phase === 'shop') return;
      const p = this.state.players[this.room.sessionId];
      if (!p?.loadout) return;
      return { ...template, ...p.loadout, hero: p.hero, hp: p.hp, maxHp: p.maxHp, floor: this.state.floor };
    }, true);
    this.escape = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    const progress = this.room.onMessage('progress', ({run, party, outcome}: {run: ProgressRun; party: number; outcome?: 'won'|'lost'|'abandoned'}) => {
      this.latest = run;
      track(run, party, outcome);
    });
    const blur = () => {
      this.motion.reset();
      if (this.room.connection.isOpen) this.room.send('blur', this.state.revision);
    };
    window.addEventListener('blur', blur);
    const drop = () => {
      this.motion.reset();
      this.previous = undefined;
      this.previousEntities.clear();
      this.status.setText('RECONNECTING…');
    };
    const reconnect = () => { this.status.setText(''); this.room.send('snapshot'); };
    const close = () => this.finish('CONNECTION LOST');
    const snapshot = this.room.onMessage('snapshot', (state: CoopState) => this.renderState(state));
    const offLegend=this.room.onMessage('legendary',(name:string)=>legendary(this,name));

    const cue = this.room.onMessage('shopCue', (key:string) => playSfx(this,key));
    const shop = this.room.onMessage('shop', (view: ShopView) => this.renderShop(view));
    this.room.onDrop(drop);
    this.room.onReconnect(reconnect);
    this.room.onLeave(close);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', blur);
      progress();
      snapshot();
      offLegend();
      cue();
      shop();
      this.room.onDrop.remove(drop);
      this.room.onReconnect.remove(reconnect);
      this.room.onLeave.remove(close);
      if (!this.leaving) void this.room.leave();
    });
    this.setPhase();
    this.renderState(this.state);
    if (!this.leaving) this.room.send('snapshot');
  }

  update(_time: number, delta: number) {
    if(this.state.phase==='won'||this.state.shrine||this.state.introMs)return;
    if (Phaser.Input.Keyboard.JustDown(this.escape) && !closeStats(this)) this.toggleLeave();
    if (this.leaving || (this.state.phase !== 'playing' && this.state.phase !== 'cleared')) return;
    const id = this.room.sessionId;
    const player = this.state.players[id];
    const controls = this.controls.read(player ? this.motion.pose(player) : { x: 0, y: 0 });
    const { target: { x, y }, casting } = controls;
    const aimAt = (position: { x: number; y: number }) => Math.atan2(y - position.y, x - position.x);
    const active = document.hasFocus() && !document.hidden && !!player && !player.down && this.room.connection.isOpen;
    if (active) {
      const blocked = this.leavePanel || statsOpen(this);
      const input = {
        aim: aimAt(this.motion.pose(player)),
        x: blocked ? 0 : controls.x,
        y: blocked ? 0 : controls.y,
        fire: !blocked && controls.fire,
      };
      const revision = this.state.revision;
      if (!blocked) casting.forEach((pressed, slot) => {
        if (pressed) this.room.send('ability', { slot, aim: input.aim, revision, target: { x, y } });
      });
      const commands = this.motion.advance(player, input, delta);
      if (commands) this.room.send('moves', { revision, commands });
    }

    const blend = Math.min(1, (performance.now() - this.received) / 50);
    const players = Object.fromEntries(Object.entries(this.state.players).map(([session, current]) => {
      if (session === id && active) {
        const pose = this.motion.pose(current);
        return [session, { ...current, x: pose.x, y: pose.y, aim: aimAt(pose) }];
      }
      const from = this.previous?.players[session];
      const view = interpolatePosition(from, current, blend);
      if (!from || current.down) return [session, view];
      const turn = current.aim - from.aim;
      return [session, { ...view, aim: from.aim + Math.atan2(Math.sin(turn), Math.cos(turn)) * blend }];
    }));
    const entities = this.state.entities.filter(e=>!e.owner || e.owner===player?.loadout?.runId).map(entity => interpolatePosition(this.previousEntities.get(entity.id), entity, blend));
    this.watching=this.state.phase==='playing'?watchTarget(players,id,this.watching):'';
    const focus=players[this.watching]??players[id];
    if(focus)trackPlayer(this,focus);
    this.spectate.setVisible(!!this.watching && !this.leavePanel);
    if(this.watching)(this.spectate.list[2] as Phaser.GameObjects.Text).setText('Watching '+focus.name.slice(0,16)+'  ›');
    this.combatView.render(players, entities, this.state.phase === 'cleared');
    this.markers.clear();
    for (const [session, name] of this.names) {
      if (!players[session]) {
        name.destroy();
        this.names.delete(session);
      } else name.setVisible(false);
    }
    const arrows: { x: number; y: number }[] = [];
    for (const [session, player] of Object.entries(players)) {
      const camera = this.cameras.main;
      const color = markerColor(player.slot);
      if (session !== (this.watching||id) && edgeArrow(this.markers, camera, player, color, arrows)) continue;
      const x = Math.round(player.x);
      const y = Math.round(player.y) + (player.y - camera.scrollY < 41 ? 13 : -26);
      if (!player.down) health(this.markers, player, color, camera.scrollY);
      if (player.down && player.revive !== undefined && this.state.phase === 'playing') {
        this.markers.fillStyle(0x110e20).fillRect(x - 14, y + 7, 28, 5);
        this.markers.fillStyle(0x78e4b4).fillRect(x - 13, y + 8, Math.floor(26 * player.revive), 3);
        this.markers.lineStyle(1, 0x78e4b4, 0.7).strokeCircle(x, player.y, RESCUE_RADIUS);
        this.markers.fillStyle(0x78e4b4).fillRect(x - 4, y + 16, 9, 3).fillRect(x - 1, y + 13, 3, 9);
      }
      let name = this.names.get(session);
      if (!name) {
        name = label(this, x, y, player.name, 8, markerText(player.slot))
          .setStroke('#110e20', 3).setDepth(21);
        this.names.set(session, name);
      }
      const halfWidth = name.width / 2;
      const nameX = Phaser.Math.Clamp(x, camera.scrollX + halfWidth, camera.scrollX + 480 - halfWidth);
      name.setPosition(nameX, y).setVisible(true);
    }
  }

  private finish(title: string) {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('CoopResultScene', { title, room: this.room.connection.isOpen ? this.room : undefined, run: this.latest, floor: this.state.floor, players: this.state.players, local: this.room.sessionId });
  }

  private toggleLeave() {
    this.controls.show(!!this.leavePanel && this.state.phase !== 'shop');
    if (this.leavePanel) {
      this.leavePanel.destroy();
      this.leavePanel = undefined;
      return;
    }
    this.leavePanel = this.add.container(0, 0, [
      this.add.rectangle(240, 135, 480, 270, 0x090718, 0.85).setScrollFactor(0).setInteractive(),
      label(this, 240, 60, 'LEAVE THE RUN?', 11, gold),
      button(this, 240, 169, 150, 'KEEP PLAYING', () => this.toggleLeave(), true),
      button(this, 240, 202, 150, 'LEAVE RUN', () => {
        if (this.latest) track(this.latest, Object.keys(this.state.players).length, 'abandoned');
        this.scene.start('MenuScene');
      }),
    ]).setDepth(100).setScrollFactor(0);
    const music = button(this, 240, 94, 150, isMusicOn() ? 'MUSIC ON' : 'MUSIC OFF', () => {
      setMusicOn(this, !isMusicOn());
      (music.list[2] as Phaser.GameObjects.Text).setText(isMusicOn() ? 'MUSIC ON' : 'MUSIC OFF');
    });
    const effects = button(this, 240, 126, 150, isSfxOn() ? 'SOUND FX ON' : 'SOUND FX OFF', () => {
      setSfxOn(!isSfxOn());
      (effects.list[2] as Phaser.GameObjects.Text).setText(isSfxOn() ? 'SOUND FX ON' : 'SOUND FX OFF');
    });
    this.leavePanel.add([music, effects,graphicsButton(this,233)]);
  }

  private setPhase() {
    closeStats(this);
    this.roomPanel?.destroy();this.roomPanel=undefined;this.roomKey='';
    this.statButton.setVisible(this.state.phase === 'playing' || this.state.phase === 'cleared');
    this.shop?.destroy();
    this.spectate.setVisible(false);
    this.shopView = this.shop = undefined;
    this.cameras.main.setScroll(0, 0);
    this.board.removeAll(true);
    this.markers.clear();
    for (const name of this.names.values()) name.setVisible(false);
    this.status.setText('');
    this.combatView.clear();
    this.hud.setVisible(this.state.phase === 'playing' || this.state.phase === 'cleared');
    this.loadout.setVisible(false);
    this.stairs.setVisible(false);
    this.bossHud?.destroy();
    this.bossHud = undefined;
    const { floor, phase, boss } = this.state;
    this.controls.show(!this.leavePanel && (phase === "playing" || phase === "cleared"));
    if (phase === 'shop') {
      playMusic(this, 'music-shop');
      return;
    }
    if (!floor || phase === 'won') return;
    drawArena(this, floor, phase === 'playing' && !boss, this.board, this.room.roomId);
    if(this.state.introMs)intro(this,floor);
    playMusic(this, stageMusic(floor, !!boss));
  }

  private builds(){
    const menu=this.add.container(0,0).setDepth(120);
    menu.add([this.add.rectangle(240,135,480,270,0x110e21,.98).setInteractive(),
      label(this,240,28,'TEAM BUILDS',15,gold)]);
    this.shopView?.team?.forEach(({name,slot,build},i)=>{
      menu.add(button(this,240,66+i*39,300,name+'  •  '+(build.evolution??heroes[build.hero].name)+'  •  Lv '+build.level,()=>{
        menu.destroy();
        showStats(this,build,undefined,name);
      },false,true,markerText(slot)));
    });
    menu.add(button(this,240,237,110,'Close',()=>menu.destroy()));
    this.shop?.once('destroy',()=>menu.destroy());
  }

  private renderShop(view: ShopView) {
    if (!view.run.choices) see(view.stock.offers, view.run);
    if (this.leaving || this.state.phase !== 'shop') return;
    if (this.shopView?.revision === view.revision && !view.ready) { this.shopView=view;return; }
    if(this.shopView)spent(this,this.shopView.run.gold-view.run.gold);
    this.shopView = view;
    this.shop?.destroy();
    if (view.ready) {
      this.shop = this.add.container(0, 0, [
        button(this,240,228,145,'Team builds',()=>this.builds()),
        label(this, 240, 58, 'READY', 16, gold),
        label(this, 240, 82, `WAITING FOR ${view.waiting} TEAMMATE${view.waiting === 1 ? '' : 'S'}`, 10),
        ...(view.team ?? []).flatMap(({name, slot, ready, purchases}, i) => [
          label(this, 142, 116 + i * 24, name, 9, markerText(slot)),
          label(this, 235, 116 + i * 24, ready ? 'READY' : 'SHOPPING', 10),
          label(this, 326, 116 + i * 24, purchases + ' bought', 10, gold),
        ]),
      ]);
      return;
    }
    const send = (action: ShopAction) => {
      if (this.room.connection.isOpen) this.room.send('shop', { phase: this.state.revision, revision: view.revision, action });
    };
    this.shop = drawShop(this, view.floor, {
      ...view.stock, sold: new Set(view.sold.map(i => view.stock.offers[i])),
    }, () => {}, () => {}, () => send({ type: 'ready' }), () => this.toggleLeave(), { run: view.run, send,team:()=>this.builds() });
  }

  private renderState(state: CoopState) {
    if (this.leaving) return;
    const changed = state.revision !== this.state.revision;
    this.previous = changed ? undefined : this.state;
    this.previousEntities = new Map(this.previous?.entities.map(entity => [entity.id, entity]));
    this.received = performance.now();
    this.state = state;
    if (state.phase === 'defeated') return this.finish(state.floor > 60 ? 'ENDLESS COMPLETE' : 'TEAM DOWN');
    if (state.phase === 'won') {
      if (changed) {
        this.leavePanel?.destroy();
        this.leavePanel = undefined;
        this.setPhase();
        finale(this, Object.values(state.players).map(p => p.hero), () => {});
      }
      this.roomPanel?.destroy();
      const votes = state.endlessReady ?? [];
      const ready = votes.includes(this.room.sessionId);
      this.roomPanel = this.add.container(240, 135, [
        this.add.rectangle(0, 0, 350, 148, 0x171226).setStrokeStyle(2, 0xffcf62),
        label(this, 0, -47, 'TOWER CLEARED', 20, gold),
        label(this, 0, -17, 'Win saved  •  Keep your build for floor 61', 10),
        label(this, 0, 3, votes.length + ' / ' + Object.keys(state.players).length + ' ready for Endless', 10, gold),
        button(this, -80, 39, 142, 'FINISH RUN', () => this.finish('THE CONVERGENCE DEFEATED')),
        button(this, 80, 39, 142, ready ? 'WAITING…' : 'ENDLESS', () => {
          if (!ready) this.room.send('endless', state.revision);
        }, true),
      ]).setDepth(90).setScrollFactor(0);
      return;
    }
    if (changed) {
      this.motion.reset();
      this.setPhase();
    }
    if (state.phase === 'shop') return;
    if (state.shrine) {
      const room = state.shrine,
        id = this.room.sessionId;
      const answer = room.answers[id] ?? (room.resolved ? "Skipped" : undefined),
        key = JSON.stringify([room.kind, answer, room.ack?.includes(id)]);
      const t=room.trials?.[id];
      if(t && !answer){
        if(this.roomKey!=='trial'){
          this.roomPanel?.destroy();
          this.controls.show(false);
          this.roomKey='trial';
          this.trialScreen=trialView(this,t,(x,y,fire)=>this.room.send('trial',{revision:state.revision,x,y,fire}));
          this.roomPanel=this.trialScreen.root;
        }
        this.trialScreen?.draw(t);
        return;
      }
      if (key !== this.roomKey) {
        closeStats(this);
        this.controls.show(false);
        this.roomKey = key;
        this.roomPanel?.destroy();
        const automatic = trial(room.kind) || category(room.kind) === 2;
        const player = state.players[id];
        const options = answer || automatic ? []
          : room.voting ? [room.kind === 2 ? 'Vote to open chest' : 'Vote to extend']
            : room.options[id] ?? [];
        let note;
        if (typeof answer === 'string' && answer) {
          note = answer + (room.resolved && !room.ack ? '' : ' · Waiting for team');
        } else {
          note = answer || (automatic ? 'Get ready'
            : room.voting ? 'Majority vote · 12 seconds'
              : player?.loadout?.gold + ' gold · ' + player?.hp + '/' + player?.maxHp + ' HP · 30 seconds');
        }
        this.roomPanel = shrine(this, room.kind, options, (index) => {
          if (room.ack) this.room.send('rewardReady', state.revision);
          else this.room.send('shrine', { index, voting: room.voting, revision: state.revision });
        }, {
          note,
          voting: room.voting,
          done: !!answer,
          online: true,
          cost: room.costs?.[id],
          canContinue: !!room.ack && !room.ack.includes(id),
        });
      }
      return;
    }
    const player = state.players[this.room.sessionId];
    if (player) this.motion.reconcile(player);
    let message = '';
    if (state.phase === 'playing') {
      if (player?.down) {
        if (player.revive !== undefined) message = 'DOWN • WAIT FOR A TEAMMATE';
        else if (state.boss) message = 'RESCUE USED • BOSS CLEAR HEALS ALL';
        else if (player.autoReturnUsed && !shopBefore(state.floor + 1)) message = 'DOWN • RESCUE AGAIN NEXT FIGHT';
        else message = 'RESCUE USED • RETURN AT 20% HP';
      } else if (Object.values(state.players).some(p => p.down && p.revive !== undefined)) {
        message = 'STAND IN RING 1.5s • REVIVE AT 40% HP';
      }
    }
    this.status.setText(message);
    this.combatView.play(state.sounds, state.effects);
    this.hud.refresh(state.waveSeconds);
    const loadout = state.players[this.room.sessionId]?.loadout;
    if (loadout) this.loadout.refresh(loadout, loadout.cooldowns);
    this.loadout.setVisible(!!loadout);
    this.stairs.setVisible(state.phase === 'cleared');
    if (state.boss && state.phase === 'playing') {
      this.bossHud ??= createBossHud(this, state.floor);
      this.bossHud.refresh(state.boss.hp, state.boss.maxHp, state.boss.partnerHp);
    } else {
      this.bossHud?.destroy();
      this.bossHud = undefined;
    }
  }

}

export class CoopResultScene extends GameScene {
  constructor() { super('CoopResultScene'); }

  create({ title, floor, players, local, run, room }: {
    room?: CoopRoom;
    run?: ProgressRun;
    title: string; floor: number; players: CoopState['players']; local: string;
  }) {
    playMusic(this, 'music-menu');
    this.cameras.main.setScroll(0, 0).setBackgroundColor(0x110f25);
    label(this, 240, 29, title, 16, gold);
    if (floor) label(this, 240, 51, 'FLOOR ' + floor, 10);
    const rows = Object.entries(players).filter(([, p]) => p.score);
    if (rows.length) {
      const columns=[66,157,211,254,302,354,422];
      ['PLAYER','DAMAGE','KILLS','HEAL','REVIVES','TAKEN','GOLD'].forEach((name,i)=>label(this,columns[i],70,name,9,gold));
      const awards = [['revives','Lifesaver'],['healing','Medic'],['kills','Crowd Control'],['damage','Heavy Hitter'],['earned','Treasure Hunter']] as const;
      rows.forEach(([id,player],index)=>{
        const y=91+index*33;
        const s=player.score!;
        this.add.rectangle(240,y,450,30,id===local?0x403452:0x231e39);
        this.add.rectangle(18,y,3,24,markerColor(player.slot));
        const badges:string[]=awards.filter(([key])=>s[key]>0 && rows.every(([,p])=>p.score![key]<=s[key])).map(([,name])=>name);
        if(rows.every(([,p])=>p.score!.taken>=s.taken))badges.push('Survivor');
        if(s.taken>0 && badges.includes('Heavy Hitter') && rows.every(([,p])=>p.score!.taken<=s.taken))badges.push('Glass Cannon');
        [player.name,s.damage,s.kills,s.healing,s.revives,s.taken,s.earned].forEach((v,i)=>{
          const text=label(this,columns[i],y-5,String(v),10);
          text.setScale(Math.min(1,(i===0?82:i===1?66:42)/text.width));
        });
        const award=label(this,240,y+7,badges.join('  •  ')||'Tower Climber',8,'#ffde81');
        award.setScale(Math.min(1,425/award.width));
      });
    }
    if (run) {
      const records=record(run);
      button(this,158,229,140,'RUN REPORT',()=>report(this,run,records));
    }
    if (room) {
      let transferred = false;
      const again = button(this,240,255,240,'PLAY AGAIN TOGETHER', () => {
        room.send('rematch');
        (again.list[2] as Phaser.GameObjects.Text).setText('WAITING FOR PARTY…');
      },true);
      const off = room.onMessage('snapshot', (s: CoopState) => {
        if (s.phase !== 'lobby' || transferred) return;
        transferred = true;
        this.scene.start('CoopLobbyScene', { party: room });
      });
      const closed = () => again.setVisible(false);
      room.onLeave(closed);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        off();
        room.onLeave.remove(closed);
        if (!transferred) void room.leave();
      });
    }
    button(this, run ? 322 : 240, 229, 140, 'BACK TO MENU', () => this.scene.start('MenuScene'));

  }
}
