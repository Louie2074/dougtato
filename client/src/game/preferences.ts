import { readStored, writeStored } from './playerStorage';
export type ControlMode = 'auto' | 'desktop' | 'touch';

export function preference(key: string) {
  try { return readStored('dougtato.' + key); } catch { return null; }
}

export function savePreference(key: string, value: string) {
  try { writeStored('dougtato.' + key, value); } catch { /* Session only. */ }
}

const saved = preference('controls');
export let controlMode: ControlMode = saved === 'desktop' || saved === 'touch' ? saved : 'auto';

export function touchControls() {
  if (controlMode !== 'auto') return controlMode === 'touch';
  // iPadOS can report the desktop Safari user agent. A touch digitizer alone
  // does not make a Windows, Linux or ChromeOS laptop a mobile device.
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  return mobile && touch && !matchMedia('(pointer: fine)').matches;
}

export function setControlMode(mode: ControlMode) {
  controlMode = mode;
  savePreference('controls', mode);
}
export const reducedEffects = () => quality===0 || preference('reducedEffects') === 'on';

// Rendering cost is a device preference, independent of the player's cloud save.
export const qualities = ['Low','Medium','High'] as const;
export let quality = 2;
try {
 const value=localStorage.getItem('dougtato.graphics');
 quality=value===null?(touchControls()?1:2):Math.max(0,Math.min(2,parseInt(value)||0));
} catch {}
export function setQuality(n:number) {
 quality=n;
 try { localStorage.setItem('dougtato.graphics',String(n)); } catch {}
}
