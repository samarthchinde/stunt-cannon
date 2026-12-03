import Phaser from 'phaser';
import { HATS, type HatDef } from './economy';

export type StuntyExpression = 'excited' | 'screaming' | 'cheeky' | 'dizzy' | 'happy';

export class StuntyVisual {
  readonly root: Phaser.GameObjects.Container;
  private bodyGroup: Phaser.GameObjects.Container;
  private head: Phaser.GameObjects.Container;
  private torso: Phaser.GameObjects.Graphics;
  private armL: Phaser.GameObjects.Graphics;
  private armR: Phaser.GameObjects.Graphics;
  private legL: Phaser.GameObjects.Graphics;
  private legR: Phaser.GameObjects.Graphics;
  private faceGfx: Phaser.GameObjects.Graphics;
  private starsGfx: Phaser.GameObjects.Graphics;

  private hat: HatDef;
  private expression: StuntyExpression = 'excited';
  private squashX = 1;
  private squashY = 1;
  private flailPhase = 0;

  // Spring-damper limb angles
  private armLAngle = 0;
  private armRAngle = 0;
  private legLAngle = 0;
  private legRAngle = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, hatId: string) {
    this.hat = HATS.find((h) => h.id === hatId) ?? HATS[0]!;

    this.root = scene.add.container(x, y).setDepth(30);
    this.bodyGroup = scene.add.container(0, 0);

    this.legL = scene.add.graphics();
    this.legR = scene.add.graphics();
    this.armL = scene.add.graphics();
    this.armR = scene.add.graphics();
    this.torso = scene.add.graphics();
    this.head = scene.add.container(0, -24);
    this.faceGfx = scene.add.graphics();
    this.starsGfx = scene.add.graphics().setVisible(false);

    this.drawLimbs();
    this.drawHead();
    this.drawStars();

    this.head.add(this.faceGfx);
    this.bodyGroup.add([this.legL, this.legR, this.armL, this.armR, this.torso, this.head]);
    this.root.add([this.bodyGroup, this.starsGfx]);
    this.setExpression('excited');
  }

  setHat(hatId: string): void {
    this.hat = HATS.find((h) => h.id === hatId) ?? HATS[0]!;
    this.drawLimbs();
    this.drawHead();
  }

  setExpression(expr: StuntyExpression): void {
    if (this.expression === expr && this.faceGfx.commandBuffer.length > 0) return;
    this.expression = expr;
    this.starsGfx.setVisible(expr === 'dizzy');
    this.drawFace();
  }

  triggerSquash(sx = 1.35, sy = 0.68): void {
    this.squashX = sx;
    this.squashY = sy;
  }

  update(dt: number, vx: number, vy: number, spin: number, isGrounded: boolean): void {
    const speed = Math.hypot(vx, vy);
    const speedNorm = Math.min(1, speed / 1500);

    // Recover squash & stretch smoothly
    const targetSX = 1 + speedNorm * 0.14;
    const targetSY = 1 - speedNorm * 0.1;
    this.squashX += (targetSX - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (targetSY - this.squashY) * Math.min(1, dt * 14);
    this.bodyGroup.setScale(this.squashX, this.squashY);

    // Rotate body in air
    if (!isGrounded) {
      this.bodyGroup.rotation += spin * dt;
    } else {
      // Smoothly settle when sliding on ground
      this.bodyGroup.rotation += (0.35 - this.bodyGroup.rotation) * Math.min(1, dt * 8);
    }

    // Spring-damper flailing limbs
    this.flailPhase += dt * (6 + speedNorm * 16);
    const flailAmp = isGrounded ? 0.25 : 0.65 + speedNorm * 0.55;

    const targetArmL = Math.sin(this.flailPhase) * flailAmp - 0.6;
    const targetArmR = Math.cos(this.flailPhase * 1.1) * flailAmp + 0.6;
    const targetLegL = Math.sin(this.flailPhase * 0.9 + 1.2) * flailAmp * 0.8;
    const targetLegR = Math.cos(this.flailPhase * 0.85 + 0.5) * flailAmp * 0.8;

    const k = Math.min(1, dt * 16);
    this.armLAngle += (targetArmL - this.armLAngle) * k;
    this.armRAngle += (targetArmR - this.armRAngle) * k;
    this.legLAngle += (targetLegL - this.legLAngle) * k;
    this.legRAngle += (targetLegR - this.legRAngle) * k;

    this.armL.setRotation(this.armLAngle);
    this.armR.setRotation(this.armRAngle);
    this.legL.setRotation(this.legLAngle);
    this.legR.setRotation(this.legRAngle);

    if (this.expression === 'dizzy') {
      this.starsGfx.rotation += dt * 4;
    }
  }

  private drawLimbs(): void {
    const suit = this.hat.suitColor;
    const accent = this.hat.accentColor;

    // Legs
    for (const [g, ox] of [
      [this.legL, -8],
      [this.legR, 8]
    ] as const) {
      g.clear();
      g.setPosition(ox, 12);
      g.fillStyle(suit, 1);
      g.lineStyle(4, 0x1a1a2e, 1);
      g.fillRoundedRect(-6, 0, 12, 22, 6);
      g.strokeRoundedRect(-6, 0, 12, 22, 6);
      // Boot
      g.fillStyle(accent, 1);
      g.fillRoundedRect(-7, 16, 16, 10, 5);
      g.strokeRoundedRect(-7, 16, 16, 10, 5);
    }

    // Arms
    for (const [g, ox, dir] of [
      [this.armL, -14, -1],
      [this.armR, 14, 1]
    ] as const) {
      g.clear();
      g.setPosition(ox, -6);
      g.fillStyle(suit, 1);
      g.lineStyle(4, 0x1a1a2e, 1);
      g.fillRoundedRect(dir < 0 ? -18 : -2, -5, 20, 11, 5);
      g.strokeRoundedRect(dir < 0 ? -18 : -2, -5, 20, 11, 5);
      // Glove
      g.fillStyle(accent, 1);
      g.fillCircle(dir < 0 ? -18 : 18, 0, 7);
      g.strokeCircle(dir < 0 ? -18 : 18, 0, 7);
    }

    // Torso
    this.torso.clear();
    this.torso.fillStyle(suit, 1);
    this.torso.lineStyle(4, 0x1a1a2e, 1);
    this.torso.fillRoundedRect(-15, -14, 30, 30, 11);
    this.torso.strokeRoundedRect(-15, -14, 30, 30, 11);
    // Belt + star buckle
    this.torso.fillStyle(0x1a1a2e, 1);
    this.torso.fillRect(-14, 6, 28, 6);
    this.torso.fillStyle(accent, 1);
    this.torso.fillCircle(0, 9, 5);
  }

  private drawHead(): void {
    this.head.removeAll(false);
    const helmet = this.sceneOrNull();
    if (!helmet) return;

    const g = helmet.add.graphics();
    // Face base
    g.fillStyle(0xffd6a5, 1);
    g.lineStyle(4, 0x1a1a2e, 1);
    g.fillCircle(0, 0, 19);
    g.strokeCircle(0, 0, 19);

    // Helmet dome
    g.fillStyle(this.hat.helmetColor, 1);
    g.beginPath();
    g.arc(0, -2, 20, Math.PI, 0, false);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Helmet stripe & gloss
    g.fillStyle(this.hat.accentColor, 1);
    g.fillRoundedRect(-4, -22, 8, 16, 4);
    g.fillStyle(0xffffff, 0.4);
    g.fillEllipse(-8, -12, 8, 4);

    // Goggles
    g.fillStyle(0x1a1a2e, 1);
    g.fillRoundedRect(-18, -11, 36, 12, 5);
    g.fillStyle(this.hat.visorColor, 1);
    g.fillRoundedRect(-15, -9, 13, 8, 3);
    g.fillRoundedRect(2, -9, 13, 8, 3);
    g.fillStyle(0xffffff, 0.6);
    g.fillCircle(-11, -6, 2);
    g.fillCircle(6, -6, 2);

    this.head.add([g, this.faceGfx]);
    this.drawFace();
  }

  private sceneOrNull(): Phaser.Scene | null {
    return this.root.scene ?? null;
  }

  private drawFace(): void {
    this.faceGfx.clear();
    if (this.expression === 'excited' || this.expression === 'happy') {
      // Big grin
      this.faceGfx.fillStyle(0xffffff, 1);
      this.faceGfx.lineStyle(3, 0x1a1a2e, 1);
      this.faceGfx.beginPath();
      this.faceGfx.arc(0, 4, 8, 0, Math.PI, false);
      this.faceGfx.closePath();
      this.faceGfx.fillPath();
      this.faceGfx.strokePath();
    } else if (this.expression === 'screaming') {
      // Open O mouth
      this.faceGfx.fillStyle(0x7f1d1d, 1);
      this.faceGfx.lineStyle(3, 0x1a1a2e, 1);
      this.faceGfx.fillEllipse(0, 8, 11, 13);
      this.faceGfx.strokeEllipse(0, 8, 11, 13);
    } else if (this.expression === 'cheeky') {
      // Smirk + tongue
      this.faceGfx.lineStyle(3, 0x1a1a2e, 1);
      this.faceGfx.beginPath();
      this.faceGfx.arc(0, 4, 7, 0.2, Math.PI - 0.2, false);
      this.faceGfx.strokePath();
      this.faceGfx.fillStyle(0xf43f5e, 1);
      this.faceGfx.fillCircle(4, 9, 4);
    } else if (this.expression === 'dizzy') {
      // Wavy mouth
      this.faceGfx.lineStyle(3, 0x1a1a2e, 1);
      this.faceGfx.lineBetween(-7, 7, -2, 5);
      this.faceGfx.lineBetween(-2, 5, 2, 9);
      this.faceGfx.lineBetween(2, 9, 7, 6);
    }
  }

  private drawStars(): void {
    this.starsGfx.clear();
    this.starsGfx.setPosition(0, -52);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 22;
      const sy = Math.sin(a) * 8;
      this.starsGfx.fillStyle(0xfacc15, 1);
      this.starsGfx.lineStyle(2, 0x1a1a2e, 1);
      this.starsGfx.fillCircle(sx, sy, 6);
      this.starsGfx.strokeCircle(sx, sy, 6);
    }
  }
}

