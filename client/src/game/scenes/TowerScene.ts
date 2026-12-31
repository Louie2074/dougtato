import { advanceFloor, floorNumber } from '../modes';
import { guardianKeys, originalRoute } from '../journey';
import { portals } from '../ui/portals';
import { choosePortal, portalOptions, themeFloor } from '../route';
import { bossPhoto } from '../ui/victory';
import { keepAwake } from '../mobile';
import { bossAftermath } from '../ui/details';
import { setActivity } from '../../playerAuth';
import { health, trackPlayer } from '../ui/tracking';
import { checkpoint, discard, type Resume } from '../checkpoint';
import { shrine, intro } from '../ui/secrets';
import { trialView } from '../ui/trials';
import { startTrial, stepTrial, steer, finishTrial } from '../trials';
import { type RoomResult, trial, category, offering, remember, rewardPreviews, SECRET_START_MS, choices, deal, grant, secretAt } from '../secrets';
import { bindStats, statsOpen } from '../ui/stats';
import { see, track as saveProgress } from '../collection';
import { GameScene } from '../display';
import { combatControls } from '../ui/controls';
import Phaser from 'phaser';
import { COMBAT_STEP, Combat, createFighter, fighterView, touchesStairs, type Fighter } from '../combat';
import { shopBefore } from '../data/floors';
import { stageMusic } from '../data/maps';
import { rollStock, type Stock } from '../data/stock';
import { leaveShop } from '../data/shopActions';
import { getRun } from '../run';
import { playMusic } from '../audio/sfx';
import { bindPause } from './PauseScene';
import { createHud } from '../ui/hud';
import { createCombatView } from '../ui/combatView';
import { drawArena } from '../ui/arena';
import { drawShop } from '../ui/shop';
import { button, label } from '../ui/style';

export class TowerScene extends GameScene {
  private combat?: Combat;
  private player!: Fighter;
  private overhead!: Phaser.GameObjects.Graphics;
  private view!: ReturnType<typeof createCombatView>;
  private hud!: ReturnType<typeof createHud>;
  private controls!: ReturnType<typeof combatControls>;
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

  private takeStairs() {
    if (this.phase !== 'cleared' || this.room || statsOpen(this) || !this.scene.isActive()) return;
    this.hud.hideContinue();
    const r = this.player.run;
    const entrance = this.ambush || r.flags.includes('room' + r.floor) ? -1 : secretAt(r.runId, r.floor, [r]);
    if (entrance < 0) this.advance();
    else this.enter(entrance);
  }

  private advance() {
    this.phase = 'ending';
    this.player.run.floor=advanceFloor(this.player.run);
    this.scene.restart({});
  }

  private enter(k: number) {
    const r = getRun();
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
      }, { note, done, cost, previews: done ? [] : rewardPreviews(r,k) });
    };
    if (automatic) {
      this.time.delayedCall(SECRET_START_MS, () => {
        if (!isTrial) return finish(deal(r, k, 0));
        this.room?.destroy();
        const t = startTrial(k, r);
        const screen = trialView(this, t, (x, y) => steer(t, x, y));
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

  create({ reward, shopped, cleared, ambush, stock, secret, training, portal }: Resume & { secret?: number; training?: boolean } = {}) {
    keepAwake(this);
    this.delay = 0;
    this.ambush = !!ambush;
    this.room = undefined;
    const run = getRun();
    setActivity(floorNumber(run));
    this.combat = undefined;
    this.shop = undefined;
    this.phase = 'playing';
    this.elapsed = 0;
    this.pause = bindPause(this);
    const theme=themeFloor(run), visited=run.route?.visited, keys=guardianKeys(visited);
    const options=portal && portalOptions(run);
    if(options){
      playMusic(this,'music-shop');
      portals(this,floorNumber(run),options,index=>{
        if(this.phase==='ending' || !choosePortal(run,index))return;
        this.phase='ending';
        run.floor=advanceFloor(run);
        const shopped=run.rules?.mode!=='rush';
        checkpoint(run,{shopped});
        this.scene.restart({shopped});
      });
      return;
    }
    const bazaar = run.floor === 0;
    if (bazaar || reward || (!shopped && shopBefore(run.floor))) {
      playMusic(this, reward ? stageMusic(theme, true) : 'music-shop');
      this.stock = stock ?? rollStock(run, 0, !!reward);
      if (!bazaar) saveProgress(run, 1, undefined, run.choices ? [] : this.stock.offers);
      this.renderShop();
      return;
    }

    this.hud = createHud(this, getRun, () => this.takeStairs());
    checkpoint(run, { shopped: true, ambush, cleared });
    drawArena(this,theme,run.floor%10!==0 && !cleared,undefined,run.route?.seed,keys,run.floor,floorNumber(run));
    this.player = createFighter(run);
    const practice = !!training && !!run.testing && run.floor === 1;
    const prior=cleared?run.route?.states.encounters:undefined;
    const fight = this.combat = new Combat(run.floor, () => [this.player], ambush, practice);
    if (practice) {
      run.hp = Math.ceil(run.maxHp / 2);
      const meter = label(this, 240, 29, '', 9, '#a0ffe1').setScrollFactor(0).setDepth(80)
        .setBackgroundColor('#171328').setPadding(5, 3);
      const initial = run.healing;
      this.time.addEvent({ delay: 150, loop: true, callback: () => {
        const stats = fight.practice!;
        const dps = Math.round(stats.samples.reduce((sum, hit) => sum + hit.amount, 0) / 5);
        meter.setText('TRAINING   5s DPS ' + dps + '   Crit damage ' + Math.round(stats.crit) + '   Healed ' + (run.healing - initial));
      } });
    }
    this.overhead = this.add.graphics().setDepth(20);
    this.view = createCombatView(this, () => theme, 'solo', () => this.ambush,()=>keys,()=>run.floor);
    const blur = () => {
      if (this.phase === 'playing' && this.scene.isActive() && !statsOpen(this)) this.pause();
    };
    const hidden = () => {
      if (document.hidden) blur();
    };
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
    });
    saveProgress(run);
    this.controls = combatControls(this, this.pause);
    bindStats(this, () => run);
    playMusic(this, stageMusic(theme, !!this.combat.boss));
    if (cleared) {
      if(run.route && prior!==undefined)run.route.states.encounters=prior;
      this.clearFloor();
    }
    if (this.combat.boss) {
      intro(this,run.floor,theme,visited,floorNumber(run));
      this.delay = 2000;
    }
    this.renderCombat();
    if (run.testing && secret !== undefined) this.enter(secret);
  }

  private renderShop() {
    const run = getRun();
    const bazaar = run.floor === 0;
    if (bazaar) {
      see(this.stock.offers,run);
      if(run.route)checkpoint(run,{stock:this.stock});
    }
    else checkpoint(run, { stock: this.stock, reward: this.stock.reward });
    this.shop?.destroy();
    this.shop = drawShop(
      this,
      run.floor,
      this.stock,
      () => {
        if (this.phase === 'ending') return;
        this.phase = 'ending';
        leaveShop(run, this.stock);
        if (bazaar) run.floor = advanceFloor(run);
        saveProgress(run);
        if (this.stock.reward && portalOptions(run)) {
          checkpoint(run,{portal:true});
          this.scene.restart({portal:true});
          return;
        }
        if (this.stock.reward) run.floor=advanceFloor(run);
        this.scene.restart({ shopped: !this.stock.reward });
      },
      this.pause,
      (stock) => {
        if (stock) {
          this.stock = stock;
          if (!bazaar) {
            if (stock.canUndo) see(stock.offers, run);
            else saveProgress(run, 1, undefined, run.choices ? [] : stock.offers);
          }
        }
        this.renderShop();
      },
    );
    if (bazaar) this.shop.add(button(this, 207, 17, 76, 'Back to menu', () => this.scene.start('MenuScene')));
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
    const { target, casting, x, y, fire } = this.controls.read(player, combat.enemies);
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
          this.takeStairs();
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
          const visited=player.run.route?.visited ?? originalRoute.slice();
          if(player.run.testing && player.run.practiceBiome && player.run.floor<=50)
            visited[player.run.floor/10-1]=player.run.practiceBiome;
          this.afterBoss(() => bossPhoto(this, player.run.floor, [fighterView(player,'',combat.time)],
            () => this.scene.restart({ reward: true }),visited,themeFloor(player.run),floorNumber(player.run)));
          return;
        }
        this.clearFloor();
        break;
      }
      this.phase = 'ending';
      if (!player.run.testing) discard();
      if (result === 'won') this.afterBoss(() => this.scene.start('EndScene', { won: true }));
      else {
        this.renderCombat(false);
        this.scene.pause();
        this.scene.launch('EndScene', { won: false, x: player.x - this.cameras.main.scrollX, y: player.y - this.cameras.main.scrollY, flip: Math.cos(aim) < 0 });
      }
      return;
    }
    this.renderCombat();
  }

  private afterBoss(next: () => void) {
    const fight=this.combat!;
    this.renderCombat();
    this.view.dissipate();
    bossAftermath(this,themeFloor(getRun()),[fight.boss!],next,guardianKeys(getRun().route?.visited));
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
    this.hud.refresh({
      theme:themeFloor(getRun()),visited:getRun().route?.visited,
      wave: combat.special?.view(combat.time),
      waveSeconds: combat.waveSeconds,
      loadout: player.loadout,
      cleared: this.phase === 'cleared' && !this.room,
      boss: combat.boss ? combat.bossHealth : undefined,
    });
  }
}
