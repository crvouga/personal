import { expect, test } from 'bun:test';
import { readlinkSync } from 'node:fs';
import { mkdtemp, mkdir, readlink, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { LinuxPlatform } from '@crvouga/homelab/src/platform/linux';
import { workstationRoot } from '../paths';
import { fixWatch } from './fix';

test('watch install repairs a retired launcher before scheduling the check', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'personal-watch-'));
  const platform = new LinuxPlatform();
  platform.globalBinDir = () => join(dir, 'bin');
  try {
    await mkdir(join(dir, 'bin'));
    const launcher = join(dir, 'bin/personal');
    await symlink(join(dir, 'deleted/packages/personal-cli/bin.mjs'), launcher);
    let scheduled = false;
    platform.installScheduledJob = (job) => {
      expect(job.command[0]).toBe(launcher);
      expect(readlinkSync(launcher)).toBe(
        resolve(workstationRoot(), '../personal-cli/bin.mjs')
      );
      scheduled = true;
      return { ok: true, detail: 'scheduled' };
    };
    expect(fixWatch(platform).ok).toBe(true);
    expect(scheduled).toBe(true);
    expect(await readlink(launcher)).toBe(
      resolve(workstationRoot(), '../personal-cli/bin.mjs')
    );
    await rm(launcher);
    await symlink(join(dir, 'unrelated'), launcher);
    scheduled = false;
    expect(() => fixWatch(platform)).toThrow('conflicts');
    expect(scheduled).toBe(false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
