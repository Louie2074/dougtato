import { resolution } from './display';
import { MenuScene } from './scenes/MenuScene';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { SelectScene } from './scenes/SelectScene';
import { EndScene } from './scenes/EndScene';
import { PauseScene } from './scenes/PauseScene';
import { TowerScene } from './scenes/TowerScene';
import { CoopLobbyScene } from './scenes/CoopLobbyScene';
import { CoopArenaScene, CoopResultScene } from './scenes/CoopArenaScene';

export function startGame(parent: string): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    width: 480 * resolution,
    height: 270 * resolution,
    parent,
    callbacks: { postBoot: syncViewport },
    backgroundColor: '#1a1a1a',
    pixelArt: true,
    input: { activePointers: 3 },
    scene: [BootScene, MenuScene, SelectScene, TowerScene, EndScene, PauseScene, CoopLobbyScene, CoopArenaScene, CoopResultScene],
    scale: {
      expandParent: false,
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });
}

// iOS can report intermediate dimensions during rotation and Home Screen resume.
function syncViewport(game: Phaser.Game) {
  const container = game.canvas.parentElement!;
  const viewport = window.visualViewport;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let frame = 0;
  let timer = 0;

  function alignMenu() {
    const bounds = game.canvas.getBoundingClientRect();
    document.body.style.setProperty("--canvas-margin", "0");
    for (const key of ['left', 'top', 'width', 'height'] as const) {
      document.body.style.setProperty(`--canvas-${key}`, `${bounds[key]}px`);
    }
  }

  // Layout owns the box. Safari can keep reporting the previous orientation's
  // visualViewport dimensions or a fractional scale long after a rotation.
  function refresh() {
    if (document.hidden || !container.clientWidth || !container.clientHeight) return;
    game.scale.getParentBounds();
    game.scale.refresh();
  }

  function schedule() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = requestAnimationFrame(refresh);
    timer = window.setTimeout(refresh, 400);
  }

  // A scroll/keyboard dismissal can move the canvas without any resize. Fix
  // Phaser's page-coordinate transform before it processes the very first tap.
  function beforeInput() {
    const scale = game.scale;
    if (scale.getParentBounds()) {
      scale.refresh();
    } else {
      scale.updateBounds();
      const { width, height } = scale.canvasBounds;
      if (width && height) scale.displayScale.set(scale.baseSize.width / width, scale.baseSize.height / height);
    }
  }

  const observer = new ResizeObserver(schedule);
  observer.observe(container);
  game.scale.on(Phaser.Scale.Events.RESIZE, alignMenu);
  for (const event of ['resize', 'orientationchange', 'pageshow', 'focus', 'scroll']) {
    window.addEventListener(event, schedule, options);
  }
  for (const event of ['touchstart', 'mousedown']) {
    game.canvas.addEventListener(event, beforeInput, { ...options, capture: true, passive: true });
  }
  viewport?.addEventListener('resize', schedule, options);
  viewport?.addEventListener('scroll', schedule, options);
  document.addEventListener('fullscreenchange', schedule, options);
  document.addEventListener('visibilitychange', schedule, options);
  schedule();
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    observer.disconnect();
    listeners.abort();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    game.scale.off(Phaser.Scale.Events.RESIZE, alignMenu);
  });
}
