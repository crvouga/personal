/** Turning many noisy verdicts into a few numbers worth optimizing. */
import {
  CRITERIA,
  DECISION_SCORE,
  type Criterion,
  type Verdict,
} from './rubric';

export type Run = {
  readonly model: string;
  readonly role: string;
  readonly verdict: Verdict;
};

export type PairRun = {
  readonly model: string;
  readonly role: string;
  /** From the current version's point of view, order already undone. */
  readonly result: 'win' | 'loss' | 'tie';
};

export type Estimate = { readonly mean: number; readonly stderr: number };

export const estimate = (values: readonly number[]): Estimate => {
  if (values.length === 0) return { mean: Number.NaN, stderr: Number.NaN };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (values.length === 1) return { mean, stderr: Number.NaN };
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1);
  return { mean, stderr: Math.sqrt(variance / values.length) };
};

export type Summary = {
  /** The headline: mean decision on a 0–100 scale, with its noise. */
  readonly panelScore: Estimate;
  /** Share of verdicts that would interview (`yes` or `strong_yes`). */
  readonly interviewRate: number;
  readonly criteria: Readonly<Record<Criterion, number>>;
  /** Share of the claims judges relied on that they could verify. */
  readonly judgedVerifiable: number;
  readonly byModel: Readonly<Record<string, number>>;
  readonly byRole: Readonly<Record<string, number>>;
  /** Pairwise against the baseline: wins + half of ties, over all pairs. */
  readonly winRate?: Estimate;
};

const meanBy = (
  runs: readonly Run[],
  key: (run: Run) => string
): Record<string, number> => {
  const groups = new Map<string, number[]>();
  for (const run of runs) {
    const values = groups.get(key(run)) ?? [];
    values.push(DECISION_SCORE[run.verdict.decision]);
    groups.set(key(run), values);
  }
  return Object.fromEntries(
    [...groups].map(([k, v]) => [k, Math.round(estimate(v).mean)])
  );
};

export const summarize = (
  runs: readonly Run[],
  pairs: readonly PairRun[] = []
): Summary => {
  const claims = runs.flatMap((run) => run.verdict.claims);
  const pairValues = pairs.map((p) =>
    p.result === 'win' ? 1 : p.result === 'tie' ? 0.5 : 0
  );
  return {
    panelScore: estimate(runs.map((r) => DECISION_SCORE[r.verdict.decision])),
    interviewRate:
      runs.filter((r) => ['yes', 'strong_yes'].includes(r.verdict.decision))
        .length / Math.max(runs.length, 1),
    criteria: Object.fromEntries(
      CRITERIA.map(([id]) => [
        id,
        estimate(runs.map((r) => r.verdict.criteria[id])).mean,
      ])
    ) as Record<Criterion, number>,
    judgedVerifiable:
      claims.filter((c) => c.verifiable).length / Math.max(claims.length, 1),
    byModel: meanBy(runs, (r) => r.model),
    byRole: meanBy(runs, (r) => r.role),
    ...(pairs.length > 0 ? { winRate: estimate(pairValues) } : {}),
  };
};

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, '')
    .trim();

/**
 * The judges' questions and gaps, most-asked first. Near-duplicates are
 * merged by their first six words, which is crude but deterministic.
 */
export const recurring = (
  items: readonly string[],
  limit = 10
): { text: string; count: number }[] => {
  const groups = new Map<string, { text: string; count: number }>();
  for (const item of items) {
    const key = normalize(item).split(' ').slice(0, 6).join(' ');
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { text: item, count: 1 });
  }
  return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, limit);
};
