import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

type Bundle = {
  repository: string;
  revision: string;
  package: string;
  output: string;
  sha256: string;
};
type Inventory = {
  locals: {
    inventory: {
      cloudflare: { bundled_workers?: Record<string, { bundle: Bundle }> };
      github: { infra_repo: string };
    };
  };
};

const tofu = resolve(import.meta.dir, '../../packages/infra/tofu');
const inventory = (await Bun.file(
  join(tofu, 'modules/inventory/inventory.tf.json')
).json()) as Inventory;

function run(cwd: string, args: string[]) {
  const result = Bun.spawnSync(args, {
    cwd,
    env: { ...process.env, HUSKY: '0', WRANGLER_SEND_METRICS: 'false' },
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (!result.success)
    throw new Error(`${args[0]} failed (${result.exitCode})`);
}

function verify(name: string, expected: string, bytes: Uint8Array) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== expected) {
    throw new Error(`${name} bundle SHA-256 differs from inventory: ${hash}`);
  }
  const gzipBytes = gzipSync(bytes).length;
  if (gzipBytes > 3_000_000) {
    throw new Error(`${name} exceeds the Workers Free upload limit`);
  }
  console.log(`${name}: verified ${gzipBytes} bytes gzip, SHA-256 ${hash}`);
}

function releaseTag(name: string, bundle: Bundle) {
  return `worker-${name}-${bundle.sha256}`;
}

function download(name: string, bundle: Bundle) {
  const repo = inventory.locals.inventory.github.infra_repo;
  return fetch(
    `https://github.com/${repo}/releases/download/${releaseTag(name, bundle)}/worker.js`,
    {
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    }
  );
}

async function publish(name: string, bundle: Bundle, file: string) {
  const repository = inventory.locals.inventory.github.infra_repo;
  const commit = process.env['GITHUB_SHA'];
  if (process.env['GITHUB_REPOSITORY'] !== repository || commit === undefined) {
    throw new Error(
      'Worker artifact publishing requires the infrastructure repository workflow'
    );
  }
  let response = await download(name, bundle);
  if (response.status === 404) {
    const existing = Bun.spawnSync(
      ['gh', 'release', 'view', releaseTag(name, bundle), '--repo', repository],
      { stdout: 'ignore', stderr: 'ignore' }
    );
    if (!existing.success) {
      run(tofu, [
        'gh',
        'release',
        'create',
        releaseTag(name, bundle),
        file,
        '--repo',
        repository,
        '--target',
        commit,
        '--title',
        `${name} Worker bundle`,
        '--prerelease',
        '--latest=false',
        '--notes',
        `Approved source: ${bundle.repository}@${bundle.revision}`,
      ]);
    }
    // GitHub can publish the release before its asset is visible on the CDN.
    for (const delayMs of [1000, 2000, 5000, 10_000, 20_000, 30_000, 30_000]) {
      await Bun.sleep(delayMs);
      response = await download(name, bundle);
      if (response.status !== 404) break;
    }
  }
  if (!response.ok)
    throw new Error(`${name} release asset HTTP ${response.status}`);
  verify(name, bundle.sha256, new Uint8Array(await response.arrayBuffer()));
}

for (const [name, { bundle }] of Object.entries(
  inventory.locals.inventory.cloudflare.bundled_workers ?? {}
)) {
  if (
    !/^[a-z][a-z0-9-]*$/.test(name) ||
    !/^[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(bundle.repository) ||
    !/^[0-9a-f]{40}$/.test(bundle.revision) ||
    !/^@[a-z0-9-]+\/[a-z0-9-]+$/.test(bundle.package) ||
    !/^(?:[a-z0-9_-]+\/)+worker\.js$/.test(bundle.output) ||
    !/^[0-9a-f]{64}$/.test(bundle.sha256)
  ) {
    throw new Error(`Invalid approved bundle configuration for ${name}`);
  }
  const output = join(tofu, 'foundation/worker-bundles', name, 'worker.js');
  if (process.argv.includes('--publish')) {
    const file = Bun.file(output);
    if (!(await file.exists())) continue;
    verify(name, bundle.sha256, await file.bytes());
    await publish(name, bundle, output);
    continue;
  }
  const existing = await download(name, bundle);
  if (existing.ok) {
    verify(name, bundle.sha256, new Uint8Array(await existing.arrayBuffer()));
    continue;
  }
  if (existing.status !== 404)
    throw new Error(`${name} release asset HTTP ${existing.status}`);
  const source = await mkdtemp(join(tmpdir(), 'worker-bundle-'));
  try {
    run(source, ['git', 'init', '--quiet']);
    run(source, [
      'git',
      'fetch',
      '--quiet',
      '--depth=1',
      `https://github.com/${bundle.repository}.git`,
      bundle.revision,
    ]);
    run(source, ['git', 'checkout', '--quiet', '--detach', 'FETCH_HEAD']);
    run(source, ['bun', 'install', '--frozen-lockfile']);
    run(source, ['bun', 'run', 'build', `--filter=${bundle.package}...`]);
    const bytes = await readFile(join(source, bundle.output));
    verify(name, bundle.sha256, bytes);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
  } finally {
    await rm(source, { recursive: true, force: true });
  }
}
