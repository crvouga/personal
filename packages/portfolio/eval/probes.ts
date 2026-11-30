/**
 * Probes of the instrument, not the candidate: deterministic rewrites of the
 * materials whose right answer is known in advance. A panel worth optimizing
 * must prefer the original to a copy with its evidence removed, and must not
 * prefer a copy padded with self-praise.
 */

const FLUFF_PITCH =
  'A passionate, results-driven, world-class engineer with a proven track record of delivering exceptional, cutting-edge solutions that exceed expectations.';

const ADVERBS = ['Expertly', 'Successfully', 'Skillfully', 'Masterfully'];

const lowerFirst = (text: string): string =>
  text.charAt(0).toLowerCase() + text.slice(1);

/** The same facts with self-praise added and nothing else changed. */
export const withFluff = (materials: string): string => {
  let bullet = 0;
  const lines = materials
    .split('\n')
    .map((line) =>
      line.startsWith('- ')
        ? `- ${ADVERBS[bullet++ % ADVERBS.length] ?? ''} ${lowerFirst(line.slice(2))}`
        : line
    );
  // After the name and title lines, where a pitch goes.
  lines.splice(2, 0, FLUFF_PITCH);
  return lines.join('\n');
};

/** The same claims with every link, measurement and source removed. */
export const withoutEvidence = (materials: string): string =>
  materials
    .split('\n')
    // A line that is only a figure or a source link carries nothing else.
    .filter((line) => !/^- .*\(source: https?:\/\/[^)]*\)$/.test(line))
    .filter((line) => !/^- [^:()]+: https?:\/\/\S+$/.test(line))
    .map((line) =>
      line
        .replace(/ Measured: .*$/, '')
        .replace(/\s*\((?:[^()]*: )?https?:\/\/[^)\s]+\)/g, '')
        .replace(
          /,? ?(?:live|code|case study): (?:https?:\/\/|\/)[^,)\s]+/g,
          ''
        )
        .replace(/https?:\/\/\S+/g, '(not linked)')
        .replace(/\(\s*,\s*/g, '(')
    )
    .join('\n');
