import Phaser from 'phaser';
import { ENEMIES, pickEnemy, scaledHp, waveSize, type EnemyDef, type EnemyId } from '../data/enemies';
import { abilities, type Ability, itemCount } from '../data/gear';
import { finalBoss, minibosses, minibossAt } from '../data/minibosses';
import { floorKind } from '../data/floors';
import { randomMap } from '../data/maps';
import { rollStock, type Stock } from '../data/stock';
import { heroes, damageFactor, getRun, gunStats, healPlayer, stacks } from '../run';
import { playMusic, playSfx } from '../audio/sfx';
import { bindPause } from './PauseScene';
import { createHud, type HudPanel } from '../ui/hud';
import { drawShop } from '../ui/shop';

const powers = Object.values(minibosses);

type EnemySprite = Phaser.Physics.Arcade.Sprite & {
  def: EnemyDef | { id: 'boss'; hp: number; speed: number; damage: number; gold: number; scale: number };
  hp: number;
  frozenUntil: number;
  elite?: { kind: 'volley' | 'rush'; outline: Phaser.GameObjects.Image[]; next: number };
  poisonTick?: number;
  pull?: { x: number; y: number; until: number };
  poisonRemainingMs: number;
  nextShot: number;
  nextSpecial: number;
};

type BulletSprite = Phaser.Physics.Arcade.Sprite & {
  damage: number;
  pierce: number;
  born: number;
  lastHit?: EnemySprite;
};

export class TowerScene extends Phaser.Scene {
  private itemLabel!: Phaser.GameObjects.Text;
  private player!: Phaser.Physics.Arcade.Sprite;
  private gun!: Phaser.GameObjects.Image;
  private trails!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private stairs?: Phaser.Physics.Arcade.Image;
  private hud!: HudPanel;
  private pending = 0;
  private lastFire = 0;
  private abilityKeys: Phaser.Input.Keyboard.Key[] = [];
  private cooldowns = [0, 0];
  private sprint = 0;
  private guard = 0;
  private dashing = false;
  private regen = 0;
  private abilityText!: Phaser.GameObjects.Text;
  private ending = false;
  private invulnUntil = 0;

  private shopUi?: Phaser.GameObjects.Container;
  private shopOffers!: Stock;
  private boss?: EnemySprite;
  private mini?: ReturnType<typeof minibossAt>;
  private bossBars: Phaser.GameObjects.Rectangle[] = [];
  private bossTitle?: Phaser.GameObjects.Text;
  private attackIndex = 0;
  private stingerTime = 0;
  private charge?: { angle: number; start: number };
  private zones: {
    ring: Phaser.GameObjects.Arc;
    core: Phaser.GameObjects.Arc;
    gravity: boolean;
    active: boolean;
  }[] = [];
  private cleared = false;

  constructor() {
    super('TowerScene');
  }

  create(data: { shopped?: boolean; reward?: boolean }): void {
    const run = getRun();
    const kind = floorKind(run.floor, data.shopped);
    this.mini = kind === 'miniboss' ? minibossAt(run.floor) : undefined;
    this.charge = undefined;
    this.zones = [];
    this.bossBars = [];
    this.bossTitle = undefined;
    this.attackIndex = 0;
    this.stingerTime = this.time.now + 900;
    this.ending = false;
    this.invulnUntil = 0;
    this.lastFire = 0;

    this.pending = 0;
    this.cleared = false;
    this.boss = undefined;
    this.stairs = undefined;
    this.shopUi = undefined;
    this.drawArena();
    this.hud = createHud(this);

    bindPause(this);
    playMusic(
      this,
      kind === 'shop' ? 'music-shop' : kind === 'boss' || this.mini ? 'music-boss' : 'music-combat',
    );

    if (data.reward) {
      const reward = rollStock(run, 0, true);
      this.shopOffers = reward;
      this.shopUi = drawShop(
        this,
        run.floor,
        reward,
        () => {},
        () => {},
        () => {
          if (this.ending) return;
          this.ending = true;
          run.floor++;
          this.scene.restart({});
        },
      );
      return;
    }
    if (kind === 'shop') {
      this.openShopFloor();
      this.refreshHud();
      return;
    }

    this.spawnPlayer();
    this.cooldowns = [0, 0];
    this.sprint = this.guard = this.regen = 0;
    this.dashing = false;
    this.abilityKeys = ['Q', 'E'].map((key) => this.input.keyboard!.addKey(key));
    this.abilityText = this.add
      .text(5, 252, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#e3c4ff',
        backgroundColor: '#19152b',
        padding: { x: 4, y: 2 },
      })
      .setDepth(41);
    this.itemLabel = this.add
      .text(5, 237, 'ITEMS  x' + itemCount(run.items), {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#78e4b4',
        backgroundColor: '#19152b',
        padding: { x: 4, y: 2 },
      })
      .setDepth(41);
    this.trails = this.add.graphics().setDepth(6);
    if (!this.anims.exists('boom')) {
      this.anims.create({
        key: 'boom',
        frames: this.anims.generateFrameNumbers('boom', { start: 0, end: 3 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    this.sparks = this.add
      .particles(0, 0, 'bullet', {
        emitting: false,
        maxAliveParticles: 120,
        speed: { min: 28, max: 85 },
        lifespan: 320,
        scale: { start: 0.9, end: 0 },
        gravityY: 110,
        tint: [0xff7445, 0xffce51, 0xfff2bf],
      })
      .setDepth(11);
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group();
    this.enemyShots = this.physics.add.group();
    const stats = gunStats();
    if (stats.bounce) {
      this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_BOUNDS, (body: Phaser.Physics.Arcade.Body) => {
        const bullet = body.gameObject as BulletSprite;
        if (!this.bullets.contains(bullet)) {
          return;
        }
        playSfx(this, 'bounce', 0.22);
      });
    }

    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<
      'W' | 'A' | 'S' | 'D',
      Phaser.Input.Keyboard.Key
    >;

    this.physics.add.overlap(this.bullets, this.enemies, (bullet, enemy) => {
      this.hitEnemy(bullet as BulletSprite, enemy as EnemySprite);
    });
    this.physics.add.overlap(this.player, this.enemies, (_player, enemy) => {
      const target = enemy as EnemySprite;
      if (this.time.now < this.invulnUntil || !target.active) return;
      this.hurtPlayer(target.def.damage);
    });
    this.physics.add.overlap(this.player, this.enemyShots, (_player, shot) => {
      shot.destroy();
      this.hurtPlayer(8 + Math.floor(run.floor / 10));
    });

    if (kind === 'boss' || this.mini) {
      this.spawnBoss();
    } else {
      this.spawnWave();
    }
    this.refreshHud();
  }

  update(time: number, delta: number): void {
    if (this.ending) return;
    if (this.shopUi || !this.player?.active) {
      this.refreshHud();
      return;
    }

    getRun().time += delta;
    this.updateAbilities(delta);
    this.movePlayer();
    this.aimAndFire(time);
    this.updateEnemies(time, delta);
    this.updateBullets(time);

    this.checkClear();
    this.refreshHud();
  }

  private drawArena(): void {
    const theme = randomMap();
    const { width, height } = this.scale;
    for (let y = 0; y < height; y += 16) {
      for (let x = 0; x < width; x += 16) {
        this.add.image(x, y, theme.tile).setOrigin(0).setTint(theme.tint);
      }
    }
    for (let i = 0; i < 10; i += 1) {
      const edge = i % 2 === 0;
      const x = edge ? Phaser.Math.Between(8, 40) : Phaser.Math.Between(width - 40, width - 8);
      const y = Phaser.Math.Between(24, height - 16);
      this.add.image(x, y, theme.prop).setDepth(1);
    }
    this.add
      .text(width - 8, this.mini || floorKind(getRun().floor) === 'boss' ? height - 15 : 5, theme.name, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#f4f0e6',
      })
      .setOrigin(1, 0)
      .setDepth(40);
  }

  private openShopFloor(): void {
    const run = getRun();
    run.hp = Math.min(run.maxHp, run.hp + 25);
    this.shopOffers = rollStock(run);
    this.openShopOffers();
  }

  private openShopOffers(): void {
    const run = getRun();
    this.shopUi?.destroy();
    this.shopUi = drawShop(
      this,
      run.floor,
      this.shopOffers,
      () => {
        this.shopOffers = rollStock(run, this.shopOffers.refreshes + 1);
        this.openShopOffers();
      },
      () => this.openShopOffers(),
      () => {
        const fight = !!minibossAt(run.floor);
        if (!fight) run.floor += 1;
        this.scene.restart({ shopped: fight });
      },
    );
  }

  private spawnPlayer(): void {
    const stats = gunStats();
    this.player = this.physics.add.sprite(this.scale.width / 2, this.scale.height / 2, 'player');
    this.player.setCollideWorldBounds(true).setDepth(10).setScale(1.6);
    const radius = Math.max(1, 6 * 0.7 ** stacks('tiny'));
    this.player.setCircle(radius, 8 - radius, 8 - radius);
    this.player.setTint(heroes[getRun().hero].tint);
    this.gun = this.add.image(this.player.x, this.player.y, 'gun').setDepth(11);
    this.player.setMaxVelocity(stats.moveSpeed, stats.moveSpeed);
  }

  private spawnWave(): void {
    const floor = getRun().floor;
    const count = waveSize(floor);
    this.pending = count;
    for (let i = 0; i < count; i += 1) {
      this.time.delayedCall(200 + i * 180, () => {
        if (!this.sys.isActive()) {
          return;
        }
        const enemy = this.spawnEnemy(pickEnemy(floor).id);
        if (floor >= 3 && Math.random() < 0.035 + floor * 0.0015) this.makeElite(enemy);
        this.pending -= 1;
      });
    }
  }

  private spawnEnemy(id: EnemyId, x?: number, y?: number): EnemySprite {
    const def = ENEMIES[id];
    const floor = getRun().floor;
    const pos = this.edgePoint();
    const enemy = this.physics.add.sprite(x ?? pos.x, y ?? pos.y, def.id) as EnemySprite;
    enemy.def = def;
    enemy.hp = scaledHp(def.hp, floor);
    enemy.frozenUntil = 0;
    enemy.poisonRemainingMs = 0;
    enemy.nextShot = 0;
    enemy.nextSpecial = 0;
    enemy.setScale(def.scale * 1.45).setDepth(8);
    enemy.setCollideWorldBounds(true);
    this.enemies.add(enemy);
    return enemy;
  }

  private makeElite(enemy: EnemySprite) {
    const kind = Math.random() < 0.5 ? 'volley' : 'rush';
    const color = kind === 'volley' ? 0xff62ee : 0xffb12d;
    enemy.hp = Math.ceil(enemy.hp * 1.75);
    const outline = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ].map(([dx, dy]) =>
      this.add
        .image(enemy.x + dx, enemy.y + dy, enemy.texture.key)
        .setDepth(7)
        .setScale(enemy.scale)
        .setTint(color)
        .setTintMode(Phaser.TintModes.FILL),
    );
    enemy.elite = { kind, outline, next: this.time.now + 1400 };
    enemy.once('destroy', () => outline.forEach((edge) => edge.destroy()));
  }

  private spawnBoss(): void {
    const floor = getRun().floor;
    const mini = this.mini;
    const boss = this.physics.add.sprite(
      this.scale.width / 2,
      mini ? 65 : 74,
      mini?.key ?? 'boss',
    ) as EnemySprite;
    boss.hp = mini?.hp ?? finalBoss.hp;
    boss.def = {
      id: 'boss',
      hp: boss.hp,
      speed: mini ? 24 : 22,
      damage: mini ? 10 + floor / 5 : 18,
      gold: mini ? 30 + floor : 80,
      scale: mini ? 1.8 : 1.6,
    };
    this.add.rectangle(364, 18, 224, 28, 0x171328, 0.96).setDepth(39);
    this.bossTitle = this.add
      .text(364, 12, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: mini?.color ?? finalBoss.color,
      })
      .setOrigin(0.5)
      .setDepth(40);
    this.add.rectangle(364, 24, 210, 6, 0x43354c).setDepth(39);
    const segments = mini ? [mini] : [...powers].reverse();
    let left = 259;
    for (const part of segments) {
      const width = (210 * part.hp) / boss.hp;
      this.bossBars.push(
        this.add
          .rectangle(left, 24, width, 6, parseInt(part.color.slice(1), 16))
          .setOrigin(0, 0.5)
          .setDepth(40),
      );
      left += width;
    }
    boss.frozenUntil = 0;
    boss.poisonRemainingMs = 0;
    boss.nextShot = 0;
    boss.nextSpecial = this.time.now + 1100;
    boss.setScale(boss.def.scale).setDepth(9).setCollideWorldBounds(true);
    this.enemies.add(boss);
    boss.setCollideWorldBounds(true).setCircle(mini ? 8 : 13, mini ? 2 : 3, 1);
    this.boss = boss;
  }

  private edgePoint(): { x: number; y: number } {
    const { width, height } = this.scale;
    const side = Phaser.Math.Between(0, 3);
    if (side === 0) return { x: Phaser.Math.Between(12, width - 12), y: 18 };
    if (side === 1) return { x: Phaser.Math.Between(12, width - 12), y: height - 12 };
    if (side === 2) return { x: 12, y: Phaser.Math.Between(24, height - 12) };
    return { x: width - 12, y: Phaser.Math.Between(24, height - 12) };
  }

  private updateAbilities(delta: number): void {
    this.sprint = Math.max(0, this.sprint - delta);
    this.guard = Math.max(0, this.guard - delta);
    this.regen += delta;
    if (this.regen >= 4000) {
      healPlayer(stacks('bandage'));
      this.regen -= 4000;
    }
    const slots = getRun().equipped.map((id, i) => {
      this.cooldowns[i] = Math.max(0, this.cooldowns[i] - delta);
      const pressed = Phaser.Input.Keyboard.JustDown(this.abilityKeys[i]);
      const key = i === 0 ? 'Q' : 'E';
      if (!id) return key + '  -';
      if (pressed && !this.cooldowns[i] && this.cast(id)) {
        this.cooldowns[i] = (abilities[id][2] * 1000) / (1 + stacks('clock') * 0.1);

        playSfx(this, 'nova', 0.24);
      }
      return (
        key +
        ' ' +
        abilities[id][0] +
        ' ' +
        (this.cooldowns[i] ? Math.ceil(this.cooldowns[i] / 1000) + 's' : 'OK')
      );
    });
    this.gun.setTint(this.guard ? 0x98baff : this.sprint ? 0x78e4b4 : 0xffffff);
    this.abilityText.setText('ABILITIES   ' + slots.join('   /   '));
  }

  private cast(id: Ability): boolean {
    const { x, y } = this.player;
    const aim = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const power = 8 * stacks('battery');
    const protect = (ms: number) => {
      this.invulnUntil = Math.max(this.invulnUntil, this.time.now + ms);
      const aura = this.add.circle(x, y, 14, 0x73dfff, 0.12).setStrokeStyle(1, 0x73dfff).setDepth(12);
      this.tweens.add({
        targets: aura,
        alpha: 0.2,
        duration: ms,
        onUpdate: () => aura.setPosition(this.player.x, this.player.y),
        onComplete: () => aura.destroy(),
      });
    };
    switch (id) {
      case 'blink': {
        if (this.dashing) return false;
        const step = new Phaser.Math.Vector2(aim.x - x, aim.y - y).limit(85);
        this.player.body!.reset(
          Phaser.Math.Clamp(x + step.x, 12, 468),
          Phaser.Math.Clamp(y + step.y, 12, 258),
        );
        protect(350);
        this.flash(x, y, 16, 0xcaa0ff);
        break;
      }
      case 'shield':
        protect(3000);
        break;
      case 'heal':
        if (getRun().hp >= getRun().maxHp) return false;
        healPlayer(30);
        this.flash(x, y, 24, 0x78e4b4);
        break;
      case 'pulse':
        this.flash(x, y, 80, 0xb698ff);
        this.splash(x, y, 80, 45 + power);
        break;
      case 'frost':
        for (const child of this.enemies.getChildren()) {
          const enemy = child as EnemySprite;
          if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) <= 80) this.freezeEnemy(enemy, 3000);
        }
        this.flash(x, y, 80, 0x75d5ff);
        break;
      case 'dash':
        if (this.dashing) return false;
        this.fireDash(x, y, aim, 6 + power / 4);
        protect(260);
        break;
      case 'guard':
        this.guard = 6000;
        this.flash(x, y, 20, 0x98baff);
        break;
      case 'purge':
        for (const child of [...this.enemyShots.getChildren()]) {
          const shot = child as Phaser.Physics.Arcade.Sprite;
          if (Phaser.Math.Distance.Between(x, y, shot.x, shot.y) <= 110) shot.destroy();
        }
        protect(1000);
        this.flash(x, y, 110, 0xffdd98);
        break;
      case 'sprint':
        this.sprint = 4000;
        this.flash(x, y, 20, 0x78e4b4);
        break;
      case 'renew':
        this.time.addEvent({
          delay: 1000,
          repeat: 4,
          callback: () => {
            healPlayer(10);
            this.flash(this.player.x, this.player.y, 16, 0x78e4b4);
          },
        });
        break;
    }
    return true;
  }

  private fireDash(x: number, y: number, aim: Phaser.Math.Vector2, damage: number): void {
    const step = new Phaser.Math.Vector2(aim.x - x, aim.y - y).limit(100);
    const endX = Phaser.Math.Clamp(x + step.x, 12, 468);
    const endY = Phaser.Math.Clamp(y + step.y, 12, 258);
    const path = new Phaser.Geom.Line(x, y, x, y);
    const flames = this.add.graphics().setDepth(2);
    this.dashing = true;
    this.player.setVelocity(0);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 160,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        path.x2 = x + (endX - x) * t;
        path.y2 = y + (endY - y) * t;
        this.player.body!.reset(path.x2, path.y2);
      },
      onComplete: () => {
        this.dashing = false;
      },
    });
    // Draw and damage along one segment so overlapping flames only hit once per tick.
    let tick = 0;
    this.time.addEvent({
      delay: 50,
      repeat: 59,
      callback: () => {
        tick++;
        flames.clear().lineStyle(12, 0xd53413, 0.55).strokeLineShape(path);
        const count = Math.ceil(Phaser.Geom.Line.Length(path) / 4);
        for (let i = 0; i <= count; i++) {
          const point = path.getPoint(i / Math.max(count, 1));
          const h = Phaser.Math.Between(4, 12);
          flames.fillStyle(0xff671c).fillRect(point.x - 2, point.y - h, 5, h + 3);
          flames.fillStyle(0xffdc53).fillRect(point.x - 1, point.y - h / 2, 3, h / 2 + 1);
        }
        if (tick % 5 === 0) {
          for (const child of [...this.enemies.getChildren()]) {
            const enemy = child as EnemySprite;
            if (
              enemy.active &&
              Phaser.Geom.Intersects.LineToCircle(path, new Phaser.Geom.Circle(enemy.x, enemy.y, 10))
            ) {
              this.damageEnemy(enemy, damage);
              if (enemy.hp <= 0) this.killEnemy(enemy);
            }
          }
        }
        if (tick === 60) flames.destroy();
      },
    });
  }

  private movePlayer(): void {
    if (this.dashing) {
      this.gun.setPosition(this.player.x, this.player.y);
      return;
    }
    const speed = gunStats().moveSpeed * (this.sprint ? 2 : 1);
    this.player.setMaxVelocity(speed, speed);
    const vx = (this.wasd.D.isDown ? 1 : 0) - (this.wasd.A.isDown ? 1 : 0);
    const vy = (this.wasd.S.isDown ? 1 : 0) - (this.wasd.W.isDown ? 1 : 0);
    const vec = new Phaser.Math.Vector2(vx, vy).normalize().scale(speed);
    for (const { ring: zone, gravity, active } of this.zones) {
      if (!active) continue;
      const pull = new Phaser.Math.Vector2(zone.x - this.player.x, zone.y - this.player.y);
      if (pull.length() > zone.radius) continue;
      if (gravity) {
        if (pull.length() < 12) this.hurtPlayer(12);
        vec.add(pull.normalize().scale(46));
      } else {
        this.hurtPlayer(6);
      }
    }
    this.player.setVelocity(vec.x, vec.y);
    this.gun.setPosition(this.player.x, this.player.y);
  }

  private aimAndFire(time: number): void {
    const pointer = this.input.activePointer;
    const aim = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, aim.x, aim.y);
    this.gun.setRotation(angle);
    this.player.setFlipX(aim.x < this.player.x);
    if (!pointer.isDown) {
      return;
    }
    const stats = gunStats();
    if (time - this.lastFire < stats.fireDelay) {
      return;
    }
    this.lastFire = time;
    playSfx(this, stats.homing ? 'homing' : stats.split ? 'split' : 'shot', 0.28);
    this.fireBullet(angle);
    if (stats.rear) this.fireBullet(angle + Math.PI);
    if (stats.burst) this.time.delayedCall(120, () => this.fireBullet(angle));
    if (stats.split) {
      this.fireBullet(angle + 0.22);
    }
  }

  private fireBullet(angle: number): void {
    const { x, y } = this.player;
    const stats = gunStats();
    const bullet = this.physics.add.sprite(x, y, 'bullet') as BulletSprite;
    bullet.damage = stats.damage;
    bullet.pierce = stats.pierce;
    bullet.born = this.time.now;
    bullet.setDepth(12);
    this.bullets.add(bullet);
    if (stats.wide) bullet.setScale(2);
    this.physics.velocityFromRotation(angle, stats.bulletSpeed, bullet.body!.velocity);
    if (stats.bounce) {
      bullet.setCollideWorldBounds(true, 1, 1, true);
      bullet.setBounce(1, 1);
    }
  }

  private updateBullets(time: number): void {
    const stats = gunStats();
    this.trails.clear();
    const color = stats.poison
      ? 0x95ff54
      : stats.freeze
        ? 0x70ebff
        : stats.explode
          ? 0xff7842
          : stats.chain
            ? 0x9fafff
            : stats.homing || stats.blackhole
              ? 0xe48aff
              : 0xffd672;
    for (const child of this.bullets.getChildren()) {
      const bullet = child as BulletSprite;
      if (!bullet.active) {
        continue;
      }
      const { x, y } = bullet;
      const velocity = bullet.body!.velocity;
      this.trails.lineStyle(2, color, 0.38).lineBetween(x, y, x - velocity.x * 0.065, y - velocity.y * 0.065);
      this.trails.lineStyle(1, color, 0.95).lineBetween(x, y, x - velocity.x * 0.035, y - velocity.y * 0.035);
      if (stats.homing) {
        const target = this.nearestEnemy(bullet.x, bullet.y);
        if (target) {
          const desired = Phaser.Math.Angle.Between(bullet.x, bullet.y, target.x, target.y);
          const current = bullet.body!.velocity.angle();
          const next = Phaser.Math.Angle.RotateTo(current, desired, 0.08);
          this.physics.velocityFromRotation(next, gunStats().bulletSpeed, bullet.body!.velocity);
        }
      }
      const tooOld = time - bullet.born > 1800 + 600 * stacks('range');
      const out =
        bullet.x < -8 || bullet.y < -8 || bullet.x > this.scale.width + 8 || bullet.y > this.scale.height + 8;
      if (tooOld || (out && !stats.bounce)) {
        bullet.destroy();
      }
    }

    for (const child of this.enemyShots.getChildren()) {
      const shot = child as Phaser.Physics.Arcade.Sprite;
      if (!shot.active) {
        continue;
      }
      if (shot.x < -8 || shot.y < -8 || shot.x > this.scale.width + 8 || shot.y > this.scale.height + 8) {
        shot.destroy();
      }
    }
  }

  private updateEnemies(time: number, delta: number): void {
    for (const child of this.enemies.getChildren()) {
      const enemy = child as EnemySprite;
      if (!enemy.active) {
        continue;
      }
      enemy.elite?.outline.forEach((edge, i) =>
        edge.setPosition(
          enemy.x + (i === 0 ? -1 : i === 1 ? 1 : 0),
          enemy.y + (i === 2 ? -1 : i === 3 ? 1 : 0),
        ),
      );
      if (enemy.poisonRemainingMs > 0) {
        const elapsed = Math.min(delta, enemy.poisonRemainingMs);
        enemy.poisonRemainingMs -= elapsed;
        const tick = 2.4 * (elapsed / 1000) * damageFactor();
        getRun().damage += Math.min(tick, Math.max(0, enemy.hp));
        enemy.hp -= tick;
        enemy.poisonTick = (enemy.poisonTick ?? 0) + tick;
        if (enemy.poisonTick >= 1.2 || enemy.poisonRemainingMs === 0 || enemy.hp <= 0) {
          if (enemy.poisonTick >= 0.05) {
            this.floatText(enemy, enemy.poisonTick.toFixed(1), '#adff69');
          }
          enemy.poisonTick = 0;
        }
        if (enemy.hp <= 0) {
          this.killEnemy(enemy);
          continue;
        }
      }
      if (enemy.pull && time < enemy.pull.until) {
        const { x, y } = enemy.pull;
        enemy.setVelocity((x - enemy.x) * 9, (y - enemy.y) * 9);
        continue;
      }
      if (enemy.frozenUntil > time) {
        enemy.setVelocity(0, 0);
        enemy.setTint(0x88ccee);
        continue;
      }
      enemy.clearTint();

      const id = enemy.def.id;
      if (id === 'boss') {
        this.updateBoss(enemy, time);
        continue;
      }

      const elite = enemy.elite;
      if (elite && time >= elite.next) {
        elite.next = time + 2800;
        if (elite.kind === 'volley') {
          this.flash(enemy.x, enemy.y, 18, 0xff62ee);
          for (let i = 0; i < 6; i++) this.enemyFireAngle(enemy, (i * Math.PI) / 3, 70);
        } else this.flash(enemy.x, enemy.y, 18, 0xffb12d);
      }
      const rushing = elite?.kind === 'rush' && elite.next - time > 2050;
      this.physics.moveToObject(enemy, this.player, enemy.def.speed * (rushing ? 2.4 : 1));

      if (id === 'spitter' && time > enemy.nextShot) {
        enemy.nextShot = time + 1400;
        this.enemyFire(enemy, this.player.x, this.player.y, 90);
      }
      if (id === 'charger' && time > enemy.nextSpecial) {
        enemy.nextSpecial = time + 1800;
        this.physics.moveToObject(enemy, this.player, 120);
      }
      if (id === 'nest' && time > enemy.nextSpecial) {
        enemy.nextSpecial = time + 3200;
        this.spawnEnemy('swarmling', enemy.x + 8, enemy.y);
      }
      if (id === 'mender' && time > enemy.nextSpecial) {
        enemy.nextSpecial = time + 1600;
        for (const other of this.enemies.getChildren()) {
          const ally = other as EnemySprite;
          if (ally.active && Phaser.Math.Distance.Between(enemy.x, enemy.y, ally.x, ally.y) < 40) {
            ally.hp += 4;
          }
        }
      }
      if (id === 'blinker' && time > enemy.nextSpecial) {
        enemy.nextSpecial = time + 2200;
        enemy.setPosition(
          this.player.x + Phaser.Math.Between(-40, 40),
          this.player.y + Phaser.Math.Between(-40, 40),
        );
      }
      if (id === 'warlord' && time > enemy.nextShot) {
        enemy.nextShot = time + 1600;
        this.enemyFire(enemy, this.player.x, this.player.y, 100);
      }
    }
  }

  private updateMini(boss: EnemySprite, time: number, mini: NonNullable<typeof this.mini>): void {
    if (this.charge) {
      const elapsed = time - this.charge.start;
      if (elapsed < 0) {
        boss.setVelocity(0, 0);
      } else if (elapsed < 520) {
        this.physics.velocityFromRotation(this.charge.angle, 235, boss.body!.velocity);
      } else {
        this.charge = undefined;
        boss.setVelocity(0, 0);
        this.flash(boss.x, boss.y, 36, 0xff5349, 260);
        if (Phaser.Math.Distance.BetweenPoints(boss, this.player) <= 36) this.hurtPlayer(15);
      }
      return;
    }
    this.physics.moveToObject(boss, this.player, boss.def.speed);
    if (time < boss.nextSpecial) return;
    if (this.mini) {
      boss.nextSpecial = time + mini.cooldown;
    } else {
      // Cycle the five signature attacks faster as the combined health bar drains.
      this.attackIndex++;
      boss.nextSpecial = time + 1400 + (600 * boss.hp) / boss.def.hp;
    }
    const { x, y } = this.player;
    switch (mini.key) {
      case 'butcher': {
        const angle = Phaser.Math.Angle.BetweenPoints(boss, this.player);
        this.charge = { angle, start: time + 650 };
        const line = this.add.graphics().setDepth(4);
        line
          .lineStyle(4, 0xff5349, 0.75)
          .lineBetween(boss.x, boss.y, boss.x + Math.cos(angle) * 122, boss.y + Math.sin(angle) * 122);
        this.time.delayedCall(650, () => line.destroy());
        break;
      }
      case 'hive':
        for (let i = -1; i <= 1 && this.enemies.countActive(true) < 10; i++) {
          this.spawnEnemy(
            'swarmling',
            Phaser.Math.Clamp(boss.x + i * 20, 12, 468),
            Phaser.Math.Clamp(boss.y + 18, 12, 258),
          );
        }
        break;
      case 'warden':
        this.wardenVolley(boss);
        if (!this.mini) {
          this.time.delayedCall(490, () => {
            if (boss.active) this.wardenVolley(boss);
          });
        }
        break;
      case 'plague':
        this.warnZone(boss, x, y, false);
        break;
      case 'void':
        this.warnZone(boss, x, y, true);
        break;
    }
  }

  private wardenVolley(boss: EnemySprite): void {
    for (let i = 0; i < 8; i++) this.enemyFireAngle(boss, boss.nextShot + (i * Math.PI) / 4, 82);
    boss.nextShot += 0.24;
  }

  private warnZone(boss: EnemySprite, x: number, y: number, gravity: boolean): void {
    const radius = gravity ? 65 : 28;
    const color = gravity ? 0xce76ff : 0x91ec50;
    const zone = this.add.circle(x, y, radius, color, 0.09).setStrokeStyle(1, color).setDepth(3);
    const core = this.add.circle(x, y, gravity ? 12 : 4, color, 0.7).setDepth(4);
    const hazard = { ring: zone, core, gravity, active: false };
    this.zones.push(hazard);
    this.time.delayedCall(700, () => {
      if (!boss.active) return;
      hazard.active = true;
      zone.setFillStyle(color, 0.35);
      if (gravity) {
        core.setFillStyle(0x110922).setStrokeStyle(2, color);
        boss.body!.reset(x < 240 ? 380 : 100, y < 135 ? 200 : 65);
      }
      this.time.delayedCall(gravity ? 1500 : 4200, () => {
        if (!boss.active) return;
        this.zones = this.zones.filter((item) => item !== hazard);
        zone.destroy();
        core.destroy();
      });
    });
  }

  private updateBoss(boss: EnemySprite, time: number): void {
    if ((!this.mini || this.mini.key === 'hive') && time >= this.stingerTime) {
      const aim = Phaser.Math.Angle.BetweenPoints(boss, this.player);
      const spread = this.mini ? 3 : 2;
      for (let i = -spread; i <= spread; i++) {
        this.enemyFireAngle(boss, aim + i * 0.28, 108, 'stinger');
      }
      this.stingerTime = time + (this.mini ? 1500 : 2200);
    }
    this.updateMini(boss, time, this.mini ?? powers[this.attackIndex % powers.length]);
  }

  private enemyFire(enemy: EnemySprite, tx: number, ty: number, speed: number): void {
    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, tx, ty);
    this.enemyFireAngle(enemy, angle, speed);
  }

  private enemyFireAngle(enemy: EnemySprite, angle: number, speed: number, key = 'ebullet'): void {
    const shot = this.physics.add.sprite(enemy.x, enemy.y, key).setRotation(angle);
    shot.setDepth(7);
    this.enemyShots.add(shot);
    this.physics.velocityFromRotation(angle, speed, shot.body!.velocity);
  }

  private freezeEnemy(enemy: EnemySprite, duration: number): boolean {
    if (enemy.def.id === 'boss') return false;
    enemy.frozenUntil = Math.max(enemy.frozenUntil, this.time.now + duration);
    return true;
  }

  private hitEnemy(bullet: BulletSprite, enemy: EnemySprite): void {
    if (!bullet.active || !enemy.active || bullet.lastHit === enemy) {
      return;
    }
    const stats = gunStats();
    bullet.lastHit = enemy;
    let damage = bullet.damage;

    if (enemy.def.id === 'plated' || enemy.def.id === 'bulwark') {
      damage = Math.max(1, damage - 3);
    }
    if (enemy.def.id === 'boss') damage += stacks('medal') * 6;
    const critical = Math.random() < 0.1 + stacks('clover') * 0.03;
    this.damageEnemy(enemy, critical ? damage * 2 + stacks('fang') * 5 : damage, critical);
    if (stats.pierce > 1) {
      playSfx(this, 'pierce', 0.2);
    }
    if (stats.poison) {
      enemy.poisonRemainingMs = 2500;
      playSfx(this, 'poison', 0.22);
    }
    if (stats.freeze && this.freezeEnemy(enemy, 1500)) {
      playSfx(this, 'freeze', 0.24);
    }
    if (stats.knockback) {
      this.physics.moveToObject(enemy, this.player, -80);
      playSfx(this, 'knockback', 0.24);
    }
    if (stats.explode) {
      this.splash(enemy.x, enemy.y, 22, Math.ceil(damage / 2), enemy);
      this.blast(enemy.x, enemy.y);
      playSfx(this, 'explode', 0.32);
    }
    if (stats.chain) {
      const other = this.nearestEnemy(enemy.x, enemy.y, enemy);
      if (other) {
        this.lightning(enemy, other);
        playSfx(this, 'chain', 0.24);
        this.damageEnemy(other, Math.ceil(damage / 2));
        if (other.hp <= 0) {
          this.killEnemy(other);
        }
      }
    }
    if (stats.blackhole) {
      playSfx(this, 'blackhole', 0.26);
      for (const child of this.enemies.getChildren()) {
        const other = child as EnemySprite;
        if (other !== enemy && Phaser.Math.Distance.Between(enemy.x, enemy.y, other.x, other.y) <= 56)
          other.pull = { x: enemy.x, y: enemy.y, until: this.time.now + 240 };
      }
    }
    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
    bullet.pierce -= 1;
    if (bullet.pierce <= 0) {
      bullet.destroy();
    }
  }

  private floatText(enemy: EnemySprite, value: string, color: string, large = false, offset = -8): void {
    const x = Phaser.Math.Clamp(enemy.x, 14, this.scale.width - 14);
    const y = Phaser.Math.Clamp(enemy.y + offset, 24, this.scale.height - 7);
    const text = this.add
      .text(x, y, value, {
        fontFamily: 'monospace',
        fontSize: large ? '14px' : '9px',
        fontStyle: 'bold',
        color,
        stroke: '#201425',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: text,
      y: y - 16,
      alpha: 0,
      duration: large ? 700 : 520,
      ease: 'Quad.in',
      onComplete: () => text.destroy(),
    });
  }

  private damageEnemy(enemy: EnemySprite, amount: number, critical = false): void {
    amount = Math.round(amount * damageFactor());
    getRun().damage += Math.min(amount, Math.max(0, enemy.hp));
    enemy.hp -= amount;
    this.floatText(enemy, String(amount) + (critical ? '!' : ''), critical ? '#ffe342' : '#ffffff', critical);
    enemy.setAlpha(0.4);
    this.time.delayedCall(65, () => {
      if (enemy.active) enemy.setAlpha(1);
    });
  }

  private blast(x: number, y: number): void {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.cameras.main.shake(90, 0.004, false);
    }
  }

  private showExplosion(x: number, y: number, radius: number): void {
    const boom = this.add
      .sprite(x, y, 'boom', 0)
      .setDepth(14)
      .setScale(Math.max(1.4, radius / 8));
    boom.play('boom');
    boom.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => boom.destroy());
  }

  private lightning(from: Phaser.Physics.Arcade.Sprite, to: EnemySprite): void {
    const bolt = this.add.graphics().setDepth(13);
    const points = [new Phaser.Math.Vector2(from.x, from.y)];
    for (let i = 1; i < 8; i++) {
      points.push(
        new Phaser.Math.Vector2(
          Phaser.Math.Linear(from.x, to.x, i / 8) + Phaser.Math.Between(-4, 4),
          Phaser.Math.Linear(from.y, to.y, i / 8) + Phaser.Math.Between(-4, 4),
        ),
      );
    }
    points.push(new Phaser.Math.Vector2(to.x, to.y));
    bolt.lineStyle(3, 0x508aff, 0.65).strokePoints(points);
    bolt.lineStyle(1, 0xe2ffff).strokePoints(points);
    this.time.delayedCall(125, () => bolt.destroy());
  }

  private flash(x: number, y: number, radius: number, color: number, duration = 150): void {
    const ring = this.add.circle(x, y, radius, color, 0.18).setStrokeStyle(1, color).setDepth(4);
    this.time.delayedCall(duration, () => ring.destroy());
  }

  private splash(x: number, y: number, radius: number, damage: number, skip?: EnemySprite): void {
    this.showExplosion(x, y, radius);
    for (const child of [...this.enemies.getChildren()]) {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy === skip) {
        continue;
      }
      if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) <= radius) {
        this.damageEnemy(enemy, damage);
        if (enemy.hp <= 0) {
          this.killEnemy(enemy);
        }
      }
    }
  }

  private killEnemy(enemy: EnemySprite): void {
    if (!enemy.active) {
      return;
    }
    enemy.setActive(false); // Chain explosions must not kill this enemy again.
    const run = getRun();

    run.kills++;
    const reward = enemy.def.gold * (enemy.elite ? 3 : 1) * (1 + stacks('idol'));
    run.gold += reward;
    playSfx(this, 'kill', 0.22);
    this.sparks.explode(9, enemy.x, enemy.y);
    const coin = this.add.circle(enemy.x, enemy.y, 3, 0xffc42b).setStrokeStyle(1, 0xfff4a5).setDepth(16);
    this.tweens.add({
      targets: coin,
      x: this.player.x,
      y: this.player.y,
      scale: 0.35,
      duration: 350,
      ease: 'Quad.in',
      onComplete: () => coin.destroy(),
    });
    this.floatText(enemy, '+' + reward + 'g', '#ffdc68', false, 12);

    if (enemy.def.id === 'bomber' || enemy.def.id === 'bloater') {
      this.blast(enemy.x, enemy.y);
      this.splash(enemy.x, enemy.y, 24, enemy.def.id === 'bomber' ? 12 : 6);
      if (Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) < 24) {
        this.hurtPlayer(enemy.def.id === 'bomber' ? 12 : 6);
      }
    }
    if (enemy.def.id === 'splitter') {
      this.spawnEnemy('swarmling', enemy.x - 6, enemy.y);
      this.spawnEnemy('swarmling', enemy.x + 6, enemy.y);
    }
    const wasBoss = enemy.def.id === 'boss';
    enemy.destroy();
    if (wasBoss && this.mini) {
      for (const { ring, core } of this.zones) {
        ring.destroy();
        core.destroy();
      }
      this.zones = [];
      this.enemyShots.clear(true, true);
    } else if (wasBoss && !this.ending) {
      this.ending = true;
      this.scene.start('EndScene', { won: true });
    }
  }

  private hurtPlayer(amount: number): void {
    if (this.ending || this.time.now < this.invulnUntil) {
      return;
    }
    const run = getRun();
    const stats = gunStats();
    run.hp -= Math.max(1, amount - stats.armor - (this.guard ? 8 : 0));
    playSfx(this, 'hurt', 0.3);
    this.invulnUntil = this.time.now + 500 + 50 * stacks('charm');
    this.player.setTint(0xff6666);
    this.time.delayedCall(120, () => this.player.setTint(heroes[getRun().hero].tint));
    if (run.hp <= 0 && stacks('feather')) {
      run.items.feather = stacks('feather') - 1;
      this.itemLabel.setText('ITEMS  x' + itemCount(run.items));
      run.hp = Math.ceil(run.maxHp / 2);
      this.invulnUntil = this.time.now + 2000;
      this.flash(this.player.x, this.player.y, 40, 0xffcd60, 700);
      const revive = this.add
        .text(240, 68, 'PHOENIX   /   REVIVED', {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#ffcf62',
          backgroundColor: '#211c36',
        })
        .setOrigin(0.5)
        .setDepth(42);
      this.time.delayedCall(1400, () => revive.destroy());
      return;
    }
    if (run.hp <= 0) {
      this.ending = true;
      run.hp = 0;
      this.hud.refresh();
      this.player.setVisible(false);
      this.gun.setVisible(false);
      this.physics.pause();
      this.scene.pause();
      this.scene.launch('EndScene', {
        won: false,
        x: this.player.x,
        y: this.player.y,
        flip: this.player.flipX,
      });
    }
  }

  private nearestEnemy(x: number, y: number, skip?: EnemySprite): EnemySprite | undefined {
    let best: EnemySprite | undefined;
    let bestDist = Infinity;
    for (const child of this.enemies.getChildren()) {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy === skip) {
        continue;
      }
      const dist = Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y);
      if (dist < bestDist) {
        best = enemy;
        bestDist = dist;
      }
    }
    return best;
  }

  private checkClear(): void {
    if (this.cleared || this.pending > 0 || floorKind(getRun().floor) === 'boss') {
      return;
    }
    const alive = this.enemies.countActive(true);
    if (alive > 0) {
      return;
    }
    if (this.ending) return;
    this.cleared = true;
    if (this.mini) {
      this.ending = true;
      this.scene.restart({ reward: true });
      return;
    }
    this.stairs = this.physics.add.staticImage(this.scale.width / 2, this.scale.height / 2 + 20, 'stairs');
    this.stairs.setDepth(5);
    this.physics.add.overlap(this.player, this.stairs, () => this.climb());
    this.add
      .text(this.scale.width / 2, this.scale.height / 2 + 40, 'Stairs unlocked', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#f0d060',
      })
      .setOrigin(0.5)
      .setDepth(40);
  }

  private climb(): void {
    if (this.ending || !this.cleared) {
      return;
    }
    this.cleared = false;

    getRun().floor += 1;
    this.scene.restart({});
  }

  private refreshHud(): void {
    if (this.bossTitle && this.boss) {
      const hp = Math.max(0, Math.ceil(this.boss.hp));
      const max = this.boss.def.hp;
      this.bossTitle.setText(`${this.mini?.name ?? finalBoss.name}   ${hp}/${max}`);
      let remaining = (210 * hp) / max;
      for (const bar of this.bossBars) {
        bar.displayWidth = Phaser.Math.Clamp(remaining, 0, bar.width);
        remaining -= bar.width;
      }
    }
    this.hud.refresh();
  }
}
