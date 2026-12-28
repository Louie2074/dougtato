# Dougtato agent notes

Dougtato is a 2D Brotato-style game built with Phaser 4.

## Contributor workflow

Follow [CONTRIBUTING.md](CONTRIBUTING.md). Every pull request title and commit message uses Conventional Commits. Make each pull request from a git worktree under `.worktrees/`. Before starting work, fetch `origin` and make sure the branch is up to date with `origin/main`. When the work is done, commit every local change and push it to the pull request. After the pull request is made, enable auto-merge so it squash-merges into `main`. Any collaborator can merge to `main`. No review is needed. After the merge, delete the branch on the remote and locally.

Treat code as a liability. Implement the requested behavior with the smallest surgical change that works. Reuse the existing game rules and scenes, and preserve validation, compatibility, and coverage. Follow the contribution guidelines for keeping changes lean.

## Before writing Phaser code

1. Read the `phaser4-core` skill at `.agents/skills/phaser4-core/SKILL.md` (also available in `node_modules/phaser/skills/phaser4-core/SKILL.md`), then the skill it names for the task.
2. Use Phaser 4 APIs only. Do not use Phaser 3 APIs such as `preFX`, `setPipeline`, or `setMask`.

## Current scope

Dougtato is a top-down tower shooter with single-player and online co-op modes. Single-player starts in a bazaar, then climbs 60 floors. Co-op supports two to four players through the shared 60-floor campaign. Fly owns online combat, shops, and floor transitions. Solo play runs locally.

The browser starts in `client/src/main.ts`, initializes Phaser in `client/src/game/main.ts`, and opens `BootScene` to generate textures and music before showing the menu.

- `client/src/game/scenes` and `client/src/game/ui` contain browser presentation and input.
- `client/src/game/combat.ts`, `run.ts`, and `data/` contain game rules used by both modes. Keep those modules independent of Phaser when the server imports them.
- `server/index.ts` serves the built client and starts Colyseus. `server/coopRoom.ts` owns online room state and runs the shared combat engine.
- `server/test` covers the shared rules and co-op, and `supabase/migrations` defines player data and friends.

## Player data and persistence

Use Supabase for durable application data and signed-in player data. Store new player preferences, progress, and saves through `client/src/game/playerStorage.ts` and the account-scoped `player_data` table. Add a migration when a new key needs database support. Keep guest settings and saves in browser storage. Keep temporary co-op room state, presence, invites, chat, and rematch votes in server memory.

## Commands

- `npm run dev` — local Vite server
- `npm run dev:server` — local Colyseus server
- `npm test` — shared game and server tests
- `npm run typecheck` — TypeScript check
- `npm run build` — typecheck and production build
