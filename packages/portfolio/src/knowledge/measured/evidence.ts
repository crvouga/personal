/**
 * Measured evidence per project: numbers counted by a script or a public API,
 * each with the date it was taken and a source a stranger can open. Numbers
 * from the committed snapshots are read from them, never retyped.
 */
import verification from './verification.json';

export type Measurement = {
  /** One plain line; the number is what makes it evidence. */
  readonly text: string;
  /** Where a reader can check it. */
  readonly source: string;
  /** ISO date the number was measured. */
  readonly asOf: string;
};

const count = (n: number): string => n.toLocaleString('en-US');

const WORKSPACE = verification.workspace;
const SNAPSHOT_DATE = verification.window.to;

export const EVIDENCE: Readonly<Record<string, readonly Measurement[]>> = {
  'workspace-platform': [
    {
      text: `${count(WORKSPACE.mergedPrs)} pull requests merged since ${verification.window.from}; CI stopped ${count(WORKSPACE.prsFailedCiBeforeMerge)} of them until they were fixed, and ${count(WORKSPACE.aiCoAuthoredPrs)} were co-written with AI coding agents under the same gates`,
      source: 'https://github.com/crvouga/personal/pulls?q=is%3Apr+is%3Amerged',
      asOf: SNAPSHOT_DATE,
    },
  ],
  mockingbird: [
    {
      // https://mockingbird.chrisvouga.dev/catalog.json totals, read 2026-11-30.
      text: `129 vendor API emulators covering 1,793 of 2,087 operations, with ${count(verification.mockingbird.testCallSites)} tests`,
      source: 'https://mockingbird.chrisvouga.dev/services',
      asOf: '2026-11-30',
    },
  ],
  gamezilla: [
    {
      // `find . -name '*.feature'` and their Scenario lines at commit 04b586c.
      text: '406 executable behavior specs with 2,880 scenarios define the product',
      source: 'https://github.com/crvouga/gamezilla/tree/main/specs',
      asOf: '2026-11-30',
    },
  ],
  'headless-combobox': [
    {
      // GitHub stargazers and npm's last-month downloads API, 2026-11-30.
      text: '46 GitHub stars; 265 npm downloads in the last month',
      source: 'https://www.npmjs.com/package/headless-combobox',
      asOf: '2026-11-30',
    },
  ],
};
