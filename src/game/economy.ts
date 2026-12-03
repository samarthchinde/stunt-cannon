import type { SaveData, UpgradeId } from '../kit/Save';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  baseCost: number;
  maxLevel: number;
  iconColor: number;
  iconSymbol: string;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'cannonPower',
    name: 'Cannon Power',
    description: 'Bigger blast at launch',
    baseCost: 40,
    maxLevel: 8,
    iconColor: 0xef4444,
    iconSymbol: 'CANNON'
  },
  {
    id: 'bounciness',
    name: 'Bounciness',
    description: 'Higher bounces on everything',
    baseCost: 45,
    maxLevel: 8,
    iconColor: 0x22c55e,
    iconSymbol: 'BOING'
  },
  {
    id: 'boostCharges',
    name: 'Boost Charges',
    description: 'More mid-air rocket taps',
    baseCost: 60,
    maxLevel: 8,
    iconColor: 0xf97316,
    iconSymbol: 'BOOST'
  },
  {
    id: 'coinMagnet',
    name: 'Coin Magnet',
    description: 'Pulls nearby coins to you',
    baseCost: 35,
    maxLevel: 8,
    iconColor: 0x3b82f6,
    iconSymbol: 'MAGNET'
  },
  {
    id: 'aeroSuit',
    name: 'Aero Suit',
    description: 'Slices air with less drag',
    baseCost: 50,
    maxLevel: 8,
    iconColor: 0xa855f7,
    iconSymbol: 'AERO'
  },
  {
    id: 'rocketFuel',
    name: 'Rocket Fuel',
    description: 'Stronger mid-air boosts',
    baseCost: 55,
    maxLevel: 8,
    iconColor: 0xeab308,
    iconSymbol: 'FUEL'
  }
];

export interface HatDef {
  id: string;
  name: string;
  cost: number;
  helmetColor: number;
  visorColor: number;
  suitColor: number;
  accentColor: number;
  rare?: boolean;
}

export const HATS: HatDef[] = [
  { id: 'default', name: 'Classic Stunty', cost: 0, helmetColor: 0xef4444, visorColor: 0x38bdf8, suitColor: 0x2563eb, accentColor: 0xfacc15 },
  { id: 'pilot', name: 'Ace Aviator', cost: 80, helmetColor: 0x92400e, visorColor: 0xfde047, suitColor: 0x1e3a8a, accentColor: 0xfbbf24 },
  { id: 'viking', name: 'Horned Viking', cost: 150, helmetColor: 0x64748b, visorColor: 0xfef08a, suitColor: 0x7c2d12, accentColor: 0xf8fafc },
  { id: 'crown', name: 'Golden King', cost: 250, helmetColor: 0xfacc15, visorColor: 0xec4899, suitColor: 0x7e22ce, accentColor: 0xfef08a, rare: true },
  { id: 'astro', name: 'Moon Cadet', cost: 350, helmetColor: 0xf8fafc, visorColor: 0x0ea5e9, suitColor: 0xe2e8f0, accentColor: 0xf97316 },
  { id: 'chef', name: 'Turbo Chef', cost: 450, helmetColor: 0xffffff, visorColor: 0x38bdf8, suitColor: 0xf1f5f9, accentColor: 0xef4444 },
  { id: 'pirate', name: 'Captain Boom', cost: 600, helmetColor: 0x1e293b, visorColor: 0xfbbf24, suitColor: 0x991b1b, accentColor: 0xfacc15 },
  { id: 'dino', name: 'Dino Chomper', cost: 800, helmetColor: 0x16a34a, visorColor: 0xfef08a, suitColor: 0x15803d, accentColor: 0x86efac, rare: true },
  { id: 'ninja', name: 'Shadow Ninja', cost: 1000, helmetColor: 0x0f172a, visorColor: 0xef4444, suitColor: 0x1e293b, accentColor: 0xdc2626 },
  { id: 'wizard', name: 'Star Wizard', cost: 1300, helmetColor: 0x4f46e5, visorColor: 0xfde047, suitColor: 0x312e81, accentColor: 0xfacc15, rare: true },
  { id: 'unicorn', name: 'Candy Unicorn', cost: 1600, helmetColor: 0xf472b6, visorColor: 0x2dd4bf, suitColor: 0xec4899, accentColor: 0xfde047, rare: true },
  { id: 'cyber', name: 'Cyber Visor', cost: 2000, helmetColor: 0x06b6d4, visorColor: 0xf43f5e, suitColor: 0x0f172a, accentColor: 0x22d3ee, rare: true }
];

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def || currentLevel >= def.maxLevel) return Infinity;
  return Math.round(def.baseCost * Math.pow(1.52, currentLevel));
}

export function canBuyUpgrade(save: SaveData, id: UpgradeId): boolean {
  const lvl = save.upgrades[id];
  const cost = getUpgradeCost(id, lvl);
  return Number.isFinite(cost) && save.coins >= cost;
}

export function buyUpgrade(save: SaveData, id: UpgradeId): { save: SaveData; bought: boolean } {
  const lvl = save.upgrades[id];
  const cost = getUpgradeCost(id, lvl);
  if (!Number.isFinite(cost) || save.coins < cost) {
    return { save, bought: false };
  }
  const next: SaveData = {
    ...save,
    coins: save.coins - cost,
    upgrades: {
      ...save.upgrades,
      [id]: lvl + 1
    }
  };
  return { save: next, bought: true };
}

export function buyOrEquipHat(save: SaveData, hatId: string): { save: SaveData; action: 'equipped' | 'bought' | 'insufficient' } {
  const hat = HATS.find((h) => h.id === hatId);
  if (!hat) return { save, action: 'insufficient' };
  if (save.unlockedHats.includes(hatId)) {
    return {
      save: { ...save, equippedHat: hatId },
      action: 'equipped'
    };
  }
  if (save.coins < hat.cost) {
    return { save, action: 'insufficient' };
  }
  return {
    save: {
      ...save,
      coins: save.coins - hat.cost,
      unlockedHats: [...save.unlockedHats, hatId],
      equippedHat: hatId
    },
    action: 'bought'
  };
}

export interface ComputedStats {
  launchSpeed: number;
  restitution: number;
  bounceMultiplier: number;
  boostCharges: number;
  magnetRadius: number;
  airDrag: number;
  boostImpulseX: number;
  boostImpulseY: number;
}

export function computeStats(upgrades: Record<UpgradeId, number>): ComputedStats {
  const p = upgrades.cannonPower;
  const b = upgrades.bounciness;
  const c = upgrades.boostCharges;
  const m = upgrades.coinMagnet;
  const a = upgrades.aeroSuit;
  const f = upgrades.rocketFuel;

  return {
    launchSpeed: 980 + p * 145,
    restitution: 0.48 + b * 0.042,
    bounceMultiplier: 1 + b * 0.11,
    boostCharges: 1 + Math.ceil(c * 0.75),
    magnetRadius: 48 + m * 28,
    airDrag: 0.00046 * Math.pow(0.84, a),
    boostImpulseX: 340 + f * 75,
    boostImpulseY: 360 + f * 48
  };
}

export function getBestValueUpgrade(save: SaveData): UpgradeDef | null {
  let best: UpgradeDef | null = null;
  let lowestCost = Infinity;
  for (const u of UPGRADES) {
    const cost = getUpgradeCost(u.id, save.upgrades[u.id]);
    if (Number.isFinite(cost) && cost < lowestCost) {
      lowestCost = cost;
      best = u;
    }
  }
  return best;
}
