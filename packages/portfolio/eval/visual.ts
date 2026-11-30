/**
 * The visual judge: what the page looks like, which the text panel cannot
 * see. Each model gets two screenshots of the built site (the first screen and
 * the whole page) and a ten-second first-impression rubric.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import { estimate, type Estimate } from './score';

export const VISUAL_CRITERIA = [
  [
    'credibility',
    'Does it look like the work of a senior engineer you would trust with production?',
  ],
  [
    'scannability',
    'Can you find role, experience and proof within ten seconds?',
  ],
  [
    'craft',
    'Is it visually polished: hierarchy, spacing, imagery, consistency?',
  ],
  ['distinctiveness', 'Would you remember it among 50 portfolios today?'],
] as const;
type VisualCriterion = (typeof VISUAL_CRITERIA)[number][0];

export const VisualSchema = z.object({
  scores: z.object(
    Object.fromEntries(
      VISUAL_CRITERIA.map(([id]) => [id, z.number().int().min(1).max(5)])
    ) as Record<VisualCriterion, z.ZodNumber>
  ),
  keep_reading: z.boolean(),
  fixes: z.array(z.string()).max(3),
});
export type VisualVerdict = z.infer<typeof VisualSchema>;

export const visualPrompt = (audience: string): string =>
  `You are a hiring manager (${audience}) who just opened a candidate's portfolio link. You give each one about ten seconds before deciding whether to keep reading. You see two screenshots: the first screen, then the whole page. Judge only what you can see. Score each 1–5 (3 = a typical engineer's portfolio):
${VISUAL_CRITERIA.map(([id, q]) => `- ${id}: ${q}`).join('\n')}

Reply with only a JSON object, no prose and no code fence:
{"scores": {${VISUAL_CRITERIA.map(([id]) => `"${id}": 1-5`).join(', ')}}, "keep_reading": true|false, "fixes": [up to 3 short, concrete visual changes that would most improve the first impression]}`;

export type VisualRun = {
  readonly model: string;
  readonly verdict: VisualVerdict;
};

export type VisualSummary = {
  /** Mean of the criteria on 0–100 (1 → 0, 5 → 100). */
  readonly score: Estimate;
  readonly keepReading: number;
  readonly criteria: Readonly<Record<VisualCriterion, number>>;
};

const scaled = (value: number): number => ((value - 1) / 4) * 100;

export const summarizeVisual = (runs: readonly VisualRun[]): VisualSummary => ({
  score: estimate(
    runs.map((r) =>
      scaled(
        VISUAL_CRITERIA.reduce((sum, [id]) => sum + r.verdict.scores[id], 0) /
          VISUAL_CRITERIA.length
      )
    )
  ),
  keepReading:
    runs.filter((r) => r.verdict.keep_reading).length /
    Math.max(runs.length, 1),
  criteria: Object.fromEntries(
    VISUAL_CRITERIA.map(([id]) => [
      id,
      estimate(runs.map((r) => r.verdict.scores[id])).mean,
    ])
  ) as Record<VisualCriterion, number>,
});

const DIST = path.join(import.meta.dir, '..', 'dist');

/** Serve `dist/` on a free local port, so root-relative assets load. */
const serveDist = (): ReturnType<typeof Bun.serve> =>
  Bun.serve({
    port: 0,
    fetch: (request) => {
      const { pathname } = new URL(request.url);
      const file = path.join(
        DIST,
        pathname.endsWith('/') ? `${pathname}index.html` : pathname
      );
      return file.startsWith(DIST) && existsSync(file)
        ? new Response(Bun.file(file))
        : new Response('not found', { status: 404 });
    },
  });

/** PNG data URLs of the built homepage, or undefined when there is no build. */
/**
 * PNG data URLs of a page: `url` when given (e.g. the live site), else the
 * built homepage; undefined when there is neither.
 */
export const screenshots = async (
  url?: string
): Promise<readonly string[] | undefined> => {
  if (url === undefined && !existsSync(path.join(DIST, 'index.html')))
    return undefined;
  const { chromium } = await import('playwright');
  const server = url === undefined ? serveDist() : undefined;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    await page.goto(url ?? `http://127.0.0.1:${String(server?.port)}/`, {
      waitUntil: 'networkidle',
    });
    // Load and decode every image up front: a lazy image below the fold can
    // still be blank when a full-page screenshot resizes the viewport.
    await page.evaluate(async () => {
      const images = Array.from(document.images);
      for (const image of images) image.loading = 'eager';
      await Promise.all(images.map((image) => image.decode().catch(() => {})));
    });
    const fold = await page.screenshot();
    const shots = [fold, await page.screenshot({ fullPage: true })];
    return shots.map(
      (png) => `data:image/png;base64,${Buffer.from(png).toString('base64')}`
    );
  } finally {
    await browser.close();
    await server?.stop(true);
  }
};
