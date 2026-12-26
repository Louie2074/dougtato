# Dougtato

A 2D pixel-art tower shooter built with Phaser 4. Climb 60 floors, upgrade your pistol in the bazaar and on shop floors, and fight the boss at the top.

Move with WASD and shoot toward the mouse.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Setup

```bash
npm install
npm run dev
```

Then open the local URL Vite prints.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Run the TypeScript checker |
| `npm run build` | Typecheck and create a production build in `dist` |
| `npm run preview` | Preview the production build |

Contributors should read [CONTRIBUTING.md](CONTRIBUTING.md) first. Start from an up-to-date `origin/main`, open pull requests from a git worktree with Conventional Commits, keep each change as small as the feature allows, and auto-merge the pull request after it is made. Any collaborator can merge to `main` with no review required. After the merge, delete the branch on the remote and locally.

Agents working in this repo should also read [AGENTS.md](AGENTS.md).

## Loadout

The pistol is your only gun. Each shop mixes three kinds of upgrades in one row.

- **Pistol mods** (gold) change how shots work. Fit up to six different mods.
- **Items** (green) are passive. All 20 items stack without a copy limit or slot cost, including health, armor and boots.
- **Abilities** (purple) unlock for the run. Equip two at a time and press **Q** or **E** in combat. You can swap unlocked abilities for free at shops. Cooldowns reset each floor.

## Shop rolls

Each roll shows four cards together. At least one is a pistol mod and one is a stackable item. While abilities remain locked, each roll has a 65% chance to include one. Click a card to buy it. For abilities, choose Q or E to confirm. Sold cards stay in place until you reroll. **Reroll** costs 15 gold, increasing by 5 per reroll until the next shop. Playtest keeps the full catalog.

| Tier | Bazaar | Floor 30 | Floor 54 | Item price | Ability price |
| --- | --- | --- | --- | --- | --- |
| Basic | 82% | 61% | 44.2% | 18–34g | 36–46g |
| Rare | 16% | 28% | 37.6% | 42–56g | 56–68g |
| Epic | 2% | 11% | 18.2% | 78–96g | 86–98g |

These odds apply per card. If a tier has no eligible choices left, the remaining tiers share its odds proportionally.

## Synergies

Collect all listed upgrades to activate a combo automatically. Active combos appear below your pistol mods in combat.

| Combo | Upgrades | Effect |
| --- | --- | --- |
| Ricochet | Rubber Core + Split Chamber | Wall bounces add a shot with the original expiry. Splitting stops at 64 active bullets. |
| Swarm | Seeker Hex + Split Chamber | Fire five seeking shots in a fan. |
| Shatter | Rime Shot + Bodkin | Hit a frozen enemy again to break the freeze, double the hit and damage nearby enemies. |
| Contagion | Arc Coil + Rot Tip | The chain target also gets poisoned. |
| Toxic Cloud | Blast Cap + Rot Tip | Explosions leave a green cloud that applies poison for two seconds. |
| Implosion | Well Hex + Blast Cap | Pull nearby enemies toward the impact for 240 ms before the blast. |
| God Boots | Worn Boots + New Boots + Ultra Boots | +30 move speed on top of the three boot bonuses. |

## Mini-boss floors

| Floor | Mini-boss | Attack |
| --- | --- | --- |
| 10 | The Butcher | Dodge the marked charge and stay away from the landing slam. |
| 20 | Hive Mother | Dodge seven-stinger fans and clear the summoned swarms to unlock the stairs. |
| 30 | The Warden | Shop first, then weave between rotating volleys. The stairs lead to floor 31. |
| 40 | Plague King | Move out of the green circles before the poison pools form. |
| 50 | Void Walker | Escape the gravity wells and track the teleporting boss. |

Floor 60 pits you against **The Convergence**. Its 4,000 HP combines the five mini-boss health pools. It fires stingers while cycling through charges, swarm summons, rotating volleys, poison pools and teleporting gravity wells. Its attacks speed up as its health falls.

## Playtest

Press Escape in the bazaar or tower and select **Playtest**. Each jump refills health and sets gold to 1,000.

- **Loadout** lets you select up to six pistol mods, adjust item stacks and equip abilities for free. Switching tabs keeps your picks. Back cancels them.
- **Bosses** starts a fight immediately, including the Warden without the shop.
- **Floors** follows normal progression, including the floor 30 shop before the Warden.

Starting a new run clears all pistol mods, items and abilities.
