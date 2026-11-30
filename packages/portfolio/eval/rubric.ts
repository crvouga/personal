/**
 * The panel's instructions. Written to resist the two usual failures of an
 * LLM judge: flattering whoever seems to be asking, and rating polish over
 * proof. The judge is a screener with a fixed number of interview slots, is
 * told the base rate, and must say which claims it could verify.
 */
import { z } from 'zod';

import type { RoleSpec } from '../src/market/roles/define';

/** Ordered weakest to strongest; the score maps each to 0–100. */
export const DECISIONS = [
  'strong_no',
  'no',
  'lean_no',
  'lean_yes',
  'yes',
  'strong_yes',
] as const;
export type Decision = (typeof DECISIONS)[number];

export const DECISION_SCORE: Readonly<Record<Decision, number>> = {
  strong_no: 0,
  no: 15,
  lean_no: 35,
  lean_yes: 60,
  yes: 85,
  strong_yes: 100,
};

export const CRITERIA = [
  [
    'impact',
    'Measured outcomes: does it show what changed because of this person, with numbers or named results?',
  ],
  [
    'ownership',
    'Scope and ownership: led or owned systems end to end, made decisions, handled failure?',
  ],
  [
    'depth',
    'Technical depth: hard problems, trade-offs and constraints, not only a stack list?',
  ],
  [
    'verifiability',
    'Could you check the strongest claims (links to code, live products, PRs, public write-ups, references)?',
  ],
  ['role_fit', 'Fit to this specific role brief?'],
  ['clarity', 'Could you get the gist in under a minute?'],
] as const;
export type Criterion = (typeof CRITERIA)[number][0];

export const VerdictSchema = z.object({
  decision: z.enum(DECISIONS),
  criteria: z.object(
    Object.fromEntries(
      CRITERIA.map(([id]) => [id, z.number().int().min(1).max(5)])
    ) as Record<Criterion, z.ZodNumber>
  ),
  strengths: z.array(z.string()).max(5),
  gaps: z.array(z.string()).max(5),
  /** What the judge would need to know to move the decision up. */
  questions: z.array(z.string()).max(5),
  claims: z
    .array(z.object({ claim: z.string(), verifiable: z.boolean() }))
    .max(6),
});
export type Verdict = z.infer<typeof VerdictSchema>;

export const PairSchema = z.object({
  winner: z.enum(['A', 'B', 'tie']),
  reason: z.string(),
});
export type Pair = z.infer<typeof PairSchema>;

export const brief = (role: RoleSpec): string =>
  `Role: ${role.audience}.\n${role.description}`;

export const SCREENER = `You screen applicants for one opening. About 200 people applied and you can interview 10, so most good engineers will not get an interview. Judge only the evidence in the materials. A claim with no link, number, named artifact or reference is unverified; give it little weight. Polished wording is not evidence. Do not assume anything the materials do not show.`;

export const verdictPrompt = (role: RoleSpec, materials: string): string =>
  `${SCREENER}

${brief(role)}

Decision scale:
- strong_yes: top 2% of the pool; you would fight to interview them.
- yes: one of your 10 interviews.
- lean_yes: borderline for the 10; interview only if a slot opens.
- lean_no: competent, but others are clearly stronger.
- no / strong_no: not a match for this role.

Score each criterion 1–5 (3 = typical applicant at this level, 5 = best you see in a year):
${CRITERIA.map(([id, question]) => `- ${id}: ${question}`).join('\n')}

Reply with only a JSON object, no prose and no code fence:
{"decision": one of ${DECISIONS.map((d) => `"${d}"`).join(', ')},
 "criteria": {${CRITERIA.map(([id]) => `"${id}": 1-5`).join(', ')}},
 "strengths": [up to 5 short strings],
 "gaps": [up to 5 short strings: what is missing or weak],
 "questions": [up to 5 questions whose answers would most raise your decision],
 "claims": [up to 6 {"claim": string, "verifiable": boolean} for the claims that most influenced you]}

APPLICANT MATERIALS:
${materials}`;

export const pairPrompt = (
  role: RoleSpec,
  first: string,
  second: string
): string =>
  `${SCREENER}

${brief(role)}

Below are two versions of one applicant's materials, A and B. Which version makes the stronger, more believable case for an interview, for a reader with one minute? Prefer checkable evidence over wording, and shorter over longer when the evidence is equal.

Reply with only a JSON object: {"winner": "A" | "B" | "tie", "reason": one sentence}

VERSION A:
${first}

VERSION B:
${second}`;
