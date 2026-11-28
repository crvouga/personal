/**
 * Optional credentials shared through the personal Vault documents, and a
 * non-failing check that they are usable. The R2 probe only lists one key:
 * it never writes, so it leaves nothing behind in the shared bucket.
 */
export type SecretIntegration = {
  readonly key: string;
  readonly usedBy: readonly string[];
  readonly hint: string;
  readonly validate?: (value: string) => boolean;
};

const httpsUrl = (value: string): boolean => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

const S3_USERS = ['ci', 'services'] as const;

export const SECRET_INTEGRATIONS: readonly SecretIntegration[] = [
  {
    key: 'S3_ENDPOINT',
    usedBy: S3_USERS,
    hint: 'Cloudflare R2 S3 API endpoint (https://<ACCOUNT_ID>.r2.cloudflarestorage.com)',
    validate: httpsUrl,
  },
  {
    key: 'S3_REGION',
    usedBy: S3_USERS,
    hint: 'R2 SigV4 region (always "auto")',
  },
  {
    key: 'S3_ACCESS_KEY_ID',
    usedBy: S3_USERS,
    hint: 'R2 API token Access Key ID (Object Read & Write on the shared bucket)',
  },
  {
    key: 'S3_SECRET_ACCESS_KEY',
    usedBy: S3_USERS,
    hint: 'R2 API token Secret Access Key (shown once at creation)',
  },
  {
    key: 'S3_BUCKET',
    usedBy: S3_USERS,
    hint: 'Shared R2 bucket (dev→crvouga-development, prd→crvouga-production)',
  },
  {
    key: 'PORTFOLIO_GITHUB_TOKEN',
    usedBy: ['ci', 'portfolio'],
    hint: 'GitHub user token with read:user access for the contribution calendar',
  },
];

export function secretHint(key: string): string {
  return SECRET_INTEGRATIONS.find((entry) => entry.key === key)?.hint ?? '';
}

const S3_KEYS = [
  'S3_ENDPOINT',
  'S3_REGION',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
  'S3_BUCKET',
] as const;

type S3Access = Record<(typeof S3_KEYS)[number], string>;

export function unavailableSecrets(env: NodeJS.ProcessEnv): Set<string> {
  const unavailable = new Set<string>();
  for (const entry of SECRET_INTEGRATIONS) {
    const value = env[entry.key]?.trim() ?? '';
    if (!value || (entry.validate && !entry.validate(value)))
      unavailable.add(entry.key);
  }
  return unavailable;
}

/** Lists at most one key: proves the credentials and bucket without writing. */
export async function listOneKey(access: S3Access): Promise<string | null> {
  try {
    const client = new Bun.S3Client({
      endpoint: access.S3_ENDPOINT,
      region: access.S3_REGION,
      accessKeyId: access.S3_ACCESS_KEY_ID,
      secretAccessKey: access.S3_SECRET_ACCESS_KEY,
      bucket: access.S3_BUCKET,
    });
    await client.list({ maxKeys: 1 });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

export async function checkSecretIntegrations(
  env: NodeJS.ProcessEnv = process.env,
  probeS3: (access: S3Access) => Promise<string | null> = listOneKey,
  report: (message: string) => void = console.warn
): Promise<void> {
  const unavailable = unavailableSecrets(env);
  for (const entry of SECRET_INTEGRATIONS) {
    if (unavailable.has(entry.key)) {
      const reason = env[entry.key]?.trim() ? 'invalid format' : 'unset';
      report(`SKIP ${entry.key} (${entry.usedBy.join(', ')}): ${reason}`);
    }
  }
  const missingS3 = S3_KEYS.filter((key) => unavailable.has(key));
  if (missingS3.length) {
    report(`SKIP R2 integration: unavailable ${missingS3.join(', ')}`);
    return;
  }
  const access = Object.fromEntries(
    S3_KEYS.map((key) => [key, env[key]!.trim()])
  ) as S3Access;
  const error = await probeS3(access);
  if (error === null) report('PASS R2 integration');
  else if (
    /401|403|Signature|InvalidAccessKeyId|ExpiredToken|AccessDenied/.test(error)
  ) {
    report('SKIP R2 integration: credentials rejected');
  } else throw new Error(`R2 list probe failed: ${error}`);
}

if (import.meta.main) await checkSecretIntegrations();
