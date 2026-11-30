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
import { duel, pool, resultValue, type Judging, type Result } from './duel';
import { SCREENER, brief } from './rubric';
import { estimate, type Estimate } from './score';

/** Share of a 200-applicant pool each reference applicant is stronger than. */
export const ANCHOR_PERCENTILES = [25, 50, 75, 90, 95, 99] as const;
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

export type PoolRun = {
  readonly model: string;
  readonly role: string;
  readonly sample: number;
  readonly percentile: AnchorPercentile;
  readonly result: Result;
};

export type PoolSummary = {
  /**
   * The headline: the share of the applicant pool the candidate would beat
   * to the last interview slot, 0–100.
   */
  readonly rank: Estimate;
  /** How often the candidate beats the applicant at the interview bar. */
  readonly clearsBar: number;
  /** Win rate against each reference applicant, weakest first. */
  readonly ladder: readonly { percentile: AnchorPercentile; winRate: number }[];
  readonly byModel: Readonly<Record<string, number>>;
  readonly byRole: Readonly<Record<string, number>>;
};

const winRates = (
  runs: readonly PoolRun[]
): { percentile: AnchorPercentile; winRate: number }[] =>
  ANCHOR_PERCENTILES.flatMap((percentile) => {
    const values = runs
      .filter((r) => r.percentile === percentile)
      .map((r) => resultValue(r.result));
    return values.length === 0
      ? []
      : [{ percentile, winRate: estimate(values).mean }];
  });

/**
 * Expected share of the pool beaten: the area under the win-rate curve over
 * the pool's percentiles, linear between reference applicants, assuming the
 * candidate always beats the very weakest applicant and never the strongest.
 */
export const rankOf = (runs: readonly PoolRun[]): number => {
  const points = [
    { q: 0, w: 1 },
    ...winRates(runs).map((p) => ({ q: p.percentile / 100, w: p.winRate })),
    { q: 1, w: 0 },
  ];
  let area = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (a && b) area += ((a.w + b.w) / 2) * (b.q - a.q);
  }
  return area * 100;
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
  // One rank per judge × role × sample; their spread is the metric's noise.
  const cells = Object.values(
    rankBy(runs, (r) => `${r.model}|${r.role}|${String(r.sample)}`)
  );
  const ladder = winRates(runs);
  return {
    rank: { mean: rankOf(runs), stderr: estimate(cells).stderr },
    clearsBar: ladder.find((p) => p.percentile === BAR)?.winRate ?? Number.NaN,
    ladder,
    byModel: rankBy(runs, (r) => r.model),
    byRole: rankBy(runs, (r) => r.role),
  };
};

export type Cell = {
  readonly model: string;
  readonly role: RoleSpec;
  readonly sample: number;
};

/** The candidate against every reference applicant, for every cell. */
export const runPool = async (
  judging: Judging,
  cells: readonly Cell[],
  candidate: string,
  concurrency: number
): Promise<PoolRun[]> => {
  const anchors = loadAnchors();
  const tasks = cells.flatMap(({ model, role, sample }) =>
    anchors.flatMap(({ percentile, text }) =>
      duel(
        judging,
        model,
        `pool p${String(percentile)} × ${role.id}`,
        (a, b) => slotPrompt(role, a, b),
        candidate,
        text
      ).map((task) => async (): Promise<PoolRun | null> => {
        const result = await task();
        return result === null
          ? null
          : { model, role: role.id, sample, percentile, result };
      })
    )
  );
  return (await pool(tasks, concurrency)).filter(
    (run): run is PoolRun => run !== null
  );
};
