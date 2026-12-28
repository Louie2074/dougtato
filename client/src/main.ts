import { preparePlayer } from './playerAuth';
import { reportClient } from './game/clientDiagnostics';

window.addEventListener('error', () => reportClient({ stage: 'boot', reason: 'runtime' }), { once: true });

function boot(): void {
  void preparePlayer().then(async ready => {
    if (ready) (await import('./game/main')).startGame('game-container');
    else document.getElementById("launch")?.remove();
  }).catch(error => {
    document.getElementById("launch")?.remove();
    reportClient({ stage: 'boot', reason: 'initialization' });
    console.error(error);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
