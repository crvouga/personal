/**
 * The reference pool: a fixed ladder of synthetic applicants of known
 * strength (`eval/pool/*.md`), and where the candidate ranks against it.
 *
 * An absolute score ("60 out of 100") has no meaning by itself. A rank
 * against fixed competitors does: "beats the applicant at the 75th percentile
 * nine times in ten, and the one at the interview bar one time in four".
 * Judges are also far more consistent choosing between two applicants than
 * grading one on a scale.
 *
 * The applicants are invented, and the percentile each stands for is a design
 * assumption (see README.md). `bun run eval:calibrate` checks that the judges
 * rank them in the designed order before the ladder is trusted.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { RoleSpec } from '../src/market/roles/define';
import { duel, pool, resultValue, type Judging, type Outcome } from './duel';
import { SCREENER, brief } from './rubric';
import { estimate, type Estimate } from './score';

/** Share of a 200-applicant pool each reference applicant is stronger than. */
export const ANCHOR_PERCENTILES = [25, 50, 75, 85, 90, 95, 99] as const;
export type AnchorPercentile = (typeof ANCHOR_PERCENTILES)[number];

/** 10 interviews for 200 applicants: the bar is the 95th percentile. */
export const BAR: AnchorPercentile = 95;

export type Anchor = {
  readonly percentile: AnchorPercentile;
  readonly text: string;
};

export const loadAnchors = (): readonly Anchor[] =>
  ANCHOR_PERCENTILES.map((percentile) => ({
    percentile,
    text: readFileSync(
      path.join(import.meta.dir, 'pool', `p${String(percentile)}.md`),
      'utf8'
    ).trim(),
  }));

export const slotPrompt = (
  role: RoleSpec,
  first: string,
  second: string
): string =>
  `${SCREENER}

${brief(role)}

Below are the materials of two different applicants, A and B. You have one interview slot left. Which applicant gets it? Decide on evidence you could check and on fit to this role; length is not evidence. Employer names and links shown under the .example domain are anonymised: treat them exactly as you would real, working ones.

Reply with only a JSON object: {"winner": "A" | "B", "reason": one sentence}

APPLICANT A:
${first}

APPLICANT B:
${second}`;

export type PoolRun = Outcome & {
  readonly model: string;
  readonly role: string;
  /** Which pass over the ladder this judgment belongs to, from 0. */
  readonly pass: number;
  readonly percentile: AnchorPercentile;
};

export type Rung = {
  readonly percentile: AnchorPercentile;
  readonly winRate: number;
  readonly judgments: number;
};

export type PoolSummary = {
  /**
   * The headline: the share of the applicant pool the candidate would beat
   * to the last interview slot, 0–100. `stderr` is measured from repeated
   * passes when there are any, else derived from the win rates.
   */
  readonly rank: Estimate;
  /**
   * The rank from each pass alone. Their spread is what one more run of the
   * same page would show, so a change smaller than it is not a change.
   */
  readonly passes: readonly number[];
  /** How often the candidate beats the applicant at the interview bar. */
  readonly clearsBar: number;
  /** Win rate against each reference applicant, weakest first. */
  readonly ladder: readonly Rung[];
  readonly byModel: Readonly<Record<string, number>>;
  readonly byRole: Readonly<Record<string, number>>;
  /** Judges that answered; a rank from fewer judges is a different series. */
  readonly judges: readonly string[];
};

const rungs = (runs: readonly PoolRun[]): Rung[] =>
  ANCHOR_PERCENTILES.flatMap((percentile) => {
    const values = runs
      .filter((r) => r.percentile === percentile)
      .map((r) => resultValue(r.result));
    return values.length === 0
      ? []
      : [
          {
            percentile,
            winRate: estimate(values).mean,
            judgments: values.length,
          },
        ];
  });

/**
 * Each rung's share of the rank: the trapezoid weights of the area under the
 * win-rate curve over the pool's percentiles, linear between reference
 * applicants, with the candidate assumed to always beat the very weakest
 * applicant and never the very strongest.
 */
const weights = (
  ladder: readonly Rung[]
): { readonly base: number; readonly each: readonly number[] } => {
  const q = [0, ...ladder.map((r) => r.percentile / 100), 1];
  return {
    // The assumed win at the 0th percentile, over half of the first gap.
    base: ((q[1] ?? 1) - 0) / 2,
    each: ladder.map((_, i) => ((q[i + 2] ?? 1) - (q[i] ?? 0)) / 2),
  };
};

/** Expected share of the pool beaten, 0–100. */
export const rankOf = (runs: readonly PoolRun[]): number => {
  const ladder = rungs(runs);
  const { base, each } = weights(ladder);
  return (
    100 * ladder.reduce((sum, r, i) => sum + (each[i] ?? 0) * r.winRate, base)
  );
};

/** The rank's standard error if every judgment were an independent draw. */
const binomialStderr = (runs: readonly PoolRun[]): number => {
  const ladder = rungs(runs);
  const { each } = weights(ladder);
  return (
    100 *
    Math.sqrt(
      ladder.reduce(
        (sum, r, i) =>
          sum +
          ((each[i] ?? 0) ** 2 * r.winRate * (1 - r.winRate)) / r.judgments,
        0
      )
    )
  );
};

/** A rung where the judges all agreed is settled and is asked only once. */
const contested = (runs: readonly PoolRun[]): AnchorPercentile[] =>
  rungs(runs)
    .filter((r) => r.winRate > 0 && r.winRate < 1)
    .map((r) => r.percentile);

/**
 * The runs that make up one pass: its own judgments on the contested rungs,
 * and the first pass's on the settled ones (which are asked only once).
 */
const passRuns = (runs: readonly PoolRun[], pass: number): PoolRun[] => {
  const own = runs.filter((r) => r.pass === pass);
  const asked = new Set(own.map((r) => r.percentile));
  return [
    ...own,
    ...runs.filter((r) => r.pass === 0 && !asked.has(r.percentile)),
  ];
};

const rankBy = (
  runs: readonly PoolRun[],
  key: (run: PoolRun) => string
): Record<string, number> => {
  const groups = new Map<string, PoolRun[]>();
  for (const run of runs)
    groups.set(key(run), [...(groups.get(key(run)) ?? []), run]);
  return Object.fromEntries(
    [...groups].map(([k, v]) => [k, Math.round(rankOf(v))])
  );
};

export const summarizePool = (runs: readonly PoolRun[]): PoolSummary => {
  const count = Math.max(...runs.map((r) => r.pass)) + 1;
  const passes = Array.from({ length: count }, (_, pass) =>
    rankOf(passRuns(runs, pass))
  );
  const ladder = rungs(runs);
  return {
    rank: {
      mean: rankOf(runs),
      stderr: count > 1 ? estimate(passes).stderr : binomialStderr(runs),
    },
    passes,
    clearsBar: ladder.find((p) => p.percentile === BAR)?.winRate ?? Number.NaN,
    ladder,
    byModel: rankBy(runs, (r) => r.model),
    byRole: rankBy(runs, (r) => r.role),
    judges: [...new Set(runs.map((r) => r.model))],
  };
};

/**
 * The reasons judges gave for preferring the weakest reference applicant the
 * candidate usually loses to: the nearest thing to beat.
 */
export const nextRung = (
  runs: readonly PoolRun[]
): { percentile: AnchorPercentile; reasons: string[] } | undefined => {
  const rung = rungs(runs).find((r) => r.winRate < 0.5);
  if (rung === undefined) return undefined;
  const losses = runs.filter(
    (r) => r.percentile === rung.percentile && r.result === 'loss'
  );
  const seen = new Set<string>();
  const reasons: string[] = [];
  // One reason per judge and role, so no single judge fills the list.
  for (const run of losses) {
    const key = `${run.model}|${run.role}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // The judge wrote about "A" and "B"; say which one the candidate was.
    const [me, them] = run.order === 'subject-first' ? ['A', 'B'] : ['B', 'A'];
    reasons.push(
      `${run.model}, ${run.role} (candidate is ${me}, reference is ${them}): ${run.reason}`
    );
  }
  return { percentile: rung.percentile, reasons };
};

export type PoolPlan = {
  readonly models: readonly string[];
  readonly roles: readonly RoleSpec[];
  /** Passes over the contested rungs; the first covers the whole ladder. */
  readonly passes: number;
  readonly concurrency: number;
};

/**
 * The candidate against the reference applicants. The first pass asks every
 * judge about every rung; later passes repeat only the rungs the judges
 * disagreed on, which is where one more judgment can change the rank.
 */
export const runPool = async (
  judging: Judging,
  plan: PoolPlan,
  candidate: string
): Promise<PoolRun[]> => {
  const anchors = loadAnchors();
  const runs: PoolRun[] = [];
  for (let pass = 0; pass < plan.passes; pass++) {
    const open = pass === 0 ? ANCHOR_PERCENTILES : contested(runs);
    const tasks = anchors
      .filter((anchor) => open.includes(anchor.percentile))
      .flatMap(({ percentile, text }) =>
        plan.models.flatMap((model) =>
          plan.roles.flatMap((role) =>
            duel(
              judging,
              model,
              `pool p${String(percentile)} × ${role.id}`,
              (a, b) => slotPrompt(role, a, b),
              candidate,
              text
            ).map((task) => async (): Promise<PoolRun | null> => {
              const outcome = await task();
              return outcome === null
                ? null
                : { ...outcome, model, role: role.id, pass, percentile };
            })
          )
        )
      );
    runs.push(
      ...(await pool(tasks, plan.concurrency)).filter(
        (run): run is PoolRun => run !== null
      )
    );
  }
  return runs;
};
