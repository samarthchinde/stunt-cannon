import Phaser from 'phaser';
import { soundKit } from './Audio';
import type { InputRouter } from './InputRouter';

export interface PillButtonConfig {
  id: string;
  layer?: string;
  z?: number;
  x: number; // center x
  y: number; // center y
  width: number;
  height: number;
  label: string;
  fontSize?: number;
  colorTop?: number;
  colorBottom?: number;
  edgeColor?: number;
  textColor?: string;
  onTap: () => void;
  enabled?: () => boolean;
}

export interface PillButtonHandle {
  container: Phaser.GameObjects.Container;
  labelText: Phaser.GameObjects.Text;
  setLabel: (text: string) => void;
  setVisible: (visible: boolean) => void;
  destroy: () => void;
}

export function createPillButton(
  scene: Phaser.Scene,
  input: InputRouter,
  cfg: PillButtonConfig
): PillButtonHandle {
  const w = cfg.width;
  const h = cfg.height;
  const radius = Math.min(h / 2, 36);
  const topCol = cfg.colorTop ?? 0xffb703;
  const botCol = cfg.colorBottom ?? 0xfb8500;
  const edgeCol = cfg.edgeColor ?? 0xb85600;
  const layer = cfg.layer ?? 'base';
  const z = cfg.z ?? 10;

  const container = scene.add.container(cfg.x, cfg.y).setDepth(100 + z).setScrollFactor(0);
  const g = scene.add.graphics();

  // Drop shadow
  g.fillStyle(0x000000, 0.25);
  g.fillRoundedRect(-w / 2, -h / 2 + 10, w, h, radius);

  // 3D bottom edge
  g.fillStyle(edgeCol, 1);
  g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, radius);

  // Main body gradient (top & bottom halves)
  g.fillStyle(botCol, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
  g.fillStyle(topCol, 1);
  g.fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.56, { tl: radius, tr: radius, bl: 10, br: 10 });

  // Outline
  g.lineStyle(4, 0x1a1a2e, 1);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);

  // Gloss highlight
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(-w / 2 + 18, -h / 2 + 8, w - 36, Math.max(8, h * 0.16), 8);

  const labelText = scene.add
    .text(0, -1, cfg.label, {
      fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
      fontSize: `${cfg.fontSize ?? 34}px`,
      fontStyle: 'bold',
      color: cfg.textColor ?? '#ffffff',
      stroke: '#1a1a2e',
      strokeThickness: 6
    })
    .setOrigin(0.5);

  container.add([g, labelText]);

  let isVisible = true;

  const unregister = input.register({
    id: cfg.id,
    layer,
    z,
    x: cfg.x - w / 2,
    y: cfg.y - h / 2,
    width: w,
    height: h,
    enabled: () => isVisible && (cfg.enabled ? cfg.enabled() : true),
    onPress: () => {
      scene.tweens.add({
        targets: container,
        scaleX: 0.93,
        scaleY: 0.93,
        duration: 60,
        ease: 'Quad.easeOut'
      });
    },
    onRelease: () => {
      scene.tweens.add({
        targets: container,
        scaleX: 1,
        scaleY: 1,
        duration: 110,
        ease: 'Back.easeOut'
      });
    },
    onTap: () => {
      soundKit.unlock();
      soundKit.playUiClick();
      cfg.onTap();
    }
  });

  return {
    container,
    labelText,
    setLabel: (text: string) => labelText.setText(text),
    setVisible: (visible: boolean) => {
      isVisible = visible;
      container.setVisible(visible);
    },
    destroy: () => {
      unregister();
      container.destroy();
    }
  };
}

export function createPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  bgColor = 0xfff8e7,
  borderColor = 0x1a1a2e
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(x, y).setScrollFactor(0);
  g.fillStyle(0x000000, 0.3);
  g.fillRoundedRect(-width / 2 + 6, -height / 2 + 12, width, height, 32);
  g.fillStyle(bgColor, 1);
  g.fillRoundedRect(-width / 2, -height / 2, width, height, 32);
  g.lineStyle(6, borderColor, 1);
  g.strokeRoundedRect(-width / 2, -height / 2, width, height, 32);
  return g;
}

export function popIn(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject, delay = 0): void {
  const obj = target as unknown as { setScale: (x: number) => void; setAlpha: (a: number) => void };
  obj.setScale(0.75);
  obj.setAlpha(0);
  scene.tweens.add({
    targets: target,
    scaleX: 1,
    scaleY: 1,
    alpha: 1,
    delay,
    duration: 240,
    ease: 'Back.easeOut'
  });
}

