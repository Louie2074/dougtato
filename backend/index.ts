import express, { type ErrorRequestHandler } from 'express';
import { resolve } from 'node:path';
import { Server, WebSocketTransport } from 'colyseus';
import { CoopRoom } from './coopRoom.js';
import type { CoopSocial, Friend } from '../frontend/src/game/coopFriends.js';
import { playerAuthConfig, playerDatabase } from './playerAccess.js';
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
    app.get('/api/coop/friends', async (req, res) => {
      res.set('Cache-Control', 'no-store');
      const token = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1];
      if (!token || !playerAuthConfig) return res.sendStatus(401);
      const { data, error } = await playerDatabase(token).rpc('list_coop_friends');
      if (error) return res.sendStatus(error.code === 'PGRST301' || error.code === 'PGRST303' ? 401 : 503);
      const friends = data as Friend[];
      const accepted = new Set(friends.filter(friend => friend.status === 'friend').map(friend => friend.user_id));
      const result: CoopSocial = { friends, lobbies: CoopRoom.friendLobbies(accepted) };
      return res.json(result);
    });
    app.use(express.static(resolve('frontend/dist')));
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
