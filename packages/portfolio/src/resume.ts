/**
 * The one-page résumé PDF, rendered with Chromium from `content.ts` at build
 * time, so it always matches the site. The build fails if it spills onto a
 * second page.
 */
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';

import {
  EDUCATION,
  JOBS,
  PERSON,
  PROJECTS,
  SKILLS,
  inlineHtml,
} from './content';

const host = (url: string): string =>
  url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

export const resumeHtml = (): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${PERSON.name} — Résumé</title>
<style>
  @page { size: Letter; margin: 0.45in 0.55in; }
  body { margin: 0; font: 10pt/1.35 'Helvetica Neue', Arial, sans-serif; color: #111; }
  h1 { font-size: 20pt; margin: 0; }
  h2 { font-size: 10pt; text-transform: uppercase; letter-spacing: .08em; border-bottom: 1px solid #999; margin: 9pt 0 4pt; padding-bottom: 2pt; }
  h3 { font-size: 10.5pt; margin: 0; }
  p, ul { margin: 0; }
  ul { padding-left: 14pt; margin-top: 2pt; }
  a { color: inherit; text-decoration: none; }
  .row { display: flex; justify-content: space-between; gap: 12pt; }
  .entry + .entry { margin-top: 6pt; }
  .muted { color: #444; }
</style></head><body>
<h1>${PERSON.name}</h1>
<p>${PERSON.title} · ${String(PERSON.years)} years · ${PERSON.location}</p>
<p class="muted">${PERSON.email} · ${host(PERSON.site)} · ${host(PERSON.github)} · ${host(PERSON.linkedin)}</p>
<p style="margin-top:6pt">${inlineHtml(PERSON.pitch)} ${inlineHtml(PERSON.scope)}</p>
<h2>Experience</h2>
${JOBS.map(
  (job) => `<div class="entry">
  <div class="row"><h3>${job.employer} — ${job.title}</h3><span class="muted">${job.dates}</span></div>
  ${job.stack ? `<p class="muted">${job.stack}</p>` : ''}
  <ul>${job.bullets.map((b) => `<li>${inlineHtml(b)}</li>`).join('')}</ul>
</div>`
).join('')}
<h2>Projects</h2>
${PROJECTS.map(
  (p) =>
    `<div class="entry"><div class="row"><h3>${p.name}</h3><span class="muted">${host(p.live ?? p.code ?? '')}</span></div><p>${inlineHtml(p.description)}${p.evidence ? ` ${inlineHtml(p.evidence.text)}.` : ''}</p></div>`
).join('')}
<h2>Skills</h2>
<p>${SKILLS}</p>
<h2>Education</h2>
<p>${EDUCATION}</p>
</body></html>`;

export const renderResumePdf = async (): Promise<Uint8Array> => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(resumeHtml(), { waitUntil: 'load' });
    const pdf = await page.pdf({ format: 'Letter', preferCSSPageSize: true });
    const doc = await PDFDocument.load(pdf);
    if (doc.getPageCount() !== 1) {
      throw new Error(
        `Résumé is ${String(doc.getPageCount())} pages; shorten src/content.ts.`
      );
    }
    doc.setTitle(`${PERSON.name} — Résumé`);
    doc.setAuthor(PERSON.name);
    return await doc.save();
  } finally {
    await browser.close();
  }
};
