import Phaser from 'phaser';
import { getBestValueUpgrade, getUpgradeCost } from '../game/economy';
import { soundKit } from '../kit/Audio';
import { FXManager } from '../kit/FX';
import { InputRouter } from '../kit/InputRouter';
import { saveManager } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPanel, createPillButton, popIn, type PillButtonHandle } from '../kit/UI';
import { adMachine, platform } from '../platform';

export interface ResultData {
  distance: number;
  coins: number;
  isNewBest: boolean;
  usedSecondChance: boolean;
  lastX: number;
}

export class ResultScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private fx!: FXManager;
  private dataPayload!: ResultData;
  private distText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private displayDist = 0;
  private doubleCoinsBtn?: PillButtonHandle;
  private secondChanceBtn?: PillButtonHandle;

  constructor() {
    super({ key: 'Result' });
  }

  init(data: ResultData): void {
    this.dataPayload = data;
  }

  create(): void {
    SceneFlow.enter(this);
    soundKit.setMusicState(0, 0.25, false);

    this.add.tileSprite(540, 512, 1080, 1024, 'bg_sky_0');
    this.add.tileSprite(540, 1700, 1080, 440, 'bg_ground_0');
    this.add.rectangle(540, 960, 1080, 1920, 0x0f172a, 0.55);

    this.fx = new FXManager(this);
    this.inputRouter = new InputRouter(this);

    const panel = createPanel(this, 540, 860, 880, 1040, 0xfff8e7);
    popIn(this, panel);

    this.add
      .text(540, 415, this.dataPayload.isNewBest ? 'NEW BEST!' : 'GREAT LAUNCH!', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '64px',
        fontStyle: 'bold',
        color: this.dataPayload.isNewBest ? '#f43f5e' : '#1e293b',
        stroke: '#facc15',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    if (this.dataPayload.isNewBest) {
      this.fx.spawnConfetti(540, 440, 36);
      soundKit.playNewBestJingle();
      platform.celebrate();
    }

    this.distText = this.add
      .text(540, 560, '0 m', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '112px',
        fontStyle: 'bold',
        color: '#2563eb',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setOrigin(0.5);

    this.tweens.addCounter({
      from: 0,
      to: this.dataPayload.distance,
      duration: 900,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        const v = Math.floor(tw.getValue() ?? 0);
        if (v !== this.displayDist) {
          this.displayDist = v;
          this.distText.setText(`${v} m`);
        }
      }
    });

    const save = saveManager.load();
    this.coinsText = this.add
      .text(540, 690, `+${this.dataPayload.coins} COINS  (TOTAL: ${save.coins})`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#d97706'
      })
      .setOrigin(0.5);

    // Upgrade suggestion
    const suggested = getBestValueUpgrade(save);
    if (suggested) {
      const cost = getUpgradeCost(suggested.id, save.upgrades[suggested.id]);
      this.add
        .text(540, 775, `TIP: Upgrade ${suggested.name} (${cost} C)`, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '28px',
          color: '#475569'
        })
        .setOrigin(0.5);
    }

    // Rewarded ad buttons (hidden if adblocker)
    void platform.adblock().then((blocked) => {
      if (blocked || !this.scene.isActive()) return;
      if (this.dataPayload.coins > 0) {
        this.doubleCoinsBtn = createPillButton(this, this.inputRouter, {
          id: 'btn_2x_coins',
          x: 540,
          y: 900,
          width: 520,
          height: 100,
          label: `2X COINS (+${this.dataPayload.coins} AD)`,
          fontSize: 30,
          colorTop: 0xfbbf24,
          colorBottom: 0xf59e0b,
          edgeColor: 0xb45309,
          onTap: () => {
            void this.handleDoubleCoins();
          }
        });
      }

      if (!this.dataPayload.usedSecondChance) {
        this.secondChanceBtn = createPillButton(this, this.inputRouter, {
          id: 'btn_second_chance',
          x: 540,
          y: 1030,
          width: 520,
          height: 100,
          label: 'SECOND CHANCE (AD)',
          fontSize: 30,
          colorTop: 0xa855f7,
          colorBottom: 0x7e22ce,
          edgeColor: 0x581c87,
          onTap: () => {
            void this.handleSecondChance();
          }
        });
      }
    });

    // Big LAUNCH AGAIN button
    createPillButton(this, this.inputRouter, {
      id: 'btn_launch_again',
      x: 540,
      y: 1210,
      width: 580,
      height: 132,
      label: 'LAUNCH AGAIN!',
      fontSize: 48,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => SceneFlow.go(this, 'Game')
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_result_upgrades',
      x: 340,
      y: 1520,
      width: 340,
      height: 108,
      label: 'UPGRADES',
      fontSize: 34,
      colorTop: 0x38bdf8,
      colorBottom: 0x0284c7,
      edgeColor: 0x075985,
      onTap: () => SceneFlow.go(this, 'Upgrades')
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_result_home',
      x: 740,
      y: 1520,
      width: 340,
      height: 108,
      label: 'HOME',
      fontSize: 34,
      colorTop: 0x94a3b8,
      colorBottom: 0x64748b,
      edgeColor: 0x334155,
      onTap: () => SceneFlow.go(this, 'Title')
    });
  }

  update(_time: number, delta: number): void {
    this.fx.update(delta / 1000, 0);
  }

  private async handleDoubleCoins(): Promise<void> {
    soundKit.setAdMuted(true);
    const ok = await adMachine.runRewarded(() => platform.rewarded('double_coins'));
    soundKit.setAdMuted(false);
    if (!ok) return;

    const s = saveManager.load();
    s.coins += this.dataPayload.coins;
    saveManager.save(s);
    soundKit.playPurchaseKaChing();
    this.coinsText.setText(`+${this.dataPayload.coins * 2} COINS  (TOTAL: ${s.coins})`);
    this.doubleCoinsBtn?.destroy();
  }

  private async handleSecondChance(): Promise<void> {
    soundKit.setAdMuted(true);
    const ok = await adMachine.runRewarded(() => platform.rewarded('second_chance'));
    soundKit.setAdMuted(false);
    if (!ok) return;

    this.secondChanceBtn?.destroy();
    SceneFlow.go(this, 'Game', { secondChanceX: this.dataPayload.lastX });
  }
}

