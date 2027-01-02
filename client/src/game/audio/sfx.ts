import { preference, savePreference } from '../preferences';
import Phaser from 'phaser';
import { effects } from './effects';
import { arrangement, musicPhase, sampleRate } from './score';

const lastPlayed = new Map<string, number>();
let musicKey = '';
let musicOn = preference('music') !== 'off';
const saved = preference('sfx');
const levels = { music: 100, combat: 100, interface: 100, ambience: 70 };
type Channel = keyof typeof levels;
let sfxOn = saved !== 'off';
// The account's existing sound preference also accepts the original on/off string.
try {
  const mix = JSON.parse(saved ?? 'null');
  if (mix) {
    sfxOn = mix.on !== false;
    for (const key of Object.keys(levels) as Channel[]) {
      if (Number.isFinite(mix[key])) levels[key] = Math.min(100, Math.max(0, Math.round(mix[key])));
    }
  }
} catch { /* Legacy on/off toggle. */ }
function saveMix() {
  savePreference('sfx', JSON.stringify({ ...levels, on: sfxOn }));
}
const interfaceKeys = new Set(['hover','click','confirm','deny','buy','undo','equip','lock','unlock','reward','reroll','legendBuy','epicBuy','level']);
let paused = false;
let updateMusic = () => {};
export function softenMusic(soft: boolean) {
  paused = soft;
  updateMusic();
}

export function volumePanel(scene: Phaser.Scene, menu: HTMLElement) {
  const panel = document.createElement('dialog');
  panel.id = 'audio-mix';
  panel.setAttribute('aria-label','Volume');
  panel.innerHTML = '<h2>Volume</h2>';
  // WebKit touch sliders can send input without a final change event.
  let pending: number | undefined;
  const flush = () => {
    if (pending === undefined) return;
    window.clearTimeout(pending);
    pending = undefined;
    saveMix();
  };
  panel.onclose = flush;
  for (const key of Object.keys(levels) as Channel[]) {
    const row = document.createElement('label');
    row.innerHTML = key + '<input type="range" min="0" max="100"><output></output>';
    const input = row.querySelector('input')!, out = row.querySelector('output')!;
    input.value = String(levels[key]);
    out.value = input.value + '%';
    input.oninput = () => {
      levels[key] = input.valueAsNumber;
      out.value = input.value + '%';
      if (key === 'music') updateMusic();
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        flush();
        if (key !== 'music') playSfx(scene, key === 'combat' ? 'rifle' : key === 'interface' ? 'click' : 'habitat-3', .26);
      }, 180);
    };
    panel.append(row);
  }
  const done = document.createElement('button');
  done.textContent = 'Done';
  done.className = 'primary';
  done.onclick = () => panel.close();
  panel.append(done);
  menu.append(panel);
  menu.querySelector<HTMLButtonElement>('#volume')!.onclick = () => panel.showModal();
}

export function isMusicOn(): boolean {
  return musicOn;
}

export function isSfxOn(): boolean {
  return sfxOn;
}

export function setMusicOn(scene: Phaser.Scene, on: boolean): void {
  musicOn = on;
  savePreference('music', on ? 'on' : 'off');
  if (!musicKey) {
    return;
  }
  if (on) {
    playMusic(scene, musicKey);
    return;
  }
  fadeOut();
}

export function setSfxOn(on: boolean): void {
  sfxOn = on;
  saveMix();
}

export function loadChipAudio(scene: Phaser.Scene, done: () => void): void {
  const sound = scene.sound as Phaser.Sound.WebAudioSoundManager;
  if (sound.context) {
    for (const [key, samples] of Object.entries(effects(sampleRate))) {
      scene.cache.audio.add(key, buffer(sound.context, samples));
    }
  }
  done();
}

function buffer(context: AudioContext, samples: Float32Array) {
  const clip = context.createBuffer(1, samples.length, sampleRate);
  clip.getChannelData(0).set(samples);
  return clip;
}

export function playSfx(scene: Phaser.Scene, key: string, volume = 0.34, rate = 1, pan = 0): void {
  if (!sfxOn || !scene.cache.audio.exists(key)) {
    return;
  }
  const lane = key.startsWith('habitat-') ? 'ambience' : interfaceKeys.has(key) || key.startsWith('hero-') ? 'interface' : 'combat';
  volume *= levels[lane] / 100;
  if (volume <= 0) return;
  const now = performance.now();
  if (now - (lastPlayed.get(key) ?? -Infinity) < (key === 'hover' ? 95 : 35)) {
    return;
  }
  lastPlayed.set(key, now);
  scene.sound.play(key, { volume, rate, pan: Math.max(-.82, Math.min(.82, pan)) });
}

let fadeOut = () => {};
let active = '';
let phase = 0;

export function setBossMusicHealth(fraction:number) {
  phase = musicPhase(fraction);
}

const positions = new Map<string, number>();

export function playMusic(scene: Phaser.Scene, key: string): void {
  if (key!==musicKey) phase=0;
  musicKey = key;
  const sound = scene.sound as Phaser.Sound.WebAudioSoundManager;
  const ctx = sound.context;
  if (!ctx || !musicOn || active === key) return;
  const score = arrangement(key);
  if (!score) return;
  const { render, barLength } = score;
  fadeOut();
  active = key;
  const bus = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const mix = ctx.createGain();
  bus.connect(filter).connect(mix).connect(sound.masterMuteNode);
  filter.type = 'lowpass';
  filter.Q.value = -.5;
  filter.frequency.value = ctx.sampleRate / 2;
  updateMusic = () => {
    filter.frequency.setTargetAtTime(paused ? 1100 : ctx.sampleRate / 2, ctx.currentTime, .055);
    mix.gain.setTargetAtTime(levels.music / 100 * (paused ? .52 : 1), ctx.currentTime, .045);
  };
  mix.gain.value = levels.music / 100;
  updateMusic();
  const warden = key === 'music-warden-boss';
  bus.gain.setValueAtTime(warden ? .28 : 0, ctx.currentTime);
  if (!warden) bus.gain.linearRampToValueAtTime(.29, ctx.currentTime + (key.endsWith('-boss') ? .066 : .32));
  const playing = new Set<AudioBufferSourceNode>();
  let bar = positions.get(key) ?? 0;
  let next = ctx.currentTime+.04;
  let ending = false;

  // The Phaser audio clock also suspends for tab blur and autoplay locks.
  // Queue a bar ahead, with overlapping releases. Memory stays bounded on
  // mobile regardless of how many regions the player has visited.
  function queue() {
    const src = ctx.createBufferSource();
    src.buffer = buffer(ctx, render(bar++,phase));
    src.loop = warden;
    src.connect(bus);
    playing.add(src);
    src.onended = () => {
      playing.delete(src);
      src.disconnect();
      if (!ending) queue();
      else if (!playing.size) { bus.disconnect(); filter.disconnect(); mix.disconnect(); }
    };
    next = Math.max(next, ctx.currentTime);
    src.start(next);
    next += barLength / sampleRate;
  }
  queue();
  if (!warden) queue();
  fadeOut = () => {
    if (ending) return;
    ending = true;
    active = '';
    if (!key.endsWith('-boss') && key!=='music-summit') positions.set(key, (bar-1)%score.bars);
    const now = ctx.currentTime;
    const end = now + (musicOn ? .26 : .035);
    const gain = bus.gain.value;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(gain, now);
    bus.gain.linearRampToValueAtTime(0,end);
    for (const src of playing) src.stop(end);
    updateMusic = () => {};
    fadeOut = () => {};
  };
}

export function stopMusic(_scene: Phaser.Scene): void {
  fadeOut();
  musicKey = '';
}

export function bindButtonSounds(scene: Phaser.Scene, root: HTMLElement): void {
  root.addEventListener('pointerover', event => {
    const button = (event.target as Element).closest('button');
    if (!button || button.disabled || event.pointerType === 'touch' ||
        button.contains(event.relatedTarget as Node | null)) return;
    playSfx(scene, 'hover', 0.22);
  });
  root.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (!button || button.disabled || button.id === 'effects' || button.closest('#coop-heroes')) return;
    playSfx(scene, button.classList.contains('primary') ? 'confirm' : 'click');
  }, true);
}
