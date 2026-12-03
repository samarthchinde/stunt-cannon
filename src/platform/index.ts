import { CrazyGamesAdapter } from './crazygames';
import { NoneAdapter } from './none';
import { PokiAdapter } from './poki';
import { AdStateMachine, type PlatformAdapter, type PlatformId } from './types';

declare const __PLATFORM__: PlatformId | undefined;

function createAdapter(): PlatformAdapter {
  const id: PlatformId = typeof __PLATFORM__ !== 'undefined' ? __PLATFORM__ : 'none';
  if (id === 'poki') return new PokiAdapter();
  if (id === 'crazygames') return new CrazyGamesAdapter();
  return new NoneAdapter();
}

export const platform: PlatformAdapter = createAdapter();

export const adMachine = new AdStateMachine({
  cooldownMs: platform.id === 'poki' ? 0 : 180_000,
  runsBetweenMidgame: 2,
  timeoutMs: 8_000
});

