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
import { ARCHIVE_PROJECT_FACTS } from './knowledge/projects-archive';
import { EVIDENCE, GAMEZILLA_SPECS } from './knowledge/measured/evidence';
import platformFacts from './knowledge/measured/platform-facts.json';
import verification from './knowledge/measured/verification.json';
import { PROJECT_MEDIA } from './knowledge/media';
import {
  AGENTIC_CANDOR,
  AGENTIC_PRINCIPLES,
  AGENTIC_WORKFLOW_TITLE,
} from './knowledge/method';
import { TOPIC_NAMES, type Topic } from './knowledge/topic';
import type { Job as JobFact, ProjectFact } from './knowledge/types';
import DEFAULT_ROLE from './market/roles/tech-company-senior-developer';

/** Achievements left off the page (still in the knowledge base). */
const HIDDEN_ACHIEVEMENTS: ReadonlySet<string> = new Set([
  'sun-devils-features',
  'earned-admissions-backend',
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

/**
 * Projects on the page, in order: shipped products from paid work first,
 * then the two strongest side projects. The workspace platform's case study
 * is linked from the AI section instead; every other project is on /projects/.
 */
const SHOWN_PROJECTS = [
  'triangulator',
  'study-hall',
  'mockingbird',
  'gamezilla',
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
  /** The method: how the work gets shipped and verified. */
  pitch: DEFAULT_ROLE.voice.statement,
  /** The specific line: domains and the lead role. */
  scope: DEFAULT_ROLE.voice.statementSecondary,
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
  /** "Work" for a product built in a paid role, else "Side project". */
  readonly kind: string;
  readonly description: string;
  readonly live?: string;
  readonly code?: string;
  /** Same-site path of its case study, when it has the page's one. */
  readonly caseStudy?: string;
  /** The project's first measurement, with where to check it. */
  readonly evidence?: { readonly text: string; readonly source: string };
  readonly image?: Image;
};

export type Image = {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  /** A crop class (`focus-<name>` in the page CSS) that zooms to the readable part. */
  readonly focus: string;
};

type ShownImage = {
  /** One of the project's screenshots in the knowledge base's media. */
  readonly src: string;
  /** When the chosen screenshot is not the one the media's alt text describes. */
  readonly alt?: string;
  /** Intrinsic size, for layout stability. */
  readonly size: readonly [number, number];
  /** The crop that makes it legible at card size. */
  readonly focus: string;
};

/** Each shown project's thumbnail: the product's own interface where one exists. */
const IMAGES: Readonly<Record<string, ShownImage>> = {
  triangulator: {
    src: '/triangulator.optimized.webp',
    size: [1400, 875],
    focus: 'app',
  },
  'study-hall': {
    src: '/studyhall.optimized.webp',
    alt: 'Study Hall course page: Code and Programming for Beginners, with its modules and enrollment details',
    size: [1400, 875],
    focus: 'app',
  },
  mockingbird: {
    src: '/mockingbird-screenshot.optimized.webp',
    size: [1400, 788],
    focus: 'hero',
  },
  gamezilla: {
    src: '/gamezilla.optimized.webp',
    size: [1400, 788],
    focus: 'phones',
  },
};

const imageFor = (id: string): Image | undefined => {
  const media = PROJECT_MEDIA[id];
  const shown = IMAGES[id];
  if (media === undefined || shown === undefined) return undefined;
  if (![...media.imageSrc, ...media.galleryImageSrc].includes(shown.src))
    throw new Error(
      `${shown.src} is not in the knowledge base's media for ${id}`
    );
  return {
    src: shown.src,
    alt: shown.alt ?? media.imageAlt,
    width: shown.size[0],
    height: shown.size[1],
    focus: shown.focus,
  };
};

export const PROJECTS: readonly Project[] = SHOWN_PROJECTS.map((id) => {
  const fact = PROJECT_FACTS.find((p) => p.id === id);
  if (fact === undefined) throw new Error(`No project fact "${id}"`);
  const evidence = EVIDENCE[id]?.[0];
  const image = imageFor(id);
  return {
    name: fact.title,
    kind: fact.setting === 'work' ? 'Work' : 'Side project',
    description: fact.description,
    ...(fact.deployment.t === 'public' ? { live: fact.deployment.url } : {}),
    ...(fact.code.t === 'public' && !HIDDEN_CODE.has(id)
      ? { code: fact.code.url }
      : {}),
    ...(CASE_STUDY.projectId === id ? { caseStudy: CASE_STUDY_PATH } : {}),
    ...(evidence === undefined
      ? {}
      : { evidence: { text: evidence.text, source: evidence.source } }),
    ...(image === undefined ? {} : { image }),
  };
});

export type AgentPoint = {
  readonly title: string;
  readonly text: string;
  readonly link: { readonly label: string; readonly href: string };
};

const principle = (title: string): (typeof AGENTIC_PRINCIPLES)[number] => {
  const found = AGENTIC_PRINCIPLES.find((p) => p.title === title);
  if (found === undefined) throw new Error(`No principle "${title}"`);
  return found;
};

const first = <T>(items: readonly T[]): T => {
  const item = items[0];
  if (item === undefined) throw new Error('empty list');
  return item;
};

const n = (value: number): string => value.toLocaleString('en-US');
const firstSentence = (text: string): string =>
  text.split(/(?<=\.) /)[0] ?? text;
const WORKSPACE = verification.workspace;
const SPEC = principle('Start from the spec.');
const GATE = principle('Let the pipeline decide.');
const CANDOR_PR = AGENTIC_CANDOR.steps[0]?.link;
const TRAILERS = platformFacts.aiCoAuthorTrailers.byTool;

/** How the work is done with AI coding agents: three claims, each with a source. */
export const AGENTS = {
  title: 'How I work with AI coding agents',
  lede: AGENTIC_WORKFLOW_TITLE,
  points: [
    { title: SPEC.title, text: SPEC.body, link: first(SPEC.receipts) },
    {
      title: GATE.title,
      text: `${firstSentence(GATE.body)} Since ${verification.window.from}: ${n(WORKSPACE.mergedPrs)} pull requests merged, ${n(WORKSPACE.aiCoAuthoredPrs)} co-written with agents; CI stopped ${n(WORKSPACE.prsFailedCiBeforeMerge)} until fixed.`,
      link: {
        label: 'Merged pull requests',
        href: 'https://github.com/crvouga/personal/pulls?q=is%3Apr+is%3Amerged',
      },
    },
    {
      title: `${AGENTIC_CANDOR.title}.`,
      text: `${AGENTIC_CANDOR.gist} The next check caught it, and it now runs on every change.`,
      link: CANDOR_PR ?? first(GATE.receipts),
    },
  ] satisfies readonly AgentPoint[],
  caseStudy: {
    label: CASE_STUDY.title,
    href: `/case-studies/${CASE_STUDY.slug}/`,
  },
  tooling: `Daily tools: ${TRAILERS.map((t) => `${t.tool} (${n(t.trailers)} co-authored commits)`).join(', ')}.`,
} as const;

export const EDUCATION = DEGREES.map(
  (d) => `${d.degree}, ${d.institution}, ${String(d.yearEnd)}`
).join('; ');

/** What paid work proves first (applicant-tracking systems match on it), then side work. */
export const SKILLS = [
  ...[
    ...new Set([
      ...ranked(JOB_FACTS.map(jobTopics)).filter((t) => t !== 'bun'),
      ...SIDE_SKILLS,
    ]),
  ].map((t) => TOPIC_NAMES[t]),
  // The AI coding tools the commit history names as co-authors.
  ...platformFacts.aiCoAuthorTrailers.byTool.map((t) => t.tool),
].join(', ');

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

export const ALL_PROJECTS_PATH = '/projects/';

export type ListedProject = {
  readonly name: string;
  readonly kind: string;
  readonly description: string;
  readonly links: readonly { readonly label: string; readonly href: string }[];
};

const listed = (fact: ProjectFact, archived: boolean): ListedProject => ({
  name: fact.title,
  kind: [fact.setting === 'work' ? 'Work' : 'Side', archived ? 'archive' : '']
    .filter(Boolean)
    .join(' · '),
  description: fact.description,
  links: [
    ...(CASE_STUDY.projectId === fact.id
      ? [{ label: 'Case study', href: CASE_STUDY_PATH }]
      : []),
    ...(fact.deployment.t === 'public'
      ? [{ label: 'Live', href: fact.deployment.url }]
      : []),
    ...(fact.code.t === 'public'
      ? [{ label: 'Code', href: fact.code.url }]
      : []),
  ],
});

/** Every project in the knowledge base, for the unlisted `/projects/` page. */
export const ALL_PROJECTS: readonly ListedProject[] = [
  ...PROJECT_FACTS.map((fact) => listed(fact, false)),
  ...ARCHIVE_PROJECT_FACTS.map((fact) => listed(fact, true)),
];

export type Proof = {
  readonly value: string;
  readonly label: string;
  readonly href: string;
};

/** The first-screen proof strip: three measured numbers, each with a source. */
export const PROOF: readonly Proof[] = [
  {
    value: n(WORKSPACE.mergedPrs),
    label: `pull requests merged behind CI gates since ${verification.window.from.slice(0, 7)}`,
    href: 'https://github.com/crvouga/personal/pulls?q=is%3Apr+is%3Amerged',
  },
  {
    value: n(verification.mockingbirdCatalog.services),
    label: 'vendor API emulators in Mockingbird',
    href: 'https://mockingbird.chrisvouga.dev/services',
  },
  {
    value: n(GAMEZILLA_SPECS.scenarios),
    label: 'executable behavior scenarios specify gamezilla',
    href: GAMEZILLA_SPECS.source,
  },
];
