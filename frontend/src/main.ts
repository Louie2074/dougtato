import { startGame } from './game/main';

function boot(): void {
  startGame('game-container');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
