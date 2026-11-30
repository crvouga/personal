import {
  mkdirSync,
  lstatSync,
  statSync,
  readFileSync,
  readlinkSync,
  symlinkSync,
  unlinkSync,
  renameSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type {
  GlobalInstallResult,
  Platform,
} from '@crvouga/homelab/src/platform/types';

export const PERSONAL_BIN_NAME = 'personal';

/** Install the single source-owned public CLI and retire only our legacy launcher. */
export function installGlobalLauncher(
  workstationRoot: string,
  platform: Platform
): GlobalInstallResult {
  if (platform.name === 'windows')
    throw new Error(
      'Use the npm-installed personal executable on native Windows; source launcher installation requires macOS/Linux/WSL.'
    );
  const binDir = platform.globalBinDir();
  mkdirSync(binDir, { recursive: true });
  const launcherPath = globalLauncherPath(platform);
  const target = resolve(workstationRoot, '../personal-cli/bin.mjs');
  const existed = entryExists(launcherPath);
  if (existed && !ownedPersonalLauncher(launcherPath))
    throw new Error(
      'personal launcher conflicts with an existing installation. Keep the npm installation or move the conflicting file before source installation.'
    );
  if (!existed || readlinkSync(launcherPath) !== target) {
    const temporary = `${launcherPath}.${process.pid}.tmp`;
    symlinkSync(target, temporary, 'file');
    try {
      renameSync(temporary, launcherPath);
    } finally {
      if (entryExists(temporary)) unlinkSync(temporary);
    }
  }
  removeLegacyLauncher(binDir);
  retireOwnedVaultLauncher(binDir);
  return {
    binDir,
    launcherPath,
    created: !existed,
    alreadyOnPath: isOnPath(binDir),
  };
}

function entryExists(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

export function removeLegacyLauncher(binDir: string): void {
  for (const name of ['ws', 'ws.cmd']) {
    const path = join(binDir, name);
    if (!entryExists(path)) continue;
    const info = lstatSync(path);
    const linked =
      info.isSymbolicLink() &&
      /[/\\]workstation[/\\]cli[/\\]bin\.mjs$/.test(readlinkSync(path));
    const owned =
      info.isFile() &&
      info.size < 8192 &&
      /Managed by `ws install`/.test(readFileSync(path, 'utf8'));
    if (linked || owned) unlinkSync(path);
    else
      throw new Error(
        'An unrelated ws executable was preserved. Remove it explicitly if it should no longer be on PATH.'
      );
  }
}

export function globalLauncherPath(platform: Platform): string {
  return join(platform.globalBinDir(), PERSONAL_BIN_NAME);
}

export function isOnPath(
  dir: string,
  pathEnv: string = process.env['PATH'] ?? ''
): boolean {
  const sep = process.platform === 'win32' ? ';' : ':';
  return pathEnv.split(sep).some((entry) => entry === dir);
}

export function pathExportLine(binDir: string, rcFile: string): string {
  if (rcFile.endsWith('config.fish')) return `fish_add_path "${binDir}"`;
  return `export PATH="${binDir}:$PATH"`;
}

export function ownedPersonalLauncher(path: string): boolean {
  if (!entryExists(path) || !lstatSync(path).isSymbolicLink()) return false;
  const target = resolve(dirname(path), readlinkSync(path));
  if (!/[/\\]packages[/\\]personal-cli[/\\]bin\.mjs$/.test(target))
    return false;
  try {
    return readFileSync(target, 'utf8').includes('// Source-owned launcher;');
  } catch (error) {
    // Retired source deployments can disappear before the launcher is moved.
    // Only a missing target with our exact source path is recoverable.
    return (error as NodeJS.ErrnoException).code === 'ENOENT';
  }
}

function retireOwnedVaultLauncher(binDir: string): void {
  const path = join(binDir, 'vault');
  if (!entryExists(path)) return;
  const info = lstatSync(path);
  try {
    if (
      (info.isFile() || info.isSymbolicLink()) &&
      statSync(path).size < 8192 &&
      /secret-store-vault-wrapper/.test(readFileSync(path, 'utf8'))
    )
      unlinkSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
