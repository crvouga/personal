/**
 * What a screener actually sees, as plain text: the homepage and the résumé.
 * Both render `src/content.ts`, so the text is built from it directly and the
 * panel needs no build or browser.
 */
import {
  EDUCATION,
  JOBS,
  PERSON,
  PROJECTS,
  SKILLS,
  plainTextWithUrls,
} from '../src/content';

export type Materials = {
  /** The page as a screener reads it, links written as `text (url)`. */
  readonly text: string;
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
  return `- ${project.name} (${links.join(', ') || 'no public link'}): ${plainTextWithUrls(project.description)}${evidence}`;
};

/** A project counts as linked when it has a live site or public code. */
const projectClaim = (project: ShownProject): string => {
  const url = project.live ?? project.code;
  return url === undefined
    ? project.description
    : `[${project.name}](${url}) ${project.description} ${project.evidence?.text ?? ''}`;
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
  lines.push('', '## Skills', SKILLS, '', '## Education', EDUCATION);
  return { text: lines.join('\n'), claims };
};
