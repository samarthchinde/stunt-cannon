import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { LockerScene } from './scenes/LockerScene';
import { MissionsScene } from './scenes/MissionsScene';
import { PauseScene } from './scenes/PauseScene';
import { PreloadScene } from './scenes/PreloadScene';
import { ResultScene } from './scenes/ResultScene';
import { SettingsScene } from './scenes/SettingsScene';
import { TitleScene } from './scenes/TitleScene';
import { UpgradesScene } from './scenes/UpgradesScene';
import { platform } from './platform';

const device = platform.device();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 1080,
  height: 1920,
  backgroundColor: '#10203a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false
  },
  resolution: device.dpr,
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    GameScene,
    UpgradesScene,
    LockerScene,
    MissionsScene,
    ResultScene,
    PauseScene,
    SettingsScene
  ]
} as Phaser.Types.Core.GameConfig;

new Phaser.Game(config);

