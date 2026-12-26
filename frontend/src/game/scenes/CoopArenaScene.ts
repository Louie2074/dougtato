import Phaser from 'phaser';
import { type CoopRoom, type CoopState } from '../coop';
import { label, gold } from '../ui/style';

export class CoopArenaScene extends Phaser.Scene {
  private room!: CoopRoom;
  private state!: CoopState;
  private actors = new Map<string, Phaser.GameObjects.Arc>();
  private foes: Phaser.GameObjects.Arc[] = [];
  private keys!: Record<'W'|'A'|'S'|'D', Phaser.Input.Keyboard.Key>;
  private aim = 0; private lastSent = 0;
  constructor() { super('CoopArenaScene'); }
  init(data: { room: CoopRoom }) { this.room = data.room; }
  create() {
    this.add.rectangle(240,135,480,270,0x1a1a1a);
    label(this,240,10,'CO-OP FLOOR 1',9,gold).setDepth(5);
    this.add.rectangle(240,135,456,246,0x29233b).setStrokeStyle(2,0x8b759b);
    this.keys=this.input.keyboard!.addKeys('W,A,S,D') as Record<'W'|'A'|'S'|'D',Phaser.Input.Keyboard.Key>;
    this.input.on(Phaser.Input.Events.POINTER_MOVE,(p: Phaser.Input.Pointer)=>{this.aim=Math.atan2(p.worldY-135,p.worldX-240);});
    this.room.onMessage('snapshot',(s: CoopState)=>{ this.state=s; this.drawState(); if(s.phase==='cleared'||s.phase==='defeated') this.scene.start('CoopResultScene',{room:this.room,won:s.phase==='cleared'}); });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.input.removeAllListeners());
  }
  update(time: number) {
    if(!this.state||this.state.phase!=='playing'||time-this.lastSent<50)return;
    this.lastSent=time; const x=Number(this.keys.D.isDown)-Number(this.keys.A.isDown), y=Number(this.keys.S.isDown)-Number(this.keys.W.isDown);
    this.room.send('input',{x,y,aim:this.aim,fire:this.input.activePointer.isDown});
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
  private room!: CoopRoom;
  constructor(){super('CoopResultScene');}
  init(data:{room:CoopRoom}){this.room=data.room;}
  create(){label(this,240,95,'FLOOR 1 CLEARED',15,gold);label(this,240,130,'DOWNED PLAYERS RETURN NEXT FLOOR',8);label(this,240,165,'This co-op prototype ends here.',8); const b=this.add.text(240,210,'BACK TO MENU',{fontFamily:'monospace',fontSize:'10px',color:'#fff3d5'}).setOrigin(.5).setInteractive({useHandCursor:true});b.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP,()=>{this.room.leave();this.scene.start('MenuScene');});}
}
