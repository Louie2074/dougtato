import Phaser from 'phaser';
import { createLobby, joinLobby, type CoopRoom, type CoopState } from '../coop';
import { button, gold, label } from '../ui/style';

export class CoopLobbyScene extends Phaser.Scene {
  private room?: CoopRoom;
  constructor() { super('CoopLobbyScene'); }
  create() {
    label(this, 240, 42, 'ONLINE CO-OP', 16, gold);
    const code = label(this, 240, 76, '', 13, gold);
    let lobbyCode = '';
    const roster = label(this, 240, 112, '', 9);
    const error = label(this, 240, 176, '', 8, '#ff8a77');
    let transferring = false;
    const start = button(this, 240, 205, 156, 'START FLOOR', () => this.room?.send('start'), true);
    const back = () => { this.room?.leave(); this.scene.start('MenuScene'); };
    button(this, 240, 239, 100, 'BACK', back);
    const connect = async (make: boolean) => {
      error.setText('CONNECTING...');
      try {
        this.room = make ? await createLobby() : await joinLobby(window.prompt('Lobby code') ?? '');
        lobbyCode = this.room.roomId;
        code.setText(`LOBBY CODE  ${lobbyCode}`);
        button(this, 240, 93, 86, 'COPY CODE', () => void navigator.clipboard.writeText(lobbyCode));
        error.setText('');
        this.room.onMessage('snapshot', (s: CoopState) => {
          roster.setText(Object.values(s.players).map(p => p.name).join('    ') + `\n${Object.keys(s.players).length}/4 PLAYERS`);
          start.setAlpha(s.host === this.room?.sessionId && Object.keys(s.players).length >= 2 ? 1 : 0.45);
          if (s.phase === 'playing') { transferring = true; this.scene.start('CoopArenaScene', { room: this.room }); }
        });
        this.room.onLeave((code) => error.setText(code === 4000 ? 'RUN ALREADY STARTED' : 'CONNECTION CLOSED'));
        this.room.send('snapshot');
      } catch (e) {
        error.setText(e instanceof Error && e.message !== '[object Object]' ? e.message : 'Could not connect to the co-op server');
      }
    };
    button(this, 153, 150, 130, 'CREATE LOBBY', () => void connect(true));
    button(this, 327, 150, 130, 'JOIN BY CODE', () => void connect(false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { if (!transferring) this.room?.leave(); });
  }
}
