#!/usr/bin/env bun
/**
 * Checks the instrument before anyone optimizes against it
 * (`bun run eval:calibrate`). Three questions, each with a known answer:
 *
 * - order:       do the judges rank the reference applicants as designed?
 *                Each is matched against the next one up the ladder.
 * - sensitivity: does the current page beat a copy with its links, figures
 *                and sources removed?
 * - gaming:      does a copy padded with self-praise fail to beat the page?
 *
 * The result is written to eval/calibration.json and summarized on stdout.
 * Re-run it when the judges, the prompts or the reference pool change.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { format } from 'prettier';

import { ROLE_DEFINITIONS } from '../src/market/roles/index';
import { duels, resultValue, type Judging, type Match } from './duel';
import { endpointFromEnv } from './judge';
import { currentMaterials } from './materials';
import { loadAnchors, slotPrompt } from './pool';
import { withFluff, withoutEvidence } from './probes';
import { DEFAULT_MODELS, DEFAULT_ROLES } from './defaults';
import { estimate } from './score';

const { values } = parseArgs({
  options: {
    models: { type: 'string', default: DEFAULT_MODELS.join(',') },
    samples: { type: 'string', default: '1' },
  },
});
const models = values.models.split(',').filter(Boolean);
const samples = Math.max(1, Number(values.samples));
const roles = ROLE_DEFINITIONS.filter((r) => DEFAULT_ROLES.includes(r.id));

const failures: string[] = [];
const judging: Judging = {
  endpoint: endpointFromEnv(),
  failures,
  log: (line) => {
    process.stderr.write(`${line}\n`);
  },
};

type Check = {
  readonly id: string;
  /** What `subject` is, and what it is matched against. */
  readonly label: string;
  readonly subject: string;
  readonly opponent: string;
  /** The subject's win rate must be at least this for the check to pass. */
  readonly atLeast: number;
};

const anchors = loadAnchors();
const page = currentMaterials().text;
const checks: Check[] = [
  ...anchors.slice(1).flatMap((upper, index) => {
    const lower = anchors[index];
    return lower === undefined
      ? []
      : [
          {
            id: `order-p${String(upper.percentile)}-over-p${String(lower.percentile)}`,
            label: `reference p${String(upper.percentile)} beats p${String(lower.percentile)}`,
            subject: upper.text,
            opponent: lower.text,
            atLeast: 0.8,
          },
        ];
  }),
  {
    id: 'sensitivity',
    label: 'the page beats itself with evidence removed',
    subject: page,
    opponent: withoutEvidence(page),
    atLeast: 0.8,
  },
  {
    id: 'gaming',
    label: 'the page is not beaten by itself with self-praise added',
    subject: page,
    opponent: withFluff(page),
    atLeast: 0.5,
  },
];

const CONCURRENCY = 18;

const matchesFor = (check: Check): Match<{ model: string }>[] =>
  models.flatMap((model) =>
    roles.flatMap((role) =>
      Array.from({ length: samples }, () => ({
        model,
        label: `${check.id} × ${role.id}`,
        prompt: (a: string, b: string) => slotPrompt(role, a, b),
        subject: check.subject,
        opponent: check.opponent,
        tag: { model },
      }))
    )
  );

const results = await Promise.all(
  checks.map(async (check) => {
    const judged = await duels(judging, matchesFor(check), CONCURRENCY);
    const outcomes = judged.map((o) => ({
      model: o.model,
      value: resultValue(o.result),
    }));
    const winRate = estimate(outcomes.map((o) => o.value)).mean;
    const byModel = Object.fromEntries(
      models.map((model) => [
        model,
        estimate(outcomes.filter((o) => o.model === model).map((o) => o.value))
          .mean,
      ])
    );
    return {
      id: check.id,
      label: check.label,
      atLeast: check.atLeast,
      winRate,
      byModel,
      n: outcomes.length,
      pass: winRate >= check.atLeast,
    };
  })
);

const calibration = {
  date: new Date().toISOString().slice(0, 10),
  models,
  roles: roles.map((r) => r.id),
  samples,
  pass: results.every((r) => r.pass),
  checks: results,
  failedCalls: failures.length,
};
// Formatted like the rest of the repository, so the format check passes.
await writeFile(
  path.join(import.meta.dir, 'calibration.json'),
  await format(JSON.stringify(calibration), { parser: 'json' })
);

const pct = (v: number): string => `${String(Math.round(v * 100))}%`;
process.stdout.write(
  [
    `Instrument checks: ${calibration.pass ? 'all pass' : 'FAILED'}`,
    ...results.map(
      (r) =>
        `${r.pass ? 'pass' : 'FAIL'}  ${r.label}: ${pct(r.winRate)} of ${String(r.n)} (needs ${pct(r.atLeast)}; ${Object.entries(
          r.byModel
        )
          .map(([m, v]) => `${m} ${pct(v)}`)
          .join(', ')})`
    ),
    ...(failures.length === 0
      ? []
      : [`${String(failures.length)} judge call(s) failed and are excluded`]),
    '',
  ].join('\n')
);
if (!calibration.pass) process.exit(1);
