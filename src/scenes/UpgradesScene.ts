import Phaser from 'phaser';
import { UPGRADES, buyUpgrade, getUpgradeCost } from '../game/economy';
import { soundKit } from '../kit/Audio';
import { InputRouter } from '../kit/InputRouter';
import { saveManager, todayDateString } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPanel, createPillButton, popIn, type PillButtonHandle } from '../kit/UI';
import { adMachine, platform } from '../platform';

export class UpgradesScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private coinsText!: Phaser.GameObjects.Text;
  private cardButtons: PillButtonHandle[] = [];
  private pipGraphics: Phaser.GameObjects.Graphics[] = [];
  private freeAdBtn?: PillButtonHandle;

  constructor() {
    super({ key: 'Upgrades' });
  }

  create(): void {
    SceneFlow.enter(this);
    this.add.tileSprite(540, 512, 1080, 1024, 'bg_sky_0');
    this.add.tileSprite(540, 1700, 1080, 440, 'bg_ground_0');
    this.add.rectangle(540, 960, 1080, 1920, 0x0f172a, 0.45);

    this.inputRouter = new InputRouter(this);

    this.add
      .text(540, 90, 'UPGRADES', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setOrigin(0.5);

    const save = saveManager.load();
    this.coinsText = this.add
      .text(540, 172, `COINS: ${save.coins}`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1a1a2e',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    this.buildCards();

    // Daily free upgrade rewarded button
    void platform.adblock().then((blocked) => {
      if (blocked || !this.scene.isActive()) return;
      const s = saveManager.load();
      if (s.lastDailyFreeUpgradeDate === todayDateString()) return;

      this.freeAdBtn = createPillButton(this, this.inputRouter, {
        id: 'btn_free_upgrade_ad',
        x: 540,
        y: 1610,
        width: 560,
        height: 98,
        label: 'FREE UPGRADE (WATCH AD)',
        fontSize: 28,
        colorTop: 0xa855f7,
        colorBottom: 0x7e22ce,
        edgeColor: 0x581c87,
        onTap: () => {
          void this.handleFreeUpgradeAd();
        }
      });
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_upgrades_back',
      x: 280,
      y: 1780,
      width: 340,
      height: 108,
      label: 'BACK',
      fontSize: 36,
      colorTop: 0x94a3b8,
      colorBottom: 0x64748b,
      edgeColor: 0x334155,
      onTap: () => SceneFlow.go(this, 'Title')
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_upgrades_play',
      x: 760,
      y: 1780,
      width: 420,
      height: 108,
      label: 'LAUNCH!',
      fontSize: 40,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => SceneFlow.go(this, 'Game')
    });
  }

  private buildCards(): void {
    for (const b of this.cardButtons) b.destroy();
    for (const g of this.pipGraphics) g.destroy();
    this.cardButtons = [];
    this.pipGraphics = [];

    const save = saveManager.load();
    UPGRADES.forEach((u, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = col === 0 ? 285 : 795;
      const cy = 410 + row * 410;

      const panel = createPanel(this, cx, cy, 460, 370, 0xfff8e7);
      popIn(this, panel, idx * 30);

      // Icon badge
      const icon = this.add.graphics().setPosition(cx, cy - 115);
      icon.fillStyle(u.iconColor, 1);
      icon.lineStyle(5, 0x1a1a2e, 1);
      icon.fillCircle(0, 0, 42);
      icon.strokeCircle(0, 0, 42);
      this.add
        .text(cx, cy - 115, u.iconSymbol.slice(0, 2), {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#1a1a2e',
          strokeThickness: 5
        })
        .setOrigin(0.5);

      this.add
        .text(cx, cy - 48, u.name, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '32px',
          fontStyle: 'bold',
          color: '#1e293b'
        })
        .setOrigin(0.5);

      this.add
        .text(cx, cy - 12, u.description, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '20px',
          color: '#475569'
        })
        .setOrigin(0.5);

      // Level pips
      const lvl = save.upgrades[u.id];
      const pips = this.add.graphics();
      for (let i = 0; i < u.maxLevel; i++) {
        const px = cx - 140 + i * 40;
        const py = cy + 32;
        pips.fillStyle(i < lvl ? 0x22c55e : 0xcbd5e1, 1);
        pips.lineStyle(3, 0x1a1a2e, 1);
        pips.fillRoundedRect(px - 14, py - 10, 28, 20, 6);
        pips.strokeRoundedRect(px - 14, py - 10, 28, 20, 6);
      }
      this.pipGraphics.push(pips);

      const cost = getUpgradeCost(u.id, lvl);
      const isMax = !Number.isFinite(cost);
      const canAfford = !isMax && save.coins >= cost;

      const btn = createPillButton(this, this.inputRouter, {
        id: `btn_buy_${u.id}`,
        x: cx,
        y: cy + 115,
        width: 340,
        height: 96,
        label: isMax ? 'MAXED!' : `${cost} COINS`,
        fontSize: 30,
        colorTop: isMax ? 0x94a3b8 : canAfford ? 0xfbbf24 : 0x64748b,
        colorBottom: isMax ? 0x64748b : canAfford ? 0xf59e0b : 0x475569,
        edgeColor: 0x1e293b,
        onTap: () => {
          const current = saveManager.load();
          const res = buyUpgrade(current, u.id);
          if (res.bought) {
            saveManager.save(res.save);
            soundKit.playPurchaseKaChing();
            this.refresh();
          }
        }
      });
      this.cardButtons.push(btn);
    });
  }

  private async handleFreeUpgradeAd(): Promise<void> {
    soundKit.setAdMuted(true);
    const ok = await adMachine.runRewarded(() => platform.rewarded('daily_upgrade'));
    soundKit.setAdMuted(false);
    if (!ok) return;

    const s = saveManager.load();
    const upgradable = UPGRADES.find((u) => s.upgrades[u.id] < u.maxLevel);
    if (upgradable) {
      s.upgrades[upgradable.id] += 1;
      s.lastDailyFreeUpgradeDate = todayDateString();
      saveManager.save(s);
      soundKit.playPurchaseKaChing();
      this.freeAdBtn?.destroy();
      this.refresh();
    }
  }

  private refresh(): void {
    const s = saveManager.load();
    this.coinsText.setText(`COINS: ${s.coins}`);
    this.buildCards();
  }
}

