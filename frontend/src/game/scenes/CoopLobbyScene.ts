import { GameScene } from '../display';
import Phaser from 'phaser';
import { heroes, heroTexture } from '../run';
import { createLobby, joinLobby, type CoopRoom, type CoopState } from '../coop';
import { button, gold, label } from '../ui/style';

export class CoopLobbyScene extends GameScene {
  constructor() { super('CoopLobbyScene'); }

  create(data: { hero?: number } = {}) {
    label(this, 240, 42, 'ONLINE CO-OP', 16, gold);
    const code = label(this, 190, 80, '', 13, gold);
    const roster = Array.from({ length: 4 }, (_, i) => label(this, 90 + i * 100, 115, '', 9));
    const hint = label(this, 240, 174, '', 8);

    const status = label(this, 240, 62, '', 8, '#ff8a77');
    let room: CoopRoom | undefined;
    let unsubscribe: (() => void) | undefined;
    let pending = false;
    let active = true;
    let transferring = false;
    let canStart = false;

    const copy = button(this, 337, 80, 86, 'COPY CODE', () => {
      if (!room) return;
      void navigator.clipboard.writeText(room.roomId).then(
        () => { if (active) status.setText('CODE COPIED'); },
        () => { if (active) status.setText('COULD NOT COPY. SHARE THE CODE ABOVE.'); },
      );
    }).setVisible(false);
    let ready = false;
    const toggle = button(this, 240, 205, 132, 'READY UP', () => {
      if (room?.connection.isOpen) room.send('lobbyReady', !ready);
    }, true).setVisible(false);
    const start = button(this, 319, 205, 148, 'ENTER BAZAAR', () => {
      if (canStart && room?.connection.isOpen) room.send('start');
    }, true).setVisible(false);
    button(this, 240, 239, 100, 'BACK', () => this.scene.start('MenuScene'));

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
      heroLabel.setVisible(false);
      portrait.setVisible(false);
      previous.setVisible(false);
      next.setVisible(false);
      create.setVisible(true);
      join.setVisible(true);
      start.setVisible(false);
      status.setText('CONNECTION LOST. CREATE OR JOIN A LOBBY AGAIN.');
    };

    let hero = data.hero ?? 0;
    const portrait = this.add.image(123, 151, heroTexture(hero)).setScale(2).setVisible(false);
    const heroLabel = label(this, 240, 151, heroes[hero].name, 10, gold).setVisible(false);
    const chooseHero = (delta: number) => {
      if (!room?.connection.isOpen) return;
      hero = (hero + delta + heroes.length) % heroes.length;
      portrait.setTexture(heroTexture(hero)).setVisible(true);
      heroLabel.setText(heroes[hero].name + '\n' + heroes[hero].desc).setVisible(true);
      room.send('hero', hero);
    };
    const previous = button(this, 89, 151, 28, '<', () => chooseHero(-1)).setVisible(false);
    const next = button(this, 391, 151, 28, '>', () => chooseHero(1)).setVisible(false);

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
        chooseHero(0);
        previous.setVisible(true);
        next.setVisible(true);
        create.setVisible(false);
        join.setVisible(false);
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
          ready = snapshot.players[joined.sessionId]?.lobbyStatus === 'ready';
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
