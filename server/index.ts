import { installSocial } from './social.js';
import express, { type ErrorRequestHandler } from 'express';
import { resolve } from 'node:path';
import { Server, WebSocketTransport } from 'colyseus';
import { CoopRoom } from './coopRoom.js';
import { playerAuthConfig } from './playerAccess.js';
import { frameworkError, installBrowserReports, log, logError, logShutdown, observeMatchmaking, startMetrics } from './observability.js';

const httpError: ErrorRequestHandler = (error, _req, res, _next) => {
  logError(error, { operation: 'http' });
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.sendStatus(500);
};
const transport = new WebSocketTransport({ pingMaxRetries: 10 });
const stopMetrics = startMetrics();

const game = new Server({
  transport,
  greet: false,
  // Framework messages can include matchmaking identifiers. Count them without forwarding their arguments.
  logger: { debug() {}, trace() {}, info() {}, warn: frameworkError, error: frameworkError },
  express: (app) => {
    installBrowserReports(app);
    app.get('/api/player-auth', (_req, res) => res.set('Cache-Control', 'no-store').json(playerAuthConfig));
    app.get('/healthz', (_req, res) => res.sendStatus(200));
    installSocial(app);
    app.use(express.static(resolve('client/dist')));
    app.use(httpError);
  },
});
game.define('coop', CoopRoom);
const port = Number(process.env.PORT ?? 8080);
game.onBeforeShutdown(logShutdown);
game.onShutdown(stopMetrics);
try {
  await game.listen(port, '0.0.0.0');
  observeMatchmaking(transport.server!);
  log('server_started', { port });
} catch (error) {
  stopMetrics();
  logError(error, { operation: 'listen' });
  process.exitCode = 1;
}
