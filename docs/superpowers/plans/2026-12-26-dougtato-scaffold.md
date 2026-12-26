# Dougtato Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a Phaser 4.3 TypeScript + Vite repo for Dougtato with agent instructions, empty module folders, and a boot scene that only opens a canvas.

**Architecture:** Start from the official Vite TypeScript Phaser template layout, pin Phaser 4.3.0, strip demo content and telemetry, then add empty gameplay folders plus `AGENTS.md` and Phaser skills. The only runtime code is page boot, game config, and `BootScene`.

**Tech Stack:** Phaser 4.3.0, TypeScript, Vite, npm, Phaser agent skills

**Spec:** `docs/superpowers/specs/2026-12-26-dougtato-scaffold-design.md`

## Global Constraints

- Phaser 4.3.0 is the current release (Arrakis, 2026-12-10). Pin `phaser` to `4.3.0`.
- Official `template-vite-ts` still lists `phaser: 4.0.0`; do not keep that pin.
- `@phaserjs/create-game` is interactive only. Scaffold from `phaserjs/template-vite-ts` (or an equivalent Vite + TypeScript layout) and then strip demo content.
- User asked for no commits unless they request them.
- Combat, waves, shops, items, characters, stats, UI flows, or any other Brotato gameplay are out of scope.
- Phaser 3 APIs (`preFX`, `setPipeline`, `setMask`, and the rest listed in `phaser4-core`) are forbidden.
- Demo template content: logos, bouncing sprites, sample scenes, Phaser telemetry `log.js` must not remain.

## Review Focus

- `npm run dev` serves a page whose canvas is blank except the word `Dougtato`; no logo, no sprite, no “click to start.”
- `package.json` depends on `phaser@4.3.0`, not `4.0.0` or a Phaser 3 range.
- `src/` contains no `preFX`, `setPipeline`, `setMask`, or other Phaser 3-only APIs.
- `AGENTS.md` tells a later agent to read `phaser4-core` and not add gameplay unless asked.
- Empty folders `src/game/entities`, `src/game/systems`, `src/game/data`, `src/game/ui`, and `public/assets` exist after clone (`gitkeep` files tracked).

---

### Task 1: Vite + TypeScript + Phaser 4.3 project files

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `index.html`
- Create: `vite.config.ts`
- Create: `.gitignore`
- Create: `src/vite-env.d.ts`
- Create: `public/style.css`
- Test: `package.json` scripts and dependency pins; `npx tsc --noEmit` after Task 2

**Interfaces:**
- Consumes: empty workspace
- Produces: npm project named `dougtato`; scripts `dev`, `build`, `preview`, `typecheck`; dependency `phaser` exactly `4.3.0`; TypeScript can compile `src/**/*.ts`

- [ ] **Step 1: Write `package.json` with pinned Phaser 4.3.0 and the four scripts**

`name` is `dougtato`. `private` is `true`. `type` is `module`. Scripts: `"dev": "vite"`, `"build": "tsc --noEmit && vite build"`, `"preview": "vite preview"`, `"typecheck": "tsc --noEmit"`. `dependencies.phaser` is `"4.3.0"`. Dev dependencies: `typescript` and `vite` at current compatible versions. No `log.js`, no `dev-nolog`.

- [ ] **Step 2: Write TypeScript, Vite, HTML, CSS, gitignore, and Vite env types**

`tsconfig.json`: `strict` true, `module` ESNext, `moduleResolution` bundler, `target` ES2022, `noEmit` true, include `src`. `vite.config.ts`: default Vite config, `base: './'`. `index.html`: `#game-container`, stylesheet `/style.css`, module `/src/main.ts`. `public/style.css`: full-viewport page, no margin, canvas centered. `.gitignore`: `node_modules`, `dist`, `.DS_Store`. `src/vite-env.d.ts`: `/// <reference types="vite/client" />`.

- [ ] **Step 3: Install dependencies**

Run: `npm install`
Expected: lockfile created; `node_modules/phaser/package.json` version is `4.3.0`

- [ ] **Step 4: Confirm the Phaser pin**

Run: `node -p "require('./node_modules/phaser/package.json').version"`
Expected: `4.3.0`

---

### Task 2: Boot-only game entry

**Files:**
- Create: `src/main.ts`
- Create: `src/game/main.ts`
- Create: `src/game/scenes/BootScene.ts`
- Create: `src/game/entities/.gitkeep`
- Create: `src/game/systems/.gitkeep`
- Create: `src/game/data/.gitkeep`
- Create: `src/game/ui/.gitkeep`
- Create: `public/assets/.gitkeep`

**Interfaces:**
- Consumes: Vite HTML `#game-container`; `phaser` 4.3.0
- Produces: `startGame(parent: string): Phaser.Game` from `src/game/main.ts`; scene key `'BootScene'`; `BootScene` class extending `Phaser.Scene`

- [ ] **Step 1: Implement `BootScene`**

`src/game/scenes/BootScene.ts` exports `class BootScene extends Phaser.Scene`. Constructor calls `super('BootScene')`. `create()` sets the camera background to `#1a1a1a` and adds centered text `Dougtato`. No `preload` assets, no physics, no input handlers, no scene transitions.

- [ ] **Step 2: Implement `startGame` and page boot**

`src/game/main.ts` exports `startGame(parent: string): Phaser.Game`. Config: `type: Phaser.AUTO`, explicit `width` and `height` (use `1280` and `720`), `parent`, `backgroundColor: '#1a1a1a'`, `scene: [BootScene]`, `scale.mode: Phaser.Scale.FIT`, `scale.autoCenter: Phaser.Scale.CENTER_BOTH`. Arcade physics may be omitted until gameplay exists. `src/main.ts` calls `startGame('game-container')` after DOM ready.

- [ ] **Step 3: Add empty module folders**

Create the five `.gitkeep` files listed above.

- [ ] **Step 4: Typecheck and production build**

Run: `npm run typecheck && npm run build`
Expected: both exit 0; `dist/index.html` exists

- [ ] **Step 5: Confirm no Phaser 3 APIs in `src/`**

Run: `rg -n "preFX|setPipeline|setMask|BitmapMask|Geom\\.Point|Math\\.PI2" src || true`
Expected: no matches

---

### Task 3: Agent docs, Phaser skills, README, git init

**Files:**
- Create: `AGENTS.md`
- Create: `README.md`
- Modify: repo root (git init, skills install)

**Interfaces:**
- Consumes: working `npm run dev` project from Tasks 1–2
- Produces: agent instructions; Phaser skills available to Cursor; initialized git repo with no commit

- [ ] **Step 1: Write `AGENTS.md`**

Must say: this is Dougtato, a Phaser 4 Brotato-style game; read the `phaser4-core` skill before writing Phaser code; use Phaser 4 APIs only; do not add gameplay unless the user asks; put scenes in `src/game/scenes`, future entities/systems/data/ui in the matching folders; run `npm run dev`, `npm run typecheck`, and `npm run build`.

- [ ] **Step 2: Write `README.md`**

Human-facing: what the repo is, Node requirement, `npm install`, `npm run dev`, `npm run build`, `npm run typecheck`. State that gameplay is not implemented yet.

- [ ] **Step 3: Install Phaser skills for Cursor**

Run: `npx skills add phaser.io --skill '*' -y -a cursor`
Expected: exit 0; a `phaser4-core` skill is present in the project or Cursor skills location the CLI uses. If the CLI fails, copy skills from `node_modules/phaser/skills` into `.cursor/skills` (or the path the CLI documents) so `phaser4-core` is readable.

- [ ] **Step 4: Initialize git without committing**

Run: `git init`
Expected: `.git` exists; `git status` shows untracked files; no commit is created

- [ ] **Step 5: Smoke-run the dev server**

Run: `npm run dev` long enough to confirm Vite prints a local URL, then stop it.
Expected: server starts; no compile error. If a browser is available, open the URL and confirm the canvas shows `Dougtato` on a dark background.

---

## Self-review notes

- Spec coverage: toolchain, boot scene, empty folders, AGENTS.md, skills, gitignore, no gameplay, Phaser 4.3 pin, no telemetry — each has a task.
- Review Focus items are checked in Task 2 Steps 4–5, Task 3 Steps 1 and 5, and Task 1 Step 4.
- Commits are omitted because the user rule forbids unsolicited commits.
