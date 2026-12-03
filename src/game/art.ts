import Phaser from 'phaser';
import { BIOMES, type BiomeDef } from './biomes';

export function generateAllTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('tex_trampoline')) {
    generateObjectTextures(scene);
  }
  for (const biome of BIOMES) {
    if (!scene.textures.exists(`bg_sky_${biome.id}`)) {
      generateBiomeTextures(scene, biome);
    }
  }
}

function generateObjectTextures(scene: Phaser.Scene): void {
  // Trampoline (140x56)
  {
    const g = scene.add.graphics();
    // Legs
    g.lineStyle(8, 0x1a1a2e, 1);
    g.lineBetween(24, 24, 16, 52);
    g.lineBetween(116, 24, 124, 52);
    // Base frame
    g.fillStyle(0x334155, 1);
    g.fillRoundedRect(8, 18, 124, 16, 8);
    g.lineStyle(5, 0x1a1a2e, 1);
    g.strokeRoundedRect(8, 18, 124, 16, 8);
    // Bright bounce mat
    g.fillStyle(0xf43f5e, 1);
    g.fillRoundedRect(14, 6, 112, 18, 9);
    g.lineStyle(5, 0x1a1a2e, 1);
    g.strokeRoundedRect(14, 6, 112, 18, 9);
    g.fillStyle(0xffffff, 0.35);
    g.fillRoundedRect(26, 9, 88, 6, 3);
    g.generateTexture('tex_trampoline', 140, 56);
    g.destroy();
  }

  // Spring Mushroom (100x80)
  {
    const g = scene.add.graphics();
    // Stem
    g.fillStyle(0xfef3c7, 1);
    g.lineStyle(5, 0x1a1a2e, 1);
    g.fillRoundedRect(34, 34, 32, 42, 10);
    g.strokeRoundedRect(34, 34, 32, 42, 10);
    // Cap
    g.fillStyle(0xec4899, 1);
    g.fillEllipse(50, 30, 88, 48);
    g.strokeEllipse(50, 30, 88, 48);
    // Spots
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(30, 24, 8);
    g.fillCircle(54, 16, 9);
    g.fillCircle(72, 27, 7);
    g.generateTexture('tex_mushroom', 100, 80);
    g.destroy();
  }

  // Balloon Cluster (104x116)
  {
    const g = scene.add.graphics();
    g.lineStyle(4, 0x1a1a2e, 1);
    g.lineBetween(52, 64, 52, 110);
    const cols = [
      { x: 32, y: 42, c: 0x3b82f6 },
      { x: 70, y: 44, c: 0x22c55e },
      { x: 52, y: 28, c: 0xef4444 }
    ];
    for (const b of cols) {
      g.fillStyle(b.c, 1);
      g.fillEllipse(b.x, b.y, 44, 52);
      g.strokeEllipse(b.x, b.y, 44, 52);
      g.fillStyle(0xffffff, 0.45);
      g.fillCircle(b.x - 8, b.y - 10, 6);
    }
    g.generateTexture('tex_balloon', 104, 116);
    g.destroy();
  }

  // Boost Ring (112x128)
  {
    const g = scene.add.graphics();
    g.lineStyle(18, 0x1a1a2e, 1);
    g.strokeEllipse(56, 64, 72, 104);
    g.lineStyle(10, 0xfacc15, 1);
    g.strokeEllipse(56, 64, 72, 104);
    g.lineStyle(4, 0xffffff, 0.7);
    g.strokeEllipse(52, 60, 64, 96);
    g.generateTexture('tex_ring', 112, 128);
    g.destroy();
  }

  // TNT Barrel (88x98)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xdc2626, 1);
    g.lineStyle(5, 0x1a1a2e, 1);
    g.fillRoundedRect(12, 12, 64, 80, 14);
    g.strokeRoundedRect(12, 12, 64, 80, 14);
    // Bands
    g.fillStyle(0x475569, 1);
    g.fillRect(14, 24, 60, 10);
    g.fillRect(14, 68, 60, 10);
    // Label
    g.fillStyle(0xfef08a, 1);
    g.fillRoundedRect(20, 38, 48, 24, 6);
    g.strokeRoundedRect(20, 38, 48, 24, 6);
    // Spark
    g.fillStyle(0xfacc15, 1);
    g.fillCircle(44, 8, 7);
    g.generateTexture('tex_tnt', 88, 98);
    g.destroy();
  }

  // Bounce Pad Strip (140x32)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x06b6d4, 1);
    g.lineStyle(5, 0x1a1a2e, 1);
    g.fillRoundedRect(6, 6, 128, 20, 10);
    g.strokeRoundedRect(6, 6, 128, 20, 10);
    g.fillStyle(0xfacc15, 1);
    g.fillTriangle(50, 20, 70, 8, 90, 20);
    g.generateTexture('tex_bouncePad', 140, 32);
    g.destroy();
  }

  // Sticky Mud (160x32)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x78350f, 1);
    g.lineStyle(5, 0x1a1a2e, 1);
    g.fillEllipse(80, 18, 148, 22);
    g.strokeEllipse(80, 18, 148, 22);
    g.fillStyle(0x92400e, 1);
    g.fillCircle(50, 14, 7);
    g.fillCircle(105, 16, 5);
    g.generateTexture('tex_mud', 160, 32);
    g.destroy();
  }

  // Coin (48x48)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xfacc15, 1);
    g.lineStyle(4, 0x1a1a2e, 1);
    g.fillCircle(24, 24, 18);
    g.strokeCircle(24, 24, 18);
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(20, 19, 8);
    g.lineStyle(3, 0xb45309, 1);
    g.lineBetween(24, 15, 24, 33);
    g.generateTexture('tex_coin', 48, 48);
    g.destroy();
  }
}

function generateBiomeTextures(scene: Phaser.Scene, biome: BiomeDef): void {
  const w = 1024;

  // Sky (1024x1024)
  {
    const g = scene.add.graphics();
    g.fillGradientStyle(biome.skyTop, biome.skyTop, biome.skyBottom, biome.skyBottom, 1);
    g.fillRect(0, 0, w, 1024);
    if (biome.hasStars) {
      g.fillStyle(0xffffff, 0.85);
      for (let i = 0; i < 55; i++) {
        const sx = (i * 197) % w;
        const sy = (i * 113) % 720;
        g.fillCircle(sx, sy, (i % 3) + 1.5);
      }
    } else {
      g.fillStyle(0xffffff, 0.7);
      for (let i = 0; i < 4; i++) {
        const cx = 120 + i * 250;
        const cy = 140 + (i % 2) * 90;
        g.fillEllipse(cx, cy, 140, 56);
        g.fillEllipse(cx - 40, cy + 10, 80, 44);
        g.fillEllipse(cx + 45, cy + 12, 85, 42);
      }
    }
    g.generateTexture(`bg_sky_${biome.id}`, w, 1024);
    g.destroy();
  }

  // Far hills (1024x420)
  {
    const g = scene.add.graphics();
    g.fillStyle(biome.farHill, 1);
    g.beginPath();
    g.moveTo(0, 420);
    for (let x = 0; x <= w; x += 64) {
      const y = 180 + Math.sin((x / w) * Math.PI * 4) * 70;
      g.lineTo(x, y);
    }
    g.lineTo(w, 420);
    g.closePath();
    g.fillPath();
    g.generateTexture(`bg_far_${biome.id}`, w, 420);
    g.destroy();
  }

  // Mid hills (1024x340)
  {
    const g = scene.add.graphics();
    g.fillStyle(biome.midHill, 1);
    g.beginPath();
    g.moveTo(0, 340);
    for (let x = 0; x <= w; x += 64) {
      const y = 150 + Math.cos((x / w) * Math.PI * 6) * 55;
      g.lineTo(x, y);
    }
    g.lineTo(w, 340);
    g.closePath();
    g.fillPath();
    g.generateTexture(`bg_mid_${biome.id}`, w, 340);
    g.destroy();
  }

  // Ground strip (1024x440)
  {
    const g = scene.add.graphics();
    g.fillStyle(biome.groundDirt, 1);
    g.fillRect(0, 40, w, 400);
    g.fillStyle(biome.groundTop, 1);
    g.fillRect(0, 0, w, 52);
    g.lineStyle(6, 0x1a1a2e, 1);
    g.lineBetween(0, 3, w, 3);
    g.generateTexture(`bg_ground_${biome.id}`, w, 440);
    g.destroy();
  }
}

