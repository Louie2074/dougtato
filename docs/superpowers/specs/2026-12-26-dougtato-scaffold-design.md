# Dougtato scaffold design

Date: 2026-12-26
Status: approved

## Intent

Set up an empty Phaser 4 repo for Dougtato, a 2D Brotato-style game, so later agents can implement gameplay. This pass is scaffolding only.

## Goals

- Browser game project using Phaser 4 and TypeScript, bundled with Vite.
- Folder layout and agent instructions that later work can follow.
- A boot path that opens a blank canvas and proves the toolchain works.
- Phaser 4 agent skills installed in the repo.

## Non-goals

- Combat, waves, shops, items, characters, stats, UI flows, or any other Brotato gameplay.
- Art, audio, or generated assets beyond a solid background color.
- Desktop wrappers, Steam packaging, or multiplayer.

## Anti-goals

- Phaser 3 APIs (`preFX`, `setPipeline`, `setMask`, and the rest listed in `phaser4-core`).
- Demo template content: logos, bouncing sprites, sample scenes, Phaser telemetry `log.js`.
- Invented game systems “to get started.”

## Constraints

- Workspace starts empty at `/Users/louisn/Desktop/dougtato`.
- Phaser 4.3.0 is the current release (Arrakis, 2026-12-10). Pin `phaser` to `4.3.0`.
- Official `template-vite-ts` still lists `phaser: 4.0.0`; do not keep that pin.
- `@phaserjs/create-game` is interactive only. Scaffold from `phaserjs/template-vite-ts` (or an equivalent Vite + TypeScript layout) and then strip demo content.
- User asked for no commits unless they request them.

## Approaches considered

1. **Official Vite + TypeScript template, then strip and extend.** Matches Phaser’s recommended first project, gives TypeScript, Vite, and a known layout. Chosen.
2. **Phaser’s agent prompt (`npm install phaser vite`, plain ES modules).** Faster, but weaker for later agents: no TypeScript, no project conventions.
3. **A UI framework template (React/Vue + Phaser).** Extra surface with no benefit for a canvas game.

## Approved shape

- TypeScript + Vite + Phaser 4.3.0.
- `src/main.ts` boots the page; `src/game/main.ts` creates the `Phaser.Game`.
- Scenes: `BootScene` only. It sets a dark background and shows the word `Dougtato`. No input, physics, or state.
- Empty directories with `.gitkeep`: `src/game/entities`, `src/game/systems`, `src/game/data`, `src/game/ui`, `public/assets`.
- Scripts: `dev`, `build`, `typecheck`, `preview`.
- `AGENTS.md` tells agents to read `phaser4-core` first, use Phaser 4 APIs only, and not add gameplay unless asked.
- Install Phaser skills with `npx skills add phaser.io --skill '*' -y -a cursor`.
- Git repo with `.gitignore` for `node_modules`, `dist`, and OS junk. No commit unless asked.

## Left to the builder

Exact Vite config details, TypeScript compiler options, canvas size (must be set explicitly; Phaser 4 default is 1024×768), and the wording of stub comments.
