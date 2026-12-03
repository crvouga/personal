import { existsSync } from 'node:fs';

import { VaultCli } from '@pkgs/vault';

import type { Platform } from '@crvouga/homelab/src/platform/types';
import { resolveVaultConfig } from './vault-config';
import { globalLauncherPath, isOnPath } from './global-install';

export type {
  CheckSeverity,
  DoctorCheck,
} from '@crvouga/homelab/src/doctor-check';
import type { DoctorCheck } from '@crvouga/homelab/src/doctor-check';

function launcherCheck(platform: Platform): DoctorCheck {
  const launcher = globalLauncherPath(platform);
  if (!existsSync(launcher)) {
    return {
      id: 'ws-launcher',
      label: 'personal workstation launcher installed',
      severity: 'fail',
      detail: `missing ${launcher}`,
      fix: 'Run `personal workstation install`.',
    };
  }
  const onPath = isOnPath(platform.globalBinDir());
  return {
    id: 'ws-launcher',
    label: 'personal workstation launcher installed',
    severity: onPath ? 'pass' : 'warn',
    detail: onPath ? launcher : `${launcher} (not on PATH)`,
    ...(onPath
      ? {}
      : {
          fix: `Add ${platform.globalBinDir()} to PATH, then re-run \`personal workstation doctor\`.`,
        }),
  };
}

function vaultCheck(): DoctorCheck {
  const vault = resolveVaultConfig();
  try {
    const source = new VaultCli({ addr: vault.addr }).resolveToken().source;
    return {
      id: 'vault',
      label: 'Vault token',
      severity: 'pass',
      detail: `resolvable via ${source} (${vault.addr})`,
    };
  } catch (err) {
    return {
      id: 'vault',
      label: 'Vault token',
      severity: 'warn',
      detail: err instanceof Error ? err.message : String(err),
      fix: 'Run `vault login -method=userpass username=crvouga` or export VAULT_TOKEN.',
    };
  }
}

export function doctorChecks(platform: Platform): DoctorCheck[] {
  return [launcherCheck(platform), vaultCheck()];
}

export function doctorSummary(checks: readonly DoctorCheck[]): {
  pass: number;
  warn: number;
  fail: number;
} {
  let pass = 0;
  let warn = 0;
  let fail = 0;
  for (const c of checks) {
    if (c.severity === 'pass') pass += 1;
    else if (c.severity === 'warn') warn += 1;
    else fail += 1;
  }
  return { pass, warn, fail };
}
