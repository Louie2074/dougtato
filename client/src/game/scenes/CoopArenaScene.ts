import { modeLabel } from '../ui/modePicker';
import { floorNumber, advanceFloor, type Rules } from '../modes';
import { guardianKeys } from '../journey';
import { portals } from '../ui/portals';
import { weaponOf } from '../data/weapons';
import { bossPhoto } from '../ui/victory';
import { connectionDelay } from '../clientDiagnostics';
import { keepAwake } from '../mobile';
import { bossAftermath } from '../ui/details';
import {record} from '../records';
import {report} from '../ui/report';
import { watchTarget, edgeArrow, healthBar, placeTag, type Tag, trackPlayer } from '../ui/tracking';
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
import { rescueCue } from '../audio/rescue';
import { reducedEffects as calm } from '../preferences';
import { softenMusic, playSfx, isMusicOn, isSfxOn, playMusic, setMusicOn, setSfxOn } from '../audio/sfx';
import { stageMusic } from '../data/maps';
import { createHud } from '../ui/hud';
import { createCombatView } from '../ui/combatView';
import { drawArena } from '../ui/arena';
import { spent,merchantReaction,drawShop } from '../ui/shop';
import { button, gold, graphicsButton, label,fitLabel } from '../ui/style';

const markerColors = [0x49ddff, 0xffcb39, 0xff72bd, 0x77f572];
const markerColor = (slot?: number) => markerColors[slot ?? 0] ?? markerColors[0];
const markerText = (slot?: number) => '#' + markerColor(slot).toString(16).padStart(6, '0');

export class CoopArenaScene extends GameScene {
  private shrineView?: { key: string; root: Phaser.GameObjects.Container; draw?: ReturnType<typeof trialView>['draw'] };
  private gates?:ReturnType<typeof portals>;
  private room!: CoopRoom;
  private latency!: Phaser.GameObjects.Text;
  private lastDelay = 0;
  private state!: CoopState;
  private markers!: Phaser.GameObjects.Graphics;
  private names = new Map<string, Phaser.GameObjects.Text>();
  private downUntil = new Map<string,number>();
  private combatView!: ReturnType<typeof createCombatView>;
  private controls!: ReturnType<typeof combatControls>;
  private escape!: Phaser.Input.Keyboard.Key;
  private statButton!: Phaser.GameObjects.Container;
  private shop?: Phaser.GameObjects.Container;
  private shopView?: ShopView;
  private board!: Phaser.GameObjects.Container;
  private hud!: ReturnType<typeof createHud>;
  private endlessPanel?: Phaser.GameObjects.Container;
  private victoryShown=false;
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
    this.downUntil.clear();
    this.state = snapshot;
    this.gates=undefined;
    this.victoryShown=false;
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
    keepAwake(this);
    this.lastDelay = 0;
    this.latency = label(this, 475, 24, '', 9).setOrigin(1, .5).setDepth(61)
      .setScrollFactor(0).setBackgroundColor('#171328').setPadding(3, 2).setVisible(false);
    this.markers = this.add.graphics().setDepth(20);
    this.combatView = createCombatView(this, () => this.state.theme??this.state.floor, this.room.sessionId, () => !!this.state.ambush,
      ()=>guardianKeys(this.state.visited),()=>this.state.floor);
    this.board = this.add.container(0, 0).setDepth(-5);
    this.hud = createHud(this, () => {
      const player = this.state.players[this.room.sessionId];
      return {rules:this.state.rules, hexes:player?.loadout?.hexes,clock:player?.loadout?.clock,shield:player?.loadout?.shield,hp: player?.hp ?? 0, maxHp: player?.maxHp ?? 1, floor: this.state.floor,
        xp: player?.loadout?.xp, level: player?.loadout?.level,
        gold: player?.loadout?.gold ?? -1 };
    }, () => {
      if (this.state.phase === 'cleared' && !this.state.shrine && !this.leavePanel && !statsOpen(this) && this.room.connection.isOpen)
        this.room.send('takeStairs', this.state.revision);
    });
    this.watching='';
    this.spectate=button(this,240,54,206,'Spectate',()=>{
      this.watching=watchTarget(this.state.players,this.room.sessionId,this.watching,true);
    }).setDepth(61).setScrollFactor(0).setVisible(false);
    this.status = label(this, 240, 220, '', 11, gold).setDepth(60).setScrollFactor(0);
    this.controls = combatControls(this, () => this.toggleLeave());
    const template = createRun();
    this.statButton = bindStats(this, () => {
      if (this.state.shrine || this.state.introMs || this.leavePanel || this.state.phase === 'portal' || this.state.phase === 'shop') return;
      const p = this.state.players[this.room.sessionId];
      if (!p?.loadout) return;
      return { ...template, ...p.loadout, rules:this.state.rules, hero: p.hero, hp: p.hp, maxHp: p.maxHp, floor: this.state.floor };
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
    const offMerchant = this.room.onMessage('merchant', offer => merchantReaction(this, offer));

    const cue = this.room.onMessage('shopCue', (key:string) => playSfx(this,key));
    const shop = this.room.onMessage('shop', (view: ShopView) => this.renderShop(view));
    this.room.onDrop(drop);
    this.room.onReconnect(reconnect);
    this.room.onLeave(close);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', blur);
      progress();
      snapshot();
      offMerchant();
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
    const delay = connectionDelay(this.room, performance.now());
    if (delay !== this.lastDelay) {
      this.lastDelay = delay;
      this.latency.setVisible(delay < 0 || delay >= 150)
        .setColor(delay < 0 || delay >= 300 ? '#ff7272' : '#ffda63')
        .setText(delay < 0 ? '! STALLED' : '! ' + delay + ' ms');
    }
    if(this.state.phase==='won'||this.state.shrine||this.state.introMs)return;
    if (Phaser.Input.Keyboard.JustDown(this.escape) && !closeStats(this)) this.toggleLeave();
    if (this.leaving || (this.state.phase !== 'playing' && this.state.phase !== 'cleared')) return;
    const id = this.room.sessionId;
    const player = this.state.players[id];
    const controls = this.controls.read(player ? this.motion.pose(player) : { x: 0, y: 0 }, player && !player.down ? this.state.entities : []);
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
    const tags: Tag[] = [];
    const camera = this.cameras.main;
    const target = this.watching || id;
    const squad = Object.entries(players).sort(([a], [b]) => Number(b === target) - Number(a === target));
    for (const [session, player] of squad) {
      const color = markerColor(player.slot);
      const remaining = (this.downUntil.get(session) ?? 0) - this.time.now;
      const pulse = player.down && remaining > 0 && !calm() ? remaining / 740 : 0;
      if (session !== target && edgeArrow(this.markers, camera, player, color, arrows, pulse)) continue;
      if (pulse) this.markers.lineStyle(2,0x91ffde,pulse).strokeCircle(player.x,player.y,23-11*pulse);
      let name = this.names.get(session);
      if (!name) {
        name = label(this, 0, 0, session === id ? 'YOU' : player.name, 8, markerText(player.slot))
          .setStroke('#110e20', 3).setDepth(21);
        fitLabel(name, 70);
        this.names.set(session, name);
      }
      const {x, y} = placeTag(player, name.displayWidth, camera, tags);
      name.setPosition(x, y).setVisible(true);
      if (!player.down) healthBar(this.markers, player, color, x, y + 8);
      if (player.down && player.revive !== undefined && this.state.phase === 'playing') {
        this.markers.fillStyle(0x110e20).fillRect(x - 14, y + 7, 28, 5);
        this.markers.fillStyle(0x78e4b4).fillRect(x - 13, y + 8, Math.floor(26 * player.revive), 3);
        this.markers.lineStyle(1, 0x78e4b4, 0.7).strokeCircle(player.x, player.y, RESCUE_RADIUS);
        this.markers.fillStyle(0x78e4b4).fillRect(player.x - 4, player.y - 1, 9, 3).fillRect(player.x - 1, player.y - 4, 3, 9);
      }
    }
  }

  private finish(title: string,exitParty=false) {
    if (this.leaving) return;
    this.leaving = true;
    const {floor,rules,players,dailyVerified,partySize}=this.state;
    this.scene.start('CoopResultScene', {title,floor,rules,players,dailyVerified,partySize,
      room: !exitParty && this.room.connection.isOpen ? this.room : undefined,
      run:this.latest,local:this.room.sessionId});
    if(exitParty)void this.room.leave();
  }

  private toggleLeave() {
    this.controls.show(!!this.leavePanel && (this.state.phase==='playing'||this.state.phase==='cleared'));
    if (this.leavePanel) {
      this.leavePanel.destroy();
      this.leavePanel = undefined;
      return;
    }
    softenMusic(true);
    this.leavePanel = this.add.container(0, 0, [
      this.add.rectangle(240, 135, 480, 270, 0x090718, 0.85).setScrollFactor(0).setInteractive(),
      label(this, 240, 60, 'LEAVE THE RUN?', 11, gold),
      button(this, 240, 94, 150, () => 'MUSIC ' + (isMusicOn() ? 'ON' : 'OFF'),
        () => setMusicOn(this, !isMusicOn())),
      button(this, 240, 126, 150, () => 'SOUND FX ' + (isSfxOn() ? 'ON' : 'OFF'),
        () => setSfxOn(!isSfxOn())),
      button(this, 240, 169, 150, 'KEEP PLAYING', () => this.toggleLeave(), true),
      button(this, 240, 202, 150, 'LEAVE RUN', () => {
        if (this.latest) track(this.latest, Object.keys(this.state.players).length, 'abandoned');
        this.scene.start('MenuScene');
      }),
      graphicsButton(this, 233),
    ]).setDepth(100).setScrollFactor(0);
    this.leavePanel.once('destroy', () => softenMusic(false));
  }

  private setPhase() {
    closeStats(this);
    this.gates?.root.destroy();
    this.gates=undefined;
    this.shrineView?.root.destroy();
    this.shrineView = undefined;
    this.endlessPanel?.destroy();
    this.endlessPanel = undefined;
    this.statButton.setVisible(this.state.phase === 'playing' || this.state.phase === 'cleared');
    this.shop?.destroy();
    this.spectate.setVisible(false);
    this.shopView = this.shop = undefined;
    this.cameras.main.setScroll(0, 0);
    this.board.removeAll(true);
    this.markers.clear();
    for (const name of this.names.values()) name.setVisible(false);
    this.status.setText('');
    this.combatView.clear(this.state.phase === 'cleared');
    const { floor, phase, boss } = this.state;
    const inArena = phase === 'playing' || phase === 'cleared';
    this.hud.reset(inArena);
    this.controls.show(inArena && !this.leavePanel);
    if (phase === 'shop' || phase === 'portal') {
      playMusic(this, 'music-shop');
      return;
    }
    if (!floor || phase === 'won') return;
    const {theme=floor,visited}=this.state;
    drawArena(this,theme,phase==='playing' && !boss,this.board,this.room.roomId,guardianKeys(visited),floor,floorNumber(this.state));
    if(this.state.introMs)intro(this,floor,theme,visited,floorNumber(this.state));
    playMusic(this,stageMusic(theme,!!this.state.ambush || !!boss));
  }

  private builds(){
    const menu=this.add.container(0,0).setDepth(120);
    menu.add([this.add.rectangle(240,135,480,270,0x110e21,.98).setInteractive(),
      label(this,240,28,'TEAM BUILDS',15,gold)]);
    this.shopView?.team?.forEach(({name,slot,build},i)=>{
      menu.add(button(this,240,66+i*39,300,name+'  •  '+(build.evolution??heroes[build.hero].name)+'  •  '+weaponOf(build).name+'  •  Lv '+build.level,()=>{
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
      const canReturn = !view.stock.reward && view.waiting > 0;
      const phase = this.state.revision;
      this.shop = this.add.container(0, 0, [
        button(this,canReturn ? 160 : 240,228,145,'Team builds',()=>this.builds()),
        ...(canReturn ? [button(this, 320, 228, 145, 'Unready', () => {
          if (this.room.connection.isOpen) this.room.send('unready', { phase, revision: view.revision });
        }, true)] : []),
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
    }, () => send({ type: 'ready' }), () => this.toggleLeave(), { run: view.run, send, team: () => this.builds() });
  }

  private renderState(state: CoopState) {
    if (this.leaving) return;
    const previous = this.state;
    const changed = state.revision !== previous.revision;
    this.state = state;
    if (changed) this.downUntil.clear();
    else if (state.phase === 'playing' && state.partyState !== 'reconnecting') {
      const local = this.room.sessionId;
      for (const [id, ally] of Object.entries(state.players)) {
        const old = previous.players[id];
        if (!old) continue;
        const cue = rescueCue(old, ally);
        if (!cue) continue;
        if (cue.key === 'downed') {
          if (id === local) continue;
          this.downUntil.set(id,this.time.now + 740);
        }
        const dx = ally.x - (state.players[local]?.x ?? ally.x);
        playSfx(this, cue.key, cue.key === 'downed' ? .36 : .22, cue.rate, dx/280);
      }
    }
    if (changed && previous.phase === 'playing' && previous.boss && (state.phase === 'shop' || state.phase === 'won')) {
      const floor = previous.floor;
      bossAftermath(this, previous.theme??floor, previous.entities, () => {
        if (state.phase === 'shop' && this.state.phase === 'shop' && this.state.revision === state.revision)
          bossPhoto(this,floor,Object.values(state.players),undefined,previous.visited,previous.theme,floorNumber(previous));
      },guardianKeys(previous.visited));
    }
    this.previous = changed ? undefined : previous;
    this.previousEntities = new Map(this.previous?.entities.map(entity => [entity.id, entity]));
    this.received = performance.now();
    if (state.phase === 'defeated') return this.finish(state.floor > 60 ? 'ENDLESS COMPLETE' : state.partySize===1?'GAME OVER':'TEAM DOWN');
    if (state.phase === 'won') {
      const endless=!state.rules || ['tower','custom'].includes(state.rules.mode);
      if (!this.victoryShown) {
        this.victoryShown=true;
        this.leavePanel?.destroy();
        this.leavePanel = undefined;
        this.setPhase();
        finale(this,Object.values(state.players),()=>{
          if(!endless)this.finish('THE CONVERGENCE DEFEATED');
        },state.visited);
      }
      this.endlessPanel?.destroy();
      if(!endless)return;
      const votes = state.endlessReady ?? [];
      const ready = votes.includes(this.room.sessionId);
      this.endlessPanel = this.add.container(240, 135, [
        this.add.rectangle(0, 0, 350, 148, 0x171226).setStrokeStyle(2, 0xffcf62),
        label(this, 0, -47, 'TOWER CLEARED', 20, gold),
        label(this, 0, -17, (state.rules?.mode==='custom'?'Practice only':'Win saved')+'  •  Keep your build for floor 61', 10),
        label(this, 0, 3, votes.length + ' / ' + Object.keys(state.players).length + ' ready for Endless', 10, gold),
        button(this, -80, 39, 142, 'FINISH RUN', () => this.finish('THE CONVERGENCE DEFEATED',true)),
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
    if (state.phase === 'portal') {
      if (state.portal) {
        this.gates??=portals(this,floorNumber(state),state.portal.options,index=>{
          if(!this.leavePanel && this.room.connection.isOpen && this.state.phase==='portal')
            this.room.send('portal',{revision:this.state.revision,index});
        },this.room.sessionId);
        this.gates.refresh(state.portal,state.players);
      }
      return;
    }
    if (state.phase === 'shop') return;
    if (state.shrine) {
      this.hud.hideContinue();
      return this.renderShrine(state.shrine, state.revision);
    }
    const player = state.players[this.room.sessionId];
    if (player) this.motion.reconcile(player);
    let message = '';
    if (state.partyState === 'reconnecting') {
      message = 'WAITING FOR TEAMMATE TO RECONNECT';
    } else if (state.phase === 'playing') {
      if (player?.down) {
        if (player.revive !== undefined) message = 'DOWN • WAIT FOR A TEAMMATE';
        else if (state.boss) message = 'RESCUE USED • BOSS CLEAR HEALS ALL';
        else if (player.autoReturnUsed && !shopBefore(advanceFloor(state))) message = 'DOWN • RESCUE AGAIN NEXT FIGHT';
        else message = 'RESCUE USED • RETURN AT 20% HP';
      } else if (Object.values(state.players).some(p => p.down && p.revive !== undefined)) {
        message = 'STAND IN RING 1.5s • REVIVE AT 40% HP';
      }
    }
    this.status.setText(message);
    this.combatView.play(state.sounds, state.effects, state.entities);
    this.hud.refresh({
      theme:state.theme,visited:state.visited,
      wave: state.wave,
      waveSeconds: state.waveSeconds,
      loadout: player?.loadout,
      cleared: state.phase === 'cleared',
      stranded: state.partyState === 'stranded',
      boss: state.phase === 'playing' ? state.boss : undefined,
    });
  }

  private renderShrine(room: NonNullable<CoopState['shrine']>, revision: number) {
    const id = this.room.sessionId;
    const answer = room.answers[id] ?? (room.resolved ? 'Skipped' : undefined);
    const attempt = answer ? undefined : room.trials?.[id];
    const canContinue = !!room.ack && !room.ack.includes(id);
    const key = attempt ? 'trial' : JSON.stringify([room.kind, answer, room.ack?.includes(id)]);
    if (key === this.shrineView?.key) {
      if (attempt) this.shrineView.draw?.(attempt);
      return;
    }

    this.shrineView?.root.destroy();
    this.controls.show(false);
    if (attempt) {
      const view = trialView(this, attempt, (x, y) => this.room.send('trial', { revision, x, y }));
      this.shrineView = { key, ...view };
      view.draw(attempt);
      return;
    }
    closeStats(this);
    const automatic = trial(room.kind) || category(room.kind) === 2;
    const player = this.state.players[id];
    const options = answer || automatic ? []
      : room.voting ? [room.kind === 2 ? 'Vote to open chest' : 'Vote to extend']
        : room.options[id] ?? [];
    const note = typeof answer === 'string' && answer
      ? answer + (room.resolved && !room.ack ? '' : ' · Waiting for team')
      : answer || (automatic ? 'Get ready' : room.voting ? 'Majority vote · 12 seconds'
        : player?.loadout?.gold + ' gold · ' + player?.hp + '/' + player?.maxHp + ' HP · 30 seconds');
    const root = shrine(this, room.kind, options, index => {
      if (room.ack) this.room.send('rewardReady', revision);
      else this.room.send('shrine', { index, voting: room.voting, revision });
    }, { note, voting: room.voting, done: !!answer, online: true, cost: room.costs?.[id], previews: room.previews?.[id], canContinue });
    this.shrineView = { key, root };
  }

}

export class CoopResultScene extends GameScene {
  constructor() { super('CoopResultScene'); }

  create({ title, floor, players, local, run, room, rules, dailyVerified, partySize }: {
    rules?:Rules; dailyVerified?:boolean; partySize?:number;
    room?: CoopRoom;
    run?: ProgressRun;
    title: string; floor: number; players: CoopState['players']; local: string;
  }) {
    const victory = title === 'THE CONVERGENCE DEFEATED';
    playMusic(this, victory ? 'music-summit' : 'music-menu');
    if (title === 'TEAM DOWN' || title === 'GAME OVER') playSfx(this, 'lose', .4);
    this.cameras.main.setScroll(0, 0).setBackgroundColor(0x110f25);
    label(this,240,17,title,16,gold);
    if(floor)fitLabel(label(this,240,36,modeLabel(rules)+' · Floor '+floorNumber({floor,rules}),10),450);
    const points=players[local]?.score?.points;
    const meta=rules?.mode==='daily'?[dailyVerified?'Verified':'Unranked',rules.day,partySize===1?'Solo':partySize+' players',points!==undefined?points+' points':''].join(' · '):
      rules?.mode==='custom'?'Practice only · No records or unlocks':'';
    if(meta)fitLabel(label(this,240,51,meta,10,'#8fe7cb'),450);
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
        if(rows.length>1 && rows.every(([,p])=>p.score!.taken>=s.taken))badges.push('Survivor');
        if(rows.length>1 && s.taken>0 && badges.includes('Heavy Hitter') && rows.every(([,p])=>p.score!.taken<=s.taken))badges.push('Glass Cannon');
        [player.name,s.damage,s.kills,s.healing,s.revives,s.taken,s.earned].forEach((v,i)=>{
          const text=label(this,columns[i],y-5,String(v),10);
          text.setScale(Math.min(1,(i===0?82:i===1?66:42)/text.width));
        });
        const award=label(this,240,y+7,rows.length===1 && rules?.mode==='daily' ? run ? heroes[run.hero].name+'  •  '+weaponOf(run).name+'  •  Level '+(run.level??1) : 'Daily Tower' : badges.join('  •  ')||'Tower Climber',8,'#ffde81');
        award.setScale(Math.min(1,425/award.width));
      });
    }
    if (run) {
      const records=record(run);
      button(this,158,229,140,'RUN REPORT',()=>report(this,run,records));
    }
    if (room) {
      let transferred = false;
      const again = button(this,240,255,240,partySize===1?'PLAY AGAIN':'PLAY AGAIN TOGETHER', () => {
        room.send('rematch');
        (again.list[2] as Phaser.GameObjects.Text).setText(partySize===1?'RESTARTING…':'WAITING FOR PARTY…');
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
