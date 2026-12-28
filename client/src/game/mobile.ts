import Phaser from 'phaser';
import { touchControls } from './preferences';
import { mobileSettingsKey, readStored, writeStored } from './playerStorage';

const options = {
  size: ['Joystick size', '100%', '120%', '80%'],
  opacity: ['Control opacity', '100%', '75%', '50%', '30%'],
  position: ['Ability buttons', 'Bottom right', 'Bottom left', 'Upper right', 'Upper left'],
  awake: ['Keep awake in runs', 'On', 'Off'],
  vibration: ['Haptics', 'On', 'Off'],
};
type Setting = keyof typeof options;
const keys = Object.keys(options) as Setting[];
const values = { size: 0, opacity: 0, position: 0, awake: 0, vibration: 0 };
try {
  const saved = JSON.parse(readStored(mobileSettingsKey) || '{}');
  for (const key of keys) {
    const n = saved[key];
    if (Number.isInteger(n) && n >= 0 && n < options[key].length - 1) values[key] = n;
  }
} catch { /* Keep defaults if local storage is unavailable. */ }

export function touchLayout() {
  const left = values.position % 2 === 1;
  return {
    scale: parseInt(options.size[values.size + 1]) / 100,
    alpha: parseInt(options.opacity[values.opacity + 1]) / 100,
    x: left ? 88 : 346,
    y: values.position >= 2 ? 114 : 232,
  };
}

export function haptic(event: 'damage' | 'purchase' | 'boss') {
  if (values.vibration || !navigator.vibrate || !touchControls() || document.hidden) return;
  navigator.vibrate(event === 'boss' ? [28, 55, 40] : event === 'damage' ? 18 : 10);
}

export function mobileSettings(menu: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.id = 'mobile-settings';
  dialog.innerHTML = '<h2>Mobile settings</h2>';
  menu.append(dialog);
  const refresh: (() => void)[] = [];
  for (const key of keys) {
    if ((key === 'vibration' && !navigator.vibrate) || (key === 'awake' && !navigator.wakeLock)) continue;
    const button = document.createElement('button');
    const [title, ...labels] = options[key];
    button.innerHTML = title + '<span></span>';
    const update = () => { button.querySelector('span')!.textContent = labels[values[key]]; };
    refresh.push(update);
    button.onclick = () => {
      values[key] = (values[key] + 1) % labels.length;
      update();
      save();
      if (key === 'vibration') haptic('purchase');
    };
    dialog.append(button);
    update();
  }
  function save() {
    try { writeStored(mobileSettingsKey, JSON.stringify(values)); } catch { /* Session only. */ }
  }
  const reset = document.createElement('button');
  reset.textContent = 'Reset defaults';
  reset.onclick = () => {
    for (const key of keys) values[key] = 0;
    refresh.forEach(update => update());
    save();
  };
  const close = document.createElement('button');
  close.textContent = 'Done';
  close.className = 'primary';
  close.onclick = () => dialog.close();
  dialog.append(reset, close);
  menu.querySelector<HTMLButtonElement>('#customize')!.onclick = () => dialog.showModal();
}

export function keepAwake(scene: Phaser.Scene) {
  if (values.awake || !navigator.wakeLock || !touchControls()) return;
  let active = true;
  let lock: WakeLockSentinel | undefined;
  let pending = false;
  async function sync() {
    if (!active || document.hidden) {
      const old = lock;
      lock = undefined;
      await old?.release().catch(() => {});
    } else if (!pending && (!lock || lock.released)) {
      pending = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (!active || document.hidden) await sync();
      } catch { /* Low power mode or browser policy may deny the request. */ }
      finally { pending = false; }
    }
  }
  const pause = () => { active = false; void sync(); };
  const resume = () => { active = true; void sync(); };
  document.addEventListener('visibilitychange', sync);
  scene.events.on(Phaser.Scenes.Events.PAUSE, pause);
  scene.events.on(Phaser.Scenes.Events.RESUME, resume);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    document.removeEventListener('visibilitychange', sync);
    scene.events.off(Phaser.Scenes.Events.PAUSE, pause);
    scene.events.off(Phaser.Scenes.Events.RESUME, resume);
    pause();
  });
  void sync();
}
