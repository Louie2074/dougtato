# Dougtato agent notes

Dougtato is a 2D Brotato-style game built with Phaser 4.

## Contributor workflow

Follow [CONTRIBUTING.md](CONTRIBUTING.md). Every pull request title and commit message uses Conventional Commits. Make each pull request from a git worktree under `.worktrees/`. Before starting work, fetch `origin` and make sure the branch is up to date with `origin/main`. When the work is done, commit every local change and push it to the pull request. After the pull request is made, enable auto-merge so it squash-merges into `main`. Any collaborator can merge to `main`. No review is needed. After the merge, delete the branch on the remote and locally.

Keep the game lean. Follow DRY, and finish each feature with the smallest change that works. Do not add extra systems, abstractions, or unused code. If a widely used library already solves the feature, install it instead of writing a large custom implementation.

## Before writing Phaser code

1. Read the `phaser4-core` skill at `.agents/skills/phaser4-core/SKILL.md` (also available in `node_modules/phaser/skills/phaser4-core/SKILL.md`), then the skill it names for the task.
2. Use Phaser 4 APIs only. Do not use Phaser 3 APIs such as `preFX`, `setPipeline`, or `setMask`.

## Current scope

Dougtato is a top-down tower shooter with single-player and online co-op modes. Single-player starts in a bazaar, then climbs 60 floors. Co-op supports two to four players through the shared 60-floor campaign. Fly owns online combat, shops, and floor transitions. Solo play runs locally.

The frontend boot path is `frontend/src/main.ts` → `frontend/src/game/main.ts` → `frontend/src/game/scenes/BootScene.ts`. `BootScene` builds pixel textures and opens `MenuScene`. Single Player opens `BazaarScene`. Online Co-op opens `CoopLobbyScene` and connects to the Colyseus server in `backend`.

## Where code goes

- Frontend Phaser code: `frontend/src/game`
- Backend room server: `backend`
- Static assets: `frontend/public/assets`

## Commands

- `npm run dev` — local Vite server
- `npm run dev:server` — local Colyseus server
- `npm run typecheck` — TypeScript check
- `npm run build` — typecheck and production build
