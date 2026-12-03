import Phaser from 'phaser';
import { generateAllTextures } from '../game/art';
import { platform } from '../platform';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Preload' });
  }

  create(): void {
    platform.loadingStart();

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1e3a8a, 0x1e3a8a, 0x38bdf8, 0x38bdf8, 1);
    bg.fillRect(0, 0, 1080, 1920);

    this.add
      .text(540, 880, 'STUNT CANNON', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '84px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1a1a2e',
        strokeThickness: 14
      })
      .setOrigin(0.5);

    this.add
      .text(540, 980, 'Loading...', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '36px',
        color: '#ffffff',
        stroke: '#1a1a2e',
        strokeThickness: 6
      })
      .setOrigin(0.5);

    generateAllTextures(this);
    platform.loadingDone();
    this.scene.start('Title');
  }
}

