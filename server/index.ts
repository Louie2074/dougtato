import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import { resolve } from 'node:path';
import { Server, WebSocketTransport } from 'colyseus';
import { CoopRoom } from './coopRoom.js';
import type { Activity, CoopSocial, FriendProfile, Friend } from '../client/src/game/coopFriends.js';
import { invalidPlayerToken, playerAuthConfig, playerDatabase } from './playerAccess.js';
import { frameworkError, installBrowserReports, log, logError, logShutdown, observeMatchmaking, startMetrics } from './observability.js';

// Only accepted friends can read presence. Expire tabs that close or lose connectivity.
const presence = new Map<string, { profile?: FriendProfile; at: number; avatar: number; activity: Activity }>();
setInterval(() => {
  for (const [id, entry] of presence) if (Date.now() - entry.at > 86400000) presence.delete(id);
}, 3600000).unref();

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
    app.post('/api/coop/presence', express.json({ limit: '8kb' }), async (req, res) => {
      const token = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1];
      if (!token || !playerAuthConfig) return res.sendStatus(401);
      const avatar = Number(req.query.avatar);
      if (!Number.isInteger(avatar) || avatar < 0 || avatar > 16) return res.sendStatus(400);
      const { data, error } = await playerDatabase(token).from('player_profiles').select('user_id').maybeSingle();
      if (error || !data) return res.sendStatus(403);
      const value = req.query.activity ?? 'menu';
      let activity: Activity;
      if (value === 'menu' || value === 'results') activity = { mode: value };
      else if (typeof value === 'string' && /^\d{1,9}$/.test(value)) activity = { mode: 'solo', floor: Number(value) };
      else return res.sendStatus(400);
      let profile = presence.get(data.user_id)?.profile;
      const b = req.body;
      if (b && [b.hero,b.floor,b.wins].every(Number.isSafeInteger) && Array.isArray(b.badges) &&
          b.badges.length <= 150 && b.badges.every((v: unknown) => typeof v === 'string' && v.length <= 80)) {
        profile = { hero: b.hero, floor: b.floor, wins: b.wins, badges: b.badges };
      }
      presence.set(data.user_id, { at: Date.now(), avatar, activity, profile });
      return res.sendStatus(204);
    });
    const invites = new Map<string, { sender: string; recipient: string; code: string; expires: number }>();
    function prune() {
      for (const [id, invite] of invites) {
        if (!CoopRoom.canInvite(invite.code, invite.sender, invite.recipient)) invites.delete(id);
      }
    }
    const social: express.RequestHandler = async (req, res) => {
      res.set('Cache-Control', 'no-store');
      const token = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1];
      if (!token || !playerAuthConfig) return res.sendStatus(401);
      const db = playerDatabase(token);
      const [list, profile] = await Promise.all([
        db.rpc('list_coop_friends'),
        db.from('player_profiles').select('user_id').maybeSingle(),
      ]);
      if (list.error) return res.sendStatus(invalidPlayerToken(list.error.code) ? 401 : 503);
      if (!profile.data) return res.sendStatus(403);
      const me = profile.data.user_id;
      const friends = list.data as Friend[];
      const accepted = new Set(friends.filter(friend => friend.status === 'friend').map(friend => friend.user_id));
      prune();
      if (req.method === 'POST') {
        const { action, code, recipient, id } = req.body ?? {};
        if (action === 'send') {
          if (!accepted.has(recipient) || !CoopRoom.canInvite(code, me, recipient)) return res.sendStatus(403);
          if (Date.now() - (presence.get(recipient)?.at ?? 0) >= 75000) return res.sendStatus(409);
          if (![...invites.values()].some(i => i.code === code && i.recipient === recipient)) {
            const key = randomUUID();
            invites.set(key, { sender: me, recipient, code, expires: Date.now() + 120000 });
            setTimeout(() => {
              if (invites.delete(key)) CoopRoom.feedback(code, me, recipient, 'Expired');
            }, 120000).unref();
          }
          return res.json({});
        }
        const invite = invites.get(id);
        if (!invite || invite.expires <= Date.now() || invite.recipient !== me || !accepted.has(invite.sender)) return res.sendStatus(410);
        if (action !== 'accept' && action !== 'decline') return res.sendStatus(400);
        CoopRoom.feedback(invite.code, invite.sender, me, action === 'accept' ? 'Accepted' : 'Declined');
        invites.delete(id);
        return res.json(action === 'accept' ? { code: invite.code } : {});
      }
      for (const friend of friends) {
        if (!accepted.has(friend.user_id)) continue;
        const entry = presence.get(friend.user_id);
        friend.activity = CoopRoom.activity(friend.user_id) ??
          (entry && Date.now() - entry.at < 75000 ? entry.activity : undefined);
        friend.online = !!friend.activity;
        friend.avatar = entry?.avatar;
        friend.profile = entry?.profile;
      }
      const result: CoopSocial = { friends, lobbies: CoopRoom.friendLobbies(accepted) };
      result.invites = [];
      for (const [id, invite] of invites) {
        if (invite.expires <= Date.now() || invite.recipient !== me || !accepted.has(invite.sender)) continue;
        const sender = friends.find(f => f.user_id === invite.sender)!;
        result.invites.push({ id, name: sender.username });
      }
      return res.json(result);
    };
    app.get('/api/coop/friends', social);
    app.post('/api/coop/invites', express.json({ limit: '1kb' }), social);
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
