export function githubRepository(remote: string): string | undefined {
  return /^(?:(?:https:\/\/|ssh:\/\/git@)?github\.com\/|git@github\.com:)?([\w-]+\/[\w.-]+?)(?:\.git)?$/.exec(
    remote
  )?.[1];
}

type Run = {
  id?: number;
  retryAt?: number;
  status?: string;
  conclusion?: string;
  html_url?: string;
};

export async function watchRun(
  read: () => Run,
  now: () => number,
  delay: (ms: number) => Promise<void>,
  report: (message: string) => void
): Promise<number> {
  const discoveryDeadline = now() + 120_000;
  let lastStatus: string | undefined;
  let cooldowns = 0;
  for (;;) {
    const run = read();
    if (run.retryAt) {
      if (++cooldowns > 4)
        throw new Error('GitHub CI status repeatedly deferred');
      report(
        `GitHub cooldown until ${new Date(run.retryAt * 1000).toISOString()}`
      );
      await delay(Math.max(1000, run.retryAt * 1000 - now()));
      continue;
    }
    cooldowns = 0;
    if (!run.id) {
      if (lastStatus || now() >= discoveryDeadline)
        throw new Error('No CI run found for this commit');
    } else {
      if (run.status !== lastStatus)
        report(`${run.html_url} ${run.conclusion ?? run.status}`);
      if (run.status === 'completed')
        return run.conclusion === 'success' ? 0 : 1;
      lastStatus = run.status;
    }
    await delay(31_000);
  }
}
