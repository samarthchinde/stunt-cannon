import type { BiomeAudioId } from '../kit/Audio';

export interface BiomeDef {
  id: BiomeAudioId;
  name: string;
  startMeters: number;
  gravityScale: number;
  skyTop: number;
  skyBottom: number;
  farHill: number;
  midHill: number;
  nearHill: number;
  groundTop: number;
  groundDirt: number;
  accent: number;
  hasStars: boolean;
}

export const BIOMES: BiomeDef[] = [
  {
    id: 0,
    name: 'Sunny Meadow',
    startMeters: 0,
    gravityScale: 1.0,
    skyTop: 0x38bdf8,
    skyBottom: 0xbae6fd,
    farHill: 0x7dd3fc,
    midHill: 0x4ade80,
    nearHill: 0x22c55e,
    groundTop: 0x16a34a,
    groundDirt: 0x92400e,
    accent: 0xfacc15,
    hasStars: false
  },
  {
    id: 1,
    name: 'Desert Dunes',
    startMeters: 600,
    gravityScale: 1.0,
    skyTop: 0xf97316,
    skyBottom: 0xfde047,
    farHill: 0xfdba74,
    midHill: 0xf59e0b,
    nearHill: 0xd97706,
    groundTop: 0xfbbf24,
    groundDirt: 0xb45309,
    accent: 0xef4444,
    hasStars: false
  },
  {
    id: 2,
    name: 'Candy Land',
    startMeters: 1400,
    gravityScale: 0.94,
    skyTop: 0xf472b6,
    skyBottom: 0xfbcfe8,
    farHill: 0xf9a8d4,
    midHill: 0xc084fc,
    nearHill: 0xa855f7,
    groundTop: 0xfb7185,
    groundDirt: 0xbe185d,
    accent: 0x2dd4bf,
    hasStars: false
  },
  {
    id: 3,
    name: 'Moon Base',
    startMeters: 2400,
    gravityScale: 0.56,
    skyTop: 0x0f172a,
    skyBottom: 0x312e81,
    farHill: 0x334155,
    midHill: 0x475569,
    nearHill: 0x64748b,
    groundTop: 0x94a3b8,
    groundDirt: 0x475569,
    accent: 0x38bdf8,
    hasStars: true
  }
];

export function getBiomeForMeters(meters: number): BiomeDef {
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    if (meters >= BIOMES[i]!.startMeters) {
      return BIOMES[i]!;
    }
  }
  return BIOMES[0]!;
}

export function getNextBiomeInfo(meters: number): { next: BiomeDef | null; progress: number } {
  const current = getBiomeForMeters(meters);
  const idx = BIOMES.findIndex((b) => b.id === current.id);
  const next = BIOMES[idx + 1] ?? null;
  if (!next) {
    return { next: null, progress: 1 };
  }
  const span = next.startMeters - current.startMeters;
  const progress = Math.max(0, Math.min(1, (meters - current.startMeters) / span));
  return { next, progress };
}

