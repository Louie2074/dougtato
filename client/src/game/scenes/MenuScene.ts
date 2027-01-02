import { floorNumber, modeNames, type Rules } from '../modes';
import { modePicker, standard } from '../ui/modePicker';
import { openMastery } from '../mastery';
import { mobileSettings } from '../mobile';
import { loadSocial, lobbyInvite } from '../coopFriends';
import { achievements, readCollection } from "../collection";
import { quality, qualities, setQuality } from '../preferences';
import { playerSignedIn, shareProfile, setActivity, signOutPlayer } from '../../playerAuth';
import { listenForBadges, openCollection } from '../ui/collection';
import { profileMenu } from '../ui/profile';
import { playtest } from '../ui/playtest';
import { GameScene } from '../display';
import Phaser from 'phaser';
import { skyline, camp } from '../art/skyline';
import { volumePanel, bindButtonSounds, playSfx, isMusicOn, isSfxOn, playMusic, setMusicOn, setSfxOn } from '../audio/sfx';
import { bests, clock } from '../records';
import { resume,discard } from '../checkpoint';
import { heroes, resetRun } from '../run';
import { preference, savePreference, controlMode, setControlMode, touchControls, type ControlMode } from '../preferences';

const letters: Record<string, string[]> = {
  D: ['11110', '11011', '11011', '11011', '11011', '11011', '11110'],
  O: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  U: ['11011', '11011', '11011', '11011', '11011', '11011', '01110'],
  G: ['01111', '11000', '11000', '11011', '11001', '11001', '01111'],
  T: ['111111', '111111', '001100', '001100', '001100', '001100', '001100'],
  A: ['01110', '11011', '11011', '11111', '11011', '11011', '11011'],
};

export class MenuScene extends GameScene {
  constructor() {
    super('MenuScene');
  }

  create(data?:{choose?:Rules}) {
    document.getElementById("launch")?.remove();
    setActivity('menu');
    playMusic(this, 'music-menu');
    skyline(this, true);
    const logo = this.add.graphics();
    for (const offset of [4, 0]) {
      let left = 35;
      for (const char of 'DOUGTATO') {
        letters[char].forEach((row, y) =>
          [...row].forEach((bit, x) => {
            if (bit === '1')
              logo
                .fillStyle(offset ? 0xba4838 : y < 4 ? 0xfff1be : 0xffc458)
                .fillRect(left + x * 4, 57 + y * 5 + offset, 4, 5);
          }),
        );
        left += (letters[char][0].length + 1) * 4;
      }
    }
    const best = bests();
    const totals=readCollection().totals;
    const floor = Math.max(best.floor,totals['max:floor'] ?? 0);
    const peak=(id:'kills'|'damage'|'time')=>Math.floor(Math.max(best[id],totals['max:'+id]??0));
    camp(this,Math.max(0,heroes.findIndex(h=>h.name===preference("hero"))),floor);

    // Keep type at browser resolution while the scene artwork stays at 480×270.
    const menu = document.createElement('main');
    bindButtonSounds(this, menu);
    menu.id = 'main-menu';
    menu.innerHTML = `
      <button id="collection">Collection</button>
      <button id="mastery">Mastery</button>
      <section class="selection">
        <div class="actions">
          <button id="solo" class="primary">Single player</button>
          <button id="online">Online Co-op<small id="online-count"></small><span id="request-count" hidden></span></button>
          <button id="help">How to play</button>
          <button id="settings">Settings</button>
        </div>
        <div id="best"></div>
      </section>
      <dialog aria-labelledby="heading">
        <h2 id="heading" tabindex="-1"></h2>
        <section id="options">
          <div class="audio-row"><button id="music">Music <span></span></button>
          <button id="effects">Sound FX <span></span></button><button id="volume">Volume</button></div>
          <div class="visuals">
            <button id="shake">Shake <span></span></button>
            <button id="numbers">Damage text <span></span></button>
            <button id="reducedEffects">Reduce FX <span></span></button>
          </div>
          <div class="control-label">Graphics</div><div class="modes" role="group" aria-label="Graphics"><button id="Low">Low</button><button id="Medium">Medium</button><button id="High">High</button></div>
          <div class="control-label">Controls</div>
          <div class="modes" role="group" aria-label="Controls">
            <button id="auto">Auto</button><button id="desktop">Desktop</button><button id="touch">Touch</button>
          </div>
          <div id="detected" aria-live="polite"></div><button id="customize">Mobile settings</button>
          <button id="sign-out" hidden>Sign out</button>
        </section>
        <section id="guide">
          <p id="move"></p>
          <p>Pick one weapon, then equip six mods (seven for Engineer). Mods adapt to melee. Watch for special wave banners.</p>
          <p>Survive the wave, then take the stairs. Defeat six guardians and choose your evolution after the third. Pick a portal after each of the first four boss rewards.</p>
          <p>Mastery tracks new heroes, weapons and cosmetics. Win the standard Tower on Veteran to unlock Dangerous, then clear each higher tier in order.</p>
          <p>Blitz has 30 floors. Boss Rush has six fights. Weekly rules rotate on Mondays. Custom and Playtest give no records or unlocks.</p>
          <p>Daily Tower shares its UTC seed. Enter through Online Co-op for friend scores, even when playing alone. Everyone must sign in and finish together. Solo menu runs stay local.</p>
          <p>Earn 10,000 per clear. Defeats earn partial points for time survived or boss health removed. Victory adds up to 9,999 points minus combat seconds. Ties share a rank. Retry freely. Your best per party size lasts until midnight UTC or server restart.</p>
        </section>
        <div class="menu-footer"><button id="playtest">Playtest</button><button id="fullscreen">Fullscreen</button><button id="close" class="primary">Back</button></div>
      </dialog>`;
    document.body.append(menu);
    const get = (id: string) => menu.querySelector<HTMLElement>('#' + id)!;
    const dialog = menu.querySelector('dialog')!;
    profileMenu(this, menu);
    mobileSettings(menu);
    volumePanel(this, menu);
    get('best').textContent = floor
      ? `Best Floor ${floor}\n${peak('kills')} kills • ${peak('damage')} dmg • ${clock(peak('time'))}`
      : 'No runs yet';
    const saved = resume();
    if (saved) {
      const cont = document.createElement('button');
      cont.id = 'continue';
      const stage=saved.stage.portal?'Portals':saved.run.floor?'Floor '+floorNumber(saved.run):'Bazaar';
      cont.textContent='Continue · '+modeNames[saved.run.rules?.mode??'tower']+' · '+stage;
      cont.title = heroes[saved.run.hero].name+' · '+saved.run.hp + ' HP · ' + saved.run.gold + 'g · ' + clock(saved.run.time);
      cont.onclick = () => {
        Object.assign(resetRun(saved.run.hero), saved.run);
        this.scene.start('TowerScene', saved.stage);
      };
      get('solo').before(cont);
      get('best').textContent = cont.title;
    }
    const previous=data?.choose;
    if(data)delete data.choose;
    const start = () => modePicker(this,previous??standard,rules=>{
      if(saved&&!window.confirm('Replace your saved run with a new game?'))return;
      if(rules.mode==='daily'){
        discard();
        resetRun(0,rules);
        this.scene.start('TowerScene',{});
      }else this.scene.start('SelectScene',{rules});
    });
    if(previous)start();
    get('mastery').onclick=()=>void openMastery(this,()=>get('mastery').focus());
    get('solo').onclick = start;
    get('online').onclick = () => this.scene.start('CoopLobbyScene', {});
    if (playerSignedIn()) {
      const collection = readCollection();
      const totals = collection.totals;
      const plays = heroes.map(h => totals['hero:' + h.name] ?? 0);
      shareProfile({ hero: Math.max(...plays) ? plays.indexOf(Math.max(...plays)) : -1,
        floor, wins: totals.wins ?? 0,
        badges: achievements(collection).filter(b => b.progress >= b.goal || collection.badges[b.id]).map(b => b.name) });
      const count = get('online-count');
      const badge = get('request-count');
      const card = document.createElement('aside');
      card.id = 'lobby-invite';
      card.hidden = true;
      card.innerHTML = '<p role="status"></p><button class="primary">Accept</button><button>Decline</button>';
      menu.append(card);
      const message = card.querySelector('p')!;
      const buttons = card.querySelectorAll('button');
      let inviteId = '';
      let responding = false;
      buttons.forEach((button, index) => {
        button.onclick = async () => {
          if (!inviteId || responding) return;
          responding = true;
          buttons.forEach(b => b.disabled = true);
          try {
            const { code } = await lobbyInvite({ action: index ? 'decline' : 'accept', id: inviteId });
            card.hidden = true;
            if (code && menu.isConnected && this.scene.isActive()) this.scene.start('CoopLobbyScene', { inviteCode: code });
          } catch {
            message.textContent = 'Invite unavailable. Checking again…';
          } finally {
            responding = false;
            buttons.forEach(b => b.disabled = false);
            void refresh();
          }
        };
      });
      let pending = false;
      const refresh = async () => {
        if (pending || document.hidden) return;
        pending = true;
        try {
          const { friends, invites = [] } = await loadSocial();
          if (!responding) {
            const invite = invites[0];
            inviteId = invite?.id ?? '';
            card.hidden = !invite;
            if (invite) message.textContent = invite.name + ' invited you to play' +
              (invites.length > 1 ? ' (+' + (invites.length - 1) + ' more)' : '');
          }
          const online = friends.filter(f => f.status === 'friend' && f.online).length;
          const incoming = friends.filter(f => f.status === 'incoming').length;
          count.textContent = online ? '● ' + online + (online === 1 ? ' friend online' : ' friends online') : '';
          badge.hidden = !incoming;
          badge.textContent = incoming > 99 ? '99+' : String(incoming);
          badge.title = incoming + (incoming === 1 ? ' friend request' : ' friend requests');
          badge.setAttribute('aria-label', badge.title);
        } catch {
          count.textContent = '';
          badge.hidden = true;
        } finally { pending = false; }
      };
      void refresh();
      const timer = window.setInterval(refresh, 5000);
      document.addEventListener('visibilitychange', refresh);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
      });
    }

    qualities.forEach((q,i)=>get(q).onclick=()=>{setQuality(i);refresh()});
    const modes: ControlMode[] = ['auto', 'desktop', 'touch'];
    const refresh = () => {
      qualities.forEach((q,i)=>get(q).setAttribute("aria-pressed",String(i===quality)));
      for (const [key, on] of [['music', isMusicOn()], ['effects', isSfxOn()],
        ['shake', preference('shake') !== 'off'], ['numbers', preference('numbers') !== 'off'],
        ['reducedEffects', preference('reducedEffects') === 'on']] as const) {
        get(key).setAttribute('aria-pressed', String(on));
        get(key).querySelector('span')!.textContent = on ? 'On' : 'Off';
      }
      for (const mode of modes) get(mode).setAttribute('aria-pressed', String(mode === controlMode));
      const touch = touchControls();
      get('customize').hidden = !touch;
      document.body.classList.toggle('touch-controls', touch);
      get('detected').textContent = touch ? '' : 'Keyboard and mouse';
      get('move').textContent = touch
        ? 'Drag left to move and right to aim and fire. Tap Q or E to cast.'
        : 'Move with WASD, aim with the mouse and hold left click to fire. Press Q or E to cast.';
    };
    for (const key of ['shake', 'numbers', 'reducedEffects']) get(key).onclick = () => {
      savePreference(key, get(key).getAttribute('aria-pressed') === 'true' ? 'off' : 'on');
      refresh();
    };
    refresh();
    for (const mode of modes) get(mode).onclick = () => { setControlMode(mode); refresh(); };
    get('music').onclick = () => { setMusicOn(this, !isMusicOn()); refresh(); };
    get('effects').onclick = () => { setSfxOn(!isSfxOn()); playSfx(this, 'click'); refresh(); };
    const signOut = menu.querySelector<HTMLButtonElement>('#sign-out')!;
    signOut.hidden = !playerSignedIn();
    signOut.onclick = async () => {
      signOut.disabled = true;
      try { await signOutPlayer(); }
      catch {
        get('detected').textContent = 'Could not sync or sign out. Please try again.';
        signOut.disabled = false;
      }
    };
    const fullscreen = get('fullscreen');
    const updateScreen = () => {
      fullscreen.textContent = document.fullscreenElement ? 'Windowed' : 'Fullscreen';
    };
    document.addEventListener('fullscreenchange', updateScreen);
    fullscreen.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        get('detected').textContent = 'Fullscreen unavailable in this browser';
      }
    };
    const open = (settings: boolean) => {
      updateScreen();
      fullscreen.hidden = !settings || !document.fullscreenEnabled;
      get('heading').textContent = settings ? 'Settings' : 'How to play';
      get('playtest').hidden = !settings;
      get('guide').hidden = settings;
      get('options').hidden = !settings;
      dialog.showModal();
      // Mobile Safari otherwise focuses Back and opens the guide at its end.
      if (!settings) get('heading').focus({ preventScroll: true });
      dialog.scrollTop = 0;
    };
    listenForBadges(this);
    get('collection').onclick = () => openCollection(this);
    get('settings').onclick = () => open(true);
    get('help').onclick = () => open(false);
    get('close').onclick = () => dialog.close();
    let picker: Phaser.GameObjects.Container | undefined;
    const back = () => {
      picker?.destroy();
      picker = undefined;
      menu.hidden = false;
      open(true);
    };
    get('playtest').onclick = () => {
      dialog.close();
      menu.hidden = true;
      resetRun(Math.max(0, heroes.findIndex(h => h.name === preference('hero'))));
      picker = playtest(this, back, options => this.scene.start('TowerScene', options));
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (picker) back();
        else open(true);
      } else if (!picker && event.key === 'Enter' && event.target === document.body) start();
    };
    window.addEventListener('keydown', keydown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', keydown);
      document.removeEventListener('fullscreenchange', updateScreen);
      menu.remove();
    });
  }
}
