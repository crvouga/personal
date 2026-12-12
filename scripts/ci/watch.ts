/** Watch this checkout's CI run, including its called production deployment. */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { githubRepository, watchRun } from './watch-run';

const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const helper = join(homedir(), '.local/share/homelab/github/read.py');
const remote =
  process.env.GH_REPO ??
  spawnSync('git', ['remote', 'get-url', 'origin'], {
    encoding: 'utf8',
  }).stdout?.trim();
const repository = githubRepository(remote ?? '');
if (repository && existsSync(helper) && !process.env.GH_HOST) {
  const result = await watchRun(
    () => {
      const response = spawnSync(
        'python3',
        ['-I', helper, repository, sha, 'ci.yml'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
      );
      if (response.status !== 0 && response.status !== 75)
        throw response.error ?? new Error('GitHub CI status unavailable');
      return JSON.parse(response.stdout);
    },
    Date.now,
    Bun.sleep,
    console.log
  );
  process.exit(result);
}

let run: { databaseId: number } | undefined;
for (let attempt = 0; attempt < 7; attempt++) {
  const runs = JSON.parse(
    execFileSync(
      'gh',
      [
        'run',
        'list',
        '--workflow',
        'ci.yml',
        '--commit',
        sha,
        '--limit',
        '1',
        '--json',
        'databaseId',
      ],
      { encoding: 'utf8' }
    )
  );
  run = runs[0];
  if (run) break;
  console.log(`Waiting for CI at ${sha.slice(0, 7)}`);
  await Bun.sleep(Math.min(30_000, 5000 * 2 ** attempt));
}
if (!run)
  throw new Error(
    `No CI run found for ${sha}; publish this commit in a PR first`
  );
process.exit(
  spawnSync(
    'gh',
    [
      'run',
      'watch',
      String(run.databaseId),
      '--exit-status',
      '--interval',
      '30',
    ],
    {
      stdio: 'inherit',
    }
  ).status ?? 1
);
