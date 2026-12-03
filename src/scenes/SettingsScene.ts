import Phaser from 'phaser';
import { soundKit } from '../kit/Audio';
import { InputRouter } from '../kit/InputRouter';
import { saveManager } from '../kit/Save';
import { SceneFlow } from '../kit/SceneFlow';
import { createPanel, createPillButton, popIn, type PillButtonHandle } from '../kit/UI';

export class SettingsScene extends Phaser.Scene {
  private inputRouter!: InputRouter;
  private returnTo = 'Title';
  private soundBtn!: PillButtonHandle;
  private musicBtn!: PillButtonHandle;
  private hapticsBtn!: PillButtonHandle;

  constructor() {
    super({ key: 'Settings' });
  }

  init(data?: { returnTo?: string }): void {
    this.returnTo = data?.returnTo ?? 'Title';
  }

  create(): void {
    if (this.returnTo === 'Title') {
      SceneFlow.enter(this);
    }
    this.add.rectangle(540, 960, 1080, 1920, 0x0f172a, 0.85);
    const panel = createPanel(this, 540, 960, 800, 920, 0xfff8e7);
    popIn(this, panel);

    this.add
      .text(540, 600, 'SETTINGS', {
        fontFamily: 'Fredoka, Trebuchet MS, sans-serif',
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#1e293b'
      })
      .setOrigin(0.5);

    this.inputRouter = new InputRouter(this);

    this.soundBtn = createPillButton(this, this.inputRouter, {
      id: 'btn_toggle_sound',
      x: 540,
      y: 760,
      width: 520,
      height: 108,
      label: soundKit.isSoundMuted() ? 'SOUND: OFF' : 'SOUND: ON',
      fontSize: 36,
      colorTop: 0x38bdf8,
      colorBottom: 0x0284c7,
      edgeColor: 0x075985,
      onTap: () => {
        soundKit.setSoundMuted(!soundKit.isSoundMuted());
        this.soundBtn.setLabel(soundKit.isSoundMuted() ? 'SOUND: OFF' : 'SOUND: ON');
      }
    });

    this.musicBtn = createPillButton(this, this.inputRouter, {
      id: 'btn_toggle_music',
      x: 540,
      y: 900,
      width: 520,
      height: 108,
      label: soundKit.isMusicMuted() ? 'MUSIC: OFF' : 'MUSIC: ON',
      fontSize: 36,
      colorTop: 0xa855f7,
      colorBottom: 0x7e22ce,
      edgeColor: 0x581c87,
      onTap: () => {
        soundKit.setMusicMuted(!soundKit.isMusicMuted());
        this.musicBtn.setLabel(soundKit.isMusicMuted() ? 'MUSIC: OFF' : 'MUSIC: ON');
      }
    });

    this.hapticsBtn = createPillButton(this, this.inputRouter, {
      id: 'btn_toggle_haptics',
      x: 540,
      y: 1040,
      width: 520,
      height: 108,
      label: soundKit.isHapticsEnabled() ? 'HAPTICS: ON' : 'HAPTICS: OFF',
      fontSize: 36,
      colorTop: 0xfbbf24,
      colorBottom: 0xf59e0b,
      edgeColor: 0xb45309,
      onTap: () => {
        soundKit.setHapticsEnabled(!soundKit.isHapticsEnabled());
        this.hapticsBtn.setLabel(soundKit.isHapticsEnabled() ? 'HAPTICS: ON' : 'HAPTICS: OFF');
      }
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_reset_save',
      x: 540,
      y: 1180,
      width: 400,
      height: 96,
      label: 'RESET PROGRESS',
      fontSize: 28,
      colorTop: 0xf87171,
      colorBottom: 0xef4444,
      edgeColor: 0x991b1b,
      onTap: () => {
        saveManager.reset();
        this.soundBtn.setLabel('SOUND: ON');
        this.musicBtn.setLabel('MUSIC: ON');
      }
    });

    createPillButton(this, this.inputRouter, {
      id: 'btn_settings_back',
      x: 540,
      y: 1320,
      width: 340,
      height: 104,
      label: 'BACK',
      fontSize: 36,
      colorTop: 0x22c55e,
      colorBottom: 0x16a34a,
      edgeColor: 0x14532d,
      onTap: () => {
        if (this.returnTo === 'Pause') {
          this.scene.stop('Settings');
          this.scene.resume('Pause');
        } else {
          SceneFlow.go(this, 'Title');
        }
      }
    });
  }
}

