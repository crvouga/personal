import { currentPlatform } from '@crvouga/homelab/src/platform';
import type { GlobalOpts } from '../lib/cli-opts';
import { doctorChecks, doctorSummary, type DoctorCheck } from '../lib/doctor';
import {
  muted,
  ok,
  printJson,
  resolveOutputMode,
  section,
  warn as warnColor,
} from '../lib/output-and-theme';

function mark(severity: DoctorCheck['severity']): string {
  if (severity === 'pass') return ok('✓');
  if (severity === 'warn') return warnColor('!');
  return '\x1b[31m✗\x1b[0m';
}

function printChecks(checks: readonly DoctorCheck[]): void {
  for (const c of checks) {
    console.log(`  ${mark(c.severity)} ${c.label}`);
    console.log(`      ${muted(c.detail)}`);
    if (c.fix !== undefined && c.severity !== 'pass') {
      console.log(`      ${muted(`fix: ${c.fix}`)}`);
    }
  }
}

export async function cmdDoctor(opts: GlobalOpts): Promise<void> {
  const platform = currentPlatform();
  const mode = resolveOutputMode(opts.json);
  const checks = doctorChecks(platform);
  const summary = doctorSummary(checks);
  if (mode === 'json') {
    printJson({ ok: summary.fail === 0, checks, summary });
    if (summary.fail > 0) process.exit(1);
    return;
  }
  section(
    'Doctor',
    `${summary.pass} pass · ${summary.warn} warn · ${summary.fail} fail`
  );
  printChecks(checks);
  if (summary.fail > 0) process.exit(1);
}
