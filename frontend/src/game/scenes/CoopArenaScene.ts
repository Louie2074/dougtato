import Phaser from 'phaser';
import { type CoopRoom, type CoopState } from '../coop';
import { button, label, gold } from '../ui/style';

export class CoopArenaScene extends Phaser.Scene {
  private room!: CoopRoom;
  private state!: CoopState;
  private actors = new Map<string, Phaser.GameObjects.Arc>();
  private foes: Phaser.GameObjects.Arc[] = [];
  private keys!: Record<'W'|'A'|'S'|'D', Phaser.Input.Keyboard.Key>;
  private lastSent = 0;
  constructor() { super('CoopArenaScene'); }
  init(data: { room: CoopRoom; snapshot: CoopState }) {
    this.room = data.room;
    this.state = data.snapshot;
    this.actors.clear();
    this.foes = [];
    this.lastSent = 0;
  }
  create() {
    this.add.rectangle(240,135,480,270,0x1a1a1a);
    label(this,240,10,'CO-OP FLOOR 1',9,gold).setDepth(5);
    this.add.rectangle(240,135,456,246,0x29233b).setStrokeStyle(2,0x8b759b);
    this.keys=this.input.keyboard!.addKeys('W,A,S,D') as Record<'W'|'A'|'S'|'D',Phaser.Input.Keyboard.Key>;
    const status = label(this, 240, 225, '', 10, gold).setDepth(5);
    let leaving = false;
    const updateState = (snapshot: CoopState) => {
      if (leaving) return;
      this.state = snapshot;
      if (snapshot.phase === 'cleared' || snapshot.phase === 'defeated') {
        leaving = true;
        this.scene.start('CoopResultScene', { result: snapshot.phase });
        return;
      }
      this.drawState();
    };
    const dropped = () => status.setText('RECONNECTING...');
    const reconnected = () => {
      status.setText('');
      this.room.send('snapshot');
    };
    const closed = () => {
      leaving = true;
      this.scene.start('CoopResultScene', { result: 'disconnected' });
    };
    const unsubscribe = this.room.onMessage('snapshot', updateState);
    this.room.onDrop(dropped);
    this.room.onReconnect(reconnected);
    this.room.onLeave(closed);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe();
      this.room.onDrop.remove(dropped);
      this.room.onReconnect.remove(reconnected);
      this.room.onLeave.remove(closed);
      void this.room.leave();
    });
    updateState(this.state);
    if (!leaving) this.room.send('snapshot');
  }

  update(time: number) {
    if (this.state.phase !== 'playing' || !this.room.connection.isOpen || time - this.lastSent < 50) return;
    const player = this.state.players[this.room.sessionId];
    if (!player || player.down) return;
    this.lastSent = time;
    const x = Number(this.keys.D.isDown) - Number(this.keys.A.isDown);
    const y = Number(this.keys.S.isDown) - Number(this.keys.W.isDown);
    const pointer = this.input.activePointer;
    const aim = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    this.room.send('input', { x, y, aim, fire: pointer.isDown });
  }

  private drawState() {
    const present=new Set(Object.keys(this.state.players));
    for(const [id,a] of this.actors) if(!present.has(id)){a.destroy();this.actors.delete(id);}
    for(const [id,p] of Object.entries(this.state.players)) { let a=this.actors.get(id);if(!a){a=this.add.circle(p.x,p.y,7,0x72d8a2).setDepth(2);this.actors.set(id,a);} a.setPosition(p.x,p.y).setFillStyle(p.down?0x777777:0x72d8a2); }
    this.foes.forEach(e=>e.destroy());this.foes=this.state.enemies.map(e=>this.add.circle(e.x,e.y,7,0xe45543).setDepth(2));
    this.children.getByName('hp')?.destroy();
    label(this,240,258,Object.values(this.state.players).map(p=>`${p.name} ${Math.ceil(p.hp)}${p.down?' DOWN':''}`).join('   '),8).setName('hp').setDepth(5);
  }
}

export class CoopResultScene extends Phaser.Scene {
  constructor() { super('CoopResultScene'); }

  create({ result }: { result: 'cleared' | 'defeated' | 'disconnected' }) {
    const titles = {
      cleared: 'FLOOR 1 CLEARED',
      defeated: 'TEAM DOWN',
      disconnected: 'CONNECTION LOST',
    };
    label(this, 240, 105, titles[result], 15, gold);
    button(this, 240, 170, 140, 'BACK TO MENU', () => this.scene.start('MenuScene'));
  }
}
