import Phaser from 'phaser';

export interface HitTarget {
  id: string;
  layer: string;
  z: number;
  x: number;
  y: number;
  width: number;
  height: number;
  onPress?: () => void;
  onRelease?: () => void;
  onTap: () => void;
  enabled?: () => boolean;
}

export interface InputRouterOptions {
  onGameplayTap?: () => void;
  onPauseKey?: () => void;
  onMuteKey?: () => void;
}

const MIN_HIT_SIZE = 96;
const DEBOUNCE_MS = 30;

export class InputRouter {
  private targets: HitTarget[] = [];
  private layerStack: string[] = ['base'];
  private activePointers = new Map<number, { targetId: string | null; downTime: number }>();
  private lastTapTime = 0;
  private lastClickTarget = 'none';
  private debugEnabled = false;
  private debugGraphics?: Phaser.GameObjects.Graphics;
  private debugText?: Phaser.GameObjects.Text;

  private boundDown: (p: Phaser.Input.Pointer) => void;
  private boundUp: (p: Phaser.Input.Pointer) => void;
  private boundKeyDown: (e: KeyboardEvent) => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: InputRouterOptions = {}
  ) {
    this.debugEnabled =
      typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';

    this.boundDown = (p) => this.handlePointerDown(p);
    this.boundUp = (p) => this.handlePointerUp(p);
    this.boundKeyDown = (e) => this.handleKeyDown(e);

    scene.input.on('pointerdown', this.boundDown);
    scene.input.on('pointerup', this.boundUp);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundKeyDown);
    }

    if (this.debugEnabled) {
      this.debugGraphics = scene.add.graphics().setDepth(9999).setScrollFactor(0);
      this.debugText = scene.add
        .text(16, 16, 'DEBUG: ready', {
          fontFamily: 'monospace',
          fontSize: '20px',
          color: '#00ff88',
          backgroundColor: '#000000aa',
          padding: { x: 8, y: 6 }
        })
        .setDepth(10000)
        .setScrollFactor(0);
    }

    if (typeof window !== 'undefined') {
      const w = window as unknown as { __STUNT_INPUT__?: InputRouter };
      w.__STUNT_INPUT__ = this;
    }

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  pushLayer(layer: string): void {
    if (!this.layerStack.includes(layer)) {
      this.layerStack.push(layer);
    }
    this.renderDebug();
  }

  popLayer(layer: string): void {
    if (layer === 'base') return;
    this.layerStack = this.layerStack.filter((l) => l !== layer);
    this.targets = this.targets.filter((t) => t.layer !== layer);
    this.renderDebug();
  }

  getTopLayer(): string {
    return this.layerStack[this.layerStack.length - 1] ?? 'base';
  }

  register(target: HitTarget): () => void {
    const w = Math.max(MIN_HIT_SIZE, target.width);
    const h = Math.max(MIN_HIT_SIZE, target.height);
    const cx = target.x + target.width / 2;
    const cy = target.y + target.height / 2;

    const padded: HitTarget = {
      ...target,
      x: cx - w / 2,
      y: cy - h / 2,
      width: w,
      height: h
    };

    // Replace existing target with same id
    this.targets = this.targets.filter((t) => t.id !== padded.id);
    this.targets.push(padded);
    this.renderDebug();
    return () => this.unregister(padded.id);
  }

  unregister(id: string): void {
    this.targets = this.targets.filter((t) => t.id !== id);
    this.renderDebug();
  }

  unregisterLayer(layer: string): void {
    this.targets = this.targets.filter((t) => t.layer !== layer);
    this.renderDebug();
  }

  getTargetsForLayer(layer?: string): HitTarget[] {
    const active = layer ?? this.getTopLayer();
    return this.targets.filter((t) => t.layer === active);
  }

  getScreenTargets(): Array<{ id: string; screenX: number; screenY: number }> {
    const canvas = this.scene.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / 1080;
    const scaleY = rect.height / 1920;
    return this.getTargetsForLayer()
      .filter((t) => !t.enabled || t.enabled())
      .map((t) => ({
        id: t.id,
        screenX: rect.left + (t.x + t.width / 2) * scaleX,
        screenY: rect.top + (t.y + t.height / 2) * scaleY
      }));
  }

  updateDebugStats(fps: number, frameMs: number, heapMb: number | null): void {
    if (!this.debugEnabled || !this.debugText) return;
    const heapStr = heapMb !== null ? ` | Heap: ${heapMb.toFixed(1)} MB` : '';
    this.debugText.setText(
      `FPS: ${fps.toFixed(0)} | Frame: ${frameMs.toFixed(1)}ms${heapStr}\nLayer: ${this.getTopLayer()} | Last: ${this.lastClickTarget}`
    );
  }

  private getPointerCoords(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    // Use scale-corrected logical coordinates (0..1080, 0..1920)
    // When camera scroll is 0 and zoom is 1, worldX/worldY == pointer.x/pointer.y
    const cam = this.scene.cameras.main;
    if (cam && cam.scrollX === 0 && cam.scrollY === 0 && cam.zoom === 1) {
      return { x: pointer.worldX, y: pointer.worldY };
    }
    return { x: pointer.x, y: pointer.y };
  }

  private hitTest(x: number, y: number): HitTarget | null {
    const topLayer = this.getTopLayer();
    let best: HitTarget | null = null;
    for (const t of this.targets) {
      if (t.layer !== topLayer) continue;
      if (t.enabled && !t.enabled()) continue;
      if (x >= t.x && x <= t.x + t.width && y >= t.y && y <= t.y + t.height) {
        if (!best || t.z >= best.z) {
          best = t;
        }
      }
    }
    return best;
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    const now = performance.now();
    if (now - this.lastTapTime < DEBOUNCE_MS) return;

    const { x, y } = this.getPointerCoords(pointer);
    const hit = this.hitTest(x, y);

    this.activePointers.set(pointer.id, {
      targetId: hit ? hit.id : null,
      downTime: now
    });

    if (hit) {
      hit.onPress?.();
      this.lastClickTarget = `${hit.id} (down)`;
      this.renderDebug();
    } else if (this.getTopLayer() === 'base' && this.options.onGameplayTap) {
      this.lastTapTime = now;
      this.lastClickTarget = 'gameplay';
      this.options.onGameplayTap();
      this.renderDebug();
    }
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    const entry = this.activePointers.get(pointer.id);
    this.activePointers.delete(pointer.id);
    if (!entry || !entry.targetId) return;

    const { x, y } = this.getPointerCoords(pointer);
    const hit = this.hitTest(x, y);
    const original = this.targets.find((t) => t.id === entry.targetId);
    original?.onRelease?.();

    if (hit && hit.id === entry.targetId) {
      const now = performance.now();
      if (now - this.lastTapTime < DEBOUNCE_MS) return;
      this.lastTapTime = now;
      this.lastClickTarget = hit.id;
      hit.onTap();
      this.renderDebug();
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (this.getTopLayer() === 'base') {
        this.options.onGameplayTap?.();
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      this.options.onPauseKey?.();
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      this.options.onMuteKey?.();
    }
  }

  private renderDebug(): void {
    if (!this.debugEnabled || !this.debugGraphics) return;
    this.debugGraphics.clear();
    const top = this.getTopLayer();
    for (const t of this.targets) {
      const isActive = t.layer === top;
      this.debugGraphics.lineStyle(3, isActive ? 0x00ff88 : 0xffaa00, isActive ? 0.9 : 0.35);
      this.debugGraphics.strokeRect(t.x, t.y, t.width, t.height);
    }
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.boundDown);
    this.scene.input.off('pointerup', this.boundUp);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKeyDown);
    }
    this.targets = [];
    this.activePointers.clear();
    this.debugGraphics?.destroy();
    this.debugText?.destroy();
  }
}
