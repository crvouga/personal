import { expect, test } from 'bun:test';

import { JOBS, PROJECTS } from '../src/content';
import { evidenceOf } from './evidence';
import { endpointFromEnv, extractJson } from './judge';
import { currentMaterials } from './materials';
import {
  ANCHOR_PERCENTILES,
  loadAnchors,
  rankOf,
  summarizePool,
  type PoolRun,
} from './pool';
import { withFluff, withoutEvidence } from './probes';
import { renderReport } from './report';
import { VerdictSchema, type Verdict } from './rubric';
import { estimate, recurring, summarize, type Run } from './score';

const verdict = (decision: Verdict['decision']): Verdict => ({
  decision,
  criteria: {
    impact: 2,
    ownership: 4,
    depth: 3,
    verifiability: 3,
    role_fit: 4,
    clarity: 5,
  },
  strengths: ['Owns features end to end'],
  gaps: ['No measured outcomes'],
  questions: ['How much did failed payments drop?'],
  claims: [
    { claim: 'Tech lead on Triangulator', verifiable: false },
    { claim: 'Mockingbird', verifiable: true },
  ],
});

test('materials carry every shown job and project', () => {
  const { text, claims } = currentMaterials();
  for (const job of JOBS) expect(text).toContain(job.employer);
  for (const project of PROJECTS) expect(text).toContain(project.name);
  expect(claims.length).toBeGreaterThan(PROJECTS.length);
});

test('evidence counts links and measured outcomes, not years', () => {
  const e = evidenceOf({
    text: 'Passionate engineer. Built [X](https://x.dev).',
    claims: [
      'Built [X](https://x.dev) in 2024',
      'Cut failed payments 40%',
      'Served 12,000 students',
      'Worked 2022 – 2025',
      '46 GitHub stars; 265 npm downloads',
      '406 executable behavior specs',
    ],
  });
  expect(e.linkedShare).toBe(1 / 6);
  expect(e.measuredShare).toBe(4 / 6);
  expect(e.unsupportedPhrases).toEqual(['Passionate']);
});

test('judge replies are parsed through prose and code fences', () => {
  const reply = `Sure:\n\`\`\`json\n${JSON.stringify(verdict('yes'))}\n\`\`\``;
  expect(VerdictSchema.parse(extractJson(reply)).decision).toBe('yes');
  expect(() => extractJson('no json here')).toThrow();
});

test('the panel score is the mean decision with its standard error', () => {
  const runs: Run[] = [
    { model: 'a', role: 'r', verdict: verdict('yes') },
    { model: 'b', role: 'r', verdict: verdict('lean_no') },
  ];
  const summary = summarize(runs, [
    { model: 'a', role: 'r', result: 'win' },
    { model: 'a', role: 'r', result: 'tie' },
  ]);
  expect(summary.panelScore.mean).toBe(60);
  expect(summary.interviewRate).toBe(0.5);
  expect(summary.judgedVerifiable).toBe(0.5);
  expect(summary.winRate?.mean).toBe(0.75);
  expect(summary.byModel).toEqual({ a: 85, b: 35 });
  expect(estimate([1]).stderr).toBeNaN();
});

test('recurring merges near-duplicate questions', () => {
  expect(
    recurring([
      'How much did failed payments drop after the rebuild?',
      'How much did failed payments drop, in percent?',
      'Who did you mentor?',
    ])[0]
  ).toEqual({
    text: 'How much did failed payments drop after the rebuild?',
    count: 2,
  });
});

test('the report leads with the panel score', () => {
  const runs: Run[] = [{ model: 'a', role: 'r', verdict: verdict('yes') }];
  const report = renderReport({
    summary: summarize(runs),
    evidence: evidenceOf(currentMaterials()),
    runs,
    failures: [],
    models: ['a'],
    roles: ['r'],
    samples: 1,
    hasBaseline: false,
  });
  expect(report).toContain('**Panel score**');
  expect(report).toContain('How much did failed payments drop?');
});

test('a missing judge key fails with the fix', () => {
  expect(() => endpointFromEnv({})).toThrow(/bun run eval/);
  expect(endpointFromEnv({ EVAL_API_KEY: 'k' }).baseUrl).toContain('cli-proxy');
});

const poolRun = (
  percentile: PoolRun['percentile'],
  result: PoolRun['result'],
  model = 'a'
): PoolRun => ({ model, role: 'r', sample: 0, percentile, result });

test('pool rank is the share of the pool beaten', () => {
  const all = (result: PoolRun['result']): PoolRun[] =>
    ANCHOR_PERCENTILES.map((p) => poolRun(p, result));
  // Losing to everyone still beats half of the applicants below the weakest
  // reference; beating everyone leaves half of the top 1% unbeaten.
  expect(rankOf(all('loss'))).toBeCloseTo(12.5);
  expect(rankOf(all('win'))).toBeCloseTo(99.5);
  // Beats p25–p75, loses to p90 and above: between the 75th and 90th.
  const mid = ANCHOR_PERCENTILES.map((p) =>
    poolRun(p, p <= 75 ? 'win' : 'loss')
  );
  expect(rankOf(mid)).toBeCloseTo(82.5);
  const summary = summarizePool([
    ...mid,
    ...all('win').map((r) => ({ ...r, model: 'b' })),
  ]);
  expect(summary.clearsBar).toBe(0.5);
  expect(summary.byModel).toEqual({ a: 83, b: 100 });
  expect(summary.ladder.map((p) => p.winRate)).toEqual([
    1, 1, 1, 0.5, 0.5, 0.5,
  ]);
});

test('every reference applicant is anonymised', () => {
  const anchors = loadAnchors();
  expect(anchors.map((a) => a.percentile)).toEqual([...ANCHOR_PERCENTILES]);
  for (const anchor of anchors)
    for (const url of anchor.text.match(/https?:\/\/[^\s)]+/g) ?? [])
      expect(new URL(url).hostname).toEndWith('.example');
});

test('probes change only what they say they change', () => {
  const { text } = currentMaterials();
  const stripped = withoutEvidence(text);
  expect(stripped).not.toContain('http');
  expect(stripped).not.toContain('Measured:');
  for (const job of JOBS) expect(stripped).toContain(job.employer);
  const fluffed = withFluff(text);
  expect(
    evidenceOf({ text: fluffed, claims: [] }).unsupportedPhrases.length
  ).toBeGreaterThan(0);
  expect(fluffed.match(/https?:\/\//g)?.length).toBe(
    text.match(/https?:\/\//g)?.length
  );
});
