import { expect, test } from 'bun:test';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { configurePosixShellPath } from './shell-path';

function fixture() {
  const home = mkdtempSync(join(tmpdir(), 'shell-path-'));
  const bin = join(home, "tool's bin");
  const shims = join(home, 'tool shims');
  mkdirSync(bin);
  mkdirSync(shims);
  writeFileSync(join(shims, 'fleet-tool'), '#!/bin/sh\nprintf managed', {
    mode: 0o755,
  });
  return { home, bin, shims };
}

test.skipIf(!existsSync('/bin/bash'))(
  'PATH setup migrates old blocks before Bash early returns without clobbering user config',
  () => {
    const { home, bin, shims } = fixture();
    const startup = join(home, '.bashrc');
    const paths = `'${`${shims}:${bin}`.replaceAll("'", "'\\''")}'`;
    const legacy = `# crvouga/workspace toolchain\nexport PATH=${paths}:"$PATH"`;
    const user = 'case $- in *i*) ;; *) return ;; esac\n# user config\n';
    writeFileSync(startup, `${user}\n${legacy}\n`);
    writeFileSync(join(home, '.bash_profile'), '# existing login config\n');
    try {
      configurePosixShellPath(bin, shims, home, home);
      const first = readFileSync(startup, 'utf8');
      configurePosixShellPath(bin, shims, home, home);
      expect(readFileSync(startup, 'utf8')).toBe(first);
      expect(first).toContain(user);
      expect(first.match(/# crvouga\/workspace toolchain/g)).toHaveLength(1);
      expect(readFileSync(join(home, '.bash_profile'), 'utf8')).toContain(
        '# existing login config'
      );
      const result = spawnSync('/bin/bash', ['-c', 'fleet-tool'], {
        encoding: 'utf8',
        timeout: 10_000,
        env: { HOME: home, PATH: '/usr/bin:/bin', BASH_ENV: startup },
      });
      expect(result.status).toBe(0);
      expect(result.stdout).toBe('managed');
      expect(result.stderr).toBe('');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
);

test.skipIf(!existsSync('/bin/zsh'))(
  'noninteractive zsh finds shims quietly and honors ZDOTDIR',
  () => {
    const { home, bin, shims } = fixture();
    const zdotdir = join(home, 'zsh config');
    try {
      configurePosixShellPath(bin, shims, home, zdotdir);
      expect(readdirSync(home)).not.toContain('.bash_profile');
      expect(readdirSync(home)).not.toContain('.zshenv');
      const result = spawnSync(
        '/bin/zsh',
        ['-c', 'fleet-tool; zsh -c \'fleet-tool; print -r -- "$PATH"\''],
        {
          encoding: 'utf8',
          timeout: 10_000,
          env: { HOME: home, ZDOTDIR: zdotdir, PATH: '/usr/bin:/bin' },
        }
      );
      expect(result.status).toBe(0);
      expect(result.stdout).toBe(
        `managedmanaged${bin}:${shims}:/usr/bin:/bin\n`
      );
      expect(result.stderr).toBe('');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
);

test.skipIf(!existsSync('/bin/bash'))(
  'vendor PATH edits retain precedence after repeated setup',
  () => {
    const { home, bin, shims } = fixture();
    const stray = join(home, 'stray');
    mkdirSync(stray);
    writeFileSync(join(stray, 'fleet-tool'), '#!/bin/sh\nprintf stray', {
      mode: 0o755,
    });
    const startup = join(home, '.bashrc');
    // e.g. nvm or a vendor installer prepending its own bin later in the file
    writeFileSync(startup, `export PATH='${stray}':"$PATH"\n`);
    try {
      configurePosixShellPath(bin, shims, home, home);
      const first = readFileSync(startup, 'utf8');
      configurePosixShellPath(bin, shims, home, home);
      expect(readFileSync(startup, 'utf8')).toBe(first);
      const result = spawnSync('/bin/bash', ['-c', 'fleet-tool'], {
        encoding: 'utf8',
        timeout: 10_000,
        env: { HOME: home, PATH: '/usr/bin:/bin', BASH_ENV: startup },
      });
      expect(result.stdout).toBe('stray');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
);

test.skipIf(!existsSync('/bin/bash'))(
  'external harness wins over a retired mise shim',
  () => {
    const { home, bin, shims } = fixture();
    const startup = join(home, '.bashrc');
    writeFileSync(join(shims, 'claude'), '#!/bin/sh\nexit 1', { mode: 0o755 });
    writeFileSync(join(bin, 'claude'), '#!/bin/sh\nprintf vendor', {
      mode: 0o755,
    });
    const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
    writeFileSync(
      startup,
      `# user config\n# pinned tool shims first (homelab, keep this last)\nexport PATH=${quote(shims)}:"$PATH"\n`
    );
    try {
      configurePosixShellPath(bin, shims, home, home);
      const first = readFileSync(startup, 'utf8');
      configurePosixShellPath(bin, shims, home, home);
      expect(readFileSync(startup, 'utf8')).toBe(first);
      expect(first).toContain('# user config');
      const result = spawnSync('/bin/bash', ['-c', 'claude'], {
        encoding: 'utf8',
        env: { HOME: home, PATH: `${shims}:/usr/bin:/bin`, BASH_ENV: startup },
      });
      expect(result.status).toBe(0);
      expect(result.stdout).toBe('vendor');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
);
