# Full Campaign Co-op Implementation Plan

> **For implementation:** Use superpowers:executing-plans. Follow AGENTS.md and CONTRIBUTING.md. Land changes in reviewable steps and keep the existing solo campaign as the gameplay reference.

**Goal.** Two to four players join by lobby code, start in the bazaar, and play the complete Dougtato campaign through the floor 60 boss using the same gameplay rules and presentation as single player.

**Architecture.** Extract shared rules from the existing game into TypeScript that runs in both the browser and Node. Single player runs those rules locally and keeps its current flow. For co-op, Fly runs one authoritative campaign per Colyseus room. Phaser sends player actions and renders the server's state using the existing game assets and UI. The lobby host starts and can end the run, while Fly resolves all gameplay.

**Stack.** TypeScript, Phaser 4, Vite, the existing Colyseus SDK and Node server, Vercel for the frontend, and the existing Fly app for the co-op server. Keep the current room codes and deployment layout.

**Implementation status.** Solo and co-op use `frontend/src/game/combat.ts` for combat and `frontend/src/game/ui/combatView.ts` for presentation. The solo tower runs locally, while `backend/coopRoom.ts` steps the same engine on Fly and sends the authoritative state and effects to browsers. Both modes use the same HUD and shop rules. The shared collision model replaces solo's former Arcade Physics callbacks. The automated campaign test uses boosted gear to accelerate the online run through all floors, and combat tests cover projectile collision, effects, and Phoenix Feather revival.

**Latency and releases.** The co-op browser predicts local movement with the shared fixed-step movement rules and points its gun at the local cursor. The room consumes numbered movement inputs at its own tick rate and returns the last applied sequence in each snapshot. The browser replays only inputs still awaiting acknowledgement and interpolates remote visuals. Combat outcomes and progression stay on Fly. GitHub Actions verifies PRs and deploys Fly after successful checks on `main`. See [Deployment](../../../README.md#deployment) for release verification and token rotation.

## Gameplay contract

- Preserve hero selection, movement, aiming, firing, abilities, hit timing, enemy behavior, boss phases, pickups, gear effects, shops, rewards, stairs, defeat, and victory. Both modes use the same floor schedule and balance data. Any later co-op balancing should be a separate change.
- Each player picks their own hero and has their own health, gold, inventory, offers, and cooldowns. Fly validates purchases, sales, rerolls, locks, and equipment changes against that player's state. Award earned gold to each teammate still in the run, including downed teammates. Keep single player reward amounts as the baseline.
- Everyone shares the arena, enemies, damage outcomes, floor number, and transitions. After a floor clears, any living player can take the stairs to advance the team. When shopping or claiming a reward, each connected player marks themselves ready. The server advances once all connected players are ready. Reconnecting players resync with the current phase.
- A downed player spectates and cannot act. Apply existing effects such as Phoenix Feather before marking a player down. If any teammate clears combat, downed players return at their current maximum HP on the next combat floor and can participate in intervening shops or rewards. Resolve an all-player wipe before declaring a simultaneous clear.
- The host needs at least one other connected player to start. An explicit host exit ends the run for everyone with **Host left the game**. A network drop gives the host 30 seconds to reconnect. During that window, remaining players can play and Fly continues to run the room. If the window expires, end the run with **Host disconnected**. Apply the same host rules in the lobby, bazaar, shops, combat, and rewards. The host role stays with the original host.
- A guest may leave without ending the run. Reserve their own seat for 30 seconds on an unexpected drop. After expiry, remove the guest from the run and readiness checks. Rejoining within the window restores the same player and their current state. The room code admits new members only before the run starts and the reconnect token stays private to the player.
- Finish on the actual boss victory or team defeat screen. Co-op results include floor and run stats without writing to single player personal bests. Keep online play running while an individual player opens settings.

## 1. Share campaign and combat rules

**Files.** Start with `frontend/src/game/scenes/TowerScene.ts`, `BazaarScene.ts`, `frontend/src/game/run.ts`, `frontend/src/game/data/`, and `frontend/src/game/ui/shop.ts`. Put extracted rules and types in a root `shared/` directory and include it in the Fly Docker build. Read the repo's Phaser 4 skills before editing scenes.

- [ ] Move the data and rules as the existing calls are converted. Replace the implicit run singleton inside shared rules with explicit player or run state. Keep a browser adapter for the existing solo screens and give each server room independent state.
- [ ] Define a campaign state with a shared floor, phase, clock, arena, and entity IDs, plus individual player state. Pass elapsed time, actions, and random inputs into the shared rules. Keep browser, DOM, and Phaser rendering APIs at the client boundary. Keep hit shapes, timing, and movement behavior aligned with the current Arcade Physics implementation when moving collision into the shared code.
- [ ] Extract the existing floor transitions, wave and map generation, enemies and elites, enemy projectiles, minibosses, final boss, player movement, pistol modifiers, abilities, loot, health, and damage. Wire the solo scene to the extracted rules as each piece moves. Keep one implementation of each rule.
- [ ] Verify solo parity with fixed inputs and random seeds for starting loadouts, movement, firing, modifier effects, collisions, damage, miniboss rewards, shop transitions, and floor 60. Exercise the floor schedule from bazaar through boss so shop and miniboss transitions never skip or repeat content.

## 2. Run the shared campaign on Fly

**Files.** Use `backend/coopRoom.ts` for Colyseus room lifecycle and `backend/index.ts` for the server entry point. Use shared command, event, and snapshot types in the backend and `frontend/src/game/coop.ts`.

- [ ] Replace the trial step in `CoopRoom` with the shared campaign. Use existing data for every phase. On start, initialize each player's chosen hero, lock new joins, and enter the bazaar. Route commands for movement, aim, fire, abilities, stairs, shop transactions, equipment, and ready through the room.
- [ ] Derive player identity from the connection. Validate command shape, rate, phase, player status, and ownership on Fly. Apply accepted actions once. Expire stale movement and firing and clear input on disconnect. Keep shop offers and personal state scoped to the relevant player.
- [ ] Send the full current state when entering a phase or reconnecting. Send updates for players, enemies, projectiles, pickups, boss effects, and events during play. Give each phase an ID and ignore stale commands or snapshots across transitions. Use Colyseus patches or bounded snapshots and measure traffic during a dense late floor.
- [ ] Make the server decide each floor clear, wipe, victory, and host termination once. Hold reconnect seats, ignore absent players in readiness checks, and dispose empty rooms when reservations expire. On explicit host leave or host reconnect expiry, publish the corresponding terminal result to every remaining player before closing the room.
- [ ] Verify with two and four clients that all receive the same floor transitions, kills, and results. Check that isolated rooms cannot affect one another, invalid actions leave state unchanged, reconnects restore the same seat, a guest departure allows play to continue, and host exit and host timeout produce the correct result in both combat and a shop.

## 3. Use Dougtato's existing presentation

**Files.** Update `frontend/src/game/scenes/CoopLobbyScene.ts`, the shared campaign scenes, and the existing HUD, shop, and result UI. Replace the trial `CoopArenaScene.ts` and update the scene registration in `frontend/src/game/main.ts`.

- [ ] Keep Create Lobby, Join by Code, Copy Code beside the code, a separate roster, and readable connection status. Let players select their own hero before start. Disable repeated requests and detach room listeners at scene shutdown.
- [ ] Show the existing bazaar, tower themes, sprites, weapons, hit and boss effects, shop, and results for co-op. Reuse their layout and assets. Add only the teammate health, downed, ready, and connection indicators needed for online play.
- [ ] Render the latest authoritative phase on first entry and reconnect. Check that a snapshot cannot restart a scene that has already transitioned. Verify both clients load an arena immediately on Start and can return to the menu after victory, defeat, host exit, or disconnect.

## 4. Verify the full run and deploy

- [ ] Pass the production frontend build and backend type check. Verify offline solo from character selection through bazaar and combat. Use scripted shared-rule checks for all 60 floor transitions and at least one complete two-player playthrough from bazaar to final boss on a staging build. Check four-player joins, fifth-seat rejection, and a late-floor performance sample.
- [ ] Keep the existing Vercel output path and use Fly for matchmaking and WebSockets. Build the same version of the protocol for both. Validate the Fly health check, the production browser lobby flow, and the solo path. Record the playthrough and disconnect checks in the implementation PR.
- [ ] Deploy the full mode once the checks pass. The current Fly setup stores active rooms in memory, so a Machine restart or deployment ends active games. Keep that limit visible in the rollout notes.
