import { UPGRADES, getUpgradeCost } from '../src/game/economy';

console.log('=== Stunt Cannon Economy Cost Table ===');
for (const u of UPGRADES) {
  const costs: number[] = [];
  let total = 0;
  for (let lvl = 0; lvl < u.maxLevel; lvl++) {
    const c = getUpgradeCost(u.id, lvl);
    costs.push(c);
    total += c;
  }
  console.log(`${u.name.padEnd(15)} | Costs: ${costs.join(', ')} | Total: ${total}`);
}

