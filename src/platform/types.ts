export type PlatformId = 'none' | 'poki' | 'crazygames';

export interface DeviceInfo {
  isMobile: boolean;
  lowMemory: boolean;
  dpr: number;
}

export interface PlatformAdapter {
  readonly id: PlatformId;
  init(): Promise<void>;
  loadingStart(): void;
  loadingDone(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  breakPoint(): Promise<boolean>;
  rewarded(placement: string): Promise<boolean>;
  celebrate(): void;
  save(key: string, value: string): void;
  load(key: string): string | null;
  device(): DeviceInfo;
  adblock(): Promise<boolean>;
}

export type AdState = 'idle' | 'showing' | 'cooldown';

export interface AdPolicy {
  cooldownMs: number;
  runsBetweenMidgame: number;
  timeoutMs: number;
}

export class AdStateMachine {
  private state: AdState = 'idle';
  private lastMidgameAt = -Infinity;
  private completedRuns = 0;

  constructor(private readonly policy: AdPolicy) {}

  getState(): AdState {
    return this.state;
  }

  recordRunCompleted(): void {
    this.completedRuns += 1;
  }

  canShowMidgame(nowMs: number): boolean {
    if (this.state === 'showing') return false;
    // Never before the first run ends, and every 2nd run
    if (this.completedRuns < 2 || this.completedRuns % this.policy.runsBetweenMidgame !== 0) {
      return false;
    }
    if (this.policy.cooldownMs > 0 && nowMs - this.lastMidgameAt < this.policy.cooldownMs) {
      return false;
    }
    return true;
  }

  async runMidgame(nowMs: number, showFn: () => Promise<boolean>): Promise<boolean> {
    if (!this.canShowMidgame(nowMs)) return false;
    this.state = 'showing';
    try {
      const ok = await this.withTimeout(showFn(), this.policy.timeoutMs, false);
      this.lastMidgameAt = nowMs;
      this.state = 'idle';
      return ok;
    } catch {
      this.state = 'idle';
      return false;
    }
  }

  async runRewarded(showFn: () => Promise<boolean>): Promise<boolean> {
    if (this.state === 'showing') return false;
    this.state = 'showing';
    try {
      const rewarded = await this.withTimeout(showFn(), this.policy.timeoutMs, false);
      this.state = 'idle';
      return rewarded;
    } catch {
      this.state = 'idle';
      return false;
    }
  }

  private withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
    return new Promise<T>((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(fallback);
        }
      }, ms);
      promise
        .then((val) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(val);
          }
        })
        .catch(() => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(fallback);
          }
        });
    });
  }
}

export function detectDevice(): DeviceInfo {
  if (typeof window === 'undefined') {
    return { isMobile: false, lowMemory: false, dpr: 1 };
  }
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.innerWidth <= 768;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  const lowMemory = mem <= 2;
  const rawDpr = window.devicePixelRatio || 1;
  const dpr = lowMemory ? 1 : Math.min(2, rawDpr);
  return { isMobile, lowMemory, dpr };
}

