import { expect, test } from 'bun:test';
import { githubRepository, watchRun } from './watch-run';

test('only resolves GitHub.com remotes for the fleet helper', () => {
  expect(githubRepository('git@github.com:owner/project.git')).toBe(
    'owner/project'
  );
  expect(githubRepository('https://github.com/owner/project')).toBe(
    'owner/project'
  );
  expect(githubRepository('https://example.org/owner/project')).toBeUndefined();
});

test('waits through cooldown and never reports a failed run as green', async () => {
  let clock = 0;
  const responses = [
    { retryAt: 70 },
    { id: 12, status: 'in_progress' },
    { id: 12, status: 'completed', conclusion: 'failure' },
  ];
  const result = await watchRun(
    () => responses.shift()!,
    () => clock,
    async (delay) => {
      clock += delay;
    },
    () => {}
  );
  expect(clock).toBe(101_000);
  expect(result).toBe(1);
  expect(responses).toHaveLength(0);
});

test('missing workflow is bounded and not success', async () => {
  let clock = 0;
  await expect(
    watchRun(
      () => ({}),
      () => clock,
      async (delay) => {
        clock += delay;
      },
      () => {}
    )
  ).rejects.toThrow('No CI run');
});
