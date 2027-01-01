import { preference, savePreference } from '../preferences';
import Phaser from 'phaser';
import { effects } from './effects';
import { arrangement, musicPhase, sampleRate } from './score';

const lastPlayed = new Map<string, number>();
let musicKey = '';
let musicOn = preference('music') !== 'off';
let sfxOn = preference('sfx') !== 'off';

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
  savePreference('sfx', on ? 'on' : 'off');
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

export function playSfx(scene: Phaser.Scene, key: string, volume = 0.34, rate = 1): void {
  if (!sfxOn || !scene.cache.audio.exists(key)) {
    return;
  }
  const now = performance.now();
  if (now - (lastPlayed.get(key) ?? -Infinity) < (key === 'hover' ? 95 : 35)) {
    return;
  }
  lastPlayed.set(key, now);
  scene.sound.play(key, { volume, rate });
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
  bus.connect(sound.masterMuteNode);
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
      else if (!playing.size) bus.disconnect();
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
    if (!button || button.disabled || button.id === 'effects') return;
    playSfx(scene, button.classList.contains('primary') ? 'confirm' : 'click');
  }, true);
}
