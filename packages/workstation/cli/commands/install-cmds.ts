import { existsSync, unlinkSync } from 'node:fs';

import type { GlobalOpts } from '../lib/cli-opts';
import { confirmOrThrow } from '../lib/cli-opts';
import {
  globalLauncherPath,
  ownedPersonalLauncher,
  installGlobalLauncher,
  pathExportLine,
} from '../lib/global-install';
import { currentPlatform } from '@crvouga/homelab/src/platform';
import { workstationRoot } from '../lib/paths';
import {
  printJson,
  printOk,
  printWarn,
  resolveOutputMode,
} from '../lib/output-and-theme';

export async function cmdInstall(opts: GlobalOpts): Promise<void> {
  const platform = currentPlatform();
  const mode = resolveOutputMode(opts.json);
  const launcher = installGlobalLauncher(workstationRoot(), platform);
  const firstRc = platform.shellRcFiles()[0] ?? '~/.profile';
  const pathHint = launcher.alreadyOnPath
    ? null
    : `Add to PATH: ${pathExportLine(launcher.binDir, firstRc)}`;
  if (mode === 'json') {
    printJson({ ok: true, launcher, pathHint });
    return;
  }
  const verb = launcher.created ? 'Installed' : 'Updated';
  printOk(`${verb} ${launcher.launcherPath}`);
  if (pathHint !== null) printWarn(pathHint);
}

export async function cmdUninstall(opts: GlobalOpts): Promise<void> {
  const platform = currentPlatform();
  const mode = resolveOutputMode(opts.json);
  await confirmOrThrow(
    'Uninstall personal workstation launcher?',
    `Removes ${globalLauncherPath(platform)}.`,
    opts
  );
  const launcher = globalLauncherPath(platform);
  const existed = existsSync(launcher);
  if (existed && !ownedPersonalLauncher(launcher))
    throw new Error('Unrelated personal installation was preserved.');
  if (existed) unlinkSync(launcher);
  if (mode === 'json') {
    printJson({ ok: true, removed: existed ? launcher : null });
    return;
  }
  printOk(existed ? `Removed ${launcher}` : 'Launcher was not installed');
}
