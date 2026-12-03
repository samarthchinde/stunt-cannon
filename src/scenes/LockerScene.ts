import Phaser from 'phaser';
import { HATS, buyOrEquipHat } from '../game/economy';
import { StuntyVisual } from '../game/stunty';
import { soundKit } from '../kit/Audio';
import { InputRouter } from '../kit/InputRouter';
import { saveManager, todayDateString } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPanel, createPillButton, type PillButtonHandle } from '../kit/UI';
import { adMachine, platform } from '../platform';

export class LockerScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private stunty!: StuntyVisual;
  private coinsText!: Phaser.GameObjects.Text;
  private hatButtons: PillButtonHandle[] = [];
  private freeHatBtn?: PillButtonHandle;

  constructor() {
    super({ key: 'Locker' });
  }

  create(): void {
    SceneFlow.enter(this);
    this.add.tileSprite(540, 512, 1080, 1024, 'bg_sky_2');
    this.add.tileSprite(540, 1700, 1080, 440, 'bg_ground_2');
    this.add.rectangle(540, 960, 1080, 1920, 0x0f172a, 0.45);

    this.inputRouter = new InputRouter(this);
    const save = saveManager.load();

    this.add
      .text(540, 82, 'LOCKER', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#38bdf8',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setOrigin(0.5);

    this.coinsText = this.add
      .text(540, 154, `COINS: ${save.coins}`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    // Live Stunty preview
    createPanel(this, 540, 290, 320, 180, 0xfff8e7);
    this.stunty = new StuntyVisual(this, 540, 300, save.equippedHat);
    this.stunty.setExpression('happy');
    this.stunty.root.setScale(1.8);

    this.buildHatGrid();

    void platform.adblock().then((blocked) => {
      if (blocked || !this.scene.isActive()) return;
      const s = saveManager.load();
      if (s.lastDailyFreeHatDate === todayDateString()) return;
      const lockedRare = HATS.find((h) => h.rare && !s.unlockedHats.includes(h.id));
      if (!lockedRare) return;

      this.freeHatBtn = createPillButton(this, this.inputRouter, {
        id: 'btn_free_hat_ad',
        x: 540,
        y: 1615,
        width: 560,
        height: 98,
        label: 'FREE RARE HAT (WATCH AD)',
        fontSize: 28,
        colorTop: 0xec4899,
        colorBottom: 0xdb2777,
        edgeColor: 0x831843,
        onTap: () => {
          void this.handleFreeHatAd();
        }
      });
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_locker_back',
      x: 540,
      y: 1780,
      width: 420,
      height: 108,
      label: 'BACK TO HOME',
      fontSize: 36,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => SceneFlow.go(this, 'Title')
    });
  }

  private buildHatGrid(): void {
    for (const b of this.hatButtons) b.destroy();
    this.hatButtons = [];

    const save = saveManager.load();
    HATS.forEach((hat, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = 200 + col * 340;
      const cy = 530 + row * 270;

      createPanel(this, cx, cy, 310, 240, 0xfff8e7);

      const swatch = this.add.graphics().setPosition(cx, cy - 55);
      swatch.fillStyle(hat.helmetColor, 1);
      swatch.lineStyle(4, 0x1a1a2e, 1);
      swatch.fillCircle(0, 0, 32);
      swatch.strokeCircle(0, 0, 32);
      swatch.fillStyle(hat.visorColor, 1);
      swatch.fillRoundedRect(-20, -8, 40, 14, 5);

      this.add
        .text(cx, cy + 2, hat.name, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#1e293b'
        })
        .setOrigin(0.5);

      const unlocked = save.unlockedHats.includes(hat.id);
      const equipped = save.equippedHat === hat.id;
      const label = equipped ? 'EQUIPPED' : unlocked ? 'EQUIP' : `${hat.cost} C`;

      const btn = createPillButton(this, this.inputRouter, {
        id: `btn_hat_${hat.id}`,
        x: cx,
        y: cy + 68,
        width: 240,
        height: 96,
        label,
        fontSize: 26,
        colorTop: equipped ? 0x22c55e : unlocked ? 0x38bdf8 : 0xfbbf24,
        colorBottom: equipped ? 0x16a34a : unlocked ? 0x0284c7 : 0xf59e0b,
        edgeColor: 0x1e293b,
        onTap: () => {
          const cur = saveManager.load();
          const res = buyOrEquipHat(cur, hat.id);
          if (res.action !== 'insufficient') {
            saveManager.save(res.save);
            if (res.action === 'bought') soundKit.playPurchaseKaChing();
            this.stunty.setHat(hat.id);
            this.coinsText.setText(`COINS: ${res.save.coins}`);
            this.buildHatGrid();
          }
        }
      });
      this.hatButtons.push(btn);
    });
  }

  private async handleFreeHatAd(): Promise<void> {
    soundKit.setAdMuted(true);
    const ok = await adMachine.runRewarded(() => platform.rewarded('daily_hat'));
    soundKit.setAdMuted(false);
    if (!ok) return;

    const s = saveManager.load();
    const lockedRare = HATS.find((h) => h.rare && !s.unlockedHats.includes(h.id));
    if (lockedRare) {
      s.unlockedHats.push(lockedRare.id);
      s.equippedHat = lockedRare.id;
      s.lastDailyFreeHatDate = todayDateString();
      saveManager.save(s);
      soundKit.playPurchaseKaChing();
      this.stunty.setHat(lockedRare.id);
      this.freeHatBtn?.destroy();
      this.buildHatGrid();
    }
  }
}

