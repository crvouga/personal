#!/usr/bin/env bun
/**
 * The candidate panel: several judges from different vendors screen the
 * portfolio against target-role briefs, and the result is a few numbers to
 * optimize (see README.md, "Candidate panel").
 *
 *   bun run eval                          # judges × roles, plus A/B vs baseline
 *   bun run eval --samples 2 --roles all  # more runs, less noise
 *   bun run eval --save-baseline          # accept the current version
 *   bun run eval --record                 # append the summary to history.jsonl
 */
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { ROLE_DEFINITIONS } from '../src/market/roles/index';
import type { RoleSpec } from '../src/market/roles/define';
import { evidenceOf } from './evidence';
import { ask, endpointFromEnv } from './judge';
import { currentMaterials } from './materials';
import { renderReport } from './report';
import { PairSchema, VerdictSchema, pairPrompt, verdictPrompt } from './rubric';
import { summarize, type PairRun, type Run } from './score';

/** One model per vendor, so no single model's taste decides. */
export const DEFAULT_MODELS = [
  'claude-opus-5-5',
  'gpt-6.2-sol',
  'gemini-4-hydrogen-xhigh',
  'grok-4.7',
];

/** The roles the page is aimed at; `--roles all` adds the rest. */
export const DEFAULT_ROLES = [
  'tech-company-senior-developer',
  'startup-small-company-senior-developer',
  'ai-product-engineer',
];

const DIR = import.meta.dir;
const BASELINE = path.join(DIR, 'baseline.md');
const HISTORY = path.join(DIR, 'history.jsonl');
const OUT = path.join(DIR, 'out');
const CONCURRENCY = 6;

const { values } = parseArgs({
  options: {
    models: { type: 'string', default: DEFAULT_MODELS.join(',') },
    roles: { type: 'string', default: DEFAULT_ROLES.join(',') },
    samples: { type: 'string', default: '1' },
    'no-pairwise': { type: 'boolean', default: false },
    'save-baseline': { type: 'boolean', default: false },
    record: { type: 'boolean', default: false },
  },
});

const models = values.models.split(',').filter(Boolean);
const roles: readonly RoleSpec[] =
  values.roles === 'all'
    ? ROLE_DEFINITIONS
    : values.roles.split(',').map((id) => {
        const role = ROLE_DEFINITIONS.find((r) => r.id === id);
        if (role === undefined) throw new Error(`Unknown role "${id}"`);
        return role;
      });
const samples = Math.max(1, Number(values.samples));

/** Run `tasks` with at most `limit` in flight. */
const pool = async <T>(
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

const materials = currentMaterials();
const evidence = evidenceOf(materials);
const baseline =
  !values['no-pairwise'] && existsSync(BASELINE)
    ? await readFile(BASELINE, 'utf8')
    : undefined;
const endpoint = endpointFromEnv();
const failures: string[] = [];
const log = (line: string): void => {
  process.stderr.write(`${line}\n`);
};

const cells = models.flatMap((model) =>
  roles.flatMap((role) =>
    Array.from({ length: samples }, (_, sample) => ({ model, role, sample }))
  )
);

const runs = (
  await pool(
    cells.map(({ model, role }) => async (): Promise<Run | null> => {
      try {
        const verdict = await ask(
          endpoint,
          model,
          verdictPrompt(role, materials.text),
          VerdictSchema
        );
        log(`verdict ${model} × ${role.id}: ${verdict.decision}`);
        return { model, role: role.id, verdict };
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
        return null;
      }
    }),
    CONCURRENCY
  )
).filter((run): run is Run => run !== null);

// Each pair is asked in both orders, so a judge's preference for the first
// (or second) version cancels out instead of becoming the result.
const pairs = (
  baseline === undefined
    ? []
    : await pool(
        cells.flatMap(({ model, role }) =>
          (['current-first', 'baseline-first'] as const).map(
            (order) => async (): Promise<PairRun | null> => {
              const [a, b] =
                order === 'current-first'
                  ? [materials.text, baseline]
                  : [baseline, materials.text];
              try {
                const { winner } = await ask(
                  endpoint,
                  model,
                  pairPrompt(role, a, b),
                  PairSchema
                );
                const current = order === 'current-first' ? 'A' : 'B';
                const result =
                  winner === 'tie'
                    ? 'tie'
                    : winner === current
                      ? 'win'
                      : 'loss';
                log(`pair ${model} × ${role.id} (${order}): ${result}`);
                return { model, role: role.id, result };
              } catch (error) {
                failures.push(
                  error instanceof Error ? error.message : String(error)
                );
                return null;
              }
            }
          )
        ),
        CONCURRENCY
      )
).filter((pair): pair is PairRun => pair !== null);

if (runs.length === 0) {
  throw new Error(`Every judge failed:\n${failures.join('\n')}`);
}

const summary = summarize(runs, pairs);
const report = renderReport({
  summary,
  evidence,
  runs,
  failures,
  models,
  roles: roles.map((r) => r.id),
  samples,
  hasBaseline: baseline !== undefined,
});

await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'report.md'), report);
await writeFile(
  path.join(OUT, 'report.json'),
  JSON.stringify({ summary, evidence, runs, pairs, failures }, null, 2)
);
process.stdout.write(report);

if (values.record) {
  await appendFile(
    HISTORY,
    `${JSON.stringify({
      date: new Date().toISOString().slice(0, 10),
      models,
      roles: roles.map((r) => r.id),
      samples,
      panelScore: Math.round(summary.panelScore.mean * 10) / 10,
      interviewRate: Math.round(summary.interviewRate * 100) / 100,
      winRate:
        summary.winRate === undefined
          ? null
          : Math.round(summary.winRate.mean * 100) / 100,
      linkedShare: Math.round(evidence.linkedShare * 100) / 100,
      measuredShare: Math.round(evidence.measuredShare * 100) / 100,
      readingMinutes: Math.round(evidence.readingMinutes * 10) / 10,
    })}\n`
  );
}

if (values['save-baseline']) {
  await writeFile(
    BASELINE,
    `<!-- Accepted version, saved by \`bun run eval --save-baseline\` on ${new Date().toISOString().slice(0, 10)}. -->\n${materials.text}\n`
  );
  log(`saved ${BASELINE}`);
}

// Too many failed judges means the numbers above are not comparable.
if (failures.length > (runs.length + pairs.length) / 2) process.exit(1);
