import Phaser from 'phaser';

interface FloatingTextItem {
  text: Phaser.GameObjects.Text;
  active: boolean;
}

interface ParticleItem {
  gfx: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  active: boolean;
}

const MAX_PARTICLES = 60;
const MAX_FLOATING_TEXT = 18;

export class FXManager {
  private particles: ParticleItem[] = [];
  private floatingTexts: FloatingTextItem[] = [];
  private vignette: Phaser.GameObjects.Graphics;
  private speedLines: Phaser.GameObjects.Graphics;
  private hitStopUntil = 0;

  constructor(private readonly scene: Phaser.Scene) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const gfx = scene.add.circle(0, 0, 8, 0xffffff, 1).setVisible(false).setDepth(60);
      this.particles.push({ gfx, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 400, active: false });
    }

    for (let i = 0; i < MAX_FLOATING_TEXT; i++) {
      const text = scene.add
        .text(0, 0, '', {
          fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
          fontSize: '42px',
          fontStyle: 'bold',
          color: '#ffea00',
          stroke: '#1a1a2e',
          strokeThickness: 8
        })
        .setOrigin(0.5)
        .setVisible(false)
        .setDepth(80);
      this.floatingTexts.push({ text, active: false });
    }

    this.vignette = scene.add.graphics().setScrollFactor(0).setDepth(90).setAlpha(0);
    this.vignette.lineStyle(48, 0x0a1628, 0.55);
    this.vignette.strokeRect(0, 0, 1080, 1920);

    this.speedLines = scene.add.graphics().setScrollFactor(0).setDepth(85).setAlpha(0);
    this.speedLines.lineStyle(4, 0xffffff, 0.45);
    for (let i = 0; i < 14; i++) {
      const y = 120 + i * 130;
      const len = 140 + (i % 3) * 80;
      this.speedLines.lineBetween(20, y, 20 + len, y);
      this.speedLines.lineBetween(1060 - len, y + 40, 1060, y + 40);
    }
  }

  triggerHitStop(ms = 60): void {
    this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + ms);
  }

  isHitStopped(): boolean {
    return performance.now() < this.hitStopUntil;
  }

  spawnBurst(x: number, y: number, color: number, count = 10, speed = 350, gravity = 600): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd - 80;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.gravity = gravity;
      p.gfx.setPosition(x, y);
      p.gfx.setFillStyle(color, 1);
      p.gfx.setScale(0.6 + Math.random() * 0.8);
      p.gfx.setVisible(true);
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  spawnConfetti(x: number, y: number, count = 24): void {
    const colors = [0xff4d6d, 0xffbe0b, 0x3a86ff, 0x06d6a0, 0x8338ec];
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const spd = 250 + Math.random() * 450;
      p.active = true;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.7 + Math.random() * 0.5;
      p.gravity = 520;
      p.gfx.setPosition(x, y);
      p.gfx.setFillStyle(colors[spawned % colors.length] ?? 0xffbe0b, 1);
      p.gfx.setScale(0.7 + Math.random() * 0.6);
      p.gfx.setVisible(true);
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  spawnFloatingText(x: number, y: number, label: string, color = '#ffea00', size = 44): void {
    for (const item of this.floatingTexts) {
      if (item.active) continue;
      item.active = true;
      item.text.setText(label);
      item.text.setColor(color);
      item.text.setFontSize(size);
      item.text.setPosition(x, y);
      item.text.setAlpha(1);
      item.text.setScale(0.7);
      item.text.setVisible(true);

      this.scene.tweens.add({
        targets: item.text,
        y: y - 90,
        scaleX: 1.1,
        scaleY: 1.1,
        alpha: 0,
        duration: 650,
        ease: 'Back.easeOut',
        onComplete: () => {
          item.active = false;
          item.text.setVisible(false);
        }
      });
      return;
    }
  }

  update(dtSec: number, speedNorm: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.gfx.setVisible(false);
        continue;
      }
      p.vy += p.gravity * dtSec;
      p.gfx.x += p.vx * dtSec;
      p.gfx.y += p.vy * dtSec;
      p.gfx.setAlpha(1 - p.life / p.maxLife);
    }

    const vAlpha = Math.max(0, (speedNorm - 0.55) * 1.4);
    this.vignette.setAlpha(Math.min(0.65, vAlpha));
    this.speedLines.setAlpha(Math.min(0.7, Math.max(0, (speedNorm - 0.65) * 2)));
  }

  destroy(): void {
    for (const p of this.particles) p.gfx.destroy();
    for (const f of this.floatingTexts) f.text.destroy();
    this.vignette.destroy();
    this.speedLines.destroy();
  }
}

