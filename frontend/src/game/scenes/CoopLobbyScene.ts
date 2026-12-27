import { GameScene } from '../display';
import Phaser from 'phaser';
import { heroes } from '../run';
import { createLobby, joinLobby, type CoopRoom, type CoopState } from '../coop';
import { preference, savePreference } from '../preferences';
import { button, gold, label } from '../ui/style';
import { characterGrid } from '../ui/select';

export class CoopLobbyScene extends GameScene {
  constructor() { super('CoopLobbyScene'); }

  create() {
    label(this, 240, 12, 'ONLINE CO-OP', 13, gold);
    const code = label(this, 168, 28, '', 10, gold);
    const roster = Array.from({ length: 4 }, (_, i) => label(this, 90 + i * 100, 206, '', 8));
    const hint = label(this, 240, 194, '', 8);

    const status = label(this, 240, 48, '', 8, '#ff8a77');
    let room: CoopRoom | undefined;
    let unsubscribe: (() => void) | undefined;
    let pending = false;
    let active = true;
    let transferring = false;
    let canStart = false;

    const copy = button(this, 400, 28, 78, 'COPY CODE', () => {
      if (!room) return;
      void navigator.clipboard.writeText(room.roomId).then(
        () => { if (active) status.setText('CODE COPIED'); },
        () => { if (active) status.setText('COULD NOT COPY. SHARE THE CODE ABOVE.'); },
      );
    }).setVisible(false);
    let ready = false;
    const toggle = button(this, 240, 228, 132, 'READY UP', () => {
      if (room?.connection.isOpen) room.send('lobbyReady', !ready);
    }, true).setVisible(false);
    const start = button(this, 319, 228, 148, 'ENTER BAZAAR', () => {
      if (canStart && room?.connection.isOpen) room.send('start');
    }, true).setVisible(false);
    const back = button(this, 240, 239, 100, 'BACK', () => this.scene.start('MenuScene'));

    let hero = Math.max(0, heroes.findIndex(h => h.name === preference('hero')));
    const grid = characterGrid(this, hero, next => {
      if (!room?.connection.isOpen) return;
      hero = next;
      grid.setSelected(hero);
      savePreference('hero', heroes[hero].name);
      room.send('hero', hero);
    }, 52, 150);
    grid.root.setVisible(false);

    const dropped = () => {
      canStart = false;
      start.setAlpha(0.45);
      status.setText('RECONNECTING...');
    };
    const reconnected = () => {
      status.setText('');
      room?.send('snapshot');
    };
    const closed = () => {
      room = undefined;
      code.setText('');
      roster.forEach(slot => slot.setText(''));
      hint.setText('');
      toggle.setVisible(false);
      copy.setVisible(false);
      grid.root.setVisible(false);
      create.setVisible(true);
      join.setVisible(true);
      start.setVisible(false);
      back.setPosition(240, 239);
      status.setText('CONNECTION LOST. CREATE OR JOIN A LOBBY AGAIN.');
    };

    const connect = async (make: boolean) => {
      if (pending || room) return;
      const lobbyCode = make ? '' : window.prompt('Lobby code')?.trim();
      if (!make && !lobbyCode) return;
      pending = true;
      status.setText('CONNECTING...');
      try {
        const joined = make ? await createLobby() : await joinLobby(lobbyCode!);
        if (!active) {
          void joined.leave();
          return;
        }
        room = joined;
        grid.root.setVisible(true);
        grid.setSelected(hero);
        savePreference('hero', heroes[hero].name);
        joined.send('hero', hero);
        create.setVisible(false);
        join.setVisible(false);
        back.setPosition(52, 28);
        code.setText(`LOBBY CODE  ${joined.roomId}`);
        copy.setVisible(true);
        status.setText('');
        unsubscribe = joined.onMessage('snapshot', (snapshot: CoopState) => {
          if (transferring) return;
          if (snapshot.phase !== 'lobby') {
            transferring = true;
            this.scene.start('CoopArenaScene', { room: joined, snapshot });
            return;
          }
          const players = Object.entries(snapshot.players);
          const host = snapshot.host === joined.sessionId;
          const mine = snapshot.players[joined.sessionId];
          ready = mine?.lobbyStatus === 'ready';
          const count = players.filter(([, p]) => p.lobbyStatus === 'ready').length;
          canStart = host && players.length >= 2 && count === players.length;
          roster.forEach((slot, i) => {
            const entry = players[i];
            if (!entry) return slot.setText('');
            const [id, player] = entry;
            const tag = id === joined.sessionId ? ' · YOU' : id === snapshot.host ? ' · HOST' : '';
            slot.setX(240 + (i - (players.length - 1) / 2) * 100)
              .setText(player.name + tag + '\n' + player.lobbyStatus?.toUpperCase())
              .setColor(player.lobbyStatus === 'ready' ? '#78e4b4' : player.lobbyStatus === 'offline' ? '#ff8a77' : '#fff3d5');
          });
          toggle.setVisible(true).setX(host ? 165 : 240);
          (toggle.list[2] as Phaser.GameObjects.Text).setText(ready ? 'UNREADY' : 'READY UP');
          hint.setText(players.length < 2 ? 'WAITING FOR ANOTHER PLAYER' :
            count + '/' + players.length + ' READY' + (!host && ready ? ' · WAITING FOR HOST' : ''));
          start.setVisible(host).setAlpha(canStart ? 1 : 0.45);
        });
        joined.onDrop(dropped);
        joined.onReconnect(reconnected);
        joined.onLeave(closed);
        joined.send('snapshot');
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : '';
        status.setText(message && message !== '[object Object]' ? message.slice(0, 76) : 'COULD NOT CONNECT TO CO-OP.');
      } finally {
        pending = false;
      }
    };

    const create = button(this, 153, 150, 130, 'CREATE LOBBY', () => void connect(true));
    const join = button(this, 327, 150, 130, 'JOIN BY CODE', () => void connect(false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      active = false;
      unsubscribe?.();
      room?.onDrop.remove(dropped);
      room?.onReconnect.remove(reconnected);
      room?.onLeave.remove(closed);
      if (!transferring) void room?.leave();
    });
  }
}
