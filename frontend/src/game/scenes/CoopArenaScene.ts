import Phaser from 'phaser';
import type { CoopRoom, CoopState } from '../coop';
import type { EntityView, ShopView } from '../campaign';
import type { ShopAction } from '../data/shopActions';
import { heroes } from '../run';
import { isMusicOn, isSfxOn, playMusic, playSfx, setMusicOn, setSfxOn } from '../audio/sfx';
import { drawShop } from '../ui/shop';
import { button, gold, label } from '../ui/style';

export class CoopArenaScene extends Phaser.Scene {
  private room!: CoopRoom;
  private state!: CoopState;
  private entities = new Map<string, Phaser.GameObjects.Image | Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics>();
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'Q' | 'E' | 'ESC', Phaser.Input.Keyboard.Key>;
  private shop?: Phaser.GameObjects.Container;
  private shopView?: ShopView;
  private board!: Phaser.GameObjects.Container;
  private hud!: Phaser.GameObjects.Text;
  private boss!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private sent = 0;
  private leaving = false;
  private leavePanel?: Phaser.GameObjects.Container;

  constructor() { super('CoopArenaScene'); }

  init({ room, snapshot }: { room: CoopRoom; snapshot: CoopState }) {
    this.room = room;
    this.state = snapshot;
    this.entities.clear();
    this.shop = undefined;
    this.shopView = undefined;
    this.leavePanel = undefined;
    this.sent = 0;
    this.leaving = false;
  }

  create() {
    this.board = this.add.container(0, 0).setDepth(-5);
    this.hud = label(this, 240, 9, '', 9, gold).setDepth(40);
    this.boss = label(this, 240, 24, '', 9).setDepth(40);
    this.status = label(this, 240, 220, '', 11, gold).setDepth(60);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,Q,E,ESC') as typeof this.keys;
    const drop = () => this.status.setText('RECONNECTING…');
    const reconnect = () => { this.status.setText(''); this.room.send('snapshot'); };
    const close = () => this.finish('CONNECTION LOST');
    const snapshot = this.room.onMessage('snapshot', (state: CoopState) => this.renderState(state));
    const shop = this.room.onMessage('shop', (view: ShopView) => this.renderShop(view));
    this.room.onDrop(drop);
    this.room.onReconnect(reconnect);
    this.room.onLeave(close);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      snapshot();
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

  update(time: number) {
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) this.toggleLeave();
    const casting = [this.keys.Q, this.keys.E].map(key => Phaser.Input.Keyboard.JustDown(key));
    if (this.leaving || !this.room.connection.isOpen ||
        (this.state.phase !== 'playing' && this.state.phase !== 'cleared')) return;
    const player = this.state.players[this.room.sessionId];
    if (!player || player.down) return;
    const { x, y } = this.input.activePointer;
    const aim = Math.atan2(y - player.y, x - player.x);
    const revision = this.state.revision;
    if (!this.leavePanel) casting.forEach((pressed, slot) => {
      if (pressed) this.room.send('ability', { slot, aim, revision });
    });
    if (time - this.sent < 50) return;
    this.sent = time;
    this.room.send('input', {
      revision, aim,
      x: this.leavePanel ? 0 : Number(this.keys.D.isDown) - Number(this.keys.A.isDown),
      y: this.leavePanel ? 0 : Number(this.keys.S.isDown) - Number(this.keys.W.isDown),
      fire: !this.leavePanel && this.input.activePointer.isDown,
    });
  }

  private finish(title: string) {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('CoopResultScene', { title, floor: this.state.floor });
  }

  private toggleLeave() {
    if (this.leavePanel) {
      this.leavePanel.destroy();
      this.leavePanel = undefined;
      return;
    }
    this.leavePanel = this.add.container(0, 0, [
      this.add.rectangle(240, 135, 480, 270, 0x090718, 0.85).setInteractive(),
      label(this, 240, 60, this.state.host === this.room.sessionId ? 'LEAVING ENDS THE TEAM RUN' : 'LEAVE THE RUN?', 11, gold),
      button(this, 240, 169, 150, 'KEEP PLAYING', () => this.toggleLeave(), true),
      button(this, 240, 202, 150, 'LEAVE RUN', () => this.scene.start('MenuScene')),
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
    this.shop?.destroy();
    this.shopView = this.shop = undefined;
    this.board.removeAll(true);
    for (const view of this.entities.values()) view.destroy();
    this.entities.clear();
    this.hud.setText('');
    this.boss.setText('');
    const { theme, phase, boss } = this.state;
    if (phase === 'shop') {
      playMusic(this, 'music-shop');
      return;
    }
    if (!theme) return;
    for (let y = 0; y < 270; y += 16)
      for (let x = 0; x < 480; x += 16)
        this.board.add(this.add.image(x, y, theme.tile).setOrigin(0).setTint(theme.tint));
    playMusic(this, boss ? 'music-boss' : 'music-combat');
  }

  private renderShop(view: ShopView) {
    if (this.leaving || this.state.phase !== 'shop') return;
    if (this.shopView?.revision === view.revision && !view.ready) return;
    this.shopView = view;
    this.shop?.destroy();
    if (view.ready) {
      this.shop = this.add.container(0, 0, [
        label(this, 240, 118, 'READY', 16, gold),
        label(this, 240, 149, `WAITING FOR ${view.waiting} TEAMMATE${view.waiting === 1 ? '' : 'S'}`, 10),
      ]);
      return;
    }
    const send = (action: ShopAction) => {
      if (this.room.connection.isOpen) this.room.send('shop', { phase: this.state.revision, revision: view.revision, action });
    };
    this.shop = drawShop(this, view.floor, {
      ...view.stock, sold: new Set(view.sold.map(i => view.stock.offers[i])),
    }, () => {}, () => {}, () => send({ type: 'ready' }), { run: view.run, send });
  }

  private renderState(state: CoopState) {
    if (this.leaving) return;
    const changed = state.revision !== this.state.revision;
    this.state = state;
    if (state.phase === 'closed') return this.finish(state.reason ?? 'RUN ENDED');
    if (state.phase === 'won' || state.phase === 'defeated')
      return this.finish(state.phase === 'won' ? 'THE CONVERGENCE DEFEATED' : 'TEAM DOWN');
    if (changed) this.setPhase();
    if (state.phase === 'shop') return;
    for (const sound of state.sounds ?? []) playSfx(this, sound, 0.23);
    const entries: [string, Omit<EntityView, 'id'>][] = state.entities.map(entity => ['e' + entity.id, entity]);
    for (const [id, player] of Object.entries(state.players)) {
      entries.push(['p' + id, { ...player, key: 'player', scale: 1.6,
        tint: player.down ? 0x646077 : heroes[player.hero].tint, alpha: player.down ? 0.55 : 1 }]);
      if (!player.down) entries.push(['g' + id, { ...player, key: 'gun', angle: player.aim, scale: 1 }]);
    }
    if (state.phase === 'cleared') entries.push(['stairs', { x: 240, y: 155, key: 'stairs', scale: 1 }]);
    const present = new Set(entries.map(([id]) => id));
    for (const [id, view] of this.entities) if (!present.has(id)) { view.destroy(); this.entities.delete(id); }
    for (const [id, entry] of entries) this.renderEntity(id, entry);
    this.hud.setText(`F${state.floor}   ` + Object.values(state.players).map(p =>
      `${p.name} ${p.down ? 'DOWN' : `${Math.ceil(p.hp)}/${p.maxHp}`}`).join('   '));
    this.boss.setText(state.phase === 'cleared' ? 'STAIRS UNLOCKED' : state.boss
      ? `${state.boss.name}   ${Math.max(0, Math.ceil(state.boss.hp))}/${state.boss.maxHp}` : '');
    this.boss.setColor(state.phase === 'cleared' ? gold : state.boss?.color ?? '#ffffff');
  }

  private renderEntity(id: string, entity: Omit<EntityView, 'id'>) {
    let view = this.entities.get(id);
    if (!view) {
      view = entity.key === 'hazard' ? this.add.circle(0, 0, entity.radius!, entity.tint).setDepth(2)
        : entity.key === 'charge' || entity.key === 'trail' ? this.add.graphics().setDepth(3)
          : this.add.image(0, 0, entity.key).setDepth(id[0] === 'p' ? 10 : id[0] === 'g' ? 11 : 8);
      this.entities.set(id, view);
    }
    view.setPosition(entity.x, entity.y);
    if (view instanceof Phaser.GameObjects.Graphics) {
      const angle = entity.angle ?? 0;
      const trail = entity.key === 'trail';
      const length = trail ? entity.scale : 122;
      view.clear().lineStyle(trail ? 12 : 4, trail ? 0xff7842 : 0xff5349, 0.65)
        .lineBetween(0, 0, Math.cos(angle) * length, Math.sin(angle) * length);
    } else if (view instanceof Phaser.GameObjects.Image) {
      view.setRotation(entity.angle ?? 0).setScale(entity.scale).setTint(entity.tint ?? 0xffffff).setAlpha(entity.alpha ?? 1);
    } else {
      view.setAlpha(entity.alpha ?? 1);
    }
  }
}

export class CoopResultScene extends Phaser.Scene {
  constructor() { super('CoopResultScene'); }

  create({ title, floor }: { title: string; floor: number }) {
    playMusic(this, 'music-menu');
    label(this, 240, 94, title, 15, gold);
    if (floor) label(this, 240, 124, `FLOOR ${floor}`, 10);
    button(this, 240, 170, 140, 'BACK TO MENU', () => this.scene.start('MenuScene'));
  }
}
