import Phaser from 'phaser';
import { buildChipAudio } from './chip';

const lastPlayed = new Map<string, number>();
let musicKey = '';

export function loadChipAudio(scene: Phaser.Scene, done: () => void): void {
  const sound = scene.sound as Phaser.Sound.WebAudioSoundManager;
  if (typeof sound.decodeAudio !== 'function') {
    done();
    return;
  }
  scene.sound.once(Phaser.Sound.Events.DECODED_ALL, done);
  sound.decodeAudio(buildChipAudio());
}

export function playSfx(scene: Phaser.Scene, key: string, volume = 0.34): void {
  if (!scene.cache.audio.exists(key)) {
    return;
  }
  const now = scene.time.now;
  if (now - (lastPlayed.get(key) ?? 0) < 35) {
    return;
  }
  lastPlayed.set(key, now);
  scene.sound.play(key, { volume });
}

export function playMusic(scene: Phaser.Scene, key: string): void {
  if (!scene.cache.audio.exists(key)) {
    return;
  }
  const start = () => {
    if (musicKey === key && scene.sound.get(key)?.isPlaying) {
      return;
    }
    if (musicKey) {
      scene.sound.stopByKey(musicKey);
    }
    musicKey = key;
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
