import Phaser from 'phaser';
import { soundKit } from '../kit/Audio';
import { InputRouter } from '../kit/InputRouter';
import { saveManager } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPanel, createPillButton, popIn, type PillButtonHandle } from '../kit/UI';

export class MissionsScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private coinsText!: Phaser.GameObjects.Text;
  private claimButtons: PillButtonHandle[] = [];

  constructor() {
    super({ key: 'Missions' });
  }

  create(): void {
    SceneFlow.enter(this);
    this.add.tileSprite(540, 512, 1080, 1024, 'bg_sky_1');
    this.add.tileSprite(540, 1700, 1080, 440, 'bg_ground_1');
    this.add.rectangle(540, 960, 1080, 1920, 0x0f172a, 0.45);

    this.inputRouter = new InputRouter(this);
    const save = saveManager.load();

    this.add
      .text(540, 110, 'DAILY MISSIONS', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 12
      })
      .setOrigin(0.5);

    this.coinsText = this.add
      .text(540, 190, `COINS: ${save.coins}  |  STREAK: ${save.streak} DAYS`, {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1a1a2e',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    this.renderMissions();

    createPillButton(this, this.inputRouter, {
      id: 'btn_missions_back',
      x: 540,
      y: 1760,
      width: 420,
      height: 108,
      label: 'BACK',
      fontSize: 38,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => SceneFlow.go(this, 'Title')
    });
  }

  private renderMissions(): void {
    for (const b of this.claimButtons) b.destroy();
    this.claimButtons = [];

    const save = saveManager.load();
    save.missions.forEach((m, idx) => {
      const cy = 480 + idx * 360;
      const panel = createPanel(this, 540, cy, 880, 300, 0xfff8e7);
      popIn(this, panel, idx * 60);

      this.add
        .text(540, cy - 82, m.description, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '36px',
          fontStyle: 'bold',
          color: '#1e293b'
        })
        .setOrigin(0.5);

      const pct = Math.min(1, m.progress / m.target);
      const bar = this.add.graphics();
      bar.fillStyle(0xcbd5e1, 1);
      bar.fillRoundedRect(180, cy - 26, 720, 36, 18);
      bar.fillStyle(0x22c55e, 1);
      if (pct > 0) {
        bar.fillRoundedRect(180, cy - 26, Math.max(36, 720 * pct), 36, 18);
      }
      bar.lineStyle(4, 0x1a1a2e, 1);
      bar.strokeRoundedRect(180, cy - 26, 720, 36, 18);

      this.add
        .text(540, cy - 8, `${Math.min(m.progress, m.target)} / ${m.target}`, {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#1e293b'
        })
        .setOrigin(0.5);

      const done = m.progress >= m.target;
      const btn = createPillButton(this, this.inputRouter, {
        id: `btn_claim_${m.id}`,
        x: 540,
        y: cy + 82,
        width: 340,
        height: 96,
        label: m.claimed ? 'CLAIMED' : done ? `CLAIM +${m.rewardCoins}` : `REWARD: ${m.rewardCoins} C`,
        fontSize: 28,
        colorTop: m.claimed ? 0x94a3b8 : done ? 0xfacc15 : 0x64748b,
        colorBottom: m.claimed ? 0x64748b : done ? 0xeab308 : 0x475569,
        edgeColor: 0x1e293b,
        onTap: () => {
          if (!done || m.claimed) return;
          const s = saveManager.load();
          const target = s.missions.find((x) => x.id === m.id);
          if (target && !target.claimed) {
            target.claimed = true;
            s.coins += target.rewardCoins;
            s.streak += 1;
            saveManager.save(s);
            soundKit.playPurchaseKaChing();
            this.coinsText.setText(`COINS: ${s.coins}  |  STREAK: ${s.streak} DAYS`);
            this.renderMissions();
          }
        }
      });
      this.claimButtons.push(btn);
    });
  }
}

