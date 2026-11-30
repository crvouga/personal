/**
 * Evidence metrics computed by code, not by a model: they cannot be talked
 * into a better score. Raising them means adding checkable facts or cutting
 * words, never rewording.
 */
import type { Materials } from './materials';

/** Typical adult silent-reading speed for non-fiction. */
const WORDS_PER_MINUTE = 238;

const LINK = /\[[^\]]+\]\(https?:\/\/[^)]+\)/;

/**
 * A measured outcome: a number that is not just a year, date range or
 * quarter label ("cut failed payments 40%", "6,834 tests", "3× faster").
 */
const MEASURE =
  /(?<![\w-])(?!(?:19|20)\d\d\b)\d[\d,.]*\s*(%|×|x\b|ms\b|s\b|k\b|m\b|\+|\s+(?:users|members|students|tests|requests|hours|days|weeks|engineers|people|teams|universities|courses|services|customers|clients|pull requests|PRs|emulators|operations|specs|behavior specs|executable behavior specs|scenarios|stars|GitHub stars|downloads|npm downloads|packages))/i;

/**
 * Self-praise a careful screener discounts. The list is short on purpose:
 * it flags words that assert quality instead of showing it.
 */
const UNSUPPORTED =
  /\b(world[- ]class|best[- ]in[- ]class|rock ?star|ninja|guru|10x|passionate|expert in|highly skilled|exceptional|cutting[- ]edge|visionary|seasoned)\b/gi;

export type Evidence = {
  readonly words: number;
  readonly readingMinutes: number;
  readonly claims: number;
  /** Share of claims that link to something a reader can open. */
  readonly linkedShare: number;
  /** Share of claims that state a measured outcome. */
  readonly measuredShare: number;
  readonly unsupportedPhrases: readonly string[];
};

const words = (text: string): number =>
  text.split(/\s+/).filter((w) => /\w/.test(w)).length;

export const evidenceOf = (materials: Materials): Evidence => {
  const { claims } = materials;
  const text = materials.page ?? materials.text;
  const share = (pattern: RegExp): number =>
    claims.length === 0
      ? 0
      : claims.filter((claim) => pattern.test(claim)).length / claims.length;
  const count = words(text);
  return {
    words: count,
    readingMinutes: count / WORDS_PER_MINUTE,
    claims: claims.length,
    linkedShare: share(LINK),
    measuredShare: share(MEASURE),
    unsupportedPhrases: [...text.matchAll(UNSUPPORTED)].map((m) => m[0]),
  };
};
