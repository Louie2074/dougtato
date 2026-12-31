# Dougtato

**[Play Dougtato](https://dougtato.fly.dev/)**

A 2D pixel-art tower shooter built with Phaser 4. Choose a character, upgrade your weapon in the bazaar, and climb 60 floors to the final boss.

Outdoor floors can roll rain with lightning and puddles, falling leaves, sandstorms, snowfall, fireflies or shooting stars. Weather is cosmetic. Reduced Effects disables these overlays.

## Choose a run

Select Single Player or let the online host set the rules. Review the hero and starting weapon, then enter the bazaar. A rule or loadout change clears readiness. Everyone needs access to the host's mode and tier. Choose a shared difficulty or use Custom to practice together.

| Mode | What changes |
| --- | --- |
| Tower | 60 floors. Bank the victory at 60, then finish or continue into Endless. |
| Daily Tower | Everyone starts with Doug and an assault rifle on Veteran. The UTC date seeds the tower, initial shop offers and events. Later choices, luck, locks and purchases can change the shop. |
| Weekly Challenge | Reach floor 10. Every Monday at 00:00 UTC the next preset begins on Veteran. Choose your own gear. |
| Blitz | 30 fights, about 15–20 minutes. Five per district, with shops before fights three and five. Evolution follows fight 15. |
| Boss Rush | Reach floor 30. Start with 460 gold. Face six guardians including the Convergence. Visit a paid shop between each pair, receive the normal five boss rewards and evolve after fight three. |
| Custom | Choose any hero and weapon, difficulty, spawn density, classic or shifting route, and any challenge rule. Private practice only. No progression or competitive scores. |

Blitz maps each district to standard depths 2, 4, 5, 8 and 10. The timer starts at 20 seconds, increasing a second at depths 20 and 40. Special waves and room bargains can change that. Faster gold and XP growth and shorter guard windows help the build keep pace. The survival timer, boss order and user decision time all affect the final duration. The standard target is 30–45 minutes.

### Mastery

Open Mastery to review trophies, records and unlocks, or equip cosmetics. The first ten heroes, five guns and knight's sword are available immediately. Additional heroes, their signature gear, starting weapons and wardrobe styles unlock through play. Old character and weapon usage counts. Skins, weapon finishes, pet variants, profile borders and backdrops are cosmetic.

Tower 0 Adventurer reduces incoming damage and density. Tower 1 Veteran is the standard climb. Winning that Tower opens Tower 2 Dangerous with paired elites. Keep clearing the highest unlocked Tower. Brutal adds guardian crossfire and more frequent hazards. Nightmare introduces extra wave events and mixed squads. Cataclysm adds mutations, enrage and two fracture phases at the summit. Earlier Tower victories count as Veteran wins. Only Tower clears advance the difficulty ladder.

### Challenge rules and records

Weekly cycles through blast damage, 1 HP with renewable shields, two starting curses, double spawn budgets, healing restricted to boss clears, six legendary starting mods and all-elite waves. The shield preset renews up to 32 shield on entry and adds 8 every four seconds. Devil's Contract cannot drain the last point under this rule. Famine provides up to 16 shield at the start of a fight and still permits rescues and revivals. Double Density gives the extra crowd 28% less health. Relic Vault allows the Gunsmith three ordinary mods to fit the starting six. Double density and all-elites still respect simultaneous enemy caps.

Daily rules v1 award 10,000 points per cleared floor. A defeat earns up to 9,999 additional points based on the fraction of the last timer survived or boss health removed. A victory instead adds 9,999 less whole combat seconds, with the bonus bounded below at zero. No kill or currency bonus. Each UTC day has its own seed. Retries are allowed. Only the best verified result for each party size appears on the friends board. Equal scores share rank. Local runs and guest results stay unverified. Use Online Co-op to start a ranked Daily alone or together. Every original player must be signed in and present at the finish before UTC rollover. The room computes the shared score directly. Accepted friends and the player can see those results. The board is temporary per server process and clears on restart or UTC rollover. Personal records save with the existing player data.

### Endless

After banking the Tower win each co-op player can finish individually. The remaining party continues when everyone staying is ready. Shops continue every fifth floor. New climbs cycle through all twelve regions with changing boss pairs, escalating swift and giant mutations, and a Bone Procession on the eighth floor of each Endless district. Break the shield line to reach the lich and commander. The initial win and finishing time remain banked.

## Controls and co-op

Each arena spans 720×364 world units. The 480×270 view follows your character while the HUD stays fixed. Health bars travel with players, and colored arrows point to off-screen teammates. A green cross marks a teammate you can revive. A red cross marks a downed teammate who cannot currently be rescued.

Online co-op supports two to four players from the bazaar through the floor 60 boss. Create a lobby, copy the code for your friends, and pick a character. Everyone selects Ready Up, then the host selects Enter Bazaar. Changing heroes or reconnecting clears your ready status. Everyone shops with their own gold and loadout. The team advances when everyone connected is ready at a shop or a living teammate takes the stairs after combat. Fly runs the shared game. A brief disconnect reserves your seat for 30 seconds. If the host leaves or misses that window, Fly hands the host role to the earliest-joined teammate who is still connected and the run continues. A server restart clears active rooms.

In co-op, stand inside a downed teammate’s green ring for 1.5 seconds to revive them at 40% HP. Leaving the ring resets progress if nobody else is inside. The closest living helper gets the revive. Each player can be rescued once per fight. Each player gets one automatic return at 20% HP between shops. If you finish another wave down, you start the next fight in the middle of the team with a fresh rescue ring. Shops bring downed players back at 20% HP instead of giving them the free shop heal, and refresh everyone’s automatic return. A boss victory restores everyone to full health. Phoenix Feather does not use a teammate rescue. The results screen shows damage, kills, HP restored by healing (including shops), and teammate revives.

All modes use the same fixed-step combat engine for movement, hits, abilities, enemy attacks, and bosses. Single player runs it locally. Fly runs it for co-op and sends authoritative snapshots and combat effects to every browser over Colyseus 0.17. Each browser immediately displays its own movement and aim, replays unacknowledged movement after server corrections, and interpolates teammates and enemies between snapshots. Fly resolves damage, abilities, purchases, and floor transitions.

Move with WASD and shoot toward the mouse.
Open **Settings** on the main menu (or press Escape) to change music, sound effects, screen shake, damage numbers, reduced effects and control mode. Auto uses keyboard and mouse on touchscreen laptops. Choose Desktop or Touch to override detection. Preferences are saved in this browser.

On phones and tablets, rotate to landscape for a larger view. Drag on the left to move and on the right to aim and fire. Tap Q or E to cast in your last aim direction. Tap II for the menu. Online matches keep running while the menu is open.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Local development

Run `npm ci` at the repo root. Start `npm run dev` and open the URL Vite prints. To play co-op locally, also run `npm run dev:server` in another terminal.

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run dev:server` | Start the local Colyseus server on port 8080 |
| `npm test` | Run the shared game, persistence, and co-op tests |
| `npm run typecheck` | Check TypeScript |
| `npm run build` | Typecheck and build the client into `client/dist` |
| `npm run preview` | Preview the built client with Vite |
| `npm start` | Serve the built client and the Colyseus server together |

`client/` contains the Phaser scenes, UI, game rules, and generated art and audio code. The browser runs the game rules for solo play. `server/` contains the Colyseus server, which imports the same rules for authoritative online play. `server/test/` includes a scripted co-op run through all 60 floors. Supabase schema changes live in `supabase/migrations/`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the pull request workflow and [AGENTS.md](AGENTS.md) for repository and Phaser guidance.

## Deployment

Fly serves the browser build and the co-op WebSocket server together at [dougtato.fly.dev](https://dougtato.fly.dev/). Solo runs in the browser after the game loads. Fly runs the shared campaign in online co-op.

Fly's native GitHub integration deploys pushes to `main`. It builds the root Dockerfile, which runs the tests and builds the client before deployment. Run `npm test` and `npm run build` locally when reviewing a pull request. Check the [Fly deployment history](https://fly.io/apps/dougtato/deployments) and [health endpoint](https://dougtato.fly.dev/healthz) after merging. A deploy can end active co-op rooms because they live in memory.

## Collection and run controls

Open **Collection** from the main menu to browse achievements, the bestiary, the equipment encyclopedia, your last ten completed runs and lifetime totals. Encounter enemies to reveal basic information and defeat them to unlock tactics. Seeing a shop card reveals its price and description. Acquire it to learn more. Playtesting leaves the collection unchanged.

Guest progress stays in this browser. Signed-in progress also syncs to Supabase. Use **Lifetime → Export** to take a copy with you. Import asks before replacing your collection and keeps the previous version under **Restore backup**.

Press **Tab** or tap **Build** to inspect your weapon, bonuses and loadout. This pauses solo combat. Online, your character stops moving while teammates and enemies keep playing. Switching away from a solo fight pauses it until you resume.

In a regular shop, **Undo** reverses up to 16 recent actions, including purchases, locks and equipment changes. Rerolling or leaving ends the undo history. Boss rewards require confirmation and cannot be undone.

## Observability

Run `fly logs -a dougtato --json` for app and platform logs. Matchmaking responses carry `X-Dougtato-Request-Id`. Use that ID to find the HTTP outcome and room join, then use the generated internal `roomId` to trace departures, reconnects, host changes, floor and shop transitions, and disposal. The internal room ID cannot be used to join. Browser connection failures include the same request ID when available.

The server emits one runtime summary per minute while active, with tick callback duration, capped ticks, event-loop delay, CPU, memory, room count, rejected inputs, and estimates of browser RTT and snapshot gaps. Browser samples are collected from visible combat sessions. A shop waiting on ready players for two minutes logs one warning. Shutdown logs the number of active rooms and runs before the process closes them. Server entries include the build fingerprint and Fly region. Browser reports include the same fingerprint when available.

Browser reports use a small body limit, an allowlist, deduplication, and a per-Machine rate cap. They can be missed if the browser cannot reach Fly. Logs omit lobby codes, tokens, session IDs, IP addresses, raw payloads, asset requests, health probes, and per-frame updates. Fly still provides its own infrastructure logs.

## Characters and records

Start a new game or join a co-op lobby to open character select. Heads sit in a grid on the upper half, and the lower half shows the selected character's perk. Pick one of 22 heroes, then choose one primary for the climb. Changing heroes or weapons in the lobby clears your ready status.

| Character | Perk | Tradeoff |
| --- | --- | --- |
| Doug | Knight with 10% faster ability recharge | Standard health and speed |
| Scout | 106 speed and momentum and +8% critical chance | 75 starting HP |
| Tank | 130 HP and 2 armor | 58 speed |
| Engineer | Seven mod slots | 20% less damage |
| Vampire | Steal 1.5% of actual damage as HP | Lifesteal capped at 3 HP per second including bonuses |
| Merchant | 20% off cards and rerolls | 75 starting HP |
| Gunslinger | +35% fire rate | 20% less damage |
| Demolitionist | 50% larger Blast Cap and Shockwave radii | 63 movement speed |
| Gambler | +10 Luck and a tradeoff each shop cycle | Roll 75–125 HP, 63–93 speed and 7–13 damage once per run |
| Medic | Healing and exclusive access to Mend | 90 HP and 9 damage |
| Necromancer | Raise defeated enemies for 8 seconds | 80 HP |
| Summoner | Living familiars grow with the climb | 8 damage |
| Alchemist | Spreading poison and longer statuses | 90 HP |
| Frostborn | Chill on crit, 25% more damage against cold enemies | 70 speed |
| Monk | 8% more damage per free slot | Loses power with each mod |
| Gunsmith | Up to four attachments | Two other mods at most |
| Berserker | Damage and rate scale with missing HP | 9 base damage |
| Golem | Attack scales with max HP | No natural regeneration |
| Cursed Knight | +15% damage per curse | Starts cursed |
| Chronomancer | Slow nearby shots, recharge faster | 85 HP |
| Scavenger | Gain damage from smashing objects | 9 initial damage |
| Pacifist | Extra survival gold and +25% boss damage | 8 damage |

Each hero has six signature passives including a legendary, three abilities and two evolutions. Both paths add two items and a skill each. Look for the character portrait on personal offers. The first two shops include an affordable-tier opportunity, and the first available slot after choosing a path offers path gear. Unlocks and held cards can defer an offer. Your teammate gets their own cards.

The end screen shows floor, kills, damage dealt and survival time. The timer counts active tower play, excluding shops, rewards and pauses. Damage excludes overkill. The browser saves each personal best locally at the end of a run or on Leave Game. Playtest runs do not update records.

## Floor 30 evolutions

After defeating the Warden and spending pending levels, choose one of two character paths and confirm. The regular boss reward follows. The evolution lasts for the rest of that run. Each teammate makes their own choice.

In co-op shops, use Builds to inspect any player's equipment, abilities and stats. Team builds remains available after readying up. When down, select the Watching banner to cycle living teammates. Reviving returns the camera to you. The results screen shows damage, kills, healing, revives, damage taken and gold earned. Tied leaders share awards.

## Loadout

Your starting weapon stays with you. Previous saves use the assault rifle. Ranged choices include the rifle, revolver, SMG, shotgun, sniper, crossbow, arc rifle, minigun, plasma rifle and sawblade launcher. Choose the sword for a three-hit sequence, daggers for flanking, hammer for stagger, spear for reach, battleaxe for crowds or whip for tip damage. Use the same fire control. Aim close to your character for assistance or point in a direction to take control. Attacking during a boss recovery rewards melee timing. Mods adapt to the weapon, including parries, longer reach, echoes and elemental strikes.

 Each shop mixes three kinds of upgrades in one row.

- **Weapon mods** include 40 bullet mods (gold) and 15 attachments (orange). Up to three attachments can occupy weapon slots, including on Engineer. Gunsmith can fit four. At the cap, swap an existing attachment to equip another. Open **Inspect weapon** to see your attachment wheel. Buying a mod when all slots are full opens a replacement picker.
- **Items** (green) add passive stats. The 117 standard items stack without a copy limit or slot cost, including health, armor and boots.
- **Abilities** (purple) unlock for the run. Only Medics find Mend in new runs. It restores 30 base HP to the caster and 9 to injured nearby allies on a 16-second base cooldown. Nearby healing shares a two-second lock. Old runs retain learned abilities. Equip two abilities at a time and press **Q** or **E** in combat. You can swap unlocked abilities for free at shops. Cooldowns reset each floor. Fire Dash moves you toward the cursor and leaves a burning path for three seconds. Battery adds 8 damage to Shockwave and 8 damage per second to Fire Dash.

Each armor point reduces remaining incoming damage by 4%. Five points block about 18.5%. Fractional reductions carry over between hits, with a minimum of 1 damage.

### Building around items

Check the Collection for the full catalog. Passives stack, including event effects. Last Round counts whole volleys, so piercing, delayed bursts and extra projectiles do not spend extra charges. Casting stores one Capacitor boost. Hot Streak rewards kills chained within 2.5 seconds, up to five, with a minimum firing interval of 75 ms. Secondary blasts from items cannot recursively trigger another powder blast or echo. Stone Skin builds up to four armor per copy while stationary and resets on movement.

Piggy Bank pays once on leaving an ordinary shop without spending gold. Trading Stamp refunds up to the third card’s price in one row. Rerolling starts a new row. Treasure Map and Scrap Collector work even when a teammate breaks the object. Tradeoff items can improve one stat at another’s expense. Inspect the preview before buying.

### Cursed items

Pink cards require confirmation. Each curse lasts for the run and can be taken once.

- **Devil's Contract** increases damage by 65% and drains 1 HP every five seconds of combat. This can kill you.
- **Golden Shackles** increases enemy gold by 60% and reduces movement speed by 25%.
- **Forbidden Magazine** doubles firing rate up to the existing cap and halves shot damage.
- **Broken Crown** gives two distinct random non-cursed legendary items and removes one mod slot. If full, select a mod to sacrifice.

## Progression and healing

Each run starts at level 1. Survival pays 60% of each regular floor's XP budget. Scheduled enemies share the other 40%, with double XP for elites outside special waves. Mini-bosses pay a larger bonus. Summons and optional ambushes grant no XP. Co-op splits no rewards between players. Everyone receives the same XP, boosted by the average of the team's XP bonuses.

The blue strip fills as you earn XP and turns gold when a level is available. Spend banked levels before shopping or choosing a boss reward. The first costs 340 XP and each subsequent one costs 40 more. Pick one of four different stats and confirm, or spend 15 gold to redraw. Each Ancient Tome adds a choice up to six. Progress in the Stats menu shows your current bonuses and rarity odds.

Each player has a separate chance to find healing drops from scheduled enemies. Move within 22 pixels at base range to collect one when injured. Apples restore 5 HP, meat 10, potions 20 and golden apples 15% of maximum HP. Drops flash for the last two of their ten seconds. Luck improves drop frequency and quality. Surviving players collect their unexpired food at wave end. In solo, if no enemy has dropped food and HP is below 75%, a scheduled kill during the last nine seconds drops one apple. Entering a shop no longer restores HP to living players. Bandage gives one regen, increased to six below half health. Each HP regen point restores 1 HP over 16 seconds, including points from Bandage and Dragon Heart. Lifesteal restores at most 3 HP per second including healing bonuses. One First Aid Kit adds 15% healing. Each extra kit adds 75% of the preceding bonus, approaching +60% total.

## Shop rolls

Start in the bazaar, then shop before the fifth and tenth fights of each district (floors 5, 10, 15 and so on through 60). Leaving the shop starts that floor. All 60 floors have combat. Clearing a boss floor restores everyone to full HP, including downed teammates. The five mini-bosses each grant a free reward afterward. Select a card, then confirm your choice. You can change your selection before confirming.

Shop cards cost 10% more in district two, 20% more in district three, then 38%, 56% and 74% above base price in the final three districts. Locked cards keep their original price. Buy from one row of four cards. Each fresh roll includes a stackable item and has a 65% chance of an available ability. A rifle mod appears on 75% of fresh rolls, dropping to 40% with all slots equipped. A locked mod fills the one mod slot. Item cards preview the stat change. Pick Q or E when buying an ability.

- **Lock** holds a card in its slot across rerolls and future shops until purchased or unlocked.
- **Reroll** costs 20 gold plus 3 per district after the first and 8 per previous reroll at this shop.
- Select an equipped mod on the wheel and press Sell to sell it for half its base price, rounded down.
- Playtest keeps the full catalog.

The first bazaar and floor 5 draws include a recovery item when an item slot is available. Luck shifts common rolls toward higher tiers with diminishing returns up to 100 Luck. Regular rolls use these base percentages and redistribute unavailable tiers. Boss rewards have separate odds.

| Floors | Common | Rare | Epic | Legendary |
| --- | ---: | ---: | ---: | ---: |
| 1–10 | 85 | 15 | 0 | 0 |
| 11–20 | 74 | 22 | 4 | 0 |
| 21–30 | 65 | 26 | 8 | 1 |
| 31–40 | 55 | 30 | 13 | 2 |
| 41–50 | 47 | 32 | 17 | 4 |
| 51–60 | 38 | 35 | 21 | 6 |

| Legendary item | Effect per copy | Base gold |
| --- | --- | --- |
| Crown of Fortune | +25 Luck | 150 |
| Ancient Tome | One additional upgrade choice, up to six | 165 |
| Tree of Life | +8 regen and +40 max HP | 175 |
| Jackpot | One free reroll per shop | 145 |
| Evolution Core | +1% damage per level | 180 |
| Phoenix Feather | Consumed to revive at half health with two seconds of protection | 145 |
| Glass Cannon | +100% damage and 40% less maximum HP | 125 |
| Blood Pact | +1% damage per 1% missing HP | 135 |
| Golden Idol | +20% enemy gold | 150 |
| Tiny Titan | 30% smaller hitbox radius, minimum one pixel | 120 |
| Loaded Dice | +5 Luck, up to 30 from dice | 92 |
| Crown of Greed | +1% damage per 10 gold held, up to +50% | 130 |
| Dragon Heart | +100 max HP and 2 regen | 156 |
| Overclock | +50% firing rate and 15% less shot damage | 135 |
| Titan's Blood | +1 rifle damage per 20 max HP | 138 |

### Weapon builds

Boxing Gloves boost hits within 60 pixels. Binoculars boost hits at 140 pixels or more. Rabbit Foot rolls 4% dodge per copy. Vampire Teeth starts at 1.5% of actual damage dealt and approaches 10% with repeated copies. Fractional healing carries over. Bounty Contract pays each owner 10 extra gold per copy on boss kills.

Railgun adds a piercing beam on the first volley and every third volley afterward. Grenade Launcher lobs a grenade on the first volley and every fifth volley afterward. Flamethrower adds a close-range cone. All three work together alongside normal rifle shots, including Boomerang and Accelerator. Replicator copies a round once. Fractal Rounds split for two generations. Shrapnel fragments cannot trigger more fragments. Storm Core links nearby rounds. Singularity creates teal wells that pull regular enemies, while purple wells threaten players. Combat retains the newest 64 live rounds and 20 fire trail segments per player.

## Elites and boss rewards

Survive each regular floor until its countdown reaches zero. Remaining enemies, projectiles and hazards disappear and the stairs open. Outdoor waves last 30, 31, 31, 32, 33 and 34 seconds by district. Dungeon waves last two seconds longer. The 54 standard timers total 29 minutes and 27 seconds before event adjustments. Boss fights have no timer. Shops, stairs and bosses determine the rest of the run time. Optional Cursed Chest ambushes last 20 seconds and award each player a legendary item on a clear.

A standard Veteran climb includes ten special events across its 54 regular floors. The Swarm sends packs of smaller enemies. Elite Hunt and Double Trouble prioritize dangerous targets. Stampede warns before charging, Last Stand contracts the arena and Treasure Rush rewards breaking crates. Siege uses shield formations, Nightfall dims the arena, Mutations changes enemy traits and Survival shortens the timer by nine seconds. The opening banner explains the rule before enemies arrive. Existing runs keep their former event schedule.

Read the attack marks. Sidestep blades, spears and flankers. Move out of the hammer circle. Interrupt archers and riflemen up close. Dodge marked bombs, strike shields from the side and break a mason's wall or use it as cover. Weapons on enemies don't replace yours. Settings → Playtest → Encounter lab lets you choose an enemy, event, floor and boss phase.

Enemy arrivals accelerate during each wave. The opening 20 floors have a 15% density bonus, eased by 8% on floors 6–9 and 19. In the last two Hive fights, honey wears off 250 ms after leaving a puddle. The base budget increases by 10% on floors 21–40 and 15% on floors 41–59. Each additional player increases the enemy budget by 55% of the solo count and enemy health by 20% of base health. Starting on floor 11, regular enemies move and shoot faster as you climb. Arrivals favor opposite edges in pairs. Starting on floor 31, some existing arrivals can intercept a moving player. Look for the warning ahead of you. From floor 31, rush and volley elites arrive in pairs when space and time allow, with more frequent pairs above floor 50. All party sizes share the same wave times and per-player gold budget.

Solo boss HP stays fixed. For two, three and four players respectively, boss HP scales by 2.15×, 3.6× and 5× on floors 10 and 20, by 2.65×, 4.4× and 5.6× on floors 30 through 50, and by 2.45×, 4.05× and 5.4× on floor 60. In co-op, bosses on floors 30–60 can resist rapid opening damage after losing 10% HP. The health bar shows the current reduction, up to 65%. It fades with time and always ends within 26 seconds, or 55 seconds for the Convergence. Endless bosses retain their original scaling.

Mini-bosses expose their core after 55 seconds from floor 20 onward, and on floor 10 for melee parties. They take four times as much damage and their projectiles deal 7 more damage. The extra damage you deal does not grant extra lifesteal.

A regular floor pays up to 22–48 base gold per player. Around 30% is reserved for surviving. Defeating scheduled enemies earns the rest. Summons and enemies left alive pay no kill gold. From floor 3, regular waves can include elites with 75% more health. Pink outlines warn of six-way volleys. Orange outlines mark enemies that periodically rush you.

Clear a mini-boss and its summons to choose one free upgrade before automatically advancing. The three cards include two items and a mod or ability. Rare, epic and legendary base weights are 50, 35 and 15. Locked shop cards carry over. Floor 60 ends the run.

## Mini-boss floors

New campaigns open in the Foundry, Hive or Sunken Kingdom. Pick an unvisited destination after the first four guardians. Co-op votes have a timer, with ties settled by the shared seed. Portals show a modest loot preference. Progression, shops, evolution and boss health follow your current floor, while pets and discoveries follow the actual boss. After the fifth reward the stairs lead to Prism Sanctum. Existing pre-route checkpoints and original-route playtests retain the classic order.

Each region has five outdoor terraces, four dungeon floors and a guardian chamber. The skyline is outside the playable area. Keep moving when the gold warning rings appear.

The upper strip shows health, gold, floor and the survival countdown or boss health. The lower strip shows the area, local floor and ability cooldowns. Settings offers fullscreen on supported browsers.

On floors 6–10 of each region, stage hazards are active through the boss fight. Foundry fires erupt in clusters. Hive honey falls in sticky trails. The whole Frost Citadel floor is slippery. Marsh poison spreads outward, and Rift wells spiral inward before fading. The Sanctum draws on your journey. A gold ring gives one second of warning before a local hazard activates. Leave the marked area before the inner ring reaches the edge. Hazards vanish when combat ends.

| Region | Guardian | Attack |
| --- | --- | --- |
| Iron Foundry | The Butcher | Sidestep the marked rush and landing blast. Four shots fan out on impact, doubling below half health. |
| Amber Hive | Hive Mother | Dodge seven-stinger fans and swarms from both the queen and hive walls. Wall waves accelerate below half health. |
| Frost Citadel | The Warden | Turn across the predicted icicle fan, steer through shifting gaps and leave the marked ice fractures. |
| Blight Marsh | The Plagueheart | Slip through spore gaps and sidestep root strikes. Destroy pods before they fire. Change direction when blight appears ahead and lead contagion away from teammates. Overgrowth begins at 30% HP. |
| Void Rift | Void Walker | Change direction after the predicted portals lock. Slip through the collapsing ring and dodge the extra gate during the spiral. |
| Sunken Kingdom | Leviathan | Cut across the tide before the currents reverse. |
| Storm Peaks | Thunder Roc | Follow the gaps between successive lightning strikes. |
| Forgotten Sands | Pharaoh | Slip through the rotating rings and keep ahead of the dust clouds. |
| Ancient Wilds | Elder Treant | Find the opening before the root cage closes. |
| Clockwork City | Automaton | Use the conveyors to escape the sweeping crossfire. |
| Crimson Cathedral | Blood Bishop | Draw the guards away from empowering pools. |
| Bone Catacombs | Lich King | Hit the king for 2.5% of maximum health during the rite to interrupt it. Raised spirits give no wave rewards. |

Floor 60 pits you against **The Convergence**. The five guardians you actually defeated form its body, murals and attack rotation. Expect shorter recovery windows at half and quarter health. After 90 seconds, CORE EXPOSED makes the boss take quadruple damage and raises its projectile damage from 14 to 21. At two minutes, MELTDOWN raises the multiplier to 24× and projectile damage to 42. Lifesteal uses the damage before this bonus.

## Playtest

Open **Settings** on the main menu or press Escape in the bazaar or tower, then select **Playtest**. Each jump refills health and sets gold to 1,000.

- **Loadout** lets you select up to six weapon mods, adjust item stacks and equip abilities for free. Switching tabs keeps your picks. Back cancels them.
- **Bosses** starts a fight immediately, including the Warden without the shop.
- **Floors** follows normal progression, including the pre-fight shops every five floors.

Starting a new run clears all weapon mods, items and abilities.

## Secrets of the Tower

Solo runs save in this browser after combat clears, shop changes and shrine decisions. Continue shows the character and floor, with health, wallet and time below the menu. Leaving mid-fight restarts that fight. Starting a new campaign replaces the checkpoint after confirmation. Death and victory clear it. Playtest and online games leave it untouched. Undo history ends when reloading a shop.

The normal stairs roll a 12% chance of a secret room after each eligible floor, skipping the next floor after a room. Each ten-floor district has its own pool. Legendary trades, the Cursed Chest and the Royal Treasury start in the fifth district (Floor 41). Bosses and ambushes never roll a room. Reloading keeps the same encounter. The 38 rooms have three categories. Each point of Luck up to 75 shifts 0.2 percentage points from danger to benefits, using average Luck in co-op. The first five floors and the first room after danger draw only from the two safer categories. Each category cycles through its eligible rooms before repeating.

- Green (35% at zero Luck) offers equipment, upgrades and bonus games. Move your hero with WASD, the arrow keys or touch. Chase the Treasure Goblin and collect dropped coins, dodge rifle-jamming bolts in Sentry Run, or collect falling coins in the Golden Vault. Your rifle fires automatically within range.
- Gold (40%) offers optional trades. In co-op, the Cursed Chest and Timekeeper require a majority vote within 12 seconds. Timekeeper extends the next three regular waves and increases their XP and gold. Other offers are personal and allow 30 seconds in co-op.
- Red (25% at zero Luck) automatically starts a challenge or applies a curse. Curses expire before bosses. Each player handles their own challenge. Move with WASD or drag to dodge while firing automatically. Each hit costs 4% of max HP up to five hits and cannot kill you. Intercept the Tax Collector and land five rifle hits to save your gold.

The Blacksmith adds 10% damage per upgraded mod while equipped. The Forgotten Library offers one random unlearned ability for free and keeps both equipped abilities if slots are full. Room results show the reward or cost, including your new item count when applicable.

Shieldbearers block frontal shots. Watch for Burrower rings, Sniper lasers, Assassins' violet dash lines and suspicious chests. Defeat Summoners and Necromancers before they reinforce the wave. Reanimated enemies do not pay wave gold. Bosses wait for the entrance banner before attacking. Skip on the final cinematic goes directly to results.

## Player accounts and cloud saves

The hosted game uses Supabase Auth for email and password accounts. Players must use an approved email to sign up, choose a username, and play. Email ownership verification is currently disabled. Supabase enforces a unique username regardless of letter case. Fly checks the player profile before creating or joining a co-op room and sends its username to the lobby, shops, arena, and results.

Supabase stores signed-in settings, including joystick size and opacity, ability button position, haptics, and wake lock. It also stores the selected hero, collection and achievements, best runs, and the solo checkpoint. Guest settings are stored in the current browser. The browser reads from an account-scoped localStorage cache and writes changes to Supabase. Failed writes stay queued locally and retry. On the first approved sign-in in a browser, existing local saves seed any missing cloud entries for that account. Changes to different settings sync independently. If two devices edit the same entry before syncing, the last successful write wins. Mobile settings sync as a group, and the browser preference can seed a missing cloud entry for the account that originally claimed the local saves. The collection and solo checkpoint are also single entries.

For rollout:

1. Apply the migrations in `supabase/migrations`. In **Authentication → Auth Hooks**, set **Before User Created** to the Postgres function `public.check_signup_allowlist` before enabling public signup. This rejects unapproved emails before Supabase creates an account.
2. Add approved email addresses to `public.approved_players` through the Supabase dashboard. Enter addresses in lowercase. Players create their own accounts. Deleting a row blocks account data access and new co-op matches for that email.
3. Enable **Allow new users to sign up** under **Authentication → Sign In / Providers** and use `https://dougtato.fly.dev` as the Site URL. **Confirm email** is off for the current rollout, so signup sends no verification email. Configure custom SMTP before turning confirmation on for players outside the Supabase project team.
4. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on Fly when ready to require accounts. Use the project's `sb_publishable_` key. With both settings absent, the game runs in its existing guest mode. For Vite development with accounts, set the corresponding `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the client environment and use the same Supabase project on the server.

### Co-op friends

In Online Co-op, enter a player's exact username to send a friend request. The recipient can accept or decline it on the same screen. Accepted friends can see and join each other's open hosted lobbies. A lobby drops out of the list when it fills, starts the run, or loses its connected host. The lobby also has a shareable code for direct joins.

The friend migration stores requests in Supabase. Fly finds joinable rooms using the live room state and the signed-in player's accepted friendships. Friend activity refreshes while the co-op hub is open.

## Updating from a previous tower

Checkpoint v5 adds the mode and rules. Previous checkpoints keep their route and eligible owned equipment, including learned Mend. Saved challenge runs keep their original UTC key. Guest progress stays in browser storage. Signed-in collection, mastery and wardrobe data use the existing Supabase player storage and retry path. This release needs no new database table. Playtest is excluded from progression. To roll back, drain active sessions, revert the release squash and retain newer checkpoints until compatible code is running again. Avoid resuming a newer run under an older client.
