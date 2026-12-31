import { dressed } from '../art/wardrobe';
import type Phaser from 'phaser';
import { avatar, chooseAvatar, playerName } from '../../playerAuth';
import { avatarOptions, portraitKeys } from '../avatars';
import { pets } from '../pets';
import { readCollection, choosePet, selectedPet, earnedPets, regions } from '../collection';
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
  const active=()=>{
    const img=portrait(avatar);
    const key=dressed(scene,portraitKeys[avatar]??portraitKeys[0],readCollection().wardrobe?.border);
    img.src=(scene.textures.get(key).getSourceImage() as HTMLCanvasElement).toDataURL();
    return img;
  };
  const open = document.createElement('button');
  open.id = 'profile-button';
  open.append(active(), 'Profile');
  const panel = document.createElement('dialog');
  panel.id = 'profile-panel';
  panel.setAttribute('aria-label', 'Edit profile');
  panel.innerHTML = `
    <header><h2></h2><button aria-label="Close profile">Close</button></header>
    <div class="identity"><img alt=""><div><strong></strong><p></p></div></div>
    <nav><button aria-pressed="true">Avatars</button><button aria-pressed="false">Pets</button></nav>
    <div class="pet-picker" hidden><p></p><section aria-label="Pets"></section>
      <small role="status"></small><button>Hide pets</button></div>
    <div class="avatars"><section aria-label="Avatars"></section>
    <small role="status">Your avatar is separate from your playable hero.</small></div>`;
  menu.append(open, panel);
  panel.querySelector('h2')!.textContent = 'Edit profile';
  panel.querySelector('strong')!.textContent = playerName || 'Local player';
  const status = panel.querySelector('.avatars small')!;
  function preview() {
    panel.querySelector('img')!.src = active().src;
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
        open.replaceChildren(active(), 'Profile');
        status.textContent = name + ' avatar saved';
      } catch {
        status.textContent = 'Could not save avatar. Try again.';
      } finally {
        buttons.forEach(b => b.disabled = false);
      }
    };
    return button;
  });
  panel.querySelector('.avatars section')!.append(...buttons);
  const picker = panel.querySelector<HTMLElement>('.pet-picker')!;
  const tabs = panel.querySelectorAll('nav button');
  tabs.forEach((tab,i) => tab.addEventListener('click', () => {
    picker.hidden = i === 0;
    panel.querySelector<HTMLElement>('.avatars')!.hidden = i === 1;
    tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
  }));
  const earned = earnedPets(readCollection());
  const hint = picker.querySelector('small')!;
  function refreshPet() {
    const current = readCollection();
    const pet = selectedPet(current);
    picker.querySelector('p')!.textContent = current.hidePets ? 'Pets hidden' :
      pet ? 'Following you • ' + pet.name : 'Defeat a guardian to earn its pet';
    picker.querySelectorAll('section button').forEach((b,i) =>
      b.setAttribute('aria-pressed', String(pets[i] === pet)));
    hide.textContent = current.hidePets ? 'Show pets' : 'Hide pets';
    hint.textContent = 'Cosmetic only • Tap a locked pet for its boss.';
  }
  function select(floor?: number) {
    choosePet(floor);
    scene.events.emit('pet-change');
    refreshPet();
  }
  const hide = picker.querySelector('button')!;
  hide.className = 'hide';
  hide.onclick = () => select(readCollection().hidePets ? undefined : 0);
  for (const pet of pets) {
    const button = document.createElement('button');
    const img = document.createElement('img');
    img.src = (scene.textures.get(pet.key).getSourceImage() as HTMLCanvasElement).toDataURL();
    img.alt = '';
    button.append(img,pet.name);
    const locked = !earned.includes(pet);
    const boss = regions.find(r => r.floor === pet.floor)!.boss.name;
    button.title = pet.name + (locked ? ' • Beat ' + boss : '');
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-disabled', String(locked));
    button.onclick = () => {
      if (locked) hint.textContent = button.title;
      else select(pet.floor);
    };
    picker.querySelector('section')!.append(button);
  }
  refreshPet();
  const styleChange=()=>{
    preview();
    open.replaceChildren(active(),'Profile');
    const variant=readCollection().wardrobe?.pet;
    picker.querySelectorAll('section img').forEach((img,i)=>{
      const key=dressed(scene,pets[i].key,variant);
      (img as HTMLImageElement).src=(scene.textures.get(key).getSourceImage() as HTMLCanvasElement).toDataURL();
    });
  };
  styleChange();
  scene.events.on('style-change',styleChange);
  scene.events.once('shutdown',()=>scene.events.off('style-change',styleChange));
  open.onclick = () => panel.showModal();
  panel.querySelector('button')!.onclick = () => panel.close();
}
