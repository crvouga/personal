/**
 * Measured evidence per project: numbers counted by a script or a public API,
 * each with the date it was taken and a source a stranger can open. Numbers
 * from the committed snapshots are read from them, never retyped.
 *
 * The workspace's pull-request counts (verification.json) are left off on
 * purpose: next to a full-time job, side-project volume reads as a liability.
 */
import platformFacts from './platform-facts.json';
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

export const EVIDENCE: Readonly<Record<string, readonly Measurement[]>> = {
  mockingbird: [
    {
      // https://mockingbird.chrisvouga.dev/catalog.json totals, read 2026-11-30.
      text: `129 vendor API emulators covering 1,793 of 2,087 operations, and ${count(verification.mockingbird.testCallSites)} test cases in the source`,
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

const platform = platformFacts;
const PLATFORM_AS_OF = platform.aiCoAuthorTrailers.asOfDate.slice(0, 10);
const REPO = 'https://github.com/crvouga/personal';

/** The figures a case study's Outcome section introduces, by project id. */
export const CASE_STUDY_FIGURES: Readonly<
  Record<string, readonly Measurement[]>
> = {
  'workspace-platform': [
    {
      text: `${count(platform.openTofuRoots.length)} OpenTofu roots declare every hosted resource; ${count(platform.preventDestroyGuards)} live resources are guarded against deletion`,
      source: `${REPO}/tree/main/packages/infra/tofu`,
      asOf: PLATFORM_AS_OF,
    },
    {
      text: `${count(platform.healthChecks)} health-check groups compare the live platform with the repository every day`,
      source: `${REPO}/tree/main/packages/infra/lib/health`,
      asOf: PLATFORM_AS_OF,
    },
    {
      text: `${count(platform.checkGateJobInstances)} CI jobs behind ${count(platform.requiredChecks.length)} required check gate every merge, with ${count(platform.workspaceTestCallSites)} test cases`,
      source: `${REPO}/blob/main/.github/workflows/ci.yml`,
      asOf: PLATFORM_AS_OF,
    },
  ],
};
