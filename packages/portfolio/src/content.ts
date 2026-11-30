/**
 * What the site and the résumé show: a short selection from the knowledge
 * base (`src/knowledge/`). Facts live there; this file only picks which ones
 * a visitor sees, so the page stays short without deleting anything.
 */
import { EDUCATION as DEGREES } from './knowledge/education';
import { IDENTITY, LOGISTICS, WORK_PREFERENCE } from './knowledge/identity';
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

/** Projects on the page, in order. */
const SHOWN_PROJECTS = [
  'gamezilla',
  'mockingbird',
  'headless-combobox',
  'workspace-platform',
] as const;

/** The résumé's skills line, strongest first. */
const SKILL_TOPICS: readonly Topic[] = [
  'typescript',
  'react',
  'react-native',
  'nodejs',
  'python',
  'go',
  'postgres',
  'aws',
  'docker',
  'opentofu',
  'github-actions',
];

export const PERSON = {
  name: IDENTITY.name,
  title: IDENTITY.title,
  pitch: DEFAULT_ROLE.voice.statement,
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

export const JOBS: readonly Job[] = JOB_FACTS.map((job) => ({
  employer: job.employer,
  ...(job.employerUrl === undefined ? {} : { url: job.employerUrl }),
  title: job.title,
  dates: `${when(job.start)} – ${job.end === 'Present' ? 'Present' : when(job.end)}`,
  bullets: [
    ...job.achievements
      .filter((a) => !HIDDEN_ACHIEVEMENTS.has(a.id))
      .map((a) => a.text),
    ...(job.awards ?? []),
  ],
}));

export type Project = {
  readonly name: string;
  readonly description: string;
  readonly live?: string;
  readonly code?: string;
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
    ...(fact.code.t === 'public' ? { code: fact.code.url } : {}),
    ...(evidence === undefined
      ? {}
      : { evidence: { text: evidence.text, source: evidence.source } }),
  };
});

export const EDUCATION = DEGREES.map(
  (d) => `${d.degree}, ${d.institution}, ${String(d.yearEnd)}`
).join('; ');

export const SKILLS = SKILL_TOPICS.map((t) => TOPIC_NAMES[t]).join(', ');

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
