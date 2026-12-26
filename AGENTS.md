# Dougtato agent notes

Dougtato is a 2D Brotato-style game built with Phaser 4.

## Contributor workflow

Follow [CONTRIBUTING.md](CONTRIBUTING.md). Every pull request title and commit message uses Conventional Commits. Make each pull request from a git worktree under `.worktrees/`. When the work is done, commit every local change and push it to the pull request. Pull requests squash-merge into `main`.

Keep the game lean. Follow DRY, and finish each feature with the smallest change that works. Do not add extra systems, abstractions, or unused code. If a widely used library already solves the feature, install it instead of writing a large custom implementation.

## Before writing Phaser code

1. Read the `phaser4-core` skill at `.agents/skills/phaser4-core/SKILL.md` (also available in `node_modules/phaser/skills/phaser4-core/SKILL.md`), then the skill it names for the task.
2. Use Phaser 4 APIs only. Do not use Phaser 3 APIs such as `preFX`, `setPipeline`, or `setMask`.

## Current scope

Gameplay is not implemented yet. Do not add combat, waves, shops, items, characters, stats, UI flows, or other game systems unless the user asks.

The boot path is `src/main.ts` → `src/game/main.ts` → `src/game/scenes/BootScene.ts`. `BootScene` only opens a dark canvas and shows the word `Dougtato`.

## Where code goes

- Scenes: `src/game/scenes`
- Entities: `src/game/entities`
- Systems: `src/game/systems`
- Data: `src/game/data`
- UI: `src/game/ui`
- Static assets: `public/assets`

## Commands

- `npm run dev` — local Vite server
- `npm run typecheck` — TypeScript check
- `npm run build` — typecheck and production build
