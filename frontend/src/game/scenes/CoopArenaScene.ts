import { shopBefore } from '../data/floors';
import { finale, portal, shrine, intro } from '../ui/secrets';
import { showStats, bindStats, closeStats, statsOpen } from '../ui/stats';
import { track, see } from '../collection';
import { createRun, type RunState as ProgressRun } from '../run';
import { GameScene } from '../display';
import { RESCUE_RADIUS } from '../combat';
import { combatControls } from '../ui/controls';
import Phaser from 'phaser';
import type { CoopRoom, CoopState } from '../coop';
import { CoopMotion, interpolatePosition } from '../coopMotion';
import { CoopShots } from '../coopShots';
import type { ShopView } from '../campaign';
import type { ShopAction } from '../data/shopActions';
import { playSfx, isMusicOn, isSfxOn, playMusic, setMusicOn, setSfxOn } from '../audio/sfx';
import { stageMusic } from '../data/maps';
import { createBossHud, createHud, createLoadoutHud, type HudPanel } from '../ui/hud';
import { createCombatView } from '../ui/combatView';
import { drawArena } from '../ui/arena';
import { drawShop } from '../ui/shop';
import { button, gold, label } from '../ui/style';

const markerColors: Record<string, number> = {
  P1: 0x49ddff, P2: 0xffcb39, P3: 0xff72bd, P4: 0x77f572,
};

export class CoopArenaScene extends GameScene {
  private door?:Phaser.GameObjects.Container;
  private roomPanel?:Phaser.GameObjects.Container;
  private roomKey="";
  private room!: CoopRoom;
  private state!: CoopState;
  private markers!: Phaser.GameObjects.Graphics;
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
  private status!: Phaser.GameObjects.Text;
  private motion = new CoopMotion();
  private shots = new CoopShots();
  private previous?: CoopState;
  private previousEntities = new Map<number, CoopState['entities'][number]>();
  private received = 0;
  private sent = 0;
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
    this.shots.reset();
    this.previous = undefined;
    this.previousEntities.clear();
    this.sent = 0;
    this.leaving = false;
    this.latest = undefined;
  }

  create() {
    this.markers = this.add.graphics().setDepth(20);
    this.combatView = createCombatView(this, () => this.state.floor, this.room.sessionId);
    this.board = this.add.container(0, 0).setDepth(-5);
    this.hud = createHud(this, () => {
      const player = this.state.players[this.room.sessionId];
      return { hp: player?.hp ?? 0, maxHp: player?.maxHp ?? 1, floor: this.state.floor,
        gold: player?.loadout?.gold ?? -1 };
    });
    this.loadout = createLoadoutHud(this);
    this.stairs = label(this, 240, 175, 'Stairs unlocked', 8, '#f0d060').setDepth(40).setVisible(false);
    this.status = label(this, 240, 220, '', 11, gold).setDepth(60);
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
      this.shots.reset();
      if (this.room.connection.isOpen) this.room.send('blur', this.state.revision);
    };
    window.addEventListener('blur', blur);
    const drop = () => {
      this.motion.reset();
      this.shots.reset();
      this.previous = undefined;
      this.previousEntities.clear();
      this.status.setText('RECONNECTING…');
    };
    const reconnect = () => { this.status.setText(''); this.room.send('snapshot'); };
    const close = () => this.finish('CONNECTION LOST');
    const snapshot = this.room.onMessage('snapshot', (state: CoopState) => this.renderState(state));
    const cue = this.room.onMessage('shopCue', (key:string) => playSfx(this,key));
    const shop = this.room.onMessage('shop', (view: ShopView) => this.renderShop(view));
    this.room.onDrop(drop);
    this.room.onReconnect(reconnect);
    this.room.onLeave(close);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', blur);
      progress();
      snapshot();
      cue();
      shop();
      this.room.onDrop.remove(drop);
      this.room.onReconnect.remove(reconnect);
      this.room.onLeave.remove(close);
      void this.room.leave();
    });
    this.setPhase();
    this.renderState(this.state);
    if (!this.leaving) this.room.send('snapshot');
  }

  update(time: number, delta: number) {
    if(this.state.shrine||this.state.introMs)return;
    if (Phaser.Input.Keyboard.JustDown(this.escape) && !closeStats(this)) this.toggleLeave();
    if (this.leaving || (this.state.phase !== 'playing' && this.state.phase !== 'cleared')) return;
    const now = performance.now();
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
      if (player.movement) {
        const rifle = this.state.phase === 'playing' ? player.rifle : undefined;
        const commands = this.motion.advance(player, input, delta, rifle && ((command, pose) => {
          const bullet = this.shots.predict(rifle, command, pose, now);
          if (!bullet) return;
          this.combatView.flash(bullet.x, bullet.y, bullet.angle);
          this.combatView.play(['rifle']);
        }));
        if (commands) this.room.send('moves', { revision, commands });
      } else if (time - this.sent >= 50) {
        this.sent = time;
        this.room.send('input', { revision, ...input });
      }
    }

    const blend = Math.min(1, (now - this.received) / 50);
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
    const entities = this.state.entities.map(entity => interpolatePosition(this.previousEntities.get(entity.id), entity, blend));
    for (const bullet of this.shots.visible(now)) entities.push(bullet);
    this.combatView.render(players, entities, this.state.phase === 'cleared');
    this.markers.clear();
    for (const [session, player] of Object.entries(players)) {
      const x = Math.round(player.x);
      const y = Math.round(player.y) + (player.y < 39 ? 14 : -24);
      if (session !== id && !player.down) {
        const fill = player.hp / player.maxHp;
        this.markers.fillStyle(0x110e20).fillRect(x - 8, y + 7, 16, 4);
        this.markers.fillStyle(markerColors[player.name])
          .fillRect(x - 7, y + 8, Math.ceil(14 * fill), 2);
      }
      if (player.down && player.revive !== undefined && this.state.phase === 'playing') {
        this.markers.fillStyle(0x110e20).fillRect(x - 14, y + 7, 28, 5);
        this.markers.fillStyle(0x78e4b4).fillRect(x - 13, y + 8, Math.floor(26 * player.revive), 3);
        this.markers.lineStyle(1, 0x78e4b4, 0.7).strokeCircle(x, player.y, RESCUE_RADIUS);
        this.markers.fillStyle(0x78e4b4).fillRect(x - 4, y + 16, 9, 3).fillRect(x - 1, y + 13, 3, 9);
      }
      this.markers.fillStyle(0x110e20).fillTriangle(x - 6, y, x + 6, y, x, y + 7);
      this.markers.fillStyle(markerColors[player.name]).fillTriangle(x - 4, y + 1, x + 4, y + 1, x, y + 6);
      if (session === id) this.markers.fillStyle(0xffffff).fillRect(x - 2, y + 1, 4, 1);
    }
  }

  private finish(title: string) {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('CoopResultScene', { title, run: this.latest, floor: this.state.floor, players: this.state.players, local: this.room.sessionId });
  }

  private toggleLeave() {
    this.controls.show(!!this.leavePanel && this.state.phase !== 'shop');
    if (this.leavePanel) {
      this.leavePanel.destroy();
      this.leavePanel = undefined;
      return;
    }
    this.leavePanel = this.add.container(0, 0, [
      this.add.rectangle(240, 135, 480, 270, 0x090718, 0.85).setInteractive(),
      label(this, 240, 60, this.state.host === this.room.sessionId ? 'LEAVING ENDS THE TEAM RUN' : 'LEAVE THE RUN?', 11, gold),
      button(this, 240, 169, 150, 'KEEP PLAYING', () => this.toggleLeave(), true),
      button(this, 240, 202, 150, 'LEAVE RUN', () => {
        if (this.latest) track(this.latest, Object.keys(this.state.players).length, 'abandoned');
        this.scene.start('MenuScene');
      }),
    ]).setDepth(100);
    const music = button(this, 240, 94, 150, isMusicOn() ? 'MUSIC ON' : 'MUSIC OFF', () => {
      setMusicOn(this, !isMusicOn());
      (music.list[2] as Phaser.GameObjects.Text).setText(isMusicOn() ? 'MUSIC ON' : 'MUSIC OFF');
    });
    const effects = button(this, 240, 126, 150, isSfxOn() ? 'SOUND FX ON' : 'SOUND FX OFF', () => {
      setSfxOn(!isSfxOn());
      (effects.list[2] as Phaser.GameObjects.Text).setText(isSfxOn() ? 'SOUND FX ON' : 'SOUND FX OFF');
    });
    this.leavePanel.add([music, effects]);
  }

  private setPhase() {
    closeStats(this);
    this.roomPanel?.destroy();this.roomPanel=undefined;this.roomKey='';
    this.door?.destroy();this.door=undefined;
    this.statButton.setVisible(this.state.phase === 'playing' || this.state.phase === 'cleared');
    this.shop?.destroy();
    this.shopView = this.shop = undefined;
    this.board.removeAll(true);
    this.markers.clear();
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
    if (!floor) return;
    const hero = phase === 'playing' ? this.state.players[this.room.sessionId]?.hero : undefined;
    drawArena(this, floor, boss ? undefined : hero, this.board, this.room.roomId);
    if(this.state.introMs)intro(this,floor);
    playMusic(this, stageMusic(floor, !!boss));
  }

  private renderShop(view: ShopView) {
    see(view.stock.offers, view.run);
    if (this.leaving || this.state.phase !== 'shop') return;
    if (this.shopView?.revision === view.revision && !view.ready) return;
    this.shopView = view;
    this.shop?.destroy();
    if (view.ready) {
      this.shop = this.add.container(0, 0, [
        label(this, 240, 58, 'READY', 16, gold),
        label(this, 240, 82, `WAITING FOR ${view.waiting} TEAMMATE${view.waiting === 1 ? '' : 'S'}`, 10),
        ...(view.team ?? []).flatMap(({name, ready, purchases}, i) => [
          label(this, 156, 116 + i * 24, name, 10, '#' + markerColors[name].toString(16).padStart(6, '0')),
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
    }, () => {}, () => {}, () => send({ type: 'ready' }), () => this.toggleLeave(), { run: view.run, send });
  }

  private renderState(state: CoopState) {
    if (this.leaving) return;
    const changed = state.revision !== this.state.revision;
    this.previous = changed ? undefined : this.state;
    this.previousEntities = new Map(this.previous?.entities.map(entity => [entity.id, entity]));
    this.received = performance.now();
    this.state = state;
    if (state.phase === 'closed') return this.finish(state.reason ?? 'RUN ENDED');
    if (state.phase === 'won' || state.phase === 'defeated')
      return this.finish(state.phase === 'won' ? 'THE CONVERGENCE DEFEATED' : 'TEAM DOWN');
    if (changed) {
      this.motion.reset();
      this.shots.reset();
      this.setPhase();
    }
    if (state.phase === 'shop') return;
    if ((state.entrance ?? -1) >= 0 && !this.door) this.door = portal(this);
    if (state.shrine) {
      this.shots.reset();
      const room = state.shrine,
        id = this.room.sessionId;
      const answer = room.answers[id],
        key = String(room.voting) + answer;
      if (key !== this.roomKey) {
        closeStats(this);
        this.controls.show(false);
        this.roomKey = key;
        this.roomPanel?.destroy();
        const wallet = state.players[id]?.loadout?.gold;
        this.roomPanel = shrine(
          this,
          room.kind,
          answer ? [] : room.voting ? ['Vote to enter'] : (room.options[id] ?? []),
          (index) => this.room.send('shrine', { index, voting: room.voting, revision: state.revision }),
          answer
            ? answer + ' · Waiting for team'
            : room.voting
              ? 'Majority vote · 12 seconds'
              : wallet + ' gold · 30 seconds',
          room.voting,
        );
      }
      return;
    }
    const player = state.players[this.room.sessionId];
    if (player) this.motion.reconcile(player);
    const loot = state.loot?.[this.room.sessionId];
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
    this.status.setText(loot ? 'Treasure · ' + loot : message);
    let sounds = state.sounds;
    let effects = state.effects;
    if (player?.rifle && state.phase === 'playing' && !state.introMs) {
      effects = effects?.filter(effect =>
        !(effect.shot?.owner === player.name && this.shots.has(effect.shot.volley)));
      const confirmedMuzzle = state.effects?.some(effect => effect.kind === 'muzzle');
      if (confirmedMuzzle && !effects?.some(effect => effect.kind === 'muzzle'))
        sounds = sounds?.filter(sound => sound !== 'rifle');
      this.shots.reconcile(player, this.previous?.players[this.room.sessionId]?.rifle?.volley,
        state.entities, this.previousEntities, this.received);
    } else this.shots.reset();
    this.combatView.play(sounds, effects);
    this.hud.refresh(state.waveSeconds);
    const loadout = state.players[this.room.sessionId]?.loadout;
    if (loadout) this.loadout.refresh(loadout, loadout.cooldowns);
    this.loadout.setVisible(!!loadout);
    this.stairs.setVisible(state.phase === 'cleared');
    if (state.boss && state.phase === 'playing') {
      this.bossHud ??= createBossHud(this, state.floor);
      this.bossHud.refresh(state.boss.hp, state.boss.maxHp);
    } else {
      this.bossHud?.destroy();
      this.bossHud = undefined;
    }
  }

}

export class CoopResultScene extends GameScene {
  constructor() { super('CoopResultScene'); }

  create({ title, floor, players, local, run }: {
    run?: ProgressRun;
    title: string; floor: number; players: CoopState['players']; local: string;
  }) {
    playMusic(this, 'music-menu');
    this.cameras.main.setBackgroundColor(0x110f25);
    label(this, 240, 29, title, 16, gold);
    if (floor) label(this, 240, 51, 'FLOOR ' + floor, 10);
    const rows = Object.entries(players).filter(([, p]) => p.score);
    if (rows.length) {
      const columns = [77, 167, 244, 319, 400];
      ['PLAYER', 'DAMAGE', 'KILLS', 'HEALING', 'REVIVES'].forEach((name, i) =>
        label(this, columns[i], 78, name, 9, gold));
      rows.forEach(([id, player], index) => {
        const y = 100 + index * 27;
        this.add.rectangle(240, y, 418, 24, id === local ? 0x403452 : 0x231e39);
        this.add.rectangle(41, y, 4, 16, markerColors[player.name]);
        const { damage, kills, healing, revives } = player.score!;
        [player.name + (id === local ? ' YOU' : ''), damage, kills, healing, revives].forEach((value, i) =>
          label(this, columns[i], y, String(value), 11));
      });
    }
    if (run) button(this, 158, 229, 140, 'FINAL BUILD', () => showStats(this, run));
    button(this, run ? 322 : 240, 229, 140, 'BACK TO MENU', () => this.scene.start('MenuScene'));
    if(title==='THE CONVERGENCE DEFEATED')finale(this,rows.map(([,p])=>p.hero),()=>{});
  }
}
