import Phaser from 'phaser';
import { ENEMIES, pickEnemy, scaledHp, waveSize, type EnemyDef, type EnemyId } from '../data/enemies';
import { floorKind } from '../data/floors';
import { randomMap } from '../data/maps';
import { MODIFIER_BY_ID, rollShop, type Modifier } from '../data/modifiers';
import { getRun, gunStats } from '../run';
import { drawShop } from '../ui/shop';

type EnemySprite = Phaser.Physics.Arcade.Sprite & {
  def: EnemyDef | { id: 'boss'; hp: number; speed: number; damage: number; gold: number; scale: number };
  hp: number;
  frozenUntil: number;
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
  private player!: Phaser.Physics.Arcade.Sprite;
  private gun!: Phaser.GameObjects.Image;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private stairs?: Phaser.Physics.Arcade.Image;
  private hud!: Phaser.GameObjects.Text;
  private pending = 0;
  private lastFire = 0;
  private invulnUntil = 0;
  private nextNova = 0;
  private shopUi?: Phaser.GameObjects.Container;
  private shopOffers: Modifier[] = [];
  private boss?: EnemySprite;
  private cleared = false;

  constructor() {
    super('TowerScene');
  }

  create(): void {
    const run = getRun();
    const kind = floorKind(run.floor);
    this.pending = 0;
    this.cleared = false;
    this.boss = undefined;
    this.stairs = undefined;
    this.shopUi = undefined;
    this.drawArena();
    this.hud = this.add
      .text(6, 4, '', { fontFamily: 'monospace', fontSize: '8px', color: '#f4f0e6' })
      .setDepth(40)
      .setScrollFactor(0);

    if (kind === 'shop') {
      this.openShopFloor();
      this.refreshHud();
      return;
    }

    this.spawnPlayer();
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group();
    this.enemyShots = this.physics.add.group();
    const stats = gunStats();
    if (stats.bounce && stats.split) {
      this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_BOUNDS, (body: Phaser.Physics.Arcade.Body) => {
        const bullet = body.gameObject as BulletSprite;
        if (!this.bullets.contains(bullet) || this.bullets.getLength() >= 64) {
          return;
        }
        const angle = body.velocity.angle();
        const turn = 0.32;
        const inward = (a: number) =>
          (!body.blocked.left || Math.cos(a) > 0) && (!body.blocked.right || Math.cos(a) < 0) &&
          (!body.blocked.up || Math.sin(a) > 0) && (!body.blocked.down || Math.sin(a) < 0);
        this.fireBullet(angle + (inward(angle + turn) ? turn : -turn), body.center.x, body.center.y, bullet.born);
      });
    }
    const combos = [
      stats.bounce && stats.split && 'Ricochet',
      stats.homing && stats.split && 'Swarm',
      stats.freeze && stats.pierce > 1 && 'Shatter',
      stats.chain && stats.poison && 'Contagion',
      stats.explode && stats.poison && 'Toxic Cloud',
      stats.explode && stats.blackhole && 'Implosion',
    ].filter(Boolean);
    if (combos.length) {
      this.add.text(6, 26, 'Combos: ' + combos.join(' + '), {
        fontFamily: 'monospace', fontSize: '8px', color: '#ffdb70',
      }).setDepth(40);
    }
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<
      'W' | 'A' | 'S' | 'D',
      Phaser.Input.Keyboard.Key
    >;

    this.physics.add.overlap(this.bullets, this.enemies, (bullet, enemy) => {
      this.hitEnemy(bullet as BulletSprite, enemy as EnemySprite);
    });
    this.physics.add.overlap(this.player, this.enemies, (_player, enemy) => {
      this.hurtPlayer((enemy as EnemySprite).def.damage);
    });
    this.physics.add.overlap(this.player, this.enemyShots, (_player, shot) => {
      (shot as Phaser.Physics.Arcade.Sprite).disableBody(true, true);
      this.hurtPlayer(8 + Math.floor(run.floor / 10));
    });

    if (kind === 'boss') {
      this.spawnBoss();
    } else {
      this.spawnWave();
    }
    this.refreshHud();
  }

  update(time: number, delta: number): void {
    const run = getRun();
    if (floorKind(run.floor) === 'shop' || !this.player?.active) {
      this.refreshHud();
      return;
    }

    this.movePlayer();
    this.aimAndFire(time);
    this.updateEnemies(time, delta);
    this.updateBullets(time);
    this.updateNova(time);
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
      .text(width - 6, 4, `${theme.name}  ·  Floor ${getRun().floor}`, {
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
    this.shopOffers = rollShop(run.floor, run.modifiers);
    this.openShopOffers();
    this.openShopLeave();
  }

  private openShopOffers(): void {
    const run = getRun();
    this.shopUi?.destroy();
    this.shopUi = drawShop(
      this,
      run.floor,
      `Shop Floor ${run.floor}`,
      this.shopOffers,
      (bought) => {
        this.shopOffers = this.shopOffers.filter((offer) => offer.id !== bought.id);
        this.openShopOffers();
      },
      () => {
        this.shopOffers = rollShop(run.floor, getRun().modifiers);
        this.openShopOffers();
      },
      () => this.openShopOffers(),
    );
  }

  private openShopLeave(): void {
    const run = getRun();
    const leave = this.add
      .text(this.scale.width / 2, this.scale.height - 16, 'Leave shop and climb', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#1a1210',
        backgroundColor: '#f0d060',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(80)
      .setInteractive({ useHandCursor: true });
    leave.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      run.floor += 1;
      this.scene.restart();
    });
  }

  private spawnPlayer(): void {
    const stats = gunStats();
    this.player = this.physics.add.sprite(this.scale.width / 2, this.scale.height / 2, 'player');
    this.player.setCollideWorldBounds(true).setDepth(10).setScale(1.6);
    this.player.setCircle(6, 2, 2);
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
        this.spawnEnemy(pickEnemy(floor).id);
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

  private spawnBoss(): void {
    const floor = getRun().floor;
    const boss = this.physics.add.sprite(this.scale.width / 2, 48, 'boss') as EnemySprite;
    boss.def = { id: 'boss', hp: 420, speed: 22, damage: 18, gold: 80, scale: 1.4 };
    boss.hp = 420 + floor * 4;
    boss.frozenUntil = 0;
    boss.poisonRemainingMs = 0;
    boss.nextShot = 0;
    boss.nextSpecial = 0;
    boss.setScale(1.4).setDepth(9).setCollideWorldBounds(true);
    this.enemies.add(boss);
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

  private movePlayer(): void {
    const stats = gunStats();
    const vx = (this.wasd.D.isDown ? 1 : 0) - (this.wasd.A.isDown ? 1 : 0);
    const vy = (this.wasd.S.isDown ? 1 : 0) - (this.wasd.W.isDown ? 1 : 0);
    const vec = new Phaser.Math.Vector2(vx, vy).normalize().scale(stats.moveSpeed);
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
    this.fireBullet(angle);
    if (stats.split) {
      this.fireBullet(angle + 0.22);
      if (stats.homing) {
        this.fireBullet(angle - 0.22);
        this.fireBullet(angle + 0.44);
        this.fireBullet(angle - 0.44);
      }
    }
  }

  private fireBullet(angle: number, x = this.player.x, y = this.player.y, born = this.time.now): void {
    const stats = gunStats();
    const bullet = this.physics.add.sprite(x, y, 'bullet') as BulletSprite;
    bullet.damage = stats.damage;
    bullet.pierce = stats.pierce;
    bullet.born = born;
    bullet.setDepth(12);
    this.bullets.add(bullet);
    this.physics.velocityFromRotation(angle, stats.bulletSpeed, bullet.body!.velocity);
    if (stats.bounce) {
      bullet.setCollideWorldBounds(true, 1, 1, stats.split);
      bullet.setBounce(1, 1);
    }
  }

  private updateBullets(time: number): void {
    const stats = gunStats();
    for (const child of this.bullets.getChildren()) {
      const bullet = child as BulletSprite;
      if (!bullet.active) {
        continue;
      }
      if (stats.homing) {
        const target = this.nearestEnemy(bullet.x, bullet.y);
        if (target) {
          const desired = Phaser.Math.Angle.Between(bullet.x, bullet.y, target.x, target.y);
          const current = bullet.body!.velocity.angle();
          const next = Phaser.Math.Angle.RotateTo(current, desired, 0.08);
          this.physics.velocityFromRotation(next, gunStats().bulletSpeed, bullet.body!.velocity);
        }
      }
      const tooOld = time - bullet.born > 1800;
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
      if (enemy.poisonRemainingMs > 0) {
        const elapsed = Math.min(delta, enemy.poisonRemainingMs);
        enemy.poisonRemainingMs -= elapsed;
        enemy.hp -= 2.4 * (elapsed / 1000);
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

      this.physics.moveToObject(enemy, this.player, enemy.def.speed);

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
        enemy.setPosition(this.player.x + Phaser.Math.Between(-40, 40), this.player.y + Phaser.Math.Between(-40, 40));
      }
      if (id === 'warlord' && time > enemy.nextShot) {
        enemy.nextShot = time + 1600;
        this.enemyFire(enemy, this.player.x, this.player.y, 100);
      }
    }
  }

  private updateBoss(boss: EnemySprite, time: number): void {
    this.physics.moveToObject(boss, this.player, 22);
    if (time > boss.nextShot) {
      boss.nextShot = time + 900;
      const pattern = Math.floor(time / 900) % 3;
      if (pattern === 0) {
        this.enemyFire(boss, this.player.x, this.player.y, 110);
      } else if (pattern === 1) {
        for (let i = 0; i < 10; i += 1) {
          const angle = (Math.PI * 2 * i) / 10;
          this.enemyFireAngle(boss, angle, 80);
        }
      } else {
        for (let i = 0; i < 6; i += 1) {
          this.enemyFireAngle(boss, time / 200 + i, 95);
        }
      }
    }
    if (time > boss.nextSpecial) {
      boss.nextSpecial = time + 4200;
      const pool: EnemyId[] = ['brute', 'charger', 'spitter', 'warlord', 'blinker'];
      for (let i = 0; i < 3; i += 1) {
        this.spawnEnemy(pool[Phaser.Math.Between(0, pool.length - 1)], boss.x + i * 10 - 10, boss.y + 16);
      }
    }
  }

  private enemyFire(enemy: EnemySprite, tx: number, ty: number, speed: number): void {
    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, tx, ty);
    this.enemyFireAngle(enemy, angle, speed);
  }

  private enemyFireAngle(enemy: EnemySprite, angle: number, speed: number): void {
    const shot = this.physics.add.sprite(enemy.x, enemy.y, 'ebullet');
    shot.setDepth(7);
    this.enemyShots.add(shot);
    this.physics.velocityFromRotation(angle, speed, shot.body!.velocity);
  }

  private hitEnemy(bullet: BulletSprite, enemy: EnemySprite): void {
    if (!bullet.active || !enemy.active || bullet.lastHit === enemy) {
      return;
    }
    const stats = gunStats();
    bullet.lastHit = enemy;
    let damage = bullet.damage;
    const shatter = stats.freeze && stats.pierce > 1 && enemy.frozenUntil > this.time.now;
    if (shatter) {
      damage *= 2;
      this.flash(enemy.x, enemy.y, 20, 0x90ecff);
      this.splash(enemy.x, enemy.y, 20, bullet.damage, enemy);
      if (!enemy.active) {
        bullet.destroy();
        return;
      }
    }
    if (enemy.def.id === 'plated' || enemy.def.id === 'bulwark') {
      damage = Math.max(1, damage - 3);
    }
    enemy.hp -= damage;
    if (stats.poison) {
      enemy.poisonRemainingMs = 2500;
    }
    if (stats.freeze) {
      enemy.frozenUntil = shatter ? 0 : this.time.now + 1500;
    }
    if (stats.knockback) {
      this.physics.moveToObject(enemy, this.player, -80);
    }
    if (stats.explode) {
      const { x, y } = enemy;
      const detonate = () => {
        this.splash(x, y, 22, Math.ceil(damage / 2), enemy);
        if (stats.blackhole) {
          this.flash(x, y, 22, 0xffa44b);
        }
        if (stats.poison) {
          this.toxicCloud(x, y);
        }
      };
      if (stats.blackhole) {
        this.flash(x, y, 56, 0xb986ff, 240);
        for (const child of this.enemies.getChildren()) {
          const other = child as EnemySprite;
          if (other !== enemy && Phaser.Math.Distance.Between(x, y, other.x, other.y) <= 56) {
            other.pull = { x, y, until: this.time.now + 240 };
          }
        }
        this.time.delayedCall(240, detonate);
      } else {
        detonate();
      }
    }
    if (stats.chain) {
      const other = this.nearestEnemy(enemy.x, enemy.y, enemy);
      if (other) {
        if (stats.poison) {
          other.poisonRemainingMs = 2500;
          this.flash(other.x, other.y, 9, 0x93ef56);
        }
        other.hp -= Math.ceil(damage / 2);
        if (other.hp <= 0) {
          this.killEnemy(other);
        }
      }
    }
    if (stats.blackhole && !stats.explode) {
      for (const child of this.enemies.getChildren()) {
        const other = child as EnemySprite;
        if (other.active) {
          this.physics.moveTo(other, enemy.x, enemy.y, 40);
        }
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

  private flash(x: number, y: number, radius: number, color: number, duration = 150): void {
    const ring = this.add.circle(x, y, radius, color, 0.18).setStrokeStyle(1, color).setDepth(4);
    this.time.delayedCall(duration, () => ring.destroy());
  }

  private toxicCloud(x: number, y: number): void {
    this.flash(x, y, 22, 0x93ef56, 2000);
    const poison = () => {
      for (const child of this.enemies.getChildren()) {
        const enemy = child as EnemySprite;
        if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) <= 22) {
          enemy.poisonRemainingMs = 2500;
        }
      }
    };
    poison();
    this.time.addEvent({ delay: 250, repeat: 6, callback: poison });
  }

  private splash(x: number, y: number, radius: number, damage: number, skip?: EnemySprite): void {
    for (const child of [...this.enemies.getChildren()]) {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy === skip) {
        continue;
      }
      if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) <= radius) {
        enemy.hp -= damage;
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
    const stats = gunStats();
    run.gold += enemy.def.gold;
    if (stats.vampire) {
      run.hp = Math.min(run.maxHp, run.hp + 3);
    }
    if (enemy.def.id === 'bomber' || enemy.def.id === 'bloater') {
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
    if (wasBoss) {
      this.scene.start('EndScene', { won: true });
    }
  }

  private hurtPlayer(amount: number): void {
    if (this.time.now < this.invulnUntil) {
      return;
    }
    const run = getRun();
    const stats = gunStats();
    run.hp -= Math.max(1, amount - stats.armor);
    this.invulnUntil = this.time.now + 500;
    this.player.setTint(0xff6666);
    this.time.delayedCall(120, () => this.player.clearTint());
    if (run.hp <= 0) {
      this.scene.start('EndScene', { won: false });
    }
  }

  private updateNova(time: number): void {
    if (!gunStats().nova || time < this.nextNova) {
      return;
    }
    this.nextNova = time + 2400;
    this.splash(this.player.x, this.player.y, 36, 8);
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
    this.cleared = true;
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
    if (!this.cleared) {
      return;
    }
    this.cleared = false;
    getRun().floor += 1;
    this.scene.restart();
  }

  private refreshHud(): void {
    const run = getRun();
    const mods = run.modifiers
      .map((id) => {
        const mod = MODIFIER_BY_ID[id];
        return mod.name;
      })
      .join(', ');
    this.hud.setText(
      `HP ${Math.max(0, Math.ceil(run.hp))}/${run.maxHp}   Gold ${run.gold}   Floor ${run.floor}/60\n${mods || 'No modifiers'}`,
    );
    this.hud.setColor('#f4f0e6');
  }
}
