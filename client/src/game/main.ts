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

  function refresh() {
    if (document.hidden || (viewport && viewport.scale !== 1)) return;
    container.style.width = `${viewport?.width || window.innerWidth}px`;
    container.style.height = `${viewport?.height || window.innerHeight}px`;
    game.scale.getParentBounds();
    game.scale.refresh();
  }

  function schedule() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = requestAnimationFrame(refresh);
    timer = window.setTimeout(refresh, 400);
  }

  game.scale.on(Phaser.Scale.Events.RESIZE, alignMenu);
  for (const event of ['resize', 'orientationchange', 'pageshow']) {
    window.addEventListener(event, schedule, options);
  }
  viewport?.addEventListener('resize', schedule, options);
  document.addEventListener('visibilitychange', schedule, options);
  schedule();
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    listeners.abort();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    game.scale.off(Phaser.Scale.Events.RESIZE, alignMenu);
  });
}
