import { describe, expect, it } from 'vitest';
import { FIXED_DT, FlightSimulation } from '../src/game/physics';
import { SegmentGenerator } from '../src/game/generator';
import { buyOrEquipHat, buyUpgrade, getUpgradeCost } from '../src/game/economy';
import { createDefaultSave, migrateSave } from '../src/kit/Save';
import { AdStateMachine } from '../src/platform/types';

describe('Physics determinism', () => {
  it('produces identical trajectories for the same seed and inputs', () => {
    const upgrades = createDefaultSave().upgrades;
    const simA = new FlightSimulation(424242, upgrades);
    const simB = new FlightSimulation(424242, upgrades);

    simA.launch(46, 0.85, true);
    simB.launch(46, 0.85, true);

    let steps = 0;
    while (!simA.state.finished && steps < 5000) {
      if (steps === 90) {
        simA.triggerBoost();
        simB.triggerBoost();
      }
      simA.step(FIXED_DT);
      simB.step(FIXED_DT);
      steps++;
    }

    expect(simA.state.x).toBe(simB.state.x);
    expect(simA.state.y).toBe(simB.state.y);
    expect(simA.state.coinsCollected).toBe(simB.state.coinsCollected);
    expect(simA.getDistanceMeters()).toBe(simB.getDistanceMeters());
  });
});

describe('Segment generator fairness', () => {
  it('never creates an impossible gap and guarantees starter trampoline/ring', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const gen = new SegmentGenerator(seed);
      const segs = gen.generateUpTo(5000);
      expect(segs.length).toBeGreaterThan(3);

      const firstTwoHaveHelp = segs
        .slice(0, 2)
        .every((s) => s.objects.some((o) => o.type === 'trampoline' || o.type === 'ring'));
      expect(firstTwoHaveHelp).toBe(true);

      for (const s of segs) {
        expect(s.endX - s.startX).toBeLessThanOrEqual(1050);
      }
    }
  });
});

describe('Economy & Save migration', () => {
  it('never lets coins go negative and updates upgrade cost', () => {
    let save = createDefaultSave();
    save.coins = 50;
    const c0 = getUpgradeCost('cannonPower', 0);
    const res1 = buyUpgrade(save, 'cannonPower');
    expect(res1.bought).toBe(true);
    expect(res1.save.coins).toBe(50 - c0);
    expect(res1.save.upgrades.cannonPower).toBe(1);

    const res2 = buyUpgrade(res1.save, 'cannonPower');
    expect(res2.bought).toBe(false);
    expect(res2.save.coins).toBeGreaterThanOrEqual(0);

    save = { ...save, coins: 100 };
    const hatRes = buyOrEquipHat(save, 'pilot');
    expect(hatRes.action).toBe('bought');
    expect(hatRes.save.coins).toBe(20);
    expect(hatRes.save.equippedHat).toBe('pilot');
  });

  it('migrates partial or corrupt saves safely', () => {
    const migrated = migrateSave({ coins: -50, upgrades: { cannonPower: 99 }, unlockedHats: ['pilot'] });
    expect(migrated.coins).toBe(0);
    expect(migrated.upgrades.cannonPower).toBe(8);
    expect(migrated.unlockedHats).toContain('default');
    expect(migrated.unlockedHats).toContain('pilot');
  });
});

describe('Ad state machine', () => {
  it('respects run cadence, cooldown, and 8s timeout', async () => {
    const sm = new AdStateMachine({ cooldownMs: 180_000, runsBetweenMidgame: 2, timeoutMs: 50 });

    // Run 1 ends -> no midgame
    sm.recordRunCompleted();
    expect(sm.canShowMidgame(1000)).toBe(false);

    // Run 2 ends -> midgame allowed
    sm.recordRunCompleted();
    expect(sm.canShowMidgame(1000)).toBe(true);
    const shown = await sm.runMidgame(1000, async () => true);
    expect(shown).toBe(true);

    // Run 4 ends within cooldown -> blocked
    sm.recordRunCompleted();
    sm.recordRunCompleted();
    expect(sm.canShowMidgame(50_000)).toBe(false);
    // After cooldown -> allowed
    expect(sm.canShowMidgame(200_000)).toBe(true);

    // Timeout fallback
    const timedOut = await sm.runRewarded(() => new Promise<boolean>(() => {}));
    expect(timedOut).toBe(false);
    expect(sm.getState()).toBe('idle');
  });
});

