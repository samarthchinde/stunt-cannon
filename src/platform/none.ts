import { detectDevice, type DeviceInfo, type PlatformAdapter } from './types';

export class NoneAdapter implements PlatformAdapter {
  readonly id = 'none' as const;

  async init(): Promise<void> {}
  loadingStart(): void {}
  loadingDone(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}

  async breakPoint(): Promise<boolean> {
    return true;
  }

  async rewarded(_placement: string): Promise<boolean> {
    // In standalone mode, simulate a short ad completion
    return true;
  }

  celebrate(): void {}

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
    return false;
  }
}

