import Phaser from 'phaser';
import { COMBAT_STEP, Combat, createFighter, fighterView, touchesStairs, type Fighter } from '../combat';
import { floorKind } from '../data/floors';
import { randomMap } from '../data/maps';
import { minibossAt } from '../data/minibosses';
import { rollStock, type Stock } from '../data/stock';
import { getRun, healPlayer } from '../run';
import { playMusic } from '../audio/sfx';
import { bindPause } from './PauseScene';
import { createBossHud, createHud, createLoadoutHud, type HudPanel } from '../ui/hud';
import { createCombatView } from '../ui/combatView';
import { drawArena } from '../ui/arena';
import { drawShop } from '../ui/shop';
import { label } from '../ui/style';

export class TowerScene extends Phaser.Scene {
  private combat?: Combat;
  private player!: Fighter;
  private view!: ReturnType<typeof createCombatView>;
  private hud!: HudPanel;
  private loadout!: ReturnType<typeof createLoadoutHud>;
  private bossHud?: ReturnType<typeof createBossHud>;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'Q' | 'E', Phaser.Input.Keyboard.Key>;
  private stairs!: Phaser.GameObjects.Text;
  private shop?: Phaser.GameObjects.Container;
  private stock!: Stock;
  private elapsed = 0;
  private phase: 'playing' | 'cleared' | 'ending' = 'playing';

  constructor() { super('TowerScene'); }

  create({ reward, shopped }: { reward?: boolean; shopped?: boolean } = {}) {
    const run = getRun();
    const kind = floorKind(run.floor, shopped);
    this.combat = undefined;
    this.bossHud = undefined;
    this.shop = undefined;
    this.phase = 'playing';
    this.elapsed = 0;
    bindPause(this);
    drawArena(this, randomMap(), kind === 'boss' || kind === 'miniboss');
    this.hud = createHud(this);
    if (reward || kind === 'shop') {
      playMusic(this, reward ? 'music-boss' : 'music-shop');
      if (!reward) healPlayer(25);
      this.stock = rollStock(run, 0, !!reward);
      this.renderShop();
      return;
    }

    this.player = createFighter(run);
    this.combat = new Combat(run.floor, () => [this.player]);
    this.view = createCombatView(this);
    this.loadout = createLoadoutHud(this);
    this.stairs = label(this, 240, 175, 'Stairs unlocked', 8, '#f0d060').setDepth(40).setVisible(false);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,Q,E') as typeof this.keys;
    if (this.combat.boss) this.bossHud = createBossHud(this, run.floor);
    playMusic(this, this.combat.boss ? 'music-boss' : 'music-combat');
    this.renderCombat();
  }

  private renderShop() {
    const run = getRun();
    this.shop?.destroy();
    this.shop = drawShop(this, run.floor, this.stock, stock => {
      this.stock = stock;
      this.renderShop();
    }, () => this.renderShop(), () => {
      if (this.phase === 'ending') return;
      this.phase = 'ending';
      const fight = !this.stock.reward && !!minibossAt(run.floor);
      if (!fight) run.floor++;
      this.scene.restart({ shopped: fight });
    });
  }

  update(_time: number, delta: number) {
    const combat = this.combat;
    if (!combat || this.phase === 'ending') return;
    const player = this.player;
    const pointer = this.input.activePointer;
    const target = { x: pointer.x, y: pointer.y };
    const aim = Math.atan2(target.y - player.y, target.x - player.x);
    if (this.phase === 'playing') {
      if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) combat.cast(player, 0, aim, target);
      if (Phaser.Input.Keyboard.JustDown(this.keys.E)) combat.cast(player, 1, aim, target);
    }
    this.elapsed += Math.min(delta, 100);
    while (this.elapsed >= COMBAT_STEP) {
      this.elapsed -= COMBAT_STEP;
      const input = {
        x: Number(this.keys.D.isDown) - Number(this.keys.A.isDown),
        y: Number(this.keys.S.isDown) - Number(this.keys.W.isDown),
        aim, fire: pointer.isDown, at: combat.time,
      };
      player.input = input;
      if (this.phase === 'cleared') {
        combat.time += COMBAT_STEP;
        combat.movePlayer(player, input, COMBAT_STEP);
        if (touchesStairs(player)) {
          this.phase = 'ending';
          player.run.floor++;
          this.scene.restart({});
          return;
        }
        continue;
      }
      const result = combat.step(COMBAT_STEP);
      if (result === 'playing') continue;
      if (result === 'cleared') {
        if (combat.mini) {
          this.phase = 'ending';
          this.scene.restart({ reward: true });
          return;
        }
        this.phase = 'cleared';
        combat.shots = [];
        break;
      }
      this.phase = 'ending';
      if (result === 'won') this.scene.start('EndScene', { won: true });
      else {
        this.renderCombat(false);
        this.scene.pause();
        this.scene.launch('EndScene', { won: false, x: player.x, y: player.y, flip: Math.cos(aim) < 0 });
      }
      return;
    }
    this.renderCombat();
  }

  private renderCombat(showPlayer = true) {
    const combat = this.combat!;
    const player = fighterView(this.player, '', combat.time);
    this.view.render(showPlayer ? { solo: player } : {}, combat.entities(), this.phase === 'cleared',
      [...combat.sounds], combat.drainEffects());
    combat.sounds.clear();
    this.hud.refresh();
    this.loadout.refresh(player.loadout!, player.loadout!.cooldowns);
    this.stairs.setVisible(this.phase === 'cleared');
    if (combat.boss) this.bossHud?.refresh(combat.boss.hp);
  }
}
