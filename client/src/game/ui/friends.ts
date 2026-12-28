import type Phaser from 'phaser';
import { avatar, chooseAvatar, playerAccessToken, playerName, playerSignedIn } from '../../playerAuth';
import { heroes, heroTexture } from '../run';
import type { CoopSocial } from '../coopFriends';
import './friends.css';

export function friendsMenu(scene: Phaser.Scene, menu: HTMLElement, manage: () => void) {
  const portraits = heroes.map((_, i) =>
    (scene.textures.get(heroTexture(i) + '-head').getSourceImage() as HTMLCanvasElement).toDataURL());
  function portrait(index = 0) {
    const img = document.createElement('img');
    img.src = portraits[index] ?? portraits[0];
    img.alt = '';
    return img;
  }
  const open = document.createElement('button');
  open.id = 'friends-button';
  open.append(portrait(avatar), 'Friends');
  const panel = document.createElement('dialog');
  panel.id = 'friends-panel';
  panel.setAttribute('aria-label', 'Friends and account avatar');
  panel.innerHTML = `
    <header><h2></h2><button aria-label="Close friends">Close</button></header>
    <p>Choose your avatar</p><section aria-label="Avatars"></section>
    <small role="status"></small>
    <h3>Friends</h3><div class="roster"></div>
    <button class="primary">Add friends &amp; manage requests</button>`;
  menu.append(open, panel);
  panel.querySelector('h2')!.textContent = playerName || 'Local player';
  const status = panel.querySelector('small')!;
  const roster = panel.querySelector<HTMLElement>('.roster')!;
  const buttons = heroes.map(({ name }, i) => {
    const button = document.createElement('button');
    button.title = name;
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-pressed', String(i === avatar));
    button.append(portrait(i));
    button.onclick = async () => {
      if (avatar === i) return;
      buttons.forEach(b => b.disabled = true);
      status.textContent = 'Saving…';
      try {
        await chooseAvatar(i);
        buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === avatar)));
        open.replaceChildren(portrait(avatar), 'Friends');
        status.textContent = name + ' avatar saved';
      } catch {
        status.textContent = 'Could not save avatar. Try again.';
      } finally {
        buttons.forEach(b => b.disabled = false);
      }
    };
    return button;
  });
  panel.querySelector('section')!.append(...buttons);
  let pending = false;
  async function refresh() {
    if (pending || !panel.open) return;
    pending = true;
    try {
      const token = await playerAccessToken();
      if (!token) throw new Error();
      const response = await fetch('/api/coop/friends', { headers: { Authorization: 'Bearer ' + token } });
      if (!response.ok) throw new Error();
      const { friends }: CoopSocial = await response.json();
      const accepted = friends.filter(f => f.status === 'friend')
        .sort((a, b) => Number(!!b.online) - Number(!!a.online) || a.username.localeCompare(b.username));
      const online = accepted.filter(f => f.online).length;
      panel.querySelector('h3')!.textContent = 'Friends · ' + online + '/' + accepted.length + ' online';
      roster.replaceChildren();
      if (!accepted.length) roster.textContent = 'No friends yet. Add a friend by username.';
      for (const friend of accepted) {
        const row = document.createElement('div');
        const indicator = document.createElement('span');
        indicator.textContent = friend.online ? '● Online' : '○ Offline';
        if (friend.online) indicator.className = 'online';
        row.append(portrait(friend.avatar), friend.username, indicator);
        roster.append(row);
      }
    } catch {
      panel.querySelector('h3')!.textContent = 'Friends';
      roster.textContent = 'Could not load friends. Retrying…';
    } finally { pending = false; }
  }
  let timer: number;
  open.onclick = () => {
    panel.showModal();
    if (!playerSignedIn()) {
      roster.textContent = 'Friends are available on the account server.';
      panel.querySelector<HTMLButtonElement>('.primary')!.hidden = true;
      return;
    }
    roster.textContent = 'Checking friends…';
    void refresh();
    timer = window.setInterval(refresh, 10000);
  };
  panel.querySelector('button')!.onclick = () => panel.close();
  panel.querySelector<HTMLButtonElement>('.primary')!.onclick = () => { panel.close(); manage(); };
  panel.onclose = () => window.clearInterval(timer);
  scene.events.once('shutdown', () => window.clearInterval(timer));
}
