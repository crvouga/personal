/** Select existing inventory resources and images; this script never provisions anything. */
import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  deployableServices,
  infraGithubRepo,
  loadServicesConfig,
  type InfraConfig,
} from '../../packages/infra/lib/services';

type Request = {
  event: string;
  action: string;
  paths: readonly string[];
  serviceId?: string;
  imageTag?: string;
  sha: string;
  recoverVault?: boolean;
};

export type DeployRun = {
  id: number;
  event: string;
  status: string;
  conclusion: string | null;
  display_title: string;
  created_at: string;
};

const TAG = '[\\w][\\w.-]{0,127}';
const DISPATCH_TITLE = new RegExp(`^deploy-service ([\\w.-]+)@(${TAG})$`);
const MANUAL_TITLE = new RegExp(`^deploy ([\\w.-]+)@(${TAG})$`);
const WAITING = ['queued', 'pending', 'waiting', 'requested'];

/**
 * Image revisions requested by deploy-service dispatches that never ran.
 * GitHub keeps one pending run per concurrency group and cancels the older
 * pending run when another request arrives, so a burst of dispatches for
 * different services would otherwise drop all but the last. Each run's name
 * records its request (see run-name in deploy.yml); for every service the
 * newest request wins, and it is recovered only when it was a dispatch that
 * was cancelled or is still waiting. A newer manual deployment of the service,
 * or a dispatch that ran (successfully or not), is never overridden.
 */
export function lostRequests(
  runs: readonly DeployRun[],
  serviceIds: readonly string[],
  currentRunId: number
): Record<string, string> {
  const newest = new Map<
    string,
    { run: DeployRun; tag: string; dispatch: boolean }
  >();
  const ordered = [...runs].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  for (const run of ordered) {
    const dispatch =
      run.event === 'repository_dispatch'
        ? DISPATCH_TITLE.exec(run.display_title)
        : null;
    const manual =
      run.event === 'workflow_dispatch'
        ? MANUAL_TITLE.exec(run.display_title)
        : null;
    const match = dispatch ?? manual;
    if (!match) continue;
    const ids = match[1] === 'all' && manual ? serviceIds : [match[1]];
    for (const id of ids)
      if (serviceIds.includes(id) && !newest.has(id))
        newest.set(id, { run, tag: match[2], dispatch: !!dispatch });
  }
  const lost: Record<string, string> = {};
  for (const [id, { run, tag, dispatch }] of newest)
    if (
      dispatch &&
      run.id !== currentRunId &&
      (run.conclusion === 'cancelled' || WAITING.includes(run.status))
    )
      lost[id] = tag;
  return lost;
}

export function deploymentPlan(config: InfraConfig, request: Request) {
  const { event, action, paths, sha } = request;
  if (
    !['auto', 'release', 'deploy', 'auth', 'unseal', 'smoke'].includes(action)
  )
    throw new Error(`Unknown deployment action: ${action}`);
  const services = deployableServices(config);
  const local = services.filter(
    (s) => s.github_repo === infraGithubRepo(config)
  );
  const serviceId = request.serviceId ?? '';
  if (serviceId && !services.some((s) => s.id === serviceId))
    throw new Error(`Unknown deployable service: ${serviceId}`);
  if (event === 'repository_dispatch' && !serviceId)
    throw new Error('deploy-service requires a service id');
  const changed = (pattern: RegExp) => paths.some((p) => pattern.test(p));
  const shared = changed(
    /^(bun\.lock|package\.json|turbo\.json|tsconfig(?:\.strict)?\.json|\.dockerignore)$|^packages\/(admin-ui|assert|logger|secret-store|secret-string|vault)\//
  );
  const affected = local.filter((s) => {
    const directory = s.dockerfile?.slice(0, s.dockerfile.lastIndexOf('/') + 1);
    return directory && paths.some((p) => p.startsWith(directory));
  });
  const automatic = event === 'push' && action === 'auto';
  const build =
    event === 'schedule' ||
    action === 'release' ||
    (automatic && (shared || affected.length > 0));
  const vault =
    automatic &&
    (changed(/^packages\/vault-service\//) || !!request.recoverVault);
  const authChanged = changed(
    /^(bun\.lock|package\.json|tsconfig(?:\.strict)?\.json|\.dockerignore)$|^packages\/(auth-relay|admin-ui|assert|logger)\/|^packages\/infra\/tofu\/(auth[^/]*\/|modules\/auth-|foundation\/auth-relay\.tf|modules\/inventory\/)|^\.github\/(actions\/(deploy-auth|tofu)\/|workflows\/deploy\.yml$)|^scripts\/(ci\/(deploy-plan|deploy-preflight|auth-readiness)\.ts$|(?:tofu|atlas)-plan\.ts$)/
  );
  const auth =
    !!config.auth_relay?.enabled &&
    (action === 'auth' || (automatic && authChanged));
  const infrastructure =
    automatic &&
    changed(
      /^packages\/infra\/|^\.github\/|^scripts\/(ci\/|(?:tofu|atlas)-plan\.ts)/
    );
  const apply =
    build ||
    vault ||
    auth ||
    infrastructure ||
    action === 'deploy' ||
    action === 'unseal';
  let targets = build ? (automatic && !shared ? affected : local) : services;
  if (event === 'schedule') targets = local.filter((s) => s.id === 'portfolio');
  else if (serviceId) targets = targets.filter((s) => s.id === serviceId);
  if (build && !targets.length)
    throw new Error('No locally built services match this release');
  const imageTag = build
    ? sha
    : event === 'repository_dispatch' || action === 'deploy'
      ? request.imageTag || 'latest'
      : '';
  if (imageTag && !/^[\w][\w.-]{0,127}$/.test(imageTag))
    throw new Error('Invalid image tag');
  return {
    apply,
    // A service deployment request only rolls an image: the platform roots
    // (foundation, bootstrap, vault) change through main. Skipping them keeps
    // each request from reading every Railway resource again.
    platform: apply && event !== 'repository_dispatch',
    build,
    vault,
    auth,
    services:
      apply &&
      action !== 'unseal' &&
      action !== 'auth' &&
      (build || vault || infrastructure || action === 'deploy'),
    service_ids: targets.map((s) => s.id),
    image_tag: imageTag,
    smoke: action !== 'auth' || auth,
  };
}

/** Recent Deploy runs; recovery is best effort and never blocks a deployment. */
async function deployRuns(): Promise<DeployRun[]> {
  try {
    const output = execFileSync(
      'gh',
      [
        'api',
        `repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/deploy.yml/runs?per_page=100`,
        '--jq',
        '[.workflow_runs[] | {id, event, status, conclusion, display_title, created_at}]',
      ],
      { encoding: 'utf8', timeout: 30_000 }
    );
    return JSON.parse(output);
  } catch (error) {
    console.log(
      `::warning title=Deployment recovery skipped::Could not list Deploy runs to recover cancelled requests: ${(error as Error).message.split('\n')[0]}`
    );
    return [];
  }
}

if (import.meta.main) {
  const event = JSON.parse(
    readFileSync(process.env.GITHUB_EVENT_PATH!, 'utf8')
  );
  const sha = process.env.GITHUB_SHA!;
  const eventName = process.env.EVENT!;
  const action =
    eventName === 'repository_dispatch' ? 'deploy' : process.env.ACTION!;
  const paths =
    eventName === 'push'
      ? execFileSync(
          'git',
          /^0+$/.test(event.before)
            ? ['ls-files']
            : ['diff', '--name-only', event.before, sha],
          {
            encoding: 'utf8',
          }
        )
          .trim()
          .split('\n')
      : [];
  let recoverVault = false;
  if (eventName === 'push') {
    try {
      const response = await fetch(
        `${process.env.VAULT_ADDR}/v1/sys/health?standbyok=true&perfstandbyok=true`,
        { method: 'GET', signal: AbortSignal.timeout(15_000) }
      );
      recoverVault = ![200, 429, 472, 473].includes(response.status);
    } catch {
      recoverVault = true;
    }
  }
  const plan = deploymentPlan(loadServicesConfig(), {
    event: eventName,
    action,
    paths,
    sha,
    recoverVault,
    serviceId:
      eventName === 'repository_dispatch'
        ? process.env.CLIENT_ID
        : process.env.INPUT_ID,
    imageTag:
      eventName === 'repository_dispatch'
        ? process.env.CLIENT_TAG
        : process.env.INPUT_TAG,
  });
  const imageTags: Record<string, string> = Object.fromEntries(
    plan.image_tag ? plan.service_ids.map((id) => [id, plan.image_tag]) : []
  );
  if (plan.services) {
    const config = loadServicesConfig();
    const external = deployableServices(config)
      .filter((service) => service.github_repo !== infraGithubRepo(config))
      .map((service) => service.id);
    for (const [id, tag] of Object.entries(
      lostRequests(
        await deployRuns(),
        external,
        Number(process.env.GITHUB_RUN_ID)
      )
    ))
      if (!plan.service_ids.includes(id)) {
        console.log(`Recovering cancelled deployment request: ${id}@${tag}`);
        plan.service_ids.push(id);
        imageTags[id] = tag;
      }
  }
  const outputs = { ...plan, image_tags: JSON.stringify(imageTags) };
  for (const [key, value] of Object.entries(outputs))
    appendFileSync(
      process.env.GITHUB_OUTPUT!,
      `${key}=${Array.isArray(value) ? JSON.stringify(value) : value}\n`
    );
  console.log(JSON.stringify(plan, null, 2));
}
