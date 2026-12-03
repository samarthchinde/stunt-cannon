import Phaser from 'phaser';
import { getBiomeForMeters, getNextBiomeInfo } from '../game/biomes';
import { FIXED_DT, FlightSimulation, PIXELS_PER_METER } from '../game/physics';
import type { WorldObject } from '../game/generator';
import { StuntyVisual } from '../game/stunty';
import { soundKit, type BiomeAudioId } from '../kit/Audio';
import { FXManager } from '../kit/FX';
import { InputRouter } from '../kit/InputRouter';
import { saveManager } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPillButton } from '../kit/UI';
import { adMachine, platform } from '../platform';

const GROUND_Y = 1520;
const CANNON_X = 180;

type GamePhase = 'aim' | 'power' | 'flight' | 'ended';

export class GameScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private fx!: FXManager;
  private sim!: FlightSimulation;
  private stunty!: StuntyVisual;

  private phase: GamePhase = 'aim';
  private aimAngle = 45;
  private aimDir = 1;
  private aimTickTimer = 0;
  private powerNorm = 0.5;
  private powerDir = 1;
  private powerBlipTimer = 0;

  private accumulator = 0;
  private slowMoUntil = 0;
  private coinChain = 0;
  private coinChainResetAt = 0;
  private usedSecondChance = false;
  private secondChanceX: number | undefined;
  private currentBiomeId: BiomeAudioId = 0;

  // Parallax layers
  private bgSky!: Phaser.GameObjects.TileSprite;
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private bgGround!: Phaser.GameObjects.TileSprite;

  // Cannon & Aim/Power graphics
  private cannonBarrel!: Phaser.GameObjects.Graphics;
  private aimGfx!: Phaser.GameObjects.Graphics;
  private powerGfx!: Phaser.GameObjects.Graphics;

  // Object sprite pool
  private spritePool: Phaser.GameObjects.Image[] = [];
  private activeSprites = new Map<number, Phaser.GameObjects.Image>();

  // HUD
  private distText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private boostIcons: Phaser.GameObjects.Text[] = [];
  private biomeBarGfx!: Phaser.GameObjects.Graphics;
  private biomeLabel!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private bestMarker?: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'Game' });
  }

  init(data?: { secondChanceX?: number }): void {
    this.secondChanceX = data?.secondChanceX;
    this.usedSecondChance = typeof this.secondChanceX === 'number';
  }

  create(): void {
    SceneFlow.enter(this);
    const save = saveManager.load();

    this.phase = 'aim';
    this.aimAngle = 45;
    this.aimDir = 1;
    this.powerNorm = 0.35;
    this.powerDir = 1;
    this.accumulator = 0;
    this.slowMoUntil = 0;
    this.coinChain = 0;
    this.currentBiomeId = 0;

    // Parallax layers (scrollFactor 0, tilePositionX updated in update)
    this.bgSky = this.add.tileSprite(540, 512, 2200, 1024, 'bg_sky_0').setScrollFactor(0).setDepth(0);
    this.bgFar = this.add.tileSprite(540, 1140, 2200, 420, 'bg_far_0').setScrollFactor(0).setDepth(2);
    this.bgMid = this.add.tileSprite(540, 1280, 2200, 340, 'bg_mid_0').setScrollFactor(0).setDepth(4);
    this.bgGround = this.add.tileSprite(540, GROUND_Y + 200, 2200, 440, 'bg_ground_0').setScrollFactor(0).setDepth(6);

    // Pre-allocate sprite pool
    this.spritePool = [];
    this.activeSprites.clear();
    for (let i = 0; i < 80; i++) {
      const img = this.add.image(0, 0, 'tex_coin').setVisible(false).setDepth(20);
      this.spritePool.push(img);
    }

    // Physics simulation
    const seed = Date.now() ^ (save.totalRuns * 2654435761);
    this.sim = new FlightSimulation(seed, save.upgrades);

    // Cannon
    this.drawCannon();

    // Stunty
    this.stunty = new StuntyVisual(this, CANNON_X + 60, GROUND_Y - 65, save.equippedHat);
    this.stunty.setExpression('excited');

    // Best distance marker in the world
    if (save.bestDistance > 10) {
      const bx = CANNON_X + save.bestDistance * PIXELS_PER_METER;
      this.bestMarker = this.add.container(bx, GROUND_Y).setDepth(12);
      const pole = this.add.graphics();
      pole.lineStyle(6, 0x1a1a2e, 1);
      pole.lineBetween(0, 0, 0, -140);
      pole.fillStyle(0xef4444, 1);
      pole.fillTriangle(0, -140, 86, -115, 0, -90);
      pole.strokeTriangle(0, -140, 86, -115, 0, -90);
      const lbl = this.add
        .text(0, -162, `BEST ${save.bestDistance}m`, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#facc15',
          stroke: '#1a1a2e',
          strokeThickness: 6
        })
        .setOrigin(0.5);
      this.bestMarker.add([pole, lbl]);
    }

    this.aimGfx = this.add.graphics().setDepth(25);
    this.powerGfx = this.add.graphics().setDepth(26).setScrollFactor(0);
    this.fx = new FXManager(this);

    // InputRouter
    this.inputRouter = new InputRouter(this, {
      onGameplayTap: () => this.handleGameplayTap(),
      onPauseKey: () => this.openPause(),
      onMuteKey: () => soundKit.setSoundMuted(!soundKit.isSoundMuted())
    });

    // HUD
    this.createHud();

    // Camera setup
    this.cameras.main.setBounds(0, -2400, 9999999, 4400);
    this.cameras.main.scrollX = 0;
    this.cameras.main.scrollY = 0;

    // Second chance direct relaunch
    if (typeof this.secondChanceX === 'number') {
      this.sim.state.x = this.secondChanceX;
      this.sim.relaunchSecondChance();
      this.phase = 'flight';
      this.promptText.setVisible(false);
      platform.gameplayStart();
      soundKit.playCannonBoom();
      this.fx.spawnBurst(CANNON_X + this.sim.state.x, GROUND_Y - this.sim.state.y, 0xf97316, 18, 420);
    }

    if (typeof window !== 'undefined') {
      const w = window as unknown as {
        __STUNT_GAME__?: {
          getState: () => { phase: string; distance: number; coins: number; finished: boolean };
          e2eJumpToMeters: (m: number) => void;
          e2eTriggerTnt: () => void;
        };
      };
      w.__STUNT_GAME__ = {
        getState: () => ({
          phase: this.phase,
          distance: this.sim.getDistanceMeters(),
          coins: this.sim.state.coinsCollected,
          finished: this.sim.state.finished
        }),
        e2eJumpToMeters: (m: number) => {
          this.sim.state.x = 60 + m * PIXELS_PER_METER;
          this.sim.state.y = 320;
          this.sim.state.vx = 900;
          this.sim.state.vy = 200;
          const b = getBiomeForMeters(m);
          this.switchBiome(b.id);
        },
        e2eTriggerTnt: () => {
          const wx = CANNON_X + this.sim.state.x - 60;
          const wy = GROUND_Y - this.sim.state.y;
          this.fx.spawnBurst(wx, wy, 0xf97316, 24, 520);
          this.fx.spawnFloatingText(wx, wy - 60, 'KABOOM!', '#ef4444', 56);
        }
      };
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.fx.destroy();
    });
  }

  private drawCannon(): void {
    const base = this.add.container(CANNON_X, GROUND_Y - 46).setDepth(18);
    this.cannonBarrel = this.add.graphics();
    this.cannonBarrel.fillStyle(0x1e293b, 1);
    this.cannonBarrel.lineStyle(6, 0x0f172a, 1);
    this.cannonBarrel.fillRoundedRect(-36, -42, 190, 84, 24);
    this.cannonBarrel.strokeRoundedRect(-36, -42, 190, 84, 24);
    this.cannonBarrel.fillStyle(0xef4444, 1);
    this.cannonBarrel.fillRect(92, -40, 26, 80);
    this.cannonBarrel.fillStyle(0xffffff, 0.25);
    this.cannonBarrel.fillRoundedRect(-12, -32, 130, 14, 7);

    const wheel = this.add.graphics();
    wheel.fillStyle(0x92400e, 1);
    wheel.lineStyle(6, 0x1a1a2e, 1);
    wheel.fillCircle(0, 22, 44);
    wheel.strokeCircle(0, 22, 44);
    wheel.fillStyle(0xfacc15, 1);
    wheel.fillCircle(0, 22, 14);
    wheel.strokeCircle(0, 22, 14);

    base.add([this.cannonBarrel, wheel]);
  }

  private createHud(): void {
    this.distText = this.add
      .text(44, 40, '0 m', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setScrollFactor(0)
      .setDepth(100);

    this.coinsText = this.add
      .text(44, 118, '0 COINS', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 8
      })
      .setScrollFactor(0)
      .setDepth(100);

    // Biome progress bar
    this.biomeBarGfx = this.add.graphics().setScrollFactor(0).setDepth(100);
    this.biomeLabel = this.add
      .text(540, 34, 'Sunny Meadow', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1a1a2e',
        strokeThickness: 6
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(101);

    // Boost icons
    this.boostIcons = [];
    for (let i = 0; i < this.sim.stats.boostCharges; i++) {
      const icon = this.add
        .text(44 + i * 44, 168, '🚀', { fontSize: '32px' })
        .setScrollFactor(0)
        .setDepth(100);
      this.boostIcons.push(icon);
    }

    // Pause button (top right)
    createPillButton(this, this.inputRouter, {
      id: 'btn_pause',
      x: 990,
      y: 76,
      width: 112,
      height: 96,
      label: '||',
      fontSize: 36,
      colorTop: 0x94a3b8,
      colorBottom: 0x64748b,
      edgeColor: 0x334155,
      onTap: () => this.openPause()
    });

    this.promptText = this.add
      .text(540, 560, 'TAP TO LOCK AIM!', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100);
  }

  private openPause(): void {
    if (this.phase === 'ended') return;
    platform.gameplayStop();
    this.scene.pause('Game');
    this.scene.launch('Pause');
  }

  private handleGameplayTap(): void {
    soundKit.unlock();
    soundKit.startMusic();

    if (this.phase === 'aim') {
      this.phase = 'power';
      soundKit.playFuseHiss();
      this.promptText.setText('TAP FOR POWER!');
      return;
    }

    if (this.phase === 'power') {
      const isPerfect = this.powerNorm >= 0.78 && this.powerNorm <= 0.92;
      this.phase = 'flight';
      this.aimGfx.clear();
      this.powerGfx.clear();
      this.promptText.setVisible(false);

      const save = saveManager.load();
      save.launchCount += 1;
      saveManager.save(save);

      this.sim.launch(this.aimAngle, this.powerNorm, isPerfect);
      platform.gameplayStart();
      soundKit.playCannonBoom();
      if (isPerfect) {
        soundKit.playPerfectChime();
        this.fx.spawnFloatingText(CANNON_X + 120, GROUND_Y - 160, 'PERFECT! +15%', '#22c55e', 50);
        this.cameras.main.shake(180, 0.01);
      } else {
        this.cameras.main.shake(120, 0.006);
      }

      // Cannon recoil + smoke
      this.fx.spawnBurst(CANNON_X + 120, GROUND_Y - 80, 0xf8fafc, 16, 360, 120);
      this.stunty.setExpression('screaming');
      return;
    }

    if (this.phase === 'flight') {
      if (this.sim.triggerBoost()) {
        soundKit.playBoostRocket();
        this.fx.spawnBurst(CANNON_X + this.sim.state.x, GROUND_Y - this.sim.state.y, 0xf97316, 14, 380, 200);
        this.fx.spawnFloatingText(CANNON_X + this.sim.state.x, GROUND_Y - this.sim.state.y - 60, 'BOOST!', '#fb923c', 42);
      }
    }
  }

  update(time: number, delta: number): void {
    const rawDt = Math.min(0.05, delta / 1000);
    const heapMb =
      (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize
        ? (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / (1024 * 1024)
        : null;
    this.inputRouter.updateDebugStats(1000 / Math.max(1, delta), delta, heapMb);

    if (this.phase === 'aim') {
      this.aimAngle += this.aimDir * 72 * rawDt;
      if (this.aimAngle >= 80) {
        this.aimAngle = 80;
        this.aimDir = -1;
      } else if (this.aimAngle <= 15) {
        this.aimAngle = 15;
        this.aimDir = 1;
      }
      this.aimTickTimer += rawDt;
      if (this.aimTickTimer >= 0.14) {
        this.aimTickTimer = 0;
        soundKit.playAimTick((this.aimAngle - 15) / 65);
      }
      this.cannonBarrel.setRotation((-this.aimAngle * Math.PI) / 180);
      this.drawAimArrow();
      this.stunty.update(rawDt, 0, 0, 0, true);
      return;
    }

    if (this.phase === 'power') {
      this.powerNorm += this.powerDir * 1.45 * rawDt;
      if (this.powerNorm >= 1) {
        this.powerNorm = 1;
        this.powerDir = -1;
      } else if (this.powerNorm <= 0.25) {
        this.powerNorm = 0.25;
        this.powerDir = 1;
      }
      this.powerBlipTimer += rawDt;
      if (this.powerBlipTimer >= 0.1) {
        this.powerBlipTimer = 0;
        soundKit.playPowerBlip(this.powerNorm);
      }
      this.drawPowerMeter();
      this.stunty.update(rawDt, 0, 0, 0, true);
      return;
    }

    if (this.phase === 'flight') {
      if (!this.fx.isHitStopped()) {
        const isFast = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('fast') === '1';
        const timeScale = time < this.slowMoUntil ? 0.45 : isFast ? 4.0 : 1.0;
        const maxSubsteps = isFast ? 8 : 3;
        this.accumulator += rawDt * timeScale;
        let substeps = 0;
        while (this.accumulator >= FIXED_DT && substeps < maxSubsteps) {
          this.sim.step(FIXED_DT);
          this.accumulator -= FIXED_DT;
          substeps += 1;
        }
      }

      this.processPhysicsEvents();
      this.syncWorldSprites();

      const wx = CANNON_X + this.sim.state.x - 60;
      const wy = GROUND_Y - this.sim.state.y;
      this.stunty.root.setPosition(wx, wy);
      this.stunty.update(rawDt, this.sim.state.vx, this.sim.state.vy, this.sim.state.spin, this.sim.state.grounded);

      // Camera follow with look-ahead & speed-based zoom
      const speed = Math.hypot(this.sim.state.vx, this.sim.state.vy);
      const speedNorm = Math.min(1, speed / 1500);
      const targetZoom = 1 - speedNorm * 0.28;
      const cam = this.cameras.main;
      cam.zoom += (targetZoom - cam.zoom) * Math.min(1, rawDt * 4);
      cam.scrollX = Math.max(0, wx - 320 + speedNorm * 140);
      cam.scrollY = Math.min(0, wy - 1080);

      // Parallax scroll
      this.bgSky.tilePositionX = cam.scrollX * 0.05;
      this.bgFar.tilePositionX = cam.scrollX * 0.18;
      this.bgMid.tilePositionX = cam.scrollX * 0.4;
      this.bgGround.tilePositionX = cam.scrollX * 1.0;

      // Update HUD
      const meters = this.sim.getDistanceMeters();
      this.distText.setText(`${meters} m`);
      this.coinsText.setText(`${this.sim.state.coinsCollected} COINS`);
      this.boostIcons.forEach((ic, idx) => ic.setAlpha(idx < this.sim.state.boostsLeft ? 1 : 0.2));
      this.updateBiomeBar(meters);

      soundKit.setMusicState(this.currentBiomeId, 0.35 + speedNorm * 0.65, false);
      this.fx.update(rawDt, speedNorm);

      if (this.sim.state.finished) {
        this.finishRun();
      }
    } else {
      this.fx.update(rawDt, 0);
    }
  }

  private drawAimArrow(): void {
    this.aimGfx.clear();
    const rad = (-this.aimAngle * Math.PI) / 180;
    const ox = CANNON_X + Math.cos(rad) * 140;
    const oy = GROUND_Y - 46 + Math.sin(rad) * 140;
    const tx = ox + Math.cos(rad) * 160;
    const ty = oy + Math.sin(rad) * 160;

    this.aimGfx.lineStyle(12, 0xfacc15, 1);
    this.aimGfx.lineBetween(ox, oy, tx, ty);
    this.aimGfx.fillStyle(0xfacc15, 1);
    this.aimGfx.fillCircle(tx, ty, 16);

    // Predicted arc dotted line for first 3 launches only
    const save = saveManager.load();
    if (save.launchCount < 3) {
      const speed = this.sim.stats.launchSpeed * 0.85;
      const vx = Math.cos(rad) * speed;
      const vy = Math.sin(rad) * speed;
      this.aimGfx.fillStyle(0xffffff, 0.75);
      for (let i = 1; i <= 10; i++) {
        const t = i * 0.08;
        const px = ox + vx * t;
        const py = oy + vy * t + 0.5 * 980 * t * t;
        this.aimGfx.fillCircle(px, py, 6);
      }
    }
  }

  private drawPowerMeter(): void {
    this.powerGfx.clear();
    const x = 180;
    const y = 700;
    const w = 720;
    const h = 54;

    this.powerGfx.fillStyle(0x0f172a, 0.85);
    this.powerGfx.fillRoundedRect(x, y, w, h, 27);

    // Green PERFECT zone (0.78..0.92)
    this.powerGfx.fillStyle(0x22c55e, 1);
    this.powerGfx.fillRect(x + w * 0.78, y + 6, w * 0.14, h - 12);

    // Current fill
    this.powerGfx.fillStyle(0xfacc15, 0.9);
    this.powerGfx.fillRoundedRect(x + 6, y + 8, Math.max(20, (w - 12) * this.powerNorm), h - 16, 18);

    this.powerGfx.lineStyle(5, 0x1a1a2e, 1);
    this.powerGfx.strokeRoundedRect(x, y, w, h, 27);
  }

  private processPhysicsEvents(): void {
    const events = this.sim.drainEvents();
    const now = performance.now();
    if (now > this.coinChainResetAt) {
      this.coinChain = 0;
    }

    for (const ev of events) {
      const wx = CANNON_X + ev.x - 60;
      const wy = GROUND_Y - ev.y;

      switch (ev.type) {
        case 'trampoline':
          soundKit.playBoing(0);
          this.stunty.triggerSquash(1.4, 0.65);
          this.stunty.setExpression('cheeky');
          this.fx.triggerHitStop(60);
          this.slowMoUntil = this.time.now + 300;
          this.fx.spawnBurst(wx, wy, 0xf43f5e, 14, 380);
          this.fx.spawnFloatingText(wx, wy - 60, 'BOING!', '#f43f5e', 52);
          break;
        case 'mushroom':
          soundKit.playMushroomSquish();
          this.stunty.triggerSquash(1.3, 0.72);
          this.fx.spawnBurst(wx, wy, 0xec4899, 10, 300);
          this.fx.spawnFloatingText(wx, wy - 50, 'SQUISH!', '#ec4899', 42);
          break;
        case 'balloon':
          soundKit.playBalloonPop();
          this.fx.spawnConfetti(wx, wy, 16);
          this.fx.spawnFloatingText(wx, wy - 50, 'POP!', '#38bdf8', 42);
          break;
        case 'ring':
          soundKit.playRingWhooshDing();
          this.fx.spawnBurst(wx, wy, 0xfacc15, 16, 420);
          this.fx.spawnFloatingText(wx, wy - 60, '+5 COINS!', '#facc15', 46);
          break;
        case 'tnt':
          soundKit.playTntExplosion();
          this.fx.triggerHitStop(60);
          this.slowMoUntil = this.time.now + 300;
          this.cameras.main.shake(220, 0.014);
          this.fx.spawnBurst(wx, wy, 0xf97316, 22, 520);
          this.fx.spawnFloatingText(wx, wy - 70, 'KABOOM!', '#ef4444', 56);
          break;
        case 'bouncePad':
          soundKit.playBoing(1);
          this.stunty.triggerSquash(1.35, 0.7);
          this.fx.spawnBurst(wx, wy, 0x06b6d4, 10, 340);
          this.fx.spawnFloatingText(wx, wy - 50, 'ZOOM!', '#06b6d4', 44);
          break;
        case 'mud':
          soundKit.playMudSplat();
          this.fx.spawnBurst(wx, wy, 0x78350f, 12, 260);
          this.fx.spawnFloatingText(wx, wy - 50, 'SPLAT!', '#92400e', 44);
          break;
        case 'coin':
          soundKit.playCoinChing(this.coinChain++);
          this.coinChainResetAt = now + 450;
          this.fx.spawnBurst(wx, wy, 0xfacc15, 5, 200, 200);
          break;
        case 'ground':
          if ((ev.impactSpeed ?? 0) > 140) {
            soundKit.playLandingThud();
            this.stunty.triggerSquash(1.35, 0.7);
          }
          break;
        case 'biome':
          if (typeof ev.biomeId === 'number') {
            this.switchBiome(ev.biomeId as BiomeAudioId);
          }
          break;
      }
    }
  }

  private switchBiome(biomeId: BiomeAudioId): void {
    this.currentBiomeId = biomeId;
    this.bgSky.setTexture(`bg_sky_${biomeId}`);
    this.bgFar.setTexture(`bg_far_${biomeId}`);
    this.bgMid.setTexture(`bg_mid_${biomeId}`);
    this.bgGround.setTexture(`bg_ground_${biomeId}`);

    const biome = getBiomeForMeters(this.sim.getDistanceMeters());
    soundKit.playFanfare();
    const banner = this.add
      .text(540, 340, `Welcome to ${biome.name}!`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(120);

    this.tweens.add({
      targets: banner,
      y: 280,
      alpha: 0,
      delay: 1400,
      duration: 500,
      onComplete: () => banner.destroy()
    });
  }

  private updateBiomeBar(meters: number): void {
    const current = getBiomeForMeters(meters);
    const { next, progress } = getNextBiomeInfo(meters);
    this.biomeLabel.setText(next ? `${current.name} -> ${next.name}` : `${current.name} (MAX)`);

    this.biomeBarGfx.clear();
    this.biomeBarGfx.fillStyle(0x0f172a, 0.7);
    this.biomeBarGfx.fillRoundedRect(340, 70, 400, 18, 9);
    this.biomeBarGfx.fillStyle(0x22c55e, 1);
    if (progress > 0) {
      this.biomeBarGfx.fillRoundedRect(340, 70, Math.max(18, 400 * progress), 18, 9);
    }
    this.biomeBarGfx.lineStyle(3, 0x1a1a2e, 1);
    this.biomeBarGfx.strokeRoundedRect(340, 70, 400, 18, 9);
  }

  private syncWorldSprites(): void {
    const visibleIds = new Set<number>();
    const camLeft = this.cameras.main.scrollX - 200;
    const camRight = this.cameras.main.scrollX + 1800;

    for (const seg of this.sim.getSegments()) {
      for (const obj of seg.objects) {
        if (obj.consumed) continue;
        const wx = CANNON_X + obj.x - 60;
        if (wx < camLeft || wx > camRight) continue;
        visibleIds.add(obj.id);
        let img = this.activeSprites.get(obj.id);
        if (!img) {
          img = this.spritePool.pop();
          if (!img) continue;
          img.setTexture(this.textureFor(obj.type));
          img.setVisible(true);
          this.activeSprites.set(obj.id, img);
        }
        img.setPosition(wx, GROUND_Y - obj.y - (obj.type === 'balloon' || obj.type === 'ring' || obj.type === 'coin' ? 0 : obj.height * 0.5));
      }
    }

    for (const [id, img] of this.activeSprites) {
      if (!visibleIds.has(id)) {
        img.setVisible(false);
        this.activeSprites.delete(id);
        this.spritePool.push(img);
      }
    }
  }

  private textureFor(type: WorldObject['type']): string {
    return `tex_${type}`;
  }

  private finishRun(): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.stunty.setExpression('dizzy');
    soundKit.playDizzyWobble();
    platform.gameplayStop();

    const dist = this.sim.getDistanceMeters();
    const coins = this.sim.state.coinsCollected;
    const save = saveManager.load();
    const isNewBest = dist > save.bestDistance;

    save.bestDistance = Math.max(save.bestDistance, dist);
    save.totalDistance += dist;
    save.coins += coins;
    save.totalRuns += 1;

    // Update missions
    for (const m of save.missions) {
      if (m.type === 'total_distance') m.progress += dist;
      if (m.type === 'total_coins') m.progress += coins;
      if (m.type === 'trampolines_one_run') m.progress = Math.max(m.progress, this.sim.state.trampolinesHit);
    }
    saveManager.save(save);

    adMachine.recordRunCompleted();

    this.time.delayedCall(750, () => {
      void this.goToResult(dist, coins, isNewBest);
    });
  }

  private async goToResult(distance: number, coins: number, isNewBest: boolean): Promise<void> {
    if (adMachine.canShowMidgame(Date.now())) {
      soundKit.setAdMuted(true);
      await adMachine.runMidgame(Date.now(), () => platform.breakPoint());
      soundKit.setAdMuted(false);
    }
    SceneFlow.go(this, 'Result', {
      distance,
      coins,
      isNewBest,
      usedSecondChance: this.usedSecondChance,
      lastX: this.sim.state.x
    });
  }
}
