import { preference, savePreference } from '../preferences';
import Phaser from 'phaser';
import { buildChipAudio } from './chip';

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
  scene.sound.stopByKey(musicKey);
}

export function setSfxOn(on: boolean): void {
  sfxOn = on;
  savePreference('sfx', on ? 'on' : 'off');
}

export function loadChipAudio(scene: Phaser.Scene, done: () => void): void {
  const sound = scene.sound as Phaser.Sound.WebAudioSoundManager;
  if (typeof sound.decodeAudio !== 'function') {
    done();
    return;
  }
  scene.sound.once(Phaser.Sound.Events.DECODED_ALL, done);
  sound.decodeAudio(buildChipAudio());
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

export function playMusic(scene: Phaser.Scene, key: string): void {
  if (!scene.cache.audio.exists(key)) {
    return;
  }
  const start = () => {
    if (musicKey && musicKey !== key) {
      scene.sound.stopByKey(musicKey);
    }
    musicKey = key;
    if (!musicOn) {
      return;
    }
    if (scene.sound.get(key)?.isPlaying) {
      return;
    }
    const track = scene.sound.get(key) ?? scene.sound.add(key, { loop: true, volume: 0.28 });
    track.play({ loop: true, volume: 0.28 });
  };
  if (scene.sound.locked) {
    scene.sound.once(Phaser.Sound.Events.UNLOCKED, start);
    return;
  }
  start();
}

export function stopMusic(scene: Phaser.Scene): void {
  if (musicKey) {
    scene.sound.stopByKey(musicKey);
    musicKey = '';
  }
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
