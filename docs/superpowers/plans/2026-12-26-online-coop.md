# Online Co-op Implementation Plan

> **Implementation status:** The first co-op slice is deployed at `fly-io-setup.fly.dev` in PR #32. Source now lives in `frontend/` and `backend/`. It uses Colyseus 0.17 with a same-origin HTTPS/WebSocket server. Verification passed for four clients, fifth-seat rejection, shared floor clear, health, and the existing Single Player bazaar flow. Not yet implemented from the original design: 15-second reconnect seat reservation, next-floor respawn (the prototype ends after floor one), a dedicated result return button cleanup, and formal automated tests. The branch and deployed behavior are the source of truth for the current slice.

> **For agentic workers:** Use superpowers:executing-plans for the Luna implementation handoff. Follow AGENTS.md and CONTRIBUTING.md. The checkboxes are ordered by dependency.

**Goal.** Let two to four players join by lobby code and clear one shared combat floor on Fly. Keep the current single player run playable.

**Architecture.** One Node process hosts Colyseus and serves Vite's production build. The Phaser client captures input and renders co-op state. The server owns each room and its combat simulation. Single player continues to use the existing local scenes and simulation.

**Stack.** TypeScript, Phaser 4, Vite, Node.js, Colyseus 0.17 and its matching browser SDK and schema packages, and Express static middleware through the same HTTP server. Resolve and lock a compatible package set during implementation. Use a supported Node LTS that meets the installed Vite and Colyseus engine requirements.

## Gameplay contract

- Main menu offers **Single Player** and **Online Co-op**. Single player follows the existing bazaar and tower path without a server connection.
- Online Co-op offers **Create Lobby** and **Join Lobby**. Display a copyable code, player slots, and the current host. The host starts once at least two connected players are present. Four seats maximum, enforced by the server.
- Start directly on floor 1 with the existing starter pistol and standard controls. All players share the arena, enemies, bullets, and outcome. Each player has their own health. Use one arena theme and one finite wave. Generate the wave once on the server, with a simple player count multiplier and the existing floor 1 enemy definitions.
- A downed player stays visible and can watch, with movement, firing, targeting, and collision damage disabled. If any teammate remains alive and the last enemy dies, everyone sees **Floor Cleared**. If all players are down, everyone sees **Run Ended**. Resolve a same-tick wipe before checking for a clear.
- Downed players return at full starter HP when a later floor begins. The first release ends after floor 1, so the reset is verified at the floor initialization boundary. It has no floor 2 transition in the UI.
- Co-op has no bazaar, shops, inventory, upgrades, or global pause in this slice. Players can leave from the lobby, arena, or result screen. Codes and runs live in memory.

## Library choice

| Option | What it handles | What Dougtato needs to write |
| --- | --- | --- |
| **Colyseus** | Matchmaking by room ID, seat limits, locking, room clock, reconnects, and schema-based state patches | Lobby UI, combat rules, input validation, and Phaser rendering |
| Socket.IO | Message delivery, broadcast groups, acknowledgments, and reconnects | Lobby admission, room lifecycle, combat rules, state snapshots and sync, and Phaser rendering |

Use the built-in Colyseus room ID as the invite code. The current default is nine characters. Trim pasted whitespace and preserve case. This avoids a custom code registry. The room code grants a new seat while the lobby is open. Keep the SDK's reconnect token private to its browser session. Use slot labels such as **Player 1** so the prototype requires no accounts or names.

[Colyseus rooms](https://0-17.docs.colyseus.io/room) · [Colyseus state sync](https://0-17.docs.colyseus.io/state) · [Colyseus reconnection](https://0-17.docs.colyseus.io/room/reconnection) · [Socket.IO features](https://socket.io/docs/v4/how-it-works)

## 1. Room server and lobby

**Files.** `backend/index.ts` and `backend/coopRoom.ts`. `frontend/src/game/scenes/CoopLobbyScene.ts`, `frontend/src/game/coop.ts`, `frontend/src/game/scenes/MenuScene.ts`, and `frontend/src/game/main.ts`.

- [ ] Register a `coop` room. Browser functions `createLobby()` and `joinLobby(code)` return the connected SDK room from `create('coop')` or `joinById(code.trim())`. Use local server configuration for Vite development and the page origin in production. Include the Colyseus matchmaking HTTP endpoints and WebSocket transport on the same server.
- [ ] Set `maxClients = 4`. Synchronize phase (`lobby | playing | cleared | defeated`), host ID, and player entries keyed by server-assigned session ID. Each entry includes its slot and connection status. Limit lobby joins to the lobby phase with room locking at start and a server phase check at admission to cover in-flight reservations. Reserve reconnect seats during a short grace period.
- [ ] Bind the `start` message to host authorization and a minimum of two connected players. A second start is ignored. In the lobby, transfer host to the lowest occupied connected slot on departure or drop, and dispose empty rooms after any reconnect grace expires.
- [ ] Build the menu and lobby UI, with a focusable paste input, Copy Code, roster, Start, Back, and visible errors for invalid, unavailable, or full rooms. Disable duplicate submissions while connecting. If a pending connection completes after leaving the screen, close it. Avoid stale handlers on scene teardown.
- [ ] Verify with separate clients that seats 1–4 can join by code, seat 5 is rejected (including concurrent join attempts), a guest and a lone host cannot start, an invalid code returns to a usable form, and a late entrant is rejected even if they reserved a seat just before start.

## 2. Run one authoritative combat floor

**Files.** `backend/coopRoom.ts` and `frontend/src/game/scenes/CoopArenaScene.ts`. The prototype currently keeps combat stepping in the room class and renders server snapshots in Phaser. It uses a starter pistol and a finite floor-one wave. Future expansion can extract the simulation and add tower progression.

- [ ] Define the input message as `{ moveX: number; moveY: number; aim: number; fire: boolean }`. Send current input at up to 20 Hz from the arena. Validate shape, finite coordinates and angle, ranges, sender state, and per-client rate on the server. Normalize diagonal speed, expire stale input after 250 ms, and clear input immediately on drop or scene blur where possible. Derive identities from the sending connection.
- [ ] Implement `startFloor(state, floorNumber)` and `stepCombat(state, dtMs)` in the headless combat module. Initialize positions, starter HP and cooldowns, clear old bullets, and generate the wave. Reuse data-only enemy/map definitions and starter values. Use a fixed step around 30 Hz and state patches around 20 Hz as initial settings. Move enemies toward the nearest living player, clamp players to the arena, advance bullets, resolve hits and contact damage, and trigger the terminal outcome once. Use bounded circle collision and test for tunneling at starter bullet speed before reaching for a physics library. Keep Phaser and browser globals out of the server.
- [ ] Add position, aim, HP, max HP, and downed state to players. Synchronize enemies and bullets by stable entity IDs and publish the selected arena theme. Start and stop the simulation with the room phase. In Phaser, render those collections, interpolate positions, render teammate health and the shared result, and use existing textures and effects. Leave damage and collisions to the server. Keep entity views and subscriptions cleaned up on transition or leave.
- [ ] On unexpected drop, clear input and hold the seat for 15 seconds with Colyseus reconnection. Keep the character in the simulation during the grace period, including damage while disconnected. After expiry or explicit leave, remove the player and continue for teammates. A run never pauses on host loss. If no connected or reserved players remain, dispose it. A closed room sends remaining clients back to the menu with a clear explanation.
- [ ] Verify two and four clients see the same enemy deaths, HP, and outcome. Cover a survivor clearing the floor while a teammate watches, a team wipe, and direct initialization of a new floor restoring downed players. Verify malformed input and a disconnected client cannot move a character. Verify a reconnect restores the same slot, HP, and phase while a host drop lets teammates keep playing.

## 3. Build and deploy to Fly

**Files.** `Dockerfile`, `.dockerignore`, `fly.toml`, `package.json`, and `README.md`.

- [ ] Build `dist/` with Vite and compile the server TypeScript for Node. Package compiled server code, production dependencies, and `dist/` in the runtime image. Serve only the built client assets and expose a simple `GET /healthz` that returns 200. Include a Docker ignore file for repository metadata, worktrees, local dependencies, and env files.
- [ ] Use the existing `fly-io-setup` app and `iad` region. Bind `0.0.0.0:8080`, enable HTTPS, and point the HTTP health check at `/healthz`. Use a single Machine because room state is in process. The initial launch created two Machines, so check the live count and scale to one as part of the deploy. Keep that Machine running for the prototype to preserve reconnect windows during quiet periods. This incurs ongoing Machine usage.
- [ ] Run `npm run build` and use the production entry point locally before deploying. Confirm that opening the menu loads built assets and works with multiplayer unavailable in the local development workflow. Verify the existing single player start path.
- [ ] Use `fly deploy` and `fly status`. On the HTTPS URL, run a four-client lobby-to-clear smoke check with separate browser sessions. Verify that the fifth join is rejected, and open a separate single player run. Record the app URL and smoke-check result in the PR. Follow the repo's worktree, Conventional Commit, squash merge, and cleanup workflow.

[Fly WebSockets](https://www.fly.io/learn/websockets-workers-cron/) · [Fly app configuration](https://docs.fly.io/reference/configuration) · [Fly autostop and autostart](https://docs.fly.io/launch/autostop-autostart)

**Limits.** A deploy or server restart ends active rooms. The first build uses interpolation for remote movement. Add local prediction only if the first playtest shows input lag is a problem.
