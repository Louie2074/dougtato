import { reportClient } from './game/clientDiagnostics';

window.addEventListener('error', () => reportClient({ stage: 'boot', reason: 'runtime' }), { once: true });

function boot(): void {
  void import('./game/main').then(({ startGame }) => startGame('game-container')).catch(error => {
    reportClient({ stage: 'boot', reason: 'initialization' });
    console.error(error);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
