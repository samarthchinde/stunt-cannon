import { detectDevice, type DeviceInfo, type PlatformAdapter } from './types';

interface CrazyGamesSDKLike {
  init?(): Promise<void>;
  game?: {
    sdkGameLoadingStart?(): void;
    sdkGameLoadingStop?(): void;
    gameplayStart?(): void;
    gameplayStop?(): void;
    happytime?(): void;
  };
  ad?: {
    requestAd?(type: 'midgame' | 'rewarded', callbacks: { adFinished?: () => void; adError?: () => void }): void;
    hasAdblock?(): Promise<boolean>;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDKLike };
  }
}

export class CrazyGamesAdapter implements PlatformAdapter {
  readonly id = 'crazygames' as const;
  private initialized = false;
  private adBlocked = false;

  async init(): Promise<void> {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (sdk?.init) {
        // TODO: verify against current SDK docs (CrazyGames.SDK.init)
        await sdk.init();
        this.initialized = true;
      } else {
        this.adBlocked = true;
      }
    } catch {
      this.adBlocked = true;
    }
  }

  loadingStart(): void {
    // TODO: verify against current SDK docs (sdkGameLoadingStart)
    window.CrazyGames?.SDK?.game?.sdkGameLoadingStart?.();
  }

  loadingDone(): void {
    // TODO: verify against current SDK docs (sdkGameLoadingStop)
    window.CrazyGames?.SDK?.game?.sdkGameLoadingStop?.();
  }

  gameplayStart(): void {
    if (!this.initialized) return;
    // TODO: verify against current SDK docs (gameplayStart)
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  }

  gameplayStop(): void {
    if (!this.initialized) return;
    // TODO: verify against current SDK docs (gameplayStop)
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
  }

  async breakPoint(): Promise<boolean> {
    const adApi = window.CrazyGames?.SDK?.ad;
    if (!this.initialized || !adApi?.requestAd) return false;
    return new Promise<boolean>((resolve) => {
      try {
        // TODO: verify against current SDK docs (requestAd midgame)
        adApi.requestAd?.('midgame', {
          adFinished: () => resolve(true),
          adError: () => resolve(false)
        });
      } catch {
        resolve(false);
      }
    });
  }

  async rewarded(_placement: string): Promise<boolean> {
    const adApi = window.CrazyGames?.SDK?.ad;
    if (!this.initialized || !adApi?.requestAd) return false;
    return new Promise<boolean>((resolve) => {
      try {
        // TODO: verify against current SDK docs (requestAd rewarded)
        adApi.requestAd?.('rewarded', {
          adFinished: () => resolve(true),
          adError: () => resolve(false)
        });
      } catch {
        resolve(false);
      }
    });
  }

  celebrate(): void {
    if (!this.initialized) return;
    // TODO: verify against current SDK docs (happytime)
    window.CrazyGames?.SDK?.game?.happytime?.();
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
    try {
      const hasAdblock = await window.CrazyGames?.SDK?.ad?.hasAdblock?.();
      if (typeof hasAdblock === 'boolean') {
        this.adBlocked = hasAdblock;
      }
    } catch {
      // keep existing
    }
    return this.adBlocked;
  }
}

