#!/usr/bin/env bun
/**
 * HTTP health-check every public URL the portfolio links to.
 *
 * Usage:
 *   bun run scripts/health-check-urls.ts [--timeout-ms 20000] [--retries 2] [--retry-delay-ms 5000]
 */
import { lookup } from 'node:dns/promises';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import * as CONTENT from '../src/content';

const { values } = parseArgs({
  options: {
    'timeout-ms': { type: 'string', default: '20000' },
    retries: { type: 'string', default: '2' },
    'retry-delay-ms': { type: 'string', default: '5000' },
  },
});
const timeoutMs = Number(values['timeout-ms']);
const retries = Number(values.retries);
const retryDelayMs = Number(values['retry-delay-ms']);

/** Hosts that answer CI runners with a bot-protection status. */
const BOT_PROTECTED: Record<string, readonly number[]> = {
  'linkedin.com': [405, 429, 999],
  'oneorigin.us': [403],
};

const allowed = (url: string, status: number): boolean =>
  BOT_PROTECTED[new URL(url).hostname.replace(/^www\./, '')]?.includes(
    status
  ) ?? false;

const urls = [
  ...new Set(JSON.stringify(CONTENT).match(/https:\/\/[^"\s)]+/g) ?? []),
].sort();

/** Hostnames declared in the OpenTofu inventory. */
const inventory = JSON.parse(
  await readFile(
    path.resolve(
      import.meta.dir,
      '../../infra/tofu/modules/inventory/inventory.tf.json'
    ),
    'utf8'
  )
).locals.inventory as { services?: readonly { hostname?: string }[] };
const declared = new Set(
  (inventory.services ?? []).flatMap((s) => (s.hostname ? [s.hostname] : []))
);

/**
 * A service added in the same PR as its portfolio entry has no DNS record
 * until the post-merge deploy, so skip exactly those (declared, no record).
 */
const pending = async (url: string): Promise<boolean> => {
  const host = new URL(url).hostname;
  if (!declared.has(host)) return false;
  return lookup(host).then(
    () => false,
    () => true
  );
};

const check = async (url: string): Promise<string | null> => {
  let error = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await Bun.sleep(retryDelayMs);
    try {
      let response = await fetch(url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok && !allowed(url, response.status))
        response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (response.ok || allowed(url, response.status)) return null;
      error = `HTTP ${String(response.status)}`;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }
  return error;
};

const results = await Promise.all(
  urls.map(async (url) => {
    if (await pending(url)) return { url, error: null, skipped: true };
    return { url, error: await check(url), skipped: false };
  })
);
for (const { url, error, skipped } of results)
  process.stdout.write(
    `${skipped ? '–' : error === null ? '✓' : '✗'} ${url}${error ? ` (${error})` : ''}\n`
  );

const failed = results.filter((r) => r.error !== null);
if (failed.length > 0) {
  console.error(
    `\n${String(failed.length)} of ${String(urls.length)} URLs failed.`
  );
  process.exit(1);
}
