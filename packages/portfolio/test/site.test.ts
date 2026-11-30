/** Checks the built site in `dist/` (run after `astro build`). */
import { expect, test } from 'bun:test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';

import { JOBS, PERSON, PROJECTS, RESUME_PATH } from '../src/content';

const DIST = join(import.meta.dir, '..', 'dist');
const read = (path: string): string => readFileSync(join(DIST, path), 'utf8');
const home = read('index.html');

test('the homepage says who, what and how to reach him', () => {
  expect(home).toContain(PERSON.name);
  expect(home).toContain(`href="mailto:${PERSON.email}"`);
  expect(home).toContain(`href="${RESUME_PATH}"`);
  for (const job of JOBS) expect(home).toContain(job.employer);
  for (const project of PROJECTS) expect(home).toContain(project.name);
});

test('a page load makes no third-party request', () => {
  for (const page of ['index.html', '404.html']) {
    const html = read(page);
    const loads = [
      ...html.matchAll(/<(?:script|img|iframe)\b[^>]*\ssrc="([^"]+)"/g),
      // Every <link> but the canonical URL is fetched by the browser.
      ...html.matchAll(/<link\b(?![^>]*rel="canonical")[^>]*\shref="([^"]+)"/g),
    ].map((match) => match[1] ?? '');
    for (const url of loads)
      expect({ page, url, local: url.startsWith('/') }).toEqual({
        page,
        url,
        local: true,
      });
  }
});

test('the homepage stays small', () => {
  expect(statSync(join(DIST, 'index.html')).size).toBeLessThan(20_000);
});

test('every same-site link resolves', () => {
  for (const [, href = ''] of home.matchAll(/href="(\/[^"#]*)"/g)) {
    const file = href.endsWith('/') ? join(href, 'index.html') : href;
    expect({ href, exists: existsSync(join(DIST, file)) }).toEqual({
      href,
      exists: true,
    });
  }
});

test('the résumé is a one-page PDF', async () => {
  const pdf = await PDFDocument.load(readFileSync(join(DIST, RESUME_PATH)));
  expect(pdf.getPageCount()).toBe(1);
});
