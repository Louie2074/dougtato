import { setActivity } from '../../playerAuth';
import { health, trackPlayer } from '../ui/tracking';
import { checkpoint, discard, type Resume } from '../checkpoint';
import { shrine, intro } from '../ui/secrets';
import { trialView } from '../ui/trials';
import { startTrial, stepTrial, steer, finishTrial } from '../trials';
import { type RoomResult, trial, category, offering, remember, choices, deal, grant, secretAt } from '../secrets';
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
  private overhead!: Phaser.GameObjects.Graphics;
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

  constructor() {
    super('TowerScene');
  }

  private challenge?: (delta: number) => void;
  private room?: Phaser.GameObjects.Container;
  private ambush = false;
  private delay = 0;

  private clearFloor() {
    const r = getRun();
    this.phase = 'cleared';
    this.combat!.clearWave();
    if (this.ambush) {
      r.flags.push('room' + r.floor);
      this.controls.show(false);
      this.room = shrine(this, 2, [], () => this.advance(), { note: grant(r), done: true });
      saveProgress(r);
    }
    checkpoint(r, { cleared: true, shopped: true });
  }

  private advance() {
    this.phase = 'ending';
    this.player.run.floor++;
    this.scene.restart({});
  }

  private enter() {
    const r = getRun();
    const k = secretAt(r.runId, r.floor, [r]);
    const isTrial = trial(k);
    const automatic = isTrial || category(k) === 2;
    this.controls.show(false);
    remember(r, k);
    const cost = offering(r, k);
    const finish = (result: RoomResult) => {
      this.challenge = undefined;
      r.flags.push('room' + r.floor);
      checkpoint(r, { cleared: true, shopped: true });
      saveProgress(r);
      show(result, true);
    };
    const show = (note: RoomResult, done = false) => {
      this.room?.destroy();
      const list = done || automatic ? [] : choices(r, k);
      this.room = shrine(this, k, list, (i) => {
        if (i < 0) {
          this.advance();
          return;
        }
        const result = deal(r, k, i);
        if (!result) return show('Cannot afford this offering');
        if (k === 2) {
          this.phase = 'ending';
          this.scene.restart({ ambush: true, shopped: true });
          return;
        }
        finish(result);
      }, { note, done, cost });
    };
    if (automatic) {
      this.time.delayedCall(3000, () => {
        if (!isTrial) return finish(deal(r, k, 0));
        this.room?.destroy();
        const t = startTrial(k, r);
        const screen = trialView(this, t, (x, y, fire) => steer(t, x, y, fire));
        this.room = screen.root;
        let elapsed = 0;
        this.challenge = (delta) => {
          elapsed += Math.min(150, delta);
          while (elapsed >= 50) {
            elapsed -= 50;
            if (stepTrial(t)) return finish(finishTrial(r, t));
          }
          screen.draw(t);
        };
      });
    }
    show(r.gold + ' gold  ·  ' + r.hp + '/' + r.maxHp + ' HP');
  }

  create({ reward, shopped, cleared, ambush, stock }: Resume = {}) {
    this.delay = 0;
    this.ambush = !!ambush;
    this.room = undefined;
    const run = getRun();
    setActivity(run.floor);
    this.combat = undefined;
    this.bossHud = undefined;
    this.shop = undefined;
    this.phase = 'playing';
    this.elapsed = 0;
    this.pause = bindPause(this);
    this.hud = createHud(this);
    if (reward || (!shopped && shopBefore(run.floor))) {
      playMusic(this, reward ? stageMusic(run.floor, true) : 'music-shop');
      if (!reward && !stock) healPlayer(25);
      this.stock = stock ?? rollStock(run, 0, !!reward);
      saveProgress(run, 1, undefined, run.choices ? [] : this.stock.offers);
      this.renderShop();
      return;
    }

    checkpoint(run, { shopped: true, ambush, cleared });
    drawArena(this, run.floor, run.floor % 10 !== 0 && !cleared);
    this.player = createFighter(run);
    this.combat = new Combat(run.floor, () => [this.player], ambush);
    this.overhead = this.add.graphics().setDepth(20);
    this.view = createCombatView(this, () => run.floor, 'solo', () => this.ambush);
    this.loadout = createLoadoutHud(this);
    this.stairs = label(this, 240, 175, 'Stairs unlocked', 8, '#f0d060').setDepth(40).setVisible(false);
    const blur = () => {
      if (this.phase === 'playing' && this.scene.isActive() && !statsOpen(this)) this.pause();
    };
    const hidden = () => {
      if (document.hidden) blur();
    };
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
    if (cleared) this.clearFloor();
    if (this.combat.boss) {
      intro(this, run.floor);
      this.delay = 2000;
    }
    this.renderCombat();
  }

  private renderShop() {
    const run = getRun();
    checkpoint(run, { stock: this.stock, reward: this.stock.reward });
    this.shop?.destroy();
    this.shop = drawShop(
      this,
      run.floor,
      this.stock,
      (stock) => {
        this.stock = stock;
        if (stock.canUndo) see(stock.offers, run);
        else saveProgress(run, 1, undefined, run.choices ? [] : stock.offers);
        this.renderShop();
      },
      () => this.renderShop(),
      () => {
        if (this.phase === 'ending') return;
        this.phase = 'ending';
        saveProgress(run);
        if (this.stock.reward) run.floor++;
        this.scene.restart({ shopped: !this.stock.reward });
      },
      this.pause,
    );
  }

  update(_time: number, delta: number) {
    if (this.room) return this.challenge?.(delta);
    if (this.delay > 0) {
      this.delay -= Math.min(delta, 100);
      return;
    }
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
        x,
        y,
        aim,
        fire,
        at: combat.time,
      };
      player.input = input;
      if (this.phase === 'cleared') {
        combat.time += COMBAT_STEP;
        combat.movePlayer(player, input, COMBAT_STEP);
        if (touchesStairs(player)) {
          const r = player.run;
          if (!this.ambush && !r.flags.includes('room' + r.floor) && secretAt(r.runId, r.floor, [r]) >= 0) this.enter();
          else this.advance();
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
        this.clearFloor();
        break;
      }
      this.phase = 'ending';
      if (!player.run.testing) discard();
      if (result === 'won') this.scene.start('EndScene', { won: true });
      else {
        this.renderCombat(false);
        this.scene.pause();
        this.scene.launch('EndScene', { won: false, x: player.x - this.cameras.main.scrollX, y: player.y - this.cameras.main.scrollY, flip: Math.cos(aim) < 0 });
      }
      return;
    }
    this.renderCombat();
  }

  private renderCombat(showPlayer = true) {
    const combat = this.combat!;
    const player = fighterView(this.player, '', combat.time);
    trackPlayer(this, player);
    this.overhead.clear();
    if (showPlayer) health(this.overhead, player, player.hp <= player.maxHp / 4 ? 0xff5968 : 0x78e4b4, this.cameras.main.scrollY);
    this.view.render(
      showPlayer ? { solo: player } : {},
      combat.entities(),
      this.phase === 'cleared',
      [...combat.sounds],
      combat.drainEffects(),
    );
    combat.sounds.clear();
    this.hud.refresh(combat.waveSeconds);
    this.loadout.refresh(player.loadout!, player.loadout!.cooldowns);
    this.stairs.setVisible(this.phase === 'cleared');
    if (combat.boss) {
      const { hp, maxHp, partnerHp } = combat.bossHealth;
      this.bossHud?.refresh(hp, maxHp, partnerHp);
    }
  }
}
