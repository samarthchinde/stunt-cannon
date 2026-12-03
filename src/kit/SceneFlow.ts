import Phaser from 'phaser';

export class SceneFlow {
  private static transitioning = false;

  static go(scene: Phaser.Scene, targetKey: string, data?: Record<string, unknown>): void {
    if (this.transitioning) return;
    this.transitioning = true;

    const cam = scene.cameras.main;
    const overlay = scene.add
      .rectangle(cam.centerX, cam.centerY, 1080, 1920, 0x10203a, 0)
      .setScrollFactor(0)
      .setDepth(5000);

    scene.tweens.add({
      targets: overlay,
      alpha: 1,
      duration: 160,
      ease: 'Quad.easeIn',
      onComplete: () => {
        scene.tweens.killAll();
        this.transitioning = false;
        scene.scene.start(targetKey, data);
      }
    });
  }

  static enter(scene: Phaser.Scene): void {
    const cam = scene.cameras.main;
    const overlay = scene.add
      .rectangle(cam.centerX, cam.centerY, 1080, 1920, 0x10203a, 1)
      .setScrollFactor(0)
      .setDepth(5000);

    scene.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: 200,
      ease: 'Quad.easeOut',
      onComplete: () => {
        overlay.destroy();
      }
    });
  }
}

