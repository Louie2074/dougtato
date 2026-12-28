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
  return mobile && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
}

export function setControlMode(mode: ControlMode) {
  controlMode = mode;
  savePreference('controls', mode);
}
export const reducedEffects = () => preference('reducedEffects') === 'on';
