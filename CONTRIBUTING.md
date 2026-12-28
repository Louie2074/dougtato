# Contributing

These rules apply to every contributor, including coding agents.

## Philosophy

Treat code as a liability. Every line adds something future contributors have to understand, test, and maintain. Ship the smallest surgical change that fully solves the request.

- Reuse existing code, data, scenes, and platform features before writing new code. Delete obsolete paths when you can verify their callers are covered.
- Change only what the feature needs. Leave unrelated files, refactors, and cleanup for a separate request.
- Prefer direct code. Add an abstraction or configuration only when it solves a concrete need in the current change.
- If a widely used library already does the job, add that dependency instead of writing a large custom implementation.
- Keep behavior, validation, save compatibility, and regression coverage intact when simplifying.

## Data persistence

Use Supabase for durable application data and account-specific data. Reuse the player storage cache and its retry path for signed-in preferences and saves. Store guest data in the browser and short-lived co-op state in server memory. Commit any required Supabase migrations with the feature.

## Pull requests

Land every change through a pull request. Keep `main` free of feature work.

Pull requests squash-merge into `main`. Each merge becomes one commit on `main`, titled with the pull request title.

Any collaborator can merge a pull request into `main`. No review is required.

Make each pull request from a git worktree so the main checkout stays on `main`. Before starting work, fetch `origin` and create the branch from the latest `origin/main`:

```bash
git fetch origin
git worktree add .worktrees/<branch-name> -b <branch-name> origin/main
cd .worktrees/<branch-name>
npm ci
```

If work continues on an existing branch, bring it up to date with `origin/main` before editing:

```bash
git fetch origin
git merge origin/main
```

Run `npm test` and `npm run build` in the worktree before pushing. Work, commit, and push from that worktree:

```bash
git push -u origin HEAD
gh pr create
gh pr merge --auto --squash
```

The pull request title must follow Conventional Commits, same as the commits on the branch.

When the work is done, commit every local change and push it to the pull request. Do not leave finished work uncommitted in the worktree.

After the pull request is made, enable auto-merge so it squash-merges into `main` as soon as it can.

After the pull request merges, delete the branch on the remote and locally, then remove the worktree from the main checkout:

```bash
# Delete the remote branch only if GitHub has not already removed it.
git push origin --delete <branch-name>
git worktree remove .worktrees/<branch-name>
git branch -D <branch-name>
```

`.worktrees/` is gitignored. Do not commit worktree contents.

## Conventional Commits

Every commit message and every pull request title uses [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(optional-scope): <short summary>
```

Use an imperative, lowercase summary. Allowed types:

| Type | Use for |
| --- | --- |
| `feat` | A new player-facing or API feature |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `style` | Formatting with no behavior change |
| `refactor` | A code change that neither fixes a bug nor adds a feature |
| `perf` | A performance improvement |
| `test` | Adding or correcting tests |
| `chore` | Tooling, deps, or repo maintenance |
| `ci` | CI configuration |

Examples:

```text
docs: add contributor PR conventions
feat(combat): add potato auto-attack
fix(shop): keep gold after a reroll
```

Mark a breaking change with `!` after the type or scope, or with a `BREAKING CHANGE:` footer.

```text
feat(save)!: change the run save format
```
