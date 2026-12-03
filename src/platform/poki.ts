import { detectDevice, type DeviceInfo, type PlatformAdapter } from './types';

interface PokiSDKLike {
  init(): Promise<void>;
  gameLoadingStart?(): void;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(): Promise<void>;
  rewardedBreak(): Promise<boolean>;
}

declare global {
  interface Window {
    PokiSDK?: PokiSDKLike;
  }
}

export class PokiAdapter implements PlatformAdapter {
  readonly id = 'poki' as const;
  private initialized = false;
  private adBlocked = false;

  async init(): Promise<void> {
    try {
      if (window.PokiSDK) {
        // TODO: verify against current SDK docs (PokiSDK.init)
        await window.PokiSDK.init();
        this.initialized = true;
      } else {
        this.adBlocked = true;
      }
    } catch {
      this.adBlocked = true;
    }
  }

  loadingStart(): void {
    // TODO: verify against current SDK docs (gameLoadingStart)
    window.PokiSDK?.gameLoadingStart?.();
  }

  loadingDone(): void {
    // TODO: verify against current SDK docs (gameLoadingFinished)
    window.PokiSDK?.gameLoadingFinished?.();
  }

  gameplayStart(): void {
    if (!this.initialized) return;
    // TODO: verify against current SDK docs (gameplayStart)
    window.PokiSDK?.gameplayStart?.();
  }

  gameplayStop(): void {
    if (!this.initialized) return;
    // TODO: verify against current SDK docs (gameplayStop)
    window.PokiSDK?.gameplayStop?.();
  }

  async breakPoint(): Promise<boolean> {
    if (!this.initialized || !window.PokiSDK) return false;
    try {
      // TODO: verify against current SDK docs (commercialBreak)
      await window.PokiSDK.commercialBreak();
      return true;
    } catch {
      return false;
    }
  }

  async rewarded(_placement: string): Promise<boolean> {
    if (!this.initialized || !window.PokiSDK) return false;
    try {
      // TODO: verify against current SDK docs (rewardedBreak)
      return await window.PokiSDK.rewardedBreak();
    } catch {
      return false;
    }
  }

  celebrate(): void {
    // Poki has no happytime call
  }

  save(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }

  load(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  device(): DeviceInfo {
    return detectDevice();
  }

  async adblock(): Promise<boolean> {
    return this.adBlocked;
  }
}

