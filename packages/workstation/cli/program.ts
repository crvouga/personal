import { Command } from 'commander';

import { registerCleanup } from './commands/cleanup-cmd';
import { cmdDoctor } from './commands/doctor-cmd';
import { cmdInstall, cmdUninstall } from './commands/install-cmds';
import { registerNet } from './commands/net-cmds';
import {
  cmdOpenRouterModels,
  cmdOpenRouterStatus,
} from './commands/openrouter-cmds';
import { cmdStatus } from './commands/status-cmd';
import { cmdUpdate } from './commands/update-cmds';
import {
  cmdToolsSync,
  cmdToolsCheck,
  cmdDockerSetup,
} from './commands/tools-cmds';
import { resolveVaultConfig } from './lib/vault-config';
import type { GlobalOpts } from './lib/cli-opts';
import { readVersion } from './lib/cli-opts';
import { printJson, resolveOutputMode, section } from './lib/output-and-theme';

function registerCore(program: Command, globals: () => GlobalOpts): void {
  const tools = program
    .command('tools')
    .description('[ws] Shared developer toolchain');
  tools
    .command('docker-setup')
    .description(
      'Install/start the native Docker runtime on supported platforms'
    )
    .action(() => cmdDockerSetup());
  tools
    .command('sync')
    .description('Install locked tools and refresh global mise configuration')
    .action(() => cmdToolsSync(globals()));
  tools
    .command('check')
    .description('Check tool versions, GitHub auth and Docker')
    .option('--docker', 'Require a working Docker engine, Compose and Buildx')
    .action((opts: { docker?: boolean }) =>
      cmdToolsCheck({ ...globals(), ...opts })
    );
  program
    .command('status')
    .description('[ws] Show launcher and Vault state')
    .action(async () => cmdStatus(globals()));
  program
    .command('doctor')
    .description('[ws] Run checks with actionable fixes')
    .action(() => cmdDoctor(globals()));
  registerCleanup(program, globals);
}

function registerOpenRouter(program: Command, globals: () => GlobalOpts): void {
  const openrouter = program
    .command('openrouter')
    .description('[openrouter] Live model catalog');
  openrouter
    .command('status')
    .description('[openrouter] Show model catalog status')
    .action(async () => cmdOpenRouterStatus(globals()));
  openrouter
    .command('models')
    .description('[openrouter] List the cached/live model catalog')
    .option('--refresh', 'Refresh the cached model catalog')
    .option('--query <q>', 'Filter by name or id')
    .option('--limit <n>', 'Max rows (default 50)', '50')
    .action(
      async (opts: {
        refresh?: boolean | undefined;
        query?: string | undefined;
        limit?: string | undefined;
      }) =>
        cmdOpenRouterModels({
          ...globals(),
          refresh: opts.refresh,
          query: opts.query,
          limit: opts.limit === undefined ? undefined : Number(opts.limit),
        })
    );
}

function registerLifecycle(program: Command, globals: () => GlobalOpts): void {
  program
    .command('install')
    .description('[ws] (Re)install the global personal workstation launcher')
    .action(async () => cmdInstall(globals()));
  program
    .command('uninstall')
    .description('[ws] Remove the global personal workstation launcher')
    .action(() => cmdUninstall(globals()));
  program
    .command('update')
    .description('[ws] Pull latest from GitHub + reinstall')
    .action(async () => cmdUpdate(globals()));
  program
    .command('vault')
    .description('[ws] Show resolved Vault coordinates')
    .action(async () => {
      const mode = resolveOutputMode(globals().json);
      const vault = resolveVaultConfig();
      if (mode === 'json') {
        printJson({ ok: true, ...vault });
        return;
      }
      section('Vault', vault.addr);
      console.log(
        `  path: ${vault.mount}/data/${vault.project}/${vault.config}`
      );
    });
}

export function buildProgram(): Command {
  const program = new Command();
  program
    .name('personal workstation')
    .description(
      'Workstation CLI — domains: `personal` (workstation) · `personal workstation openrouter` (model catalog)'
    )
    .version(readVersion(), '--version', 'Show personal workstation version')
    .option(
      '--json',
      'Machine-readable JSON output (LLM-friendly, secrets redacted)'
    )
    .option('--yes', 'Skip confirmations')
    .option('--non-interactive', 'Fail instead of prompting')
    .showHelpAfterError('(add --help for usage)');

  const globals = (): GlobalOpts => {
    const o = program.opts() as GlobalOpts;
    return { json: o.json, yes: o.yes, nonInteractive: o.nonInteractive };
  };

  registerCore(program, globals);
  registerOpenRouter(program, globals);
  registerNet(program, globals);
  registerLifecycle(program, globals);
  return program;
}
