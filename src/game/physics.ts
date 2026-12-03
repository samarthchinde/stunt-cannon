import { getBiomeForMeters } from './biomes';
import { computeStats, type ComputedStats } from './economy';
import { SegmentGenerator, type GeneratedSegment, type WorldObject } from './generator';
import type { UpgradeId } from '../kit/Save';

export const PIXELS_PER_METER = 25;
export const FIXED_DT = 1 / 60;
export const BASE_GRAVITY = 980; // px/s^2
export const STUNTY_RADIUS = 28;
export const STOP_SPEED_THRESHOLD = 45;
export const STOP_HOLD_SECONDS = 0.8;
export const MAX_RUN_SECONDS = 85;

export type PhysicsEventType =
  | 'trampoline'
  | 'mushroom'
  | 'balloon'
  | 'ring'
  | 'tnt'
  | 'bouncePad'
  | 'mud'
  | 'coin'
  | 'ground'
  | 'boost'
  | 'biome';

export interface PhysicsEvent {
  type: PhysicsEventType;
  x: number;
  y: number;
  objectId?: number;
  biomeId?: number;
  impactSpeed?: number;
}

export interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  elapsed: number;
  boostsLeft: number;
  coinsCollected: number;
  trampolinesHit: number;
  tntHit: number;
  boostsUsed: number;
  stoppedTimer: number;
  finished: boolean;
  lastBiomeId: number;
  grounded: boolean;
}

export class FlightSimulation {
  readonly state: PhysicsState;
  readonly stats: ComputedStats;
  private generator: SegmentGenerator;
  private segments: GeneratedSegment[] = [];
  private events: PhysicsEvent[] = [];

  constructor(seed: number, upgrades: Record<UpgradeId, number>) {
    this.stats = computeStats(upgrades);
    this.generator = new SegmentGenerator(seed);
    this.state = {
      x: 60,
      y: 65,
      vx: 0,
      vy: 0,
      spin: 0,
      angle: 0,
      elapsed: 0,
      boostsLeft: this.stats.boostCharges,
      coinsCollected: 0,
      trampolinesHit: 0,
      tntHit: 0,
      boostsUsed: 0,
      stoppedTimer: 0,
      finished: false,
      lastBiomeId: 0,
      grounded: false
    };
    this.segments.push(...this.generator.generateUpTo(3000));
  }

  launch(angleDeg: number, powerNorm: number, isPerfect: boolean): void {
    const rad = (angleDeg * Math.PI) / 180;
    const clampedPower = Math.max(0.25, Math.min(1, powerNorm));
    const perfectMult = isPerfect ? 1.15 : 1.0;
    const speed = this.stats.launchSpeed * (0.45 + 0.55 * clampedPower) * perfectMult;
    this.state.vx = Math.cos(rad) * speed;
    this.state.vy = Math.sin(rad) * speed;
    this.state.spin = 6.5;
    this.state.finished = false;
  }

  relaunchSecondChance(): void {
    this.state.finished = false;
    this.state.stoppedTimer = 0;
    this.state.y = Math.max(this.state.y, STUNTY_RADIUS + 40);
    this.state.vx = Math.max(this.state.vx, this.stats.launchSpeed * 0.65);
    this.state.vy = Math.max(this.state.vy, 560);
    this.state.spin = 8;
  }

  triggerBoost(): boolean {
    if (this.state.finished || this.state.boostsLeft <= 0) return false;
    this.state.boostsLeft -= 1;
    this.state.boostsUsed += 1;
    this.state.vx += this.stats.boostImpulseX;
    this.state.vy = Math.max(this.state.vy + this.stats.boostImpulseY * 0.65, this.stats.boostImpulseY);
    this.state.spin = 9;
    this.events.push({ type: 'boost', x: this.state.x, y: this.state.y });
    return true;
  }

  getDistanceMeters(): number {
    return Math.max(0, Math.floor((this.state.x - 60) / PIXELS_PER_METER));
  }

  getSegments(): readonly GeneratedSegment[] {
    return this.segments;
  }

  drainEvents(): PhysicsEvent[] {
    if (this.events.length === 0) return [];
    const copy = this.events.slice();
    this.events.length = 0;
    return copy;
  }

  step(dt: number = FIXED_DT): void {
    if (this.state.finished) return;

    this.state.elapsed += dt;
    if (this.state.elapsed >= MAX_RUN_SECONDS) {
      this.state.vx = 0;
      this.state.vy = 0;
      this.state.finished = true;
      return;
    }

    const meters = this.getDistanceMeters();
    const biome = getBiomeForMeters(meters);
    if (biome.id !== this.state.lastBiomeId) {
      this.state.lastBiomeId = biome.id;
      this.events.push({ type: 'biome', x: this.state.x, y: this.state.y, biomeId: biome.id });
    }

    // Generate ahead & prune far behind
    if (this.segments.length === 0 || this.segments[this.segments.length - 1]!.endX < this.state.x + 2600) {
      this.segments.push(...this.generator.generateUpTo(this.state.x + 3200));
    }
    while (this.segments.length > 0 && this.segments[0]!.endX < this.state.x - 1600) {
      this.segments.shift();
    }

    // Gravity & aerodynamic drag
    const gravity = BASE_GRAVITY * biome.gravityScale;
    this.state.vy -= gravity * dt;

    const speed = Math.hypot(this.state.vx, this.state.vy);
    const dragFactor = Math.max(0, 1 - this.stats.airDrag * speed * dt);
    this.state.vx *= dragFactor;
    this.state.vy *= dragFactor;

    this.state.x += this.state.vx * dt;
    this.state.y += this.state.vy * dt;
    this.state.angle += this.state.spin * dt;

    // Ground collision
    if (this.state.y <= STUNTY_RADIUS) {
      const impactVy = Math.abs(this.state.vy);
      this.state.y = STUNTY_RADIUS;
      if (impactVy > 95) {
        this.state.vy = impactVy * this.stats.restitution;
        this.state.vx *= 0.94;
        this.state.spin = Math.min(12, Math.max(-12, this.state.vx * 0.012));
        this.state.grounded = false;
        this.events.push({ type: 'ground', x: this.state.x, y: STUNTY_RADIUS, impactSpeed: impactVy });
      } else {
        this.state.vy = 0;
        this.state.grounded = true;
        // Rolling friction
        const rollFriction = 260 * dt;
        if (this.state.vx > rollFriction) {
          this.state.vx -= rollFriction;
        } else {
          this.state.vx = 0;
        }
        this.state.spin = this.state.vx * 0.02;
      }
    } else {
      this.state.grounded = false;
    }

    // Object collisions
    this.resolveObjects(dt);

    // End of run check
    const currentSpeed = Math.hypot(this.state.vx, this.state.vy);
    if (currentSpeed < STOP_SPEED_THRESHOLD && this.state.y <= STUNTY_RADIUS + 4) {
      this.state.stoppedTimer += dt;
      if (this.state.stoppedTimer >= STOP_HOLD_SECONDS) {
        this.state.vx = 0;
        this.state.vy = 0;
        this.state.spin = 0;
        this.state.finished = true;
      }
    } else {
      this.state.stoppedTimer = 0;
    }
  }

  private resolveObjects(dt: number): void {
    const sx = this.state.x;
    const sy = this.state.y;
    const magnetSq = this.stats.magnetRadius * this.stats.magnetRadius;

    for (const seg of this.segments) {
      if (seg.endX < sx - 200 || seg.startX > sx + 300) continue;

      for (const obj of seg.objects) {
        if (obj.consumed) continue;
        if (obj.cooldown > 0) {
          obj.cooldown = Math.max(0, obj.cooldown - dt);
          continue;
        }

        const dx = obj.x - sx;
        const dy = obj.y + obj.height * 0.5 - sy;
        const distSq = dx * dx + dy * dy;

        if (obj.type === 'coin') {
          if (distSq <= magnetSq && distSq > 1) {
            const d = Math.sqrt(distSq);
            const pull = 780 * dt;
            obj.x -= (dx / d) * pull;
            obj.y -= (dy / d) * pull;
          }
          const hitR = STUNTY_RADIUS + obj.radius;
          if (distSq <= hitR * hitR) {
            obj.consumed = true;
            this.state.coinsCollected += 1;
            this.events.push({ type: 'coin', x: obj.x, y: obj.y, objectId: obj.id });
          }
          continue;
        }

        if (this.intersectsObject(sx, sy, obj)) {
          this.applyObjectEffect(obj);
        }
      }
    }
  }

  private intersectsObject(sx: number, sy: number, obj: WorldObject): boolean {
    if (obj.type === 'balloon' || obj.type === 'ring') {
      const cy = obj.y;
      const dx = sx - obj.x;
      const dy = sy - cy;
      const r = STUNTY_RADIUS + obj.radius;
      return dx * dx + dy * dy <= r * r;
    }
    // Rectangle collider centered horizontally at obj.x, bottom at obj.y
    const halfW = obj.width * 0.5;
    const closestX = Math.max(obj.x - halfW, Math.min(sx, obj.x + halfW));
    const closestY = Math.max(obj.y, Math.min(sy, obj.y + obj.height));
    const dx = sx - closestX;
    const dy = sy - closestY;
    return dx * dx + dy * dy <= STUNTY_RADIUS * STUNTY_RADIUS;
  }

  private applyObjectEffect(obj: WorldObject): void {
    const bm = this.stats.bounceMultiplier;
    switch (obj.type) {
      case 'trampoline':
        obj.cooldown = 0.45;
        this.state.vy = Math.max(Math.abs(this.state.vy) * 0.75, 670 * bm);
        this.state.vx = Math.max(this.state.vx + 135, 340);
        this.state.spin = 10;
        this.state.trampolinesHit += 1;
        this.events.push({ type: 'trampoline', x: obj.x, y: obj.y, objectId: obj.id });
        break;

      case 'mushroom':
        obj.cooldown = 0.45;
        this.state.vy = Math.max(Math.abs(this.state.vy) * 0.65, 510 * bm);
        this.state.vx = Math.max(this.state.vx + 90, 260);
        this.state.spin = 8;
        this.events.push({ type: 'mushroom', x: obj.x, y: obj.y, objectId: obj.id });
        break;

      case 'balloon':
        obj.consumed = true;
        this.state.vy = Math.max(this.state.vy, 340 * bm);
        this.state.vx += 70;
        this.state.spin = 5;
        this.events.push({ type: 'balloon', x: obj.x, y: obj.y, objectId: obj.id });
        break;

      case 'ring':
        obj.consumed = true;
        this.state.vx += 310;
        this.state.vy = Math.max(this.state.vy, 230);
        this.state.coinsCollected += 5;
        this.state.spin = 12;
        this.events.push({ type: 'ring', x: obj.x, y: obj.y, objectId: obj.id });
        break;

      case 'tnt':
        obj.consumed = true;
        this.state.vx += 460;
        this.state.vy = Math.max(this.state.vy + 280, 610 * bm);
        this.state.spin = 14;
        this.state.tntHit += 1;
        this.events.push({ type: 'tnt', x: obj.x, y: obj.y, objectId: obj.id });
        break;

      case 'bouncePad':
        obj.cooldown = 0.45;
        this.state.vy = Math.max(Math.abs(this.state.vy) * 0.7, 560 * bm);
        this.state.vx = Math.max(this.state.vx + 170, 320);
        this.state.spin = 9;
        this.events.push({ type: 'bouncePad', x: obj.x, y: obj.y, objectId: obj.id });
        break;

      case 'mud':
        obj.cooldown = 0.55;
        this.state.vx *= 0.62;
        this.state.vy = Math.min(this.state.vy, 90);
        this.state.spin = 2;
        this.events.push({ type: 'mud', x: obj.x, y: obj.y, objectId: obj.id });
        break;
    }
  }
}

