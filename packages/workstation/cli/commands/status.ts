import { existsSync } from 'node:fs';

import { VaultCli } from '@pkgs/vault';

import { globalLauncherPath, isOnPath } from '../lib/global-install';
import type { Platform } from '@crvouga/homelab/src/platform/types';
import { workstationVersion } from '../lib/paths';
import { resolveVaultConfig } from '../lib/vault-config';

export type WsStatus = {
  version: string;
  platform: string;
  launcher: { path: string; installed: boolean; onPath: boolean };
  vault: {
    addr: string;
    path: string;
    reachable: boolean;
    source: string | null;
  };
};

function gatherLauncher(platform: Platform): WsStatus['launcher'] {
  const path = globalLauncherPath(platform);
  return {
    path,
    installed: existsSync(path),
    onPath: isOnPath(platform.globalBinDir()),
  };
}

function gatherVault(): WsStatus['vault'] {
  const vault = resolveVaultConfig();
  try {
    const source = new VaultCli({ addr: vault.addr }).resolveToken().source;
    return {
      addr: vault.addr,
      path: `${vault.mount}/data/${vault.project}/${vault.config}`,
      reachable: true,
      source,
    };
  } catch {
    return {
      addr: vault.addr,
      path: `${vault.mount}/data/${vault.project}/${vault.config}`,
      reachable: false,
      source: null,
    };
  }
}

export async function gatherStatus(platform: Platform): Promise<WsStatus> {
  return {
    version: await workstationVersion(),
    platform: platform.label,
    launcher: gatherLauncher(platform),
    vault: gatherVault(),
  };
}
