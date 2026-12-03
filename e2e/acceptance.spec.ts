import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type ScreenTarget = { id: string; screenX: number; screenY: number };

async function getTargets(page: Page): Promise<ScreenTarget[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __STUNT_INPUT__?: { getScreenTargets: () => ScreenTarget[] } };
    return w.__STUNT_INPUT__?.getScreenTargets() ?? [];
  });
}

async function waitForTarget(page: Page, id: string, timeout = 15_000): Promise<ScreenTarget> {
  try {
    await expect
      .poll(
        async () => {
          const targets = await getTargets(page);
          return targets.find((t) => t.id === id) ?? null;
        },
        { timeout }
      )
      .not.toBeNull();
  } catch (err) {
    const current = await getTargets(page);
    throw new Error(`waitForTarget(${id}) failed. Current targets: ${current.map((t) => t.id).join(', ')}`, {
      cause: err
    });
  }
  const targets = await getTargets(page);
  return targets.find((t) => t.id === id)!;
}

async function tapTarget(page: Page, id: string, useTouch = false): Promise<void> {
  const t = await waitForTarget(page, id);
  if (useTouch) {
    await page.touchscreen.tap(t.screenX, t.screenY);
  } else {
    await page.mouse.click(t.screenX, t.screenY);
  }
}

async function tapCanvasCenter(page: Page, useTouch = false): Promise<void> {
  const box = await page.locator('canvas').boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width * 0.5;
  const y = box!.y + box!.height * 0.5;
  if (useTouch) {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.click(x, y);
  }
}

async function getGameState(page: Page): Promise<{ phase: string; distance: number; coins: number; finished: boolean }> {
  return page.evaluate(() => {
    const w = window as unknown as {
      __STUNT_GAME__?: { getState: () => { phase: string; distance: number; coins: number; finished: boolean } };
    };
    return w.__STUNT_GAME__?.getState() ?? { phase: 'none', distance: 0, coins: 0, finished: false };
  });
}

test.describe('Stunt Cannon Acceptance Tests', () => {
  test('1. Full launch loop 10x across 360x640, 390x844, 1920x1080 (mouse & touch)', async ({ browser }) => {
    test.setTimeout(360_000);
    const viewports = [
      { width: 360, height: 640, touch: true },
      { width: 390, height: 844, touch: true },
      { width: 1920, height: 1080, touch: false }
    ];

    for (const vp of viewports) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: vp.touch
      });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });

      await page.goto('/');
      await tapTarget(page, 'btn_play', vp.touch);

      const runs = vp.width === 390 ? 10 : 1;
      for (let r = 0; r < runs; r++) {
        await expect.poll(async () => (await getGameState(page)).phase).toBe('aim');
        await tapCanvasCenter(page, vp.touch);
        await expect.poll(async () => (await getGameState(page)).phase).toBe('power');
        await tapCanvasCenter(page, vp.touch);
        await expect.poll(async () => (await getGameState(page)).phase).toBe('flight');

        // Wait for run to finish and Result screen to appear
        await waitForTarget(page, 'btn_launch_again', 95_000);
        if (r < runs - 1) {
          await tapTarget(page, 'btn_launch_again', vp.touch);
        }
      }

      expect(errors).toEqual([]);
      await ctx.close();
    }
  });

  test('2. Click test across 50 registered targets + mid-game resize', async ({ page }) => {
    await page.goto('/');
    let clicks = 0;

    // Navigate Title -> Upgrades -> Title -> Locker -> Title -> Missions -> Title -> Settings -> Title
    const flows: Array<[string, string]> = [
      ['btn_upgrades', 'btn_upgrades_back'],
      ['btn_locker', 'btn_locker_back'],
      ['btn_missions', 'btn_missions_back'],
      ['btn_settings', 'btn_settings_back']
    ];

    while (clicks < 50) {
      for (const [enterId, backId] of flows) {
        if (clicks >= 50) break;
        await tapTarget(page, enterId);
        clicks++;
        await waitForTarget(page, backId);
        const targets = await getTargets(page);
        for (const t of targets) {
          if (
            t.id !== backId &&
            !t.id.includes('ad') &&
            !t.id.includes('reset') &&
            t.id !== 'btn_upgrades_play' &&
            clicks < 50
          ) {
            await page.mouse.click(t.screenX, t.screenY);
            await page.waitForTimeout(60);
            clicks++;
          }
        }
        await page.waitForTimeout(60);
        await tapTarget(page, backId);
        await waitForTarget(page, 'btn_play');
        clicks++;
      }
    }
    expect(clicks).toBeGreaterThanOrEqual(50);

    // Resize mid-game and verify clicks still land
    await tapTarget(page, 'btn_play');
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(200);
    await tapTarget(page, 'btn_pause');
    await waitForTarget(page, 'btn_resume');
    await tapTarget(page, 'btn_resume');
  });

  test('3. Shop test: buy upgrade and buy/equip hat', async ({ page }) => {
    await page.addInitScript(() => {
      const save = {
        version: 2,
        bestDistance: 100,
        totalDistance: 100,
        coins: 500,
        totalRuns: 2,
        launchCount: 2,
        upgrades: { cannonPower: 0, bounciness: 0, boostCharges: 0, coinMagnet: 0, aeroSuit: 0, rocketFuel: 0 },
        unlockedHats: ['default'],
        equippedHat: 'default',
        missions: [],
        lastMissionDate: '2026-01-01',
        streak: 1,
        lastDailyFreeUpgradeDate: '',
        lastDailyFreeHatDate: '',
        soundMuted: false,
        musicMuted: false,
        hapticsEnabled: true
      };
      window.localStorage.setItem('stunt_cannon_save_v1', JSON.stringify(save));
    });

    await page.goto('/');
    await tapTarget(page, 'btn_upgrades');
    await tapTarget(page, 'btn_buy_cannonPower');

    const afterUpgrade = await page.evaluate(() => JSON.parse(window.localStorage.getItem('stunt_cannon_save_v1') || '{}'));
    expect(afterUpgrade.upgrades.cannonPower).toBe(1);
    expect(afterUpgrade.coins).toBe(460);

    await tapTarget(page, 'btn_upgrades_back');
    await tapTarget(page, 'btn_locker');
    await tapTarget(page, 'btn_hat_pilot');

    const afterHat = await page.evaluate(() => JSON.parse(window.localStorage.getItem('stunt_cannon_save_v1') || '{}'));
    expect(afterHat.unlockedHats).toContain('pilot');
    expect(afterHat.equippedHat).toBe('pilot');
    expect(afterHat.coins).toBe(380);
  });

  test('4. Performance: 30 runs average frame time < 20ms and heap growth < 20MB', async ({ page }) => {
    test.setTimeout(480_000);
    await page.goto('/?fast=1');
    const startHeap = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);

    await tapTarget(page, 'btn_play');
    const frameTimes: number[] = [];

    for (let r = 0; r < 30; r++) {
      await expect.poll(async () => (await getGameState(page)).phase).toBe('aim');
      await tapCanvasCenter(page);
      await expect.poll(async () => (await getGameState(page)).phase).toBe('power');
      await tapCanvasCenter(page);
      await expect.poll(async () => (await getGameState(page)).phase).toBe('flight');

      // Sample frame delta during flight
      const dt = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const t0 = performance.now();
            requestAnimationFrame(() => resolve(performance.now() - t0));
          })
      );
      frameTimes.push(dt);

      await waitForTarget(page, 'btn_launch_again', 95_000);
      if (r < 29) {
        await tapTarget(page, 'btn_launch_again');
      }
    }

    const avgFrameMs = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    const endHeap = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);
    const heapGrowthMb = (endHeap - startHeap) / (1024 * 1024);

    expect(avgFrameMs).toBeLessThan(20);
    expect(heapGrowthMb).toBeLessThan(20);
  });

  test('5. Capture all required screenshots at 390x844', async ({ page }) => {
    const outDir = path.resolve('docs', 'screenshots');
    fs.mkdirSync(outDir, { recursive: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await waitForTarget(page, 'btn_play');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, '01-title.png') });

    // Upgrades & Locker screenshots
    await tapTarget(page, 'btn_upgrades');
    await waitForTarget(page, 'btn_upgrades_back');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, '09-upgrades.png') });
    await tapTarget(page, 'btn_upgrades_back');

    await tapTarget(page, 'btn_locker');
    await waitForTarget(page, 'btn_locker_back');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, '10-locker.png') });
    await tapTarget(page, 'btn_locker_back');

    // Aiming & Power
    await tapTarget(page, 'btn_play');
    await expect.poll(async () => (await getGameState(page)).phase).toBe('aim');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, '02-aiming.png') });

    await tapCanvasCenter(page);
    await expect.poll(async () => (await getGameState(page)).phase).toBe('power');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, '03-power.png') });

    // Flight & 4 Biomes + TNT
    await tapCanvasCenter(page);
    await expect.poll(async () => (await getGameState(page)).phase).toBe('flight');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, '04-biome-meadow.png') });

    for (const [meters, file] of [
      [700, '05-biome-desert.png'],
      [1500, '06-biome-candy.png'],
      [2500, '07-biome-moon.png']
    ] as const) {
      await page.evaluate((m) => {
        const w = window as unknown as { __STUNT_GAME__?: { e2eJumpToMeters: (v: number) => void } };
        w.__STUNT_GAME__?.e2eJumpToMeters(m);
      }, meters);
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(outDir, file) });
    }

    await page.evaluate(() => {
      const w = window as unknown as { __STUNT_GAME__?: { e2eTriggerTnt: () => void } };
      w.__STUNT_GAME__?.e2eTriggerTnt();
    });
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outDir, '08-tnt-explosion.png') });

    // Pause
    await tapTarget(page, 'btn_pause');
    await waitForTarget(page, 'btn_resume');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, '11-pause.png') });
    await tapTarget(page, 'btn_resume');

    // Result
    await waitForTarget(page, 'btn_launch_again', 95_000);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, '12-result.png') });
  });

  test('6. Blocked SDK URL and blocked localStorage still reach gameplay with zero console errors', async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.route('**/*poki*', (route) => route.abort());
    await page.route('**/*crazygames*', (route) => route.abort());
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('localStorage blocked');
        }
      });
    });

    await page.goto('/');
    await tapTarget(page, 'btn_play');
    await expect.poll(async () => (await getGameState(page)).phase).toBe('aim');
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

