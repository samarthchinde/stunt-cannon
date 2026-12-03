import Phaser from 'phaser';
import { soundKit } from '../kit/Audio';
import { InputRouter } from '../kit/InputRouter';
import { SceneFlow } from '../kit/SceneFlow';
import { createPanel, createPillButton, popIn } from '../kit/UI';
import { platform } from '../platform';

export class PauseScene extends Phaser.Scene {
  private inputRouter!: InputRouter;

  constructor() {
    super({ key: 'Pause' });
  }

  create(): void {
    soundKit.setMusicState(0, 0.2, true);
    this.add.rectangle(540, 960, 1080, 1920, 0x0a1628, 0.65).setScrollFactor(0);

    const panel = createPanel(this, 540, 960, 760, 820, 0xfff8e7);
    popIn(this, panel);

    this.add
      .text(540, 640, 'PAUSED', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#1e293b',
        stroke: '#facc15',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    this.inputRouter = new InputRouter(this, {
      onPauseKey: () => this.resumeGame()
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_resume',
      x: 540,
      y: 800,
      width: 440,
      height: 112,
      label: 'RESUME',
      fontSize: 40,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => this.resumeGame()
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_restart',
      x: 540,
      y: 940,
      width: 440,
      height: 104,
      label: 'RESTART',
      fontSize: 36,
      colorTop: 0xfbbf24,
      colorBottom: 0xf59e0b,
      edgeColor: 0xb45309,
      onTap: () => {
        this.scene.stop('Game');
        this.scene.stop('Pause');
        this.scene.start('Game');
      }
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_pause_settings',
      x: 540,
      y: 1080,
      width: 440,
      height: 104,
      label: 'SETTINGS',
      fontSize: 36,
      colorTop: 0x38bdf8,
      colorBottom: 0x0284c7,
      edgeColor: 0x075985,
      onTap: () => {
        this.scene.pause('Pause');
        this.scene.launch('Settings', { returnTo: 'Pause' });
      }
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_home',
      x: 540,
      y: 1220,
      width: 440,
      height: 104,
      label: 'HOME',
      fontSize: 36,
      colorTop: 0xf87171,
      colorBottom: 0xef4444,
      edgeColor: 0x991b1b,
      onTap: () => {
        platform.gameplayStop();
        this.scene.stop('Game');
        SceneFlow.go(this, 'Title');
      }
    });
  }

  private resumeGame(): void {
    soundKit.setMusicState(0, 0.5, false);
    this.scene.stop('Pause');
    this.scene.resume('Game');
  }
}

