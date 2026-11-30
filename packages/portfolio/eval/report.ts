/** The panel's result as Markdown: for the terminal, a PR comment or an issue. */
import type { Evidence } from './evidence';
import { BAR, type PoolSummary, type nextRung } from './pool';
import { CRITERIA } from './rubric';
import { recurring, type Estimate, type Run, type Summary } from './score';
import type { VisualRun, VisualSummary } from './visual';

export const REPORT_MARKER = '<!-- candidate-panel -->';

const pct = (value: number): string => `${String(Math.round(value * 100))}%`;

const est = (e: Estimate, scale = 1, unit = ''): string =>
  Number.isNaN(e.stderr)
    ? `${(e.mean * scale).toFixed(0)}${unit}`
    : `${(e.mean * scale).toFixed(0)}${unit} ± ${(e.stderr * scale).toFixed(0)}`;

export type ReportInput = {
  readonly summary: Summary;
  readonly evidence: Evidence;
  readonly runs: readonly Run[];
  readonly failures: readonly string[];
  readonly models: readonly string[];
  readonly roles: readonly string[];
  readonly samples: number;
  readonly hasBaseline: boolean;
  readonly visual?: VisualSummary | undefined;
  readonly visualRuns?: readonly VisualRun[];
  readonly ranking?: PoolSummary | undefined;
  readonly nextRung?: ReturnType<typeof nextRung>;
};

const visualRows = (visual: VisualSummary | undefined): string[] =>
  visual === undefined
    ? []
    : [
        `| **Visual first impression** (0–100, screenshots) | **${est(visual.score)}** | higher |`,
        `| Would keep reading after ten seconds | ${pct(visual.keepReading)} | higher |`,
      ];

const rankRows = (ranking: PoolSummary | undefined): string[] =>
  ranking === undefined
    ? []
    : [
        `| **Pool rank** (share of a 200-applicant pool beaten to the last slot) | **${ranking.rank.mean.toFixed(1)}% ± ${ranking.rank.stderr.toFixed(1)}** | higher; ${String(BAR)}% is the interview bar |`,
        `| Beats the applicant at the interview bar (p${String(BAR)}) | ${pct(ranking.clearsBar)} | above 50% |`,
      ];

const ladder = (input: ReportInput): string[] => {
  const { ranking } = input;
  if (ranking === undefined) return [];
  const missing = input.models.filter((m) => !ranking.judges.includes(m));
  return [
    '',
    '### Pool rank',
    '',
    `**Against each reference applicant** (win rate, judgments): ${ranking.ladder
      .map(
        (p) =>
          `p${String(p.percentile)} ${pct(p.winRate)} (${String(p.judgments)})`
      )
      .join(' · ')}`,
    '',
    `**Repeatability:** ${
      ranking.passes.length > 1
        ? `${String(ranking.passes.length)} passes gave ${ranking.passes.map((p) => p.toFixed(1)).join(', ')}. Rungs where every judge agreed are asked once; the rest are repeated each pass.`
        : 'one pass; the ± assumes independent judgments.'
    }`,
    '',
    `**By model:** ${joined(ranking.byModel)}`,
    '',
    `**By role:** ${joined(ranking.byRole)}`,
    ...(missing.length === 0
      ? []
      : [
          '',
          `> **${missing.join(', ')} did not answer.** This rank comes from ${String(ranking.judges.length)} of ${String(input.models.length)} judges; compare it only with runs from the same judges.`,
        ]),
    ...(input.nextRung === undefined
      ? []
      : [
          '',
          `**Why the p${String(input.nextRung.percentile)} reference applicant won** (the nearest one the page usually loses to):`,
          '',
          ...input.nextRung.reasons.slice(0, 6).map((r) => `- ${r}`),
        ]),
  ];
};

const joined = (entries: Readonly<Record<string, number>>): string =>
  Object.entries(entries)
    .map(([k, v]) => `${k} ${String(v)}`)
    .join(' · ');

const metrics = (input: ReportInput): string[] => {
  const { summary, evidence } = input;
  return [
    '| Metric | Value | Better |',
    '| --- | --- | --- |',
    ...rankRows(input.ranking),
    `| **Panel score** (0–100, mean screening decision) | **${est(summary.panelScore)}** | higher |`,
    `| Would interview (yes or strong yes) | ${pct(summary.interviewRate)} | higher |`,
    ...visualRows(input.visual),
    ...(summary.winRate === undefined
      ? []
      : [
          `| Beats the baseline version (A/B, both orders) | ${est(summary.winRate, 100, '%')} | above 50% |`,
        ]),
    `| Claims with a link (code) | ${pct(evidence.linkedShare)} | higher |`,
    `| Claims with a measured outcome (code) | ${pct(evidence.measuredShare)} | higher |`,
    `| Claims judges could verify | ${pct(summary.judgedVerifiable)} | higher |`,
    `| Reading time (code) | ${evidence.readingMinutes.toFixed(1)} min, ${String(evidence.words)} words | lower |`,
    `| Unsupported self-praise (code) | ${evidence.unsupportedPhrases.length === 0 ? 'none' : evidence.unsupportedPhrases.join(', ')} | none |`,
    '',
    '**Criteria** (1–5, 3 = typical applicant): ' +
      CRITERIA.map(([id]) => `${id} ${summary.criteria[id].toFixed(1)}`).join(
        ' · '
      ),
    '',
    `**By model:** ${joined(summary.byModel)}`,
    '',
    `**By role:** ${joined(summary.byRole)}`,
  ];
};

const list = (
  title: string,
  items: readonly { text: string; count: number }[],
  note?: string
): string[] => [
  '',
  `### ${title}`,
  '',
  ...(note === undefined ? [] : [note, '']),
  ...items.map((item) => `- (${String(item.count)}×) ${item.text}`),
];

const failed = (failures: readonly string[]): string[] =>
  failures.length === 0
    ? []
    : [
        '',
        `<details><summary>${String(failures.length)} judge call(s) failed and are excluded</summary>`,
        '',
        ...failures.map((f) => `- ${f.slice(0, 300)}`),
        '',
        '</details>',
      ];

export const renderReport = (input: ReportInput): string => {
  const { runs } = input;
  return [
    REPORT_MARKER,
    '## Candidate panel',
    '',
    `${String(runs.length)} verdicts from ${String(input.models.length)} models × ${String(input.roles.length)} role briefs × ${String(input.samples)} sample(s). ± is one standard error; a change smaller than that is noise.`,
    '',
    ...metrics(input),
    ...ladder(input),
    ...list(
      'Questions that would most raise the decision',
      recurring(runs.flatMap((r) => r.verdict.questions)),
      'Only the candidate can answer these. Add the answers to `src/knowledge/` with a link or a number, never an estimate.'
    ),
    ...list(
      'Visual fixes the judges asked for',
      recurring(
        (input.visualRuns ?? []).flatMap((r) => r.verdict.fixes),
        6
      )
    ),
    ...list(
      'Recurring gaps',
      recurring(
        runs.flatMap((r) => r.verdict.gaps),
        8
      )
    ),
    ...list(
      'Recurring strengths',
      recurring(
        runs.flatMap((r) => r.verdict.strengths),
        5
      )
    ),
    ...failed(input.failures),
    '',
  ].join('\n');
};
