import { SEGMENT_TEMPLATES, type SegmentObjectTemplate, type SegmentTemplate } from './segments';

export interface WorldObject {
  id: number;
  type: SegmentObjectTemplate['type'];
  x: number;
  y: number;
  radius: number;
  width: number;
  height: number;
  consumed: boolean;
  cooldown: number;
}

export interface GeneratedSegment {
  index: number;
  templateId: string;
  startX: number;
  endX: number;
  difficulty: number;
  objects: WorldObject[];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getObjectDimensions(type: SegmentObjectTemplate['type']): { radius: number; width: number; height: number } {
  switch (type) {
    case 'trampoline':
      return { radius: 48, width: 120, height: 34 };
    case 'mushroom':
      return { radius: 42, width: 88, height: 64 };
    case 'balloon':
      return { radius: 48, width: 90, height: 90 };
    case 'ring':
      return { radius: 56, width: 96, height: 112 };
    case 'tnt':
      return { radius: 42, width: 72, height: 84 };
    case 'bouncePad':
      return { radius: 44, width: 130, height: 24 };
    case 'mud':
      return { radius: 48, width: 150, height: 22 };
    case 'coin':
      return { radius: 24, width: 40, height: 40 };
  }
}

export class SegmentGenerator {
  private rng: () => number;
  private nextX = 280; // start after cannon
  private segIndex = 0;
  private nextObjId = 1;
  private lastDifficulty = 1;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
  }

  private pickTemplate(meters: number): SegmentTemplate {
    // Guaranteed fairness: first 2 segments always have a trampoline or ring
    if (this.segIndex === 0) {
      return SEGMENT_TEMPLATES[0]!; // Starter Trampoline
    }
    if (this.segIndex === 1) {
      const candidates = SEGMENT_TEMPLATES.filter((t) => t.difficulty <= 2 && t.objects.some((o) => o.type === 'trampoline' || o.type === 'ring'));
      return candidates[Math.floor(this.rng() * candidates.length)] ?? SEGMENT_TEMPLATES[1]!;
    }

    // Sawtooth difficulty curve based on distance
    const baseDiff = Math.min(4.5, 1.2 + meters / 700);
    const targetDiff = this.lastDifficulty >= 3 ? Math.max(1, baseDiff - 1.2) : Math.min(5, baseDiff + 0.5);

    const pool = SEGMENT_TEMPLATES.filter((t) => Math.abs(t.difficulty - targetDiff) <= 1.2);
    const chosen = (pool.length > 0 ? pool : SEGMENT_TEMPLATES)[
      Math.floor(this.rng() * (pool.length > 0 ? pool.length : SEGMENT_TEMPLATES.length))
    ]!;
    this.lastDifficulty = chosen.difficulty;
    return chosen;
  }

  generateNext(): GeneratedSegment {
    const meters = this.nextX / 25;
    const tpl = this.pickTemplate(meters);
    const startX = this.nextX;
    const objects: WorldObject[] = tpl.objects.map((o) => {
      const dims = getObjectDimensions(o.type);
      return {
        id: this.nextObjId++,
        type: o.type,
        x: startX + o.dx,
        y: o.y,
        radius: dims.radius,
        width: dims.width,
        height: dims.height,
        consumed: false,
        cooldown: 0
      };
    });

    const seg: GeneratedSegment = {
      index: this.segIndex++,
      templateId: tpl.id,
      startX,
      endX: startX + tpl.width,
      difficulty: tpl.difficulty,
      objects
    };
    this.nextX = seg.endX;
    return seg;
  }

  generateUpTo(targetX: number): GeneratedSegment[] {
    const created: GeneratedSegment[] = [];
    while (this.nextX < targetX) {
      created.push(this.generateNext());
    }
    return created;
  }
}

