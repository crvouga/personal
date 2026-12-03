import { currentPlatform } from '@crvouga/homelab/src/platform';
import { gatherStatus } from './status';
import type { GlobalOpts } from '../lib/cli-opts';
import {
  muted,
  ok,
  printJson,
  resolveOutputMode,
  section,
  startSpinner,
  warn as warnColor,
} from '../lib/output-and-theme';

export async function cmdStatus(opts: GlobalOpts): Promise<void> {
  const platform = currentPlatform();
  const mode = resolveOutputMode(opts.json);
  const spinner = startSpinner('Gathering status…', mode);
  const status = await gatherStatus(platform);
  spinner?.stop();
  if (mode === 'json') {
    printJson({ ok: true, ...status });
    return;
  }
  section(
    'Status',
    `personal workstation ${status.version} · ${status.platform}`
  );
  printLauncher(
    status.launcher.installed,
    status.launcher.path,
    status.launcher.onPath
  );
  console.log(
    `  ${status.vault.reachable ? ok('✓') : warnColor('!')} vault ${muted(status.vault.path)}`
  );
}

function printLauncher(
  installed: boolean,
  path: string,
  onPath: boolean
): void {
  const suffix = onPath ? '' : muted(' (not on PATH)');
  console.log(
    `  ${installed ? ok('✓') : warnColor('!')} launcher ${path}${suffix}`
  );
}
