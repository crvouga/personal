/**
 * Head-to-head judging. Every pair is asked in both orders, so a judge's
 * preference for the first (or second) text cancels instead of becoming the
 * result.
 */
import { ask, type Endpoint } from './judge';
import { PairSchema } from './rubric';

/** Run `tasks` with at most `limit` in flight. */
export const pool = async <T>(
  tasks: readonly (() => Promise<T>)[],
  limit: number
): Promise<T[]> => {
  const results: T[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < tasks.length) {
      const index = next++;
      const task = tasks[index];
      if (task) results[index] = await task();
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
};

export type Result = 'win' | 'loss' | 'tie';

export const resultValue = (result: Result): number =>
  result === 'win' ? 1 : result === 'tie' ? 0.5 : 0;

export type Judging = {
  readonly endpoint: Endpoint;
  readonly failures: string[];
  readonly log: (line: string) => void;
};

export type Outcome = {
  readonly result: Result;
  /** The judge's one-sentence reason, in its own words. */
  readonly reason: string;
  /** Which text the judge saw first. */
  readonly order: 'subject-first' | 'opponent-first';
};

/** One pairing for one judge, with whatever the caller wants back (`tag`). */
export type Match<T> = {
  readonly model: string;
  readonly label: string;
  readonly prompt: (first: string, second: string) => string;
  readonly subject: string;
  readonly opponent: string;
  readonly tag: T;
};

const ORDERS = ['subject-first', 'opponent-first'] as const;

/** One judge call; the outcome is from `subject`'s point of view. */
const judge = async <T>(
  judging: Judging,
  match: Match<T>,
  order: Outcome['order']
): Promise<(Outcome & T) | null> => {
  const [a, b] =
    order === 'subject-first'
      ? [match.subject, match.opponent]
      : [match.opponent, match.subject];
  try {
    const { winner, reason } = await ask(
      judging.endpoint,
      match.model,
      match.prompt(a, b),
      PairSchema
    );
    const mine = order === 'subject-first' ? 'A' : 'B';
    const result: Result =
      winner === 'tie' ? 'tie' : winner === mine ? 'win' : 'loss';
    judging.log(`${match.label} ${match.model} (${order}): ${result}`);
    return { ...match.tag, result, reason, order };
  } catch (error) {
    judging.failures.push(
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
};

/**
 * Every match in both orders, at most `concurrency` calls in flight. Failed
 * calls are recorded in `judging.failures` and left out.
 */
export const duels = async <T>(
  judging: Judging,
  matches: readonly Match<T>[],
  concurrency: number
): Promise<(Outcome & T)[]> => {
  const tasks = matches.flatMap((match) =>
    ORDERS.map((order) => () => judge(judging, match, order))
  );
  const outcomes = await pool(tasks, concurrency);
  return outcomes.filter((o): o is Outcome & T => o !== null);
};
