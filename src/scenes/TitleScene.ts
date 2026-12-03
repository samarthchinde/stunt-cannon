import Phaser from 'phaser';
import { StuntyVisual } from '../game/stunty';
import { soundKit } from '../kit/Audio';
import { InputRouter } from '../kit/InputRouter';
import { saveManager } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPillButton } from '../kit/UI';

export class TitleScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private stunty!: StuntyVisual;
  private cannonGroup!: Phaser.GameObjects.Container;
  private elapsed = 0;

  constructor() {
    super({ key: 'Title' });
  }

  create(): void {
    SceneFlow.enter(this);
    const save = saveManager.load();

    // Parallax background
    this.add.tileSprite(540, 512, 1080, 1024, 'bg_sky_0');
    this.add.tileSprite(540, 1140, 1080, 420, 'bg_far_0');
    this.add.tileSprite(540, 1280, 1080, 340, 'bg_mid_0');
    this.add.tileSprite(540, 1700, 1080, 440, 'bg_ground_0');

    this.inputRouter = new InputRouter(this, {
      onGameplayTap: () => {
        soundKit.unlock();
        soundKit.startMusic();
        soundKit.setMusicState(0, 0.15, false);
        SceneFlow.go(this, 'Game');
      },
      onMuteKey: () => {
        soundKit.setSoundMuted(!soundKit.isSoundMuted());
      }
    });

    // Header stats
    this.add
      .text(44, 48, `BEST: ${save.bestDistance} m`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1a1a2e',
        strokeThickness: 8
      })
      .setOrigin(0, 0);

    this.add
      .text(1036, 48, `${save.coins} COINS`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 8
      })
      .setOrigin(1, 0);

    if (save.streak > 0) {
      this.add
        .text(540, 118, `STREAK: ${save.streak} DAYS`, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#fb923c',
          stroke: '#1a1a2e',
          strokeThickness: 6
        })
        .setOrigin(0.5);
    }

    // Logo
    const title = this.add
      .text(540, 310, 'STUNT\nCANNON', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '124px',
        fontStyle: 'bold',
        align: 'center',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 18
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: title,
      y: 326,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Animated Cannon + Stunty
    this.cannonGroup = this.add.container(360, 1430);
    const barrel = this.add.graphics();
    barrel.fillStyle(0x1e293b, 1);
    barrel.lineStyle(6, 0x0f172a, 1);
    barrel.fillRoundedRect(-40, -45, 220, 90, 28);
    barrel.strokeRoundedRect(-40, -45, 220, 90, 28);
    barrel.fillStyle(0xef4444, 1);
    barrel.fillRect(100, -43, 30, 86);
    barrel.fillStyle(0xffffff, 0.25);
    barrel.fillRoundedRect(-10, -34, 150, 16, 8);
    barrel.setRotation(-0.65);

    const wheel = this.add.graphics();
    wheel.fillStyle(0x92400e, 1);
    wheel.lineStyle(6, 0x1a1a2e, 1);
    wheel.fillCircle(0, 38, 48);
    wheel.strokeCircle(0, 38, 48);
    wheel.fillStyle(0xfacc15, 1);
    wheel.fillCircle(0, 38, 16);
    wheel.strokeCircle(0, 38, 16);

    this.cannonGroup.add([barrel, wheel]);

    this.stunty = new StuntyVisual(this, 470, 1340, save.equippedHat);
    this.stunty.setExpression('excited');

    // Big pulsing PLAY button
    const playBtn = createPillButton(this, this.inputRouter, {
      id: 'btn_play',
      x: 540,
      y: 960,
      width: 440,
      height: 136,
      label: 'PLAY!',
      fontSize: 58,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => {
        soundKit.startMusic();
        soundKit.setMusicState(0, 0.15, false);
        SceneFlow.go(this, 'Game');
      }
    });

    this.tweens.add({
      targets: playBtn.container,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Secondary buttons
    createPillButton(this, this.inputRouter, {
      id: 'btn_upgrades',
      x: 240,
      y: 1170,
      width: 260,
      height: 104,
      label: 'UPGRADES',
      fontSize: 30,
      colorTop: 0xfbbf24,
      colorBottom: 0xf59e0b,
      edgeColor: 0xb45309,
      onTap: () => SceneFlow.go(this, 'Upgrades')
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_locker',
      x: 540,
      y: 1170,
      width: 250,
      height: 104,
      label: 'LOCKER',
      fontSize: 30,
      colorTop: 0x38bdf8,
      colorBottom: 0x0284c7,
      edgeColor: 0x075985,
      onTap: () => SceneFlow.go(this, 'Locker')
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_missions',
      x: 840,
      y: 1170,
      width: 260,
      height: 104,
      label: 'MISSIONS',
      fontSize: 30,
      colorTop: 0xc084fc,
      colorBottom: 0x9333ea,
      edgeColor: 0x581c87,
      onTap: () => SceneFlow.go(this, 'Missions')
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_settings',
      x: 540,
      y: 1770,
      width: 280,
      height: 96,
      label: 'SETTINGS',
      fontSize: 30,
      colorTop: 0x94a3b8,
      colorBottom: 0x64748b,
      edgeColor: 0x334155,
      onTap: () => SceneFlow.go(this, 'Settings', { returnTo: 'Title' })
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;
    this.stunty.root.y = 1335 + Math.sin(this.elapsed * 3.5) * 10;
    this.stunty.update(dt, 0, 0, 0, true);
  }
}

