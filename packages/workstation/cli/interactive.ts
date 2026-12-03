import { searchableMenu, type MenuCommand } from './menu';
import { isExitPromptError } from './lib/cli-opts';
import { NonInteractiveError } from './lib/prompt';
import {
  banner,
  cancelled,
  fail,
  goodbye,
  section,
} from './lib/output-and-theme';
import { cmdCleanup } from './commands/cleanup-cmd';
import { cmdDoctor } from './commands/doctor-cmd';
import { cmdInstall } from './commands/install-cmds';
import {
  cmdOpenRouterModels,
  cmdOpenRouterStatus,
} from './commands/openrouter-cmds';
import { cmdStatus } from './commands/status-cmd';
import { cmdUpdate } from './commands/update-cmds';

type Item = {
  id: string;
  domain: 'ws' | 'openrouter';
  name: string;
  description: string;
  run: () => Promise<void>;
};

function wsItems(): Item[] {
  return [
    {
      id: 'status',
      domain: 'ws',
      name: 'personal workstation › Status',
      description: 'Show launcher and Vault state',
      run: () => cmdStatus({}),
    },
    {
      id: 'doctor',
      domain: 'ws',
      name: 'personal workstation › Doctor',
      description: 'Checks with fixes',
      run: () => cmdDoctor({}),
    },
    {
      id: 'cleanup',
      domain: 'ws',
      name: 'personal workstation › Clean up dev processes',
      description: 'Kill leaked tests, dev servers, builds, headless browsers',
      run: () => cmdCleanup({}),
    },
    {
      id: 'install',
      domain: 'ws',
      name: 'personal workstation › Reinstall launcher',
      description: 'Refresh the global personal workstation command',
      run: () => cmdInstall({ yes: true }),
    },
    {
      id: 'update',
      domain: 'ws',
      name: 'personal workstation › Update to latest',
      description: 'Pull from GitHub and reinstall',
      run: () => cmdUpdate({ yes: true }),
    },
  ];
}

function openrouterItems(): Item[] {
  return [
    {
      id: 'openrouter-status',
      domain: 'openrouter',
      name: 'openrouter › Status',
      description: 'Model catalog source',
      run: () => cmdOpenRouterStatus({}),
    },
    {
      id: 'openrouter-models',
      domain: 'openrouter',
      name: 'openrouter › Browse models',
      description: 'Live and cached OpenRouter models',
      run: () => cmdOpenRouterModels({}),
    },
  ];
}

function menuItems(): Item[] {
  return [
    ...wsItems(),
    ...openrouterItems(),
    {
      id: 'exit',
      domain: 'ws',
      name: 'Exit',
      description: 'Quit ws',
      run: async () => {},
    },
  ];
}

function toMenuCommands(items: Item[]): MenuCommand[] {
  return items.map((i) => ({
    id: i.id,
    name: i.name,
    description: `[${i.domain}] ${i.description}`,
    run: i.run,
  }));
}

async function runOnce(items: Item[]): Promise<boolean> {
  let selected: MenuCommand | null = null;
  try {
    selected = await searchableMenu(toMenuCommands(items));
  } catch (err) {
    if (isExitPromptError(err)) {
      console.log('');
      goodbye();
      process.exit(0);
    }
    throw err;
  }
  if (selected === null || selected.id === 'exit') {
    goodbye();
    process.exit(0);
  }
  const found = items.find((i) => i.id === selected?.id);
  if (found === undefined) return true;
  section(found.name, found.description);
  try {
    await found.run();
  } catch (err) {
    if (isExitPromptError(err)) cancelled();
    else if (err instanceof NonInteractiveError) fail(err.message);
    else fail(err instanceof Error ? err.message : String(err));
  }
  console.log('');
  return true;
}

export async function runInteractive(): Promise<void> {
  banner();
  const items = menuItems();
  for (;;) {
    await runOnce(items);
  }
}
