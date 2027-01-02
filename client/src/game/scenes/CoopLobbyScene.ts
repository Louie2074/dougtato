import { progress } from '../mastery';
import { heroGate, weaponGate } from '../unlocks';
import { modeLabel, modePicker, standard } from '../ui/modePicker';
import { ruleDescriptions, type Rules } from '../modes';
import { isWeapon, weaponIds, weaponKey, weapons, weaponStats, type WeaponId } from '../data/weapons';
import { portraitKeys } from '../avatars';
import Phaser from 'phaser';
import { playerSupabase } from '../../playerAuth';
import { skyline } from '../art/skyline';
import { bindButtonSounds, playSfx } from '../audio/sfx';
import { createLobby, joinLobby, type CoopRoom, type CoopState } from '../coop';
import { friendStatus, lobbyInvite, loadSocial, type CoopSocial } from '../coopFriends';
import { GameScene } from '../display';
import { preference, reducedEffects, savePreference } from '../preferences';
import { heroes, heroTexture } from '../run';
import { signatures } from '../data/signatures';
import { biography, heroLine, evolutionPrompt } from '../ui/select';
import '../ui/coop.css';

export class CoopLobbyScene extends GameScene {
  constructor() { super('CoopLobbyScene'); }

  create(data?: { inviteCode?: string; party?: CoopRoom }) {
    skyline(this);
    const unlocked=progress();
    let rules:Rules=standard;
    const page = document.createElement('main');
    page.id = 'coop-page';
    const backdrop = this.textures.get('skyline').getSourceImage() as HTMLCanvasElement;
    page.style.setProperty('--coop-skyline', 'url(' + backdrop.toDataURL() + ')');
    page.innerHTML = `
      <div class="coop-shell">
        <header class="coop-header">
          <div><button type="button" id="coop-back" class="coop-back">‹ Main menu</button>
          <h1 id="coop-title">Online Co-op</h1></div>
          <div class="coop-code" id="coop-code" hidden>
            <div><span>Lobby code</span><code id="coop-room-id"></code></div>
            <button type="button" id="coop-copy">Copy code</button>
          </div>
        </header>
        <div id="coop-hub">
          <nav aria-label="Online co-op">
            <button id="coop-play-tab">Play</button>
            <button id="coop-friends-tab">Friends</button>
            <button id="coop-daily-tab">Daily scores</button>
          </nav>
          <div class="coop-columns" id="coop-daily-view" hidden>
            <section class="coop-card">
              <h2>Daily Tower · Friends</h2>
              <p id="coop-daily-empty">Checking scores…</p>
              <ul class="coop-list" id="coop-daily"></ul>
            </section>
            <section class="coop-card">
              <h2>Today's challenge</h2>
              <p>Everyone starts as Doug with a rifle. The same UTC seed sets today's tower.</p>
              <p>Sign in and finish together. Wins and defeats count. Each team size has its own ranking. Ties share a rank.</p>
              <p>10,000 per clear. Partial points for survival or boss damage. Victory adds 9,999 minus combat seconds, down to zero.</p>
              <p>Retry freely. The server keeps your best score until midnight UTC or a server restart.</p>
              <button class="coop-gold" id="coop-host-daily">Host Daily Tower</button>
            </section>
          </div>
          <div class="coop-columns" id="coop-play-view">
          <div class="coop-stack">
            <section class="coop-card coop-host">
              <div><h2>Host a run</h2><p>Set the mode after creating a lobby. Daily Tower also supports solo play.</p></div>
              <button type="button" class="coop-gold" id="coop-create">Create lobby <span aria-hidden="true">›</span></button>
            </section>
            <section class="coop-card">
              <h2>Join by code</h2>
              <form class="coop-form" id="coop-join-form">
                <input aria-label="Lobby code" id="coop-join-code" placeholder="Enter lobby code" required maxlength="40" spellcheck="false" autocapitalize="off" autocomplete="off">
                <button type="submit">Join</button>
              </form>
            </section>
          </div>
          <div class="coop-stack">
            <section class="coop-card">
              <h2>Friend lobbies</h2>
              <ul class="coop-list" id="coop-friend-lobbies"></ul>
              <p id="coop-lobbies-empty">Looking for friend lobbies…</p>
            </section>
          </div>
          </div>
          <div class="coop-columns" id="coop-friends-view" hidden>
            <div class="coop-stack">
              <section class="coop-card">
                <h2 id="coop-count">Friends</h2>
                <ul class="coop-list" id="coop-friends"></ul>
                <p id="coop-friends-empty">Checking friends…</p>
              </section>
            </div>
            <div class="coop-stack">
            <section class="coop-card">
              <h2>Add a friend</h2>
              <form class="coop-form" id="coop-add-form">
                <input aria-label="Friend’s username" id="coop-friend-name" placeholder="Exact username" required minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" spellcheck="false" autocapitalize="off" autocomplete="off">
                <button type="submit">Send request</button>
              </form>
            </section>
            <section class="coop-card">
              <h2 id="coop-request-heading">Friend requests</h2>
              <ul class="coop-list" id="coop-requests"></ul>
              <p id="coop-requests-empty">Checking requests…</p>
            </section>
            </div>
          </div>
        </div>
        <div id="coop-rules" hidden>
          <div><strong id="coop-mode"></strong><p id="coop-rule-detail"></p><p id="coop-rule-warning"></p></div>
          <button id="coop-change-mode">Change mode</button>
        </div>
        <div class="coop-columns coop-lobby" id="coop-lobby" hidden>
          <section class="coop-card">
            <label class="coop-weapon">Weapon <img id="coop-weapon-art" alt=""><select id="coop-weapon"></select></label>
            <p id="coop-weapon-stats"></p>
            <h2 id="coop-hero-label">Choose your hero</h2>
            <div class="coop-heroes" id="coop-heroes" role="group" aria-label="Heroes"></div>
            <div class="coop-hero-detail" id="coop-hero-detail">
              <h3 id="coop-hero-name"></h3><p id="coop-hero-description"></p><p id="coop-hero-stats"></p>
              <p id="coop-evolutions"></p>
              <details><summary>Signature gear</summary><div id="coop-speciality"></div></details>
            </div>
          </section>
          <section class="coop-card coop-party">
            <div class="coop-party-heading"><h2>Party</h2><span id="coop-party-count"></span></div>
            <div id="coop-camp"></div>
            <ul id="coop-roster" class="coop-list"></ul>
            <p id="coop-ready-hint"></p>
            <div class="coop-actions">
              <button type="button" id="coop-ready" class="coop-gold" disabled>Ready up</button>
              <button type="button" id="coop-start" class="coop-gold" hidden disabled>Enter Bazaar</button>
            </div>
            <details open>
              <summary>Party chat</summary>
              <div id="coop-messages" role="log"></div>
              <form id="coop-chat" class="coop-form"><input aria-label="Party message" maxlength="140" placeholder="Message your party" required><button>Send</button></form>
              <div id="coop-reactions"></div>
            </details>
            <details id="coop-invite-panel" hidden>
              <summary>Invite online friends</summary>
              <ul class="coop-list" id="coop-invite-list"></ul>
              <p id="coop-invite-empty">Checking friends…</p>
            </details>
          </section>
        </div>
        <p class="coop-status" id="coop-status" role="status"></p>
      </div>`;
    document.body.append(page);
    bindButtonSounds(this, page);

    const get = <T extends HTMLElement = HTMLElement>(id: string) => page.querySelector<T>('#coop-' + id)!;
    const notice = (text: string, error = false) => {
      get('status').textContent = text;
      get('status').classList.toggle('is-error', error);
    };
    const control = (text: string, action: () => void) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.onclick = action;
      return button;
    };
    const row = (name: string, detail: string) => {
      const item = document.createElement('li');
      const text = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = name;
      const meta = document.createElement('small');
      meta.textContent = detail;
      text.append(title, meta);
      item.append(text);
      return item;
    };

    let room: CoopRoom | undefined;
    let detachRoom: (() => void) | undefined;
    let active = true;
    let transferring = false;
    let pending = false;
    let ready = false;
    let hero = Math.max(0, heroes.findIndex(h => h.name === preference('hero')));
    if(!unlocked.heroes.includes(hero))hero=0;
    let socialSignature: string | undefined;
    let socialPending = false;
    let socialBusy = false;
    let rosterSignature = '';

    function switchView(view:string){
      for(const id of ['play','friends','daily']){
        get(id+'-view').hidden=id!==view;
        get(id+'-tab').setAttribute('aria-pressed',String(id===view));
      }
    }
    for(const id of ['play','friends','daily'])get(id+'-tab').onclick=()=>switchView(id);
    switchView('play');
    get('host-daily').onclick=()=>void connect(undefined,true);
    get('change-mode').onclick=()=>modePicker(this,rules,choice=>{
      if(room?.connection.isOpen)room.send('rules',choice);
    },true);
    const social = playerSupabase();
    const renderSocial = (state: CoopSocial) => {
      const signature = JSON.stringify(state);
      if (signature === socialSignature) return;
      socialSignature = signature;
      const scores=state.daily??[];
      get('daily-empty').textContent=scores.length?'Best scores · '+scores[0].day+' UTC':'No verified scores yet today.';
      get('daily').replaceChildren(...scores.map(entry=>{
        const line=row('#'+entry.rank+'  '+(entry.self?'You':entry.username)+'  ·  '+entry.score.toLocaleString(),
          [entry.party===1?'Solo':entry.party+' players',entry.won?'Victory':'Floor '+entry.floor].join(' · '));
        line.classList.toggle('online',entry.self);
        return line;
      }));
      const lobbies = get('friend-lobbies');
      lobbies.replaceChildren(...state.lobbies.map(lobby => {
        const item = row(lobby.host, lobby.players + ' / ' + lobby.capacity + ' players');
        item.append(control('Join', () => void connect(lobby.code)));
        return item;
      }));
      const empty = get('lobbies-empty');
      empty.textContent = 'No friends are hosting an open lobby.';
      empty.hidden = state.lobbies.length > 0;

      const requests = state.friends.filter(friend => friend.status !== 'friend');
      const incoming = requests.filter(friend => friend.status === 'incoming').length;
      get('request-heading').textContent = 'Friend requests' + (incoming ? ' (' + incoming + ' new)' : '');
      get('requests').replaceChildren(...requests.map(request => {
        const item = row(request.username, request.status === 'incoming' ? 'Incoming' : 'Sent');
        if (request.status === 'incoming') {
          const actions = document.createElement('div');
          actions.className = 'coop-actions';
          actions.append(
            control('Accept', () => void changeRequest(request.user_id, true)),
            control('Decline', () => void changeRequest(request.user_id, false)),
          );
          item.append(actions);
        }
        return item;
      }));
      get('requests-empty').textContent = 'No pending friend requests.';
      get('requests-empty').hidden = requests.length > 0;
      const friends = state.friends.filter(friend => friend.status === 'friend');
      friends.sort((a, b) => Number(!!b.online) - Number(!!a.online) || a.username.localeCompare(b.username));
      get('friends-tab').textContent = incoming ? 'Friends (' + incoming + ' new)' : 'Friends';
      get('count').textContent = friends.filter(f => f.online).length + '/' + friends.length + ' friends online';
      get('friends-empty').hidden = friends.length > 0;
      get('friends-empty').textContent = 'Add a friend by username to see them here.';
      get('friends').replaceChildren(...friends.map(friend => {
        const item = row(friend.username, friendStatus(friend));
        item.classList.toggle('online', !!friend.online);
        item.prepend(portrait(friend.avatar ?? 0,false,true));
        item.append(control('Profile', () => {
          const info = document.createElement('dialog');
          info.className = 'coop-profile';
          const heading = document.createElement('h2');
          heading.textContent = friend.username;
          const stats = document.createElement('p');
          const p = friend.profile;
          stats.textContent = p ? [
            'Favorite hero · ' + (heroes[p.hero]?.name ?? 'No runs yet'),
            'Best floor · ' + (p.floor || '—'), 'Victories · ' + p.wins,
            'Achievements · ' + p.badges.length, ...p.badges.map(name => '★ ' + name),
          ].join('\n') : 'Stats available after their next sign-in.';
          info.append(heading, control('Close', () => info.close()), stats);
          info.onclose = () => info.remove();
          page.append(info);
          info.showModal();
        }));
        const lobby = state.lobbies.find(l => l.host === friend.username);
        if (lobby) item.append(control('Join', () => void connect(lobby.code)));
        return item;
      }));
    };

    const invitePanel = get<HTMLDetailsElement>('invite-panel');
    const messages = get('messages');
    const chat = get<HTMLFormElement>('chat');
    const input = chat.querySelector('input')!;
    chat.onsubmit = event => {
      event.preventDefault();
      if (input.value.trim()) room?.send('chat', input.value.trim());
      input.value = '';
    };
    for (const reaction of ['♥ Nice!', '⚔ Ready', '★ GG', 'Wait!']) {
      get('reactions').append(control(reaction, () => room?.send('chat', reaction)));
    }
    const inviteNames = new Map<string,string>();
    const sent = new Map<string, number>();
    let members: string[] = [];
    let inviteSignature = '';
    async function refreshInvites() {
      if (!room || !invitePanel.open || invitePanel.hidden || socialPending) return;
      const current = room;
      socialPending = true;
      try {
        const { friends } = await loadSocial();
        if (!active || room !== current) return;
        const available = friends.filter(f => f.status === 'friend' && f.online && !members.includes(f.username));
        const signature = JSON.stringify(available.map(f => [f.user_id, f.avatar, f.activity, (sent.get(f.user_id) ?? 0) > Date.now()]));
        if (signature === inviteSignature) return;
        inviteSignature = signature;
        get('invite-empty').textContent = available.length ? '' : 'No other friends online.';
        get('invite-list').replaceChildren(...available.map(f => {
          const item = row(f.username, friendStatus(f));
          const button = control('Invite', async () => {
            if (room !== current) return;
            button.disabled = true;
            try {
              inviteNames.set(f.user_id, f.username);
              await lobbyInvite({ action: 'send', code: current.roomId, recipient: f.user_id });
              if (room !== current) return;
              sent.set(f.user_id, Date.now() + 120000);
              button.textContent = 'Sent';
            } catch {
              button.disabled = false;
              button.textContent = 'Retry';
              notice('Could not invite. Check their status and open seats.', true);
            }
          });
          if ((sent.get(f.user_id) ?? 0) > Date.now()) {
            button.disabled = true;
            button.textContent = 'Sent';
          }
          item.prepend(portrait(f.avatar ?? 0,false,true));
          item.append(button);
          return item;
        }));
      } catch {
        inviteSignature = '';
        get('invite-list').replaceChildren();
        get('invite-empty').textContent = 'Friends unavailable. Retrying…';
      } finally { socialPending = false; }
    }
    invitePanel.ontoggle = () => void refreshInvites();

    async function refreshSocial() {
      if (!social || !active || room || socialPending) return;
      socialPending = true;
      try {
        const data = await loadSocial();
        if (active && !room) renderSocial(data);
      } catch {
        if (!active || room) return;
        socialSignature = undefined;
        get('daily').replaceChildren();get('daily-empty').textContent='Scores unavailable. Retrying…';
        get('friends').replaceChildren();
        get('count').textContent = get('friends-tab').textContent = 'Friends';
        get('friends-empty').hidden = false;
        get('friends-empty').textContent = 'Friends unavailable. Retrying…';
        get('friend-lobbies').replaceChildren();
        get('requests').replaceChildren();
        get('lobbies-empty').hidden = get('requests-empty').hidden = false;
        get('lobbies-empty').textContent = 'Friend lobbies unavailable. Retrying…';
        get('requests-empty').textContent = 'Requests unavailable.';
      } finally {
        socialPending = false;
      }
    }

    async function changeRequest(sender: string, accept: boolean) {
      if (!social || socialBusy) return;
      socialBusy = true;
      try {
        const requests = social.from('coop_friend_requests');
        const action = accept ? requests.update({ accepted: true }) : requests.delete();
        const { error } = await action.eq('sender_id', sender).eq('accepted', false).select('sender_id').single();
        if (error) throw error;
        if (active) notice(accept ? 'Friend request accepted.' : 'Friend request declined.');
      } catch {
        if (active) notice('Could not update the request. Try again.', true);
      } finally {
        socialBusy = false;
        void refreshSocial();
      }
    }

    const addForm = get<HTMLFormElement>('add-form');
    addForm.onsubmit = async event => {
      event.preventDefault();
      if (!social || socialBusy) return;
      const input = get<HTMLInputElement>('friend-name');
      const submit = addForm.querySelector('button')!;
      socialBusy = submit.disabled = true;
      try {
        const { data, error } = await social.rpc('request_coop_friend', { handle: input.value.trim() });
        if (error) throw error;
        if (!active) return;
        if (data) {
          input.value = '';
          notice('Friend request sent.');
        } else notice('No request sent. Check the username or your pending requests.', true);
      } catch {
        if (active) notice('Could not send the request. Try again.', true);
      } finally {
        socialBusy = submit.disabled = false;
        void refreshSocial();
      }
    };

    const portrait = (index: number, full=false, account=false) => {
      const image = document.createElement('img');
      image.alt = '';
      const source = this.textures.get(account ? portraitKeys[index] ?? portraitKeys[0] : heroTexture(index) + (full?'':'-head')).getSourceImage() as HTMLCanvasElement;
      image.src = source.toDataURL();
      return image;
    };
    const picker = get<HTMLSelectElement>('weapon');
    const ranged = document.createElement('optgroup'), melee = document.createElement('optgroup');
    ranged.label = 'Ranged';
    melee.label = 'Melee';
    for (const id of weaponIds) (weapons[id].reach ? melee : ranged).append(new Option(weapons[id].name, id));
    picker.append(ranged, melee);
    const showWeapon = (weapon: WeaponId) => {
      picker.value = weapon;
      get('weapon-stats').textContent = weapons[weapon].desc + ' · ' + weaponStats(weapon);
      const source = this.textures.get(weaponKey({ weapon })).getSourceImage() as HTMLCanvasElement;
      get<HTMLImageElement>('weapon-art').src = source.toDataURL();
    };
    picker.onchange = () => {
      if (!room?.connection.isOpen || !isWeapon(picker.value)) return;
      showWeapon(picker.value);
      playSfx(this, picker.value === 'rifle' ? 'rifle' : 'weapon-' + picker.value, .21);
      if (!reducedEffects()) get('weapon-art').animate([
        {transform:weapons[picker.value].reach ? 'rotate(-38deg)' : 'translateX(-5px)'}, {transform:'none'}
      ], { duration:190, easing:'ease-out' });
      room.send('weapon', picker.value);
    };
    const heroButtons = heroes.map((character, index) => {
      const button = control(character.name, () => {
        if (!room?.connection.isOpen) return;
        hero = index;
        renderHero();
        playSfx(this,'hero-' + character.name,.24);
        if (!reducedEffects()) get('hero-detail').querySelector('img')?.animate([
          {transform:'scale(.9)'}, {transform:'scale(1.07)'}, {transform:'none'}
        ], 260);
        savePreference('hero', character.name);
        room.send('hero', hero);
      });
      button.prepend(portrait(index));
      return button;
    });
    get('heroes').append(...heroButtons);
    const renderHero = () => {
      heroButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === hero)));
      const line = heroLine(hero);
      get('hero-name').textContent = line.name;
      get('hero-description').textContent = line.desc;
      const bio=biography(hero);
      get('hero-stats').textContent = line.stats + ' • ' + bio.record;
      get('speciality').replaceChildren(...bio.gear.map(entry => {
        const p = document.createElement('p');
        const source = signatures[entry.id].evolution ?? line.name;
        const title = document.createElement('strong');
        title.textContent = entry.name + ' · ' + source;
        p.append(title, document.createElement('br'), entry.desc);
        return p;
      }));
      get('evolutions').textContent = evolutionPrompt + ' — ' + bio.paths.join(' or ');
      get('hero-detail').querySelector('img')?.remove();get('hero-detail').prepend(portrait(hero,true));
    };
    renderHero();

    const readyButton = get<HTMLButtonElement>('ready');
    const startButton = get<HTMLButtonElement>('start');
    readyButton.onclick = () => { if (room?.connection.isOpen) room.send('lobbyReady', !ready); };
    startButton.onclick = () => { if (room?.connection.isOpen && !startButton.disabled) room.send('start'); };
    get('copy').onclick = async () => {
      if (!room) return;
      try {
        await navigator.clipboard.writeText(room.roomId);
        if (active) notice('Lobby code copied.');
      } catch {
        if (active) notice('Could not copy. You can select and copy the code above.', true);
      }
    };

    function showHub(message = '') {
      detachRoom?.();
      detachRoom = undefined;
      room = undefined;
      get('title').textContent = 'Online Co-op';
      get('back').textContent = '‹ Main menu';
      get('rules').hidden = get('lobby').hidden = get('code').hidden = true;
      get('hub').hidden = false;
      notice(message, Boolean(message));
      void refreshSocial();
    }

    function renderLobby(snapshot: CoopState, joined: CoopRoom) {
      if (transferring || !active) return;
      if (snapshot.phase !== 'lobby') {
        transferring = true;
        thisScene.scene.start('CoopArenaScene', { room: joined, snapshot });
        return;
      }
      const players = Object.entries(snapshot.players).sort((a, b) => (a[1].slot ?? 0) - (b[1].slot ?? 0));
      const host = snapshot.host === joined.sessionId;
      ready = snapshot.players[joined.sessionId]?.lobbyStatus === 'ready';
      const allReady = players.every(([, player]) => player.lobbyStatus === 'ready');
      rules=snapshot.rules??standard;
      const daily=rules.mode==='daily';
      const custom=rules.mode==='custom';
      const seats=players.length<(daily?1:2);
      const blocked=!!snapshot.ruleBlock;
      readyButton.disabled = !joined.connection.isOpen || blocked;
      readyButton.textContent = ready ? 'Unready' : 'Ready up';
      startButton.hidden = !host;
      startButton.disabled = !joined.connection.isOpen || seats || !allReady || blocked;
      get('party-count').textContent = players.length + ' / 4';
      get('ready-hint').textContent = snapshot.ruleBlock || (seats ? 'Share the code or have a friend join.'
        : !allReady ? 'Everyone must ready up before entering.'
          : host ? 'The party is ready.' : 'Waiting for the host to enter the Bazaar.');
      const fingerprint = JSON.stringify([snapshot.host,rules,snapshot.ruleBlock,players.map(([id, p]) => [id, p.name, p.hero, p.weapon, p.lobbyStatus])]);
      if (fingerprint === rosterSignature) return;
      rosterSignature = fingerprint;
      get('change-mode').hidden=!host;
      get('mode').textContent=modeLabel(rules);
      get('rule-detail').textContent=daily?'Doug + rifle · '+rules.day+' UTC · Signed-in teams only for scores. Solo allowed.':
        custom?[rules.weapon?weapons[rules.weapon].name:'Any weapon',(rules.density??1)+'× density',rules.classic?'Original route':'Portals','No records or unlocks'].join(' · '):
        rules.rule?ruleDescriptions[rules.rule]:'All players must unlock this difficulty.';
      get('rule-warning').textContent=snapshot.ruleBlock??'';
      picker.disabled=!!rules.weapon;
      get('hero-label').textContent=daily?'Daily hero':'Choose your hero';
      get('heroes').hidden=daily;
      for(const option of picker.options){
        const id=option.value as WeaponId;
        option.disabled=!custom&&!unlocked.weapons.includes(id);
        option.textContent=weapons[id].name+(option.disabled?' · F'+weaponGate(id):'');
      }
      hero=snapshot.players[joined.sessionId]?.hero??0;
      heroButtons.forEach((button,index)=>{
        const locked=!custom&&!unlocked.heroes.includes(index);
        button.disabled=daily||locked;
        button.title=locked?'Reach floor '+heroGate(index):daily?'Daily Tower uses Doug':heroes[index].name;
        button.lastChild!.textContent=heroes[index].name+(locked?' · F'+heroGate(index):'');
      });
      renderHero();
      showWeapon(snapshot.players[joined.sessionId]?.weapon ?? 'rifle');
      members = players.map(([, p]) => p.name);
      invitePanel.hidden = !social || players.length >= 4;
      void refreshInvites();
      get('camp').replaceChildren(...players.map(([,p])=>portrait(p.hero,true)));
      get('roster').replaceChildren(...Array.from({ length: 4 }, (_, index) => {
        const entry = players[index];
        if (!entry) {
          const item = row('Open slot', '');
          item.className = 'coop-empty-seat';
          return item;
        }
        const [id, player] = entry;
        const item = row(player.name, [heroes[player.hero]?.name, weapons[player.weapon ?? 'rifle'].name, id === snapshot.host && 'Host', id === joined.sessionId && 'You'].filter(Boolean).join(' · '));
        item.prepend(portrait(player.hero));
        if (id === snapshot.host) {
          const crown = document.createElement('span');
          crown.className = 'coop-crown';
          crown.title = 'Party leader';
          item.append(crown);
        }
        const state = document.createElement('span');
        state.className = 'coop-seat-status';
        state.dataset.state = player.lobbyStatus;
        state.textContent = player.lobbyStatus === 'ready' ? 'Ready' : player.lobbyStatus === 'offline' ? 'Reconnecting' : 'Choosing';
        item.append(state);
        return item;
      }));
    }
    const thisScene = this;

    async function connect(code?: string,daily=false) {
      if (pending || room || !active) return;
      pending = true;
      notice(code ? 'Joining lobby…' : 'Creating lobby…');
      get<HTMLButtonElement>('create').disabled = true;
      try {
        const joined = data?.party ?? (code ? await joinLobby(code) : await createLobby());
        if (data) data.party = undefined;
        if (!active) {
          void joined.leave();
          return;
        }
        room = joined;
        rosterSignature = '';
        readyButton.disabled = startButton.disabled = true;
        startButton.hidden = true;
        get('roster').replaceChildren();
        get('party-count').textContent = '';
        get('ready-hint').textContent = 'Loading party…';
        sent.clear();
        inviteSignature = '';
        invitePanel.open = false;
        invitePanel.hidden = true;
        get('invite-list').replaceChildren();
        get('room-id').textContent = joined.roomId;
        get('title').textContent = 'Co-op Lobby';
        get('back').textContent = '‹ Leave lobby';
        get('hub').hidden = true;
        get('rules').hidden = get('lobby').hidden = get('code').hidden = false;
        page.scrollTop=0;
        notice('');
        messages.replaceChildren();
        input.value = '';
        const offChat = joined.onMessage('chat', ({ name, text }: {name:string; text:string}) => {
          const line = document.createElement('div');
          line.textContent = name + ' › ' + text;
          messages.append(line);
          if (messages.childElementCount > 40) messages.firstElementChild?.remove();
          messages.scrollTop = messages.scrollHeight;
        });
        const offInvite = joined.onMessage('inviteStatus', ({ recipient, status }: {recipient:string; status:string}) => {
          sent.delete(recipient);
          const name = inviteNames.get(recipient);
          notice((name ?? 'Friend') + ' · Invite ' + status.toLowerCase());
          inviteSignature = '';
          void refreshInvites();
        });
        const unsubscribe = joined.onMessage('snapshot', (snapshot: CoopState) => renderLobby(snapshot, joined));
        const dropped = () => {
          readyButton.disabled = startButton.disabled = true;
          notice('Reconnecting…');
        };
        const reconnected = () => {
          notice('');
          joined.send('snapshot');
        };
        const closed = () => showHub('Connection lost. Join or create another lobby.');
        joined.onDrop(dropped);
        joined.onReconnect(reconnected);
        joined.onLeave(closed);
        detachRoom = () => {
          offChat();
          offInvite();
          unsubscribe();
          joined.onDrop.remove(dropped);
          joined.onReconnect.remove(reconnected);
          joined.onLeave.remove(closed);
        };
        if(daily)joined.send('rules',{mode:'daily',tier:1});
        else if(unlocked.heroes.includes(hero))joined.send('hero', hero);
        joined.send('snapshot');
      } catch (error) {
        const message = error instanceof Error && error.message !== '[object Object]' ? error.message : '';
        if (active) notice(message || 'Could not connect to co-op.', true);
        void refreshSocial();
      } finally {
        pending = false;
        get<HTMLButtonElement>('create').disabled = false;
      }
    }

    get('create').onclick = () => void connect();
    get<HTMLFormElement>('join-form').onsubmit = event => {
      event.preventDefault();
      const code = get<HTMLInputElement>('join-code').value.trim();
      if (code) void connect(code);
    };
    const back = () => {
      if (!room) return this.scene.start('MenuScene');
      const leaving = room;
      showHub();
      void leaving.leave();
    };
    get('back').onclick = back;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !page.querySelector('dialog[open]')) back(); };
    page.addEventListener('keydown', escape);
    get('back').focus({ preventScroll: true });
    if (!social) {
      get('friends-empty').textContent = 'Sign in to see friends.';
      get('daily-empty').textContent='Sign in to compare scores with friends. Guest runs stay unranked.';
      get('lobbies-empty').textContent = 'Sign in to see friend lobbies.';
      get('requests-empty').textContent = 'Sign in to see friend requests.';
      for (const input of addForm.querySelectorAll('button,input')) input.setAttribute('disabled', '');
    }
    if (data?.party || data?.inviteCode) void connect(data.inviteCode);
    else void refreshSocial();
    const refresh = window.setInterval(() => {
      if (!document.hidden) void (room ? refreshInvites() : refreshSocial());
    }, 6000);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      active = false;
      window.clearInterval(refresh);
      detachRoom?.();
      if (!transferring) void room?.leave();
      page.remove();
    });
  }
}
