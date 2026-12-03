export type UpgradeId =
  | 'cannonPower'
  | 'bounciness'
  | 'boostCharges'
  | 'coinMagnet'
  | 'aeroSuit'
  | 'rocketFuel';

export interface MissionState {
  id: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
  type: 'total_distance' | 'total_coins' | 'trampolines_one_run' | 'tnt_hits' | 'boosts_used';
}

export interface SaveData {
  version: number;
  bestDistance: number;
  totalDistance: number;
  coins: number;
  totalRuns: number;
  launchCount: number;
  upgrades: Record<UpgradeId, number>;
  unlockedHats: string[];
  equippedHat: string;
  missions: MissionState[];
  lastMissionDate: string;
  streak: number;
  lastDailyFreeUpgradeDate: string;
  lastDailyFreeHatDate: string;
  soundMuted: boolean;
  musicMuted: boolean;
  hapticsEnabled: boolean;
}

export const CURRENT_SAVE_VERSION = 2;
const STORAGE_KEY = 'stunt_cannon_save_v1';

export function todayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultMissions(): MissionState[] {
  return [
    {
      id: 'm_dist_800',
      description: 'Travel 800 m total',
      target: 800,
      progress: 0,
      rewardCoins: 120,
      claimed: false,
      type: 'total_distance'
    },
    {
      id: 'm_coins_100',
      description: 'Collect 100 coins',
      target: 100,
      progress: 0,
      rewardCoins: 100,
      claimed: false,
      type: 'total_coins'
    },
    {
      id: 'm_tramp_3',
      description: 'Hit 3 trampolines in one run',
      target: 3,
      progress: 0,
      rewardCoins: 150,
      claimed: false,
      type: 'trampolines_one_run'
    }
  ];
}

export function createDefaultSave(): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    bestDistance: 0,
    totalDistance: 0,
    coins: 0,
    totalRuns: 0,
    launchCount: 0,
    upgrades: {
      cannonPower: 0,
      bounciness: 0,
      boostCharges: 0,
      coinMagnet: 0,
      aeroSuit: 0,
      rocketFuel: 0
    },
    unlockedHats: ['default'],
    equippedHat: 'default',
    missions: createDefaultMissions(),
    lastMissionDate: todayDateString(),
    streak: 0,
    lastDailyFreeUpgradeDate: '',
    lastDailyFreeHatDate: '',
    soundMuted: false,
    musicMuted: false,
    hapticsEnabled: true
  };
}

export function migrateSave(raw: unknown): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') {
    return def;
  }
  const obj = raw as Partial<SaveData>;
  const upgrades = { ...def.upgrades, ...(obj.upgrades ?? {}) };
  for (const key of Object.keys(upgrades) as UpgradeId[]) {
    const val = upgrades[key];
    upgrades[key] = typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(8, Math.floor(val))) : 0;
  }

  const unlocked = Array.isArray(obj.unlockedHats)
    ? Array.from(new Set(['default', ...obj.unlockedHats.filter((x): x is string => typeof x === 'string')]))
    : ['default'];

  const equipped = typeof obj.equippedHat === 'string' && unlocked.includes(obj.equippedHat) ? obj.equippedHat : 'default';

  const missions =
    Array.isArray(obj.missions) && obj.missions.length === 3
      ? obj.missions.map((m, idx) => ({
          ...def.missions[idx]!,
          ...m,
          progress: typeof m?.progress === 'number' ? Math.max(0, m.progress) : 0,
          claimed: Boolean(m?.claimed)
        }))
      : createDefaultMissions();

  const today = todayDateString();
  const lastMissionDate = typeof obj.lastMissionDate === 'string' ? obj.lastMissionDate : today;
  const resetMissions = lastMissionDate !== today ? createDefaultMissions() : missions;

  return {
    version: CURRENT_SAVE_VERSION,
    bestDistance: typeof obj.bestDistance === 'number' && obj.bestDistance >= 0 ? obj.bestDistance : 0,
    totalDistance: typeof obj.totalDistance === 'number' && obj.totalDistance >= 0 ? obj.totalDistance : 0,
    coins: typeof obj.coins === 'number' && obj.coins >= 0 ? Math.floor(obj.coins) : 0,
    totalRuns: typeof obj.totalRuns === 'number' && obj.totalRuns >= 0 ? Math.floor(obj.totalRuns) : 0,
    launchCount: typeof obj.launchCount === 'number' && obj.launchCount >= 0 ? Math.floor(obj.launchCount) : 0,
    upgrades,
    unlockedHats: unlocked,
    equippedHat: equipped,
    missions: resetMissions,
    lastMissionDate: today,
    streak: typeof obj.streak === 'number' && obj.streak >= 0 ? Math.floor(obj.streak) : 0,
    lastDailyFreeUpgradeDate: typeof obj.lastDailyFreeUpgradeDate === 'string' ? obj.lastDailyFreeUpgradeDate : '',
    lastDailyFreeHatDate: typeof obj.lastDailyFreeHatDate === 'string' ? obj.lastDailyFreeHatDate : '',
    soundMuted: Boolean(obj.soundMuted),
    musicMuted: Boolean(obj.musicMuted),
    hapticsEnabled: obj.hapticsEnabled !== undefined ? Boolean(obj.hapticsEnabled) : true
  };
}

class SaveManager {
  private memoryFallback: string | null = null;
  private cached: SaveData | null = null;

  load(): SaveData {
    if (this.cached) return this.cached;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.cached = migrateSave(JSON.parse(raw));
        return this.cached;
      }
    } catch {
      // localStorage blocked or unavailable; fall back to memory
      if (this.memoryFallback) {
        try {
          this.cached = migrateSave(JSON.parse(this.memoryFallback));
          return this.cached;
        } catch {
          // ignore
        }
      }
    }
    this.cached = createDefaultSave();
    return this.cached;
  }

  save(data: SaveData): void {
    this.cached = data;
    const serialized = JSON.stringify(data);
    this.memoryFallback = serialized;
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // localStorage blocked; silently keep in memory
    }
  }

  reset(): SaveData {
    const def = createDefaultSave();
    this.save(def);
    return def;
  }
}

export const saveManager = new SaveManager();

