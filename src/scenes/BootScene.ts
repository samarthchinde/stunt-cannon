import Phaser from 'phaser';
import { platform } from '../platform';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Boot' });
  }

  create(): void {
    void platform.init().finally(() => {
      this.scene.start('Preload');
    });
  }
}

