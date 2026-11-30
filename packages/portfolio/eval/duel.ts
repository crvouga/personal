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

/**
 * Two tasks, one per order, each resolving to the outcome from `subject`'s
 * point of view (or null when the judge call failed).
 */
export const duel = (
  judging: Judging,
  model: string,
  label: string,
  prompt: (first: string, second: string) => string,
  subject: string,
  opponent: string
): (() => Promise<Outcome | null>)[] =>
  (['subject-first', 'opponent-first'] as const).map((order) => async () => {
    const [a, b] =
      order === 'subject-first' ? [subject, opponent] : [opponent, subject];
    try {
      const { winner, reason } = await ask(
        judging.endpoint,
        model,
        prompt(a, b),
        PairSchema
      );
      const mine = order === 'subject-first' ? 'A' : 'B';
      const result: Result =
        winner === 'tie' ? 'tie' : winner === mine ? 'win' : 'loss';
      judging.log(`${label} ${model} (${order}): ${result}`);
      return { result, reason, order };
    } catch (error) {
      judging.failures.push(
        error instanceof Error ? error.message : String(error)
      );
      return null;
    }
  });
