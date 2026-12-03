import fs from 'node:fs';
import path from 'node:path';
import { FIXED_DT, FlightSimulation } from '../src/game/physics';
import { mulberry32 } from '../src/game/generator';
import type { UpgradeId } from '../src/kit/Save';

type BotType = 'casual' | 'perfect' | 'random';

interface TierSummary {
  tier: number;
  bot: BotType;
  medianDist: number;
  p10Dist: number;
  p90Dist: number;
  medianCoins: number;
  maxTimeSec: number;
}

function makeUpgradesForTier(tier: number): Record<UpgradeId, number> {
  return {
    cannonPower: tier,
    bounciness: tier,
    boostCharges: tier,
    coinMagnet: tier,
    aeroSuit: tier,
    rocketFuel: tier
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx]!;
}

function simulateRun(seed: number, tier: number, bot: BotType): { dist: number; coins: number; time: number } {
  const rng = mulberry32(seed);
  const sim = new FlightSimulation(seed, makeUpgradesForTier(tier));

  let angle = 45;
  let power = 0.8;
  let isPerfect = false;

  if (bot === 'perfect') {
    angle = 44;
    power = 1.0;
    isPerfect = true;
  } else if (bot === 'casual') {
    angle = 32 + rng() * 24;
    power = 0.65 + rng() * 0.3;
    isPerfect = rng() < 0.25;
  } else {
    angle = 15 + rng() * 65;
    power = 0.25 + rng() * 0.75;
    isPerfect = rng() < 0.1;
  }

  sim.launch(angle, power, isPerfect);

  let boostCooldown = 0;
  while (!sim.state.finished) {
    sim.step(FIXED_DT);
    boostCooldown -= FIXED_DT;
    if (sim.state.boostsLeft > 0 && boostCooldown <= 0 && sim.state.vy < -40 && sim.state.y > 80) {
      if (bot === 'perfect' || (bot === 'casual' && rng() < 0.65) || (bot === 'random' && rng() < 0.35)) {
        sim.triggerBoost();
        boostCooldown = 1.1;
      }
    }
  }

  return {
    dist: sim.getDistanceMeters(),
    coins: sim.state.coinsCollected,
    time: sim.state.elapsed
  };
}

function main(): void {
  const runsPerTier = 300;
  const bots: BotType[] = ['casual', 'perfect', 'random'];
  const summaries: TierSummary[] = [];
  let maxObservedTime = 0;
  let softLocks = 0;

  for (let tier = 0; tier <= 8; tier++) {
    for (const bot of bots) {
      const dists: number[] = [];
      const coins: number[] = [];
      let maxTime = 0;

      for (let i = 0; i < runsPerTier; i++) {
        const res = simulateRun(10000 + tier * 1000 + i, tier, bot);
        dists.push(res.dist);
        coins.push(res.coins);
        if (res.time > maxTime) maxTime = res.time;
        if (res.time > maxObservedTime) maxObservedTime = res.time;
        if (res.time >= 90) softLocks += 1;
      }

      dists.sort((a, b) => a - b);
      coins.sort((a, b) => a - b);

      summaries.push({
        tier,
        bot,
        medianDist: percentile(dists, 0.5),
        p10Dist: percentile(dists, 0.1),
        p90Dist: percentile(dists, 0.9),
        medianCoins: percentile(coins, 0.5),
        maxTimeSec: Number(maxTime.toFixed(2))
      });
    }
  }

  // Extra 10,000-run soft-lock check across random seeds & tiers
  const extraRuns = 10000 - summaries.length * runsPerTier;
  for (let i = 0; i < Math.max(0, extraRuns); i++) {
    const res = simulateRun(900000 + i, i % 9, 'random');
    if (res.time > maxObservedTime) maxObservedTime = res.time;
    if (res.time >= 90) softLocks += 1;
  }

  // Write balance-report.csv
  const csvLines = ['tier,bot,median_dist_m,p10_dist_m,p90_dist_m,median_coins,max_time_s'];
  for (const s of summaries) {
    csvLines.push(`${s.tier},${s.bot},${s.medianDist},${s.p10Dist},${s.p90Dist},${s.medianCoins},${s.maxTimeSec}`);
  }
  fs.writeFileSync(path.resolve('balance-report.csv'), csvLines.join('\n') + '\n', 'utf8');

  // ASCII chart for casual bot
  console.log('\n=== Stunt Cannon Balance Report (Casual Bot Median Distance) ===');
  for (let tier = 0; tier <= 8; tier++) {
    const c = summaries.find((s) => s.tier === tier && s.bot === 'casual')!;
    const p = summaries.find((s) => s.tier === tier && s.bot === 'perfect')!;
    const barLen = Math.min(50, Math.round(c.medianDist / 80));
    const bar = '#'.repeat(Math.max(1, barLen));
    console.log(
      `Tier ${tier} | ${bar.padEnd(50, ' ')} | casual=${String(c.medianDist).padStart(4)}m (p10=${c.p10Dist}m) | perfect=${String(p.medianDist).padStart(4)}m | coins=${c.medianCoins}`
    );
  }
  console.log(`Max run time: ${maxObservedTime.toFixed(2)}s | Soft-locks (>=90s): ${softLocks}\n`);

  // Validate targets
  const failures: string[] = [];
  const t0Casual = summaries.find((s) => s.tier === 0 && s.bot === 'casual')!;
  if (t0Casual.medianDist < 120 || t0Casual.medianDist > 250) {
    failures.push(`Tier 0 casual median ${t0Casual.medianDist}m outside [120, 250]m`);
  }
  if (t0Casual.p10Dist < 60) {
    failures.push(`Tier 0 casual p10 ${t0Casual.p10Dist}m < 60m`);
  }

  for (let tier = 0; tier <= 8; tier++) {
    const c = summaries.find((s) => s.tier === tier && s.bot === 'casual')!;
    const p = summaries.find((s) => s.tier === tier && s.bot === 'perfect')!;
    if (p.medianDist > c.medianDist * 2.5) {
      failures.push(`Tier ${tier} perfect (${p.medianDist}m) > 2.5x casual (${c.medianDist}m)`);
    }
  }

  const t4Casual = summaries.find((s) => s.tier === 4 && s.bot === 'casual')!;
  const t6Casual = summaries.find((s) => s.tier === 6 && s.bot === 'casual')!;
  const t8Casual = summaries.find((s) => s.tier === 8 && s.bot === 'casual')!;
  if (t4Casual.medianDist < 500) {
    failures.push(`Tier 4 casual ${t4Casual.medianDist}m too low (expected ~600m+)`);
  }
  if (t6Casual.medianDist < 1200) {
    failures.push(`Tier 6 casual ${t6Casual.medianDist}m too low (expected ~1500m+)`);
  }
  if (t8Casual.medianDist < 2400) {
    failures.push(`Tier 8 casual ${t8Casual.medianDist}m too low (expected ~3000m+)`);
  }

  if (maxObservedTime > 90) {
    failures.push(`Max run time ${maxObservedTime.toFixed(2)}s exceeded 90s`);
  }
  if (softLocks > 0) {
    failures.push(`Detected ${softLocks} soft-locks`);
  }

  if (failures.length > 0) {
    console.error('BALANCE GATE FAILED:');
    for (const f of failures) console.error(' - ' + f);
    process.exit(1);
  }
  console.log('ALL BALANCE GATES PASSED!');
}

main();

