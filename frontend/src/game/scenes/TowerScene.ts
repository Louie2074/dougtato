import { bindStats, statsOpen } from '../ui/stats';
import { see, track as saveProgress } from '../collection';
import { GameScene } from '../display';
import { combatControls } from '../ui/controls';
import Phaser from 'phaser';
import { COMBAT_STEP, Combat, createFighter, fighterView, touchesStairs, type Fighter } from '../combat';
import { shopBefore } from '../data/floors';
import { stageMusic } from '../data/maps';
import { rollStock, type Stock } from '../data/stock';
import { getRun, healPlayer } from '../run';
import { playMusic } from '../audio/sfx';
import { bindPause } from './PauseScene';
import { createBossHud, createHud, createLoadoutHud, type HudPanel } from '../ui/hud';
import { createCombatView } from '../ui/combatView';
import { drawArena } from '../ui/arena';
import { drawShop } from '../ui/shop';
import { label } from '../ui/style';

export class TowerScene extends GameScene {
  private combat?: Combat;
  private player!: Fighter;
  private view!: ReturnType<typeof createCombatView>;
  private hud!: HudPanel;
  private loadout!: ReturnType<typeof createLoadoutHud>;
  private bossHud?: ReturnType<typeof createBossHud>;
  private controls!: ReturnType<typeof combatControls>;
  private stairs!: Phaser.GameObjects.Text;
  private pause!: () => void;
  private shop?: Phaser.GameObjects.Container;
  private stock!: Stock;
  private elapsed = 0;
  private phase: 'playing' | 'cleared' | 'ending' = 'playing';

  constructor() { super('TowerScene'); }

  create({ reward, shopped }: { reward?: boolean; shopped?: boolean } = {}) {
    const run = getRun();
    this.combat = undefined;
    this.bossHud = undefined;
    this.shop = undefined;
    this.phase = 'playing';
    this.elapsed = 0;
    this.pause = bindPause(this);
    this.hud = createHud(this);
    if (reward || (!shopped && shopBefore(run.floor))) {
      playMusic(this, reward ? stageMusic(run.floor, true) : 'music-shop');
      if (!reward) healPlayer(25);
      this.stock = rollStock(run, 0, !!reward);
      saveProgress(run, 1, undefined, this.stock.offers);
      this.renderShop();
      return;
    }

    drawArena(this, run.floor, run.hero);
    this.player = createFighter(run);
    this.combat = new Combat(run.floor, () => [this.player]);
    this.view = createCombatView(this, () => run.floor);
    this.loadout = createLoadoutHud(this);
    this.stairs = label(this, 240, 175, 'Stairs unlocked', 8, '#f0d060').setDepth(40).setVisible(false);
    const blur = () => { if (this.phase === 'playing' && this.scene.isActive() && !statsOpen(this)) this.pause(); };
    const hidden = () => { if (document.hidden) blur(); };
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hidden);
    this.events.once('shutdown', () => {
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
    });
    saveProgress(run);
    this.controls = combatControls(this, this.pause);
    bindStats(this, () => run);
    if (this.combat.boss) this.bossHud = createBossHud(this, run.floor);
    playMusic(this, stageMusic(run.floor, !!this.combat.boss));
    this.renderCombat();
  }

  private renderShop() {
    const run = getRun();
    this.shop?.destroy();
    this.shop = drawShop(this, run.floor, this.stock, stock => {
      this.stock = stock;
      if (stock.canUndo) see(stock.offers, run);
      else saveProgress(run, 1, undefined, stock.offers);
      this.renderShop();
    }, () => this.renderShop(), () => {
      if (this.phase === 'ending') return;
      this.phase = 'ending';
      saveProgress(run);
      if (this.stock.reward) run.floor++;
      this.scene.restart({ shopped: !this.stock.reward });
    }, this.pause);
  }

  update(_time: number, delta: number) {
    const combat = this.combat;
    if (!combat || this.phase === 'ending' || statsOpen(this)) return;
    const player = this.player;
    const { target, casting, x, y, fire } = this.controls.read(player);
    const aim = Math.atan2(target.y - player.y, target.x - player.x);
    if (this.phase === 'playing') {
      if (casting[0]) combat.cast(player, 0, aim, target);
      if (casting[1]) combat.cast(player, 1, aim, target);
    }
    this.elapsed += Math.min(delta, 100);
    while (this.elapsed >= COMBAT_STEP) {
      this.elapsed -= COMBAT_STEP;
      const input = {
        x, y, aim, fire, at: combat.time,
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
      const before = combat.time;
      const result = combat.step(COMBAT_STEP);
      if (result !== 'playing' || Math.floor(before / 2000) !== Math.floor(combat.time / 2000))
        saveProgress(player.run, 1, result === 'won' ? 'won' : result === 'defeated' ? 'lost' : undefined);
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
    this.hud.refresh(combat.remaining);
    this.loadout.refresh(player.loadout!, player.loadout!.cooldowns);
    this.stairs.setVisible(this.phase === 'cleared');
    if (combat.boss) this.bossHud?.refresh(combat.boss.hp);
  }
}
