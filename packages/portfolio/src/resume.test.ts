import { expect, test } from 'bun:test';
import { PDFDocument } from 'pdf-lib';

import { JOBS, PERSON } from './content';
import { renderResumePdf, resumeHtml } from './resume';

test('résumé names every employer and the contact address', () => {
  const html = resumeHtml();
  expect(html).toContain(PERSON.email);
  for (const job of JOBS) expect(html).toContain(job.employer);
});

test('résumé renders to exactly one page', async () => {
  const doc = await PDFDocument.load(await renderResumePdf());
  expect(doc.getPageCount()).toBe(1);
}, 60_000);
