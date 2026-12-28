import type Phaser from 'phaser';
import { avatar, chooseAvatar, playerName } from '../../playerAuth';
import { avatarOptions, portraitKeys } from '../avatars';
import { readCollection } from '../collection';
import './profile.css';

export function profileMenu(scene: Phaser.Scene, menu: HTMLElement) {
  const choices = avatarOptions(readCollection());
  const portraits = portraitKeys.map(key =>
    (scene.textures.get(key).getSourceImage() as HTMLCanvasElement).toDataURL());
  function portrait(index = 0) {
    const img = document.createElement('img');
    img.src = portraits[index] ?? portraits[0];
    img.alt = '';
    return img;
  }
  const open = document.createElement('button');
  open.id = 'profile-button';
  open.append(portrait(avatar), 'Profile');
  const panel = document.createElement('dialog');
  panel.id = 'profile-panel';
  panel.setAttribute('aria-label', 'Edit profile');
  panel.innerHTML = `
    <header><h2></h2><button aria-label="Close profile">Close</button></header>
    <div class="identity"><img alt=""><div><strong></strong><p></p></div></div>
    <p>Choose your avatar</p><section aria-label="Avatars"></section>
    <small role="status">Your avatar is separate from your playable hero.</small>`;
  menu.append(open, panel);
  panel.querySelector('h2')!.textContent = 'Edit profile';
  panel.querySelector('strong')!.textContent = playerName || 'Local player';
  const status = panel.querySelector('small')!;
  function preview() {
    panel.querySelector('img')!.src = portraits[avatar];
    panel.querySelector('p')!.textContent = choices[avatar].name;
  }
  preview();
  const buttons = choices.map(({ name, unlocked, hint }, i) => {
    const button = document.createElement('button');
    button.title = unlocked ? name : name + ' — ' + hint;
    button.setAttribute('aria-disabled', String(!unlocked));
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(i === avatar));
    button.append(portrait(i));
    button.onclick = async () => {
      if (!unlocked) { status.textContent = button.title; return; }
      if (avatar === i) return;
      buttons.forEach(b => b.disabled = true);
      status.textContent = 'Saving…';
      try {
        await chooseAvatar(i);
        buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === avatar)));
        preview();
        open.replaceChildren(portrait(avatar), 'Profile');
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
  open.onclick = () => panel.showModal();
  panel.querySelector('button')!.onclick = () => panel.close();
}
