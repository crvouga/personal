/**
 * What the site and the résumé show: a short selection from the knowledge
 * base (`src/knowledge/`). Facts live there; this file only picks which ones
 * a visitor sees, so the page stays short without deleting anything.
 */
import { WORKSPACE_CASE_STUDY } from './knowledge/case-studies/workspace-platform';
import type { CaseStudy } from './knowledge/case-studies/types';
import { EDUCATION as DEGREES } from './knowledge/education';
import { IDENTITY, LOGISTICS, WORK_PREFERENCE } from './knowledge/identity';
import { yearsOfExperience } from './knowledge/index';
import { JOBS as JOB_FACTS } from './knowledge/jobs';
import { PROJECT_FACTS } from './knowledge/projects';
import { EVIDENCE } from './knowledge/measured/evidence';
import { TOPIC_NAMES, type Topic } from './knowledge/topic';
import type { Job as JobFact } from './knowledge/types';
import DEFAULT_ROLE from './market/roles/tech-company-senior-developer';

/** Achievements left off the page (still in the knowledge base). */
const HIDDEN_ACHIEVEMENTS: ReadonlySet<string> = new Set([
  'sun-devils-features',
  'freelance-client-relationship',
]);

/**
 * Links shown as plain text. The Triangulator demo video is titled "e2e
 * tests complete low quality" on YouTube; link it again once it is retitled.
 */
const UNLINKED: ReadonlySet<string> = new Set([
  'https://www.youtube.com/watch?v=yQCrMBHQrDM',
]);

/** Projects whose code link stays off until their default branch is green. */
const HIDDEN_CODE: ReadonlySet<string> = new Set(['gamezilla']);

/** Projects on the page, in order; the first carries the case study. */
const SHOWN_PROJECTS = [
  'workspace-platform',
  'mockingbird',
  'gamezilla',
  'headless-combobox',
] as const;

/** The one long-form write-up the page links. */
export const CASE_STUDY: CaseStudy = WORKSPACE_CASE_STUDY;
export const CASE_STUDY_PATH = `/case-studies/${CASE_STUDY.slug}/`;

/** Side-project skills appended after the ones paid work proves. */
const SIDE_SKILLS: readonly Topic[] = ['docker', 'opentofu', 'github-actions'];

const MAX_STACK = 6;

export const PERSON = {
  name: IDENTITY.name,
  title: IDENTITY.title,
  years: yearsOfExperience(),
  /** The specific line: domains and the lead role, not a generic promise. */
  pitch: DEFAULT_ROLE.voice.statementSecondary,
  location: [
    `${IDENTITY.location.city}, ${IDENTITY.location.region}`,
    WORK_PREFERENCE,
    LOGISTICS.authorization,
  ]
    .filter(Boolean)
    .join(' · '),
  email: IDENTITY.email,
  site: IDENTITY.siteUrl,
  github: IDENTITY.profiles.github,
  linkedin: IDENTITY.profiles.linkedin,
} as const;

export type Job = {
  readonly employer: string;
  readonly url?: string;
  readonly title: string;
  readonly dates: string;
  /** The technologies this role's work used, most used first. */
  readonly stack: string;
  /** Markdown-lite: `[text](url)` links and `**bold**`. */
  readonly bullets: readonly string[];
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const when = (date: JobFact['start']): string =>
  date.month === undefined
    ? String(date.year)
    : `${MONTHS[date.month - 1] ?? ''} ${String(date.year)}`;

/** Topics ranked by how many facts use them; ties keep first-seen order. */
const ranked = (lists: readonly (readonly Topic[])[]): Topic[] => {
  const counts = new Map<Topic, number>();
  for (const topic of lists.flat())
    counts.set(topic, (counts.get(topic) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([topic]) => topic);
};

const jobTopics = (job: JobFact): Topic[] =>
  ranked([job.topics ?? [], ...job.achievements.map((a) => a.topics ?? [])]);

const unlink = (text: string): string =>
  text.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (match, label: string, url: string) => (UNLINKED.has(url) ? label : match)
  );

export const JOBS: readonly Job[] = JOB_FACTS.map((job) => ({
  employer: job.employer,
  ...(job.employerUrl === undefined ? {} : { url: job.employerUrl }),
  title: job.title,
  dates: `${when(job.start)} – ${job.end === 'Present' ? 'Present' : when(job.end)}`,
  stack: jobTopics(job)
    .slice(0, MAX_STACK)
    .map((t) => TOPIC_NAMES[t])
    .join(', '),
  bullets: [
    ...job.achievements
      .filter((a) => !HIDDEN_ACHIEVEMENTS.has(a.id))
      .map((a) => unlink(a.text)),
    ...(job.awards ?? []),
  ],
}));

export type Project = {
  readonly name: string;
  readonly description: string;
  readonly live?: string;
  readonly code?: string;
  /** Same-site path of its case study, when it has the page's one. */
  readonly caseStudy?: string;
  /** The project's first measurement, with where to check it. */
  readonly evidence?: { readonly text: string; readonly source: string };
};

export const PROJECTS: readonly Project[] = SHOWN_PROJECTS.map((id) => {
  const fact = PROJECT_FACTS.find((p) => p.id === id);
  if (fact === undefined) throw new Error(`No project fact "${id}"`);
  const evidence = EVIDENCE[id]?.[0];
  return {
    name: fact.title,
    description: fact.description,
    ...(fact.deployment.t === 'public' ? { live: fact.deployment.url } : {}),
    ...(fact.code.t === 'public' && !HIDDEN_CODE.has(id)
      ? { code: fact.code.url }
      : {}),
    ...(CASE_STUDY.projectId === id ? { caseStudy: CASE_STUDY_PATH } : {}),
    ...(evidence === undefined
      ? {}
      : { evidence: { text: evidence.text, source: evidence.source } }),
  };
});

export const EDUCATION = DEGREES.map(
  (d) => `${d.degree}, ${d.institution}, ${String(d.yearEnd)}`
).join('; ');

/** What paid work proves first (applicant-tracking systems match on it), then side work. */
export const SKILLS = [
  ...new Set([
    ...ranked(JOB_FACTS.map(jobTopics)).filter((t) => t !== 'bun'),
    ...SIDE_SKILLS,
  ]),
]
  .map((t) => TOPIC_NAMES[t])
  .join(', ');

export const RESUME_PATH = '/chris-vouga-resume.pdf';

const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
const BOLD = /\*\*([^*]+)\*\*/g;

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Escapes `text` and turns its `[text](url)` links into anchors. */
export const inlineHtml = (text: string): string =>
  escapeHtml(text.replace(BOLD, '$1')).replace(LINK, '<a href="$2">$1</a>');

/** `text` without its link or bold syntax, for plain-text surfaces. */
export const plainText = (text: string): string =>
  text.replace(BOLD, '$1').replace(LINK, '$1');

/** `text` with links written as `label (url)`, for screeners reading text. */
export const plainTextWithUrls = (text: string): string =>
  text.replace(BOLD, '$1').replace(LINK, '$1 ($2)');
