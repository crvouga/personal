/**
 * What a screener actually sees, as plain text: the homepage and the résumé.
 * Both render `src/content.ts`, so the text is built from it directly and the
 * panel needs no build or browser. The linked case study is appended, as a
 * screener who clicks through would read it; reading time counts only the page.
 */
import { CASE_STUDY_SECTIONS } from '../src/knowledge/case-studies/types';
import { CASE_STUDY_FIGURES } from '../src/knowledge/measured/evidence';
import {
  AGENTS,
  CASE_STUDY,
  CASE_STUDY_PATH,
  EDUCATION,
  JOBS,
  PERSON,
  PROJECTS,
  SKILLS,
  plainTextWithUrls,
} from '../src/content';

export type Materials = {
  /** Everything the judges read: the page, then the linked case study. */
  readonly text: string;
  /** The homepage alone, which the reading-time metric measures. */
  readonly page?: string;
  /** The achievement and project lines, the units the evidence metrics count. */
  readonly claims: readonly string[];
};

type ShownProject = (typeof PROJECTS)[number];

const projectLine = (project: ShownProject): string => {
  const links = [
    project.live && `live: ${project.live}`,
    project.code && `code: ${project.code}`,
  ].filter(Boolean);
  const evidence =
    project.evidence === undefined
      ? ''
      : ` Measured: ${project.evidence.text} (source: ${project.evidence.source}).`;
  if (project.caseStudy) links.unshift(`case study: ${project.caseStudy}`);
  links.unshift(project.kind);
  return `- ${project.name} (${links.join(', ') || 'no public link'}): ${plainTextWithUrls(project.description)}${evidence}`;
};

/** A project counts as linked when it has a live site or public code. */
const projectClaim = (project: ShownProject): string => {
  const url = project.live ?? project.code;
  return url === undefined
    ? project.description
    : `[${project.name}](${url}) ${project.description} ${project.evidence?.text ?? ''}`;
};

const caseStudyText = (): string => {
  const figures = CASE_STUDY_FIGURES[CASE_STUDY.projectId] ?? [];
  return [
    `# Linked case study (${CASE_STUDY_PATH}): ${CASE_STUDY.title}`,
    CASE_STUDY.subline,
    ...CASE_STUDY_SECTIONS.flatMap(([key, heading]) => [
      `## ${heading}`,
      ...CASE_STUDY[key].map(plainTextWithUrls),
      ...(key === 'outcome'
        ? figures.map(
            (f) => `- ${f.text} (source: ${f.source}, as of ${f.asOf})`
          )
        : []),
    ]),
    '## Sources',
    ...CASE_STUDY.links.map((l) => `- ${l.label}: ${l.href}`),
  ].join('\n');
};

export const currentMaterials = (): Materials => {
  const lines: string[] = [
    `# ${PERSON.name}`,
    `${PERSON.title} · ${String(PERSON.years)} years`,
    PERSON.pitch,
    PERSON.location,
    `Email: ${PERSON.email} · GitHub: ${PERSON.github} · LinkedIn: ${PERSON.linkedin} · Résumé PDF linked`,
    '',
    '## Experience',
  ];
  const claims: string[] = [];
  for (const job of JOBS) {
    lines.push(`### ${job.employer} — ${job.title} (${job.dates})`);
    if (job.stack) lines.push(`Stack: ${job.stack}`);
    for (const bullet of job.bullets) {
      lines.push(`- ${plainTextWithUrls(bullet)}`);
      claims.push(bullet);
    }
  }
  lines.push('', '## Projects', ...PROJECTS.map(projectLine));
  claims.push(...PROJECTS.map(projectClaim));
  lines.push('', `## ${AGENTS.title}`, AGENTS.lede);
  for (const point of AGENTS.points) {
    lines.push(
      `- ${point.title} ${point.text} (${point.link.label}: ${point.link.href})`
    );
    claims.push(`${point.text} [${point.link.label}](${point.link.href})`);
  }
  lines.push(
    `Case study: ${AGENTS.caseStudy.label} (${AGENTS.caseStudy.href})`,
    AGENTS.tooling
  );
  lines.push('', '## Skills', SKILLS, '', '## Education', EDUCATION);
  const page = lines.join('\n');
  return { text: `${page}\n\n${caseStudyText()}`, page, claims };
};

/**
 * Materials from saved page text (another version, or the live site). Each
 * list item counts as a claim, with `text (https://…)` read back as a link.
 */
export const materialsFromText = (text: string): Materials => ({
  text,
  claims: text
    .split('\n')
    .filter((line) => line.startsWith('- '))
    .map((line) =>
      line.slice(2).replace(/(\S[^()]*?) \((https?:\/\/[^)\s]+)\)/g, '[$1]($2)')
    ),
});
