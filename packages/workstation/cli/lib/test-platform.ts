import { join } from 'node:path';

import { FallbackPlatform } from '@crvouga/homelab/src/platform/fallback';

/** Test adapter — redirects all home-relative dirs into a tmp dir. */
export class TmpPlatform extends FallbackPlatform {
  constructor(private readonly tmp: string) {
    super();
  }

  override cacheDir(): string {
    return join(this.tmp, '.cache');
  }

  override globalBinDir(): string {
    return join(this.tmp, '.local/bin');
  }
}
