import express from 'express';
import { resolve } from 'node:path';
import { Server, WebSocketTransport } from 'colyseus';
import { CoopRoom } from './coopRoom.js';

const game = new Server({
  transport: new WebSocketTransport({ pingMaxRetries: 10 }),
  express: (app) => {
    app.get('/healthz', (_req, res) => res.sendStatus(200));
    app.use(express.static(resolve('frontend/dist')));
  },
});
game.define('coop', CoopRoom);
const port = Number(process.env.PORT ?? 8080);
await game.listen(port, '0.0.0.0');
console.log(`Dougtato listening on ${port}`);
