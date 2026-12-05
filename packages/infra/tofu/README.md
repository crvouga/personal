# OpenTofu infrastructure

OpenTofu 1.13.0 is the only infrastructure manager. Resources are declared with published providers; no provisioning scripts, reconciler, shell provisioners or alternate IaC exist. Image building, local daemon startup, secret reads and HTTP probes remain application operations.

The canonical inventory is [modules/inventory/inventory.tf.json](modules/inventory/inventory.tf.json), in `locals.inventory`. It is OpenTofu JSON syntax, consumed directly by OpenTofu and read-only documentation/build adapters. There is no parallel YAML inventory.

All 14 domains remain managed through Squarespace Domains, retaining their existing registrar identities (including the Tucows reseller registration). The Cloudflare migration is cancelled; only the four original Cloudflare DNS zones are retained in `foundation/domains.tf`. Transfer initiation, registrar-setting resources and Squarespace migration operations have been removed. See the [cancellation record](../docs/domain-migration.md). Original encrypted owner-operation states and migration evidence remain in ignored private storage for recovery; do not replay old plans.

| Root         | Owns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state`      | R2 state bucket and scoped state access token; encrypted local bootstrap state                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `foundation` | Cloudflare zone/DNS/NEL/settings/redirects/firewall rules, shared R2 buckets and credentials, the shared Grafana Cloud observability stack with its OTLP ingest policy/token and agents' read-only service account, and synthetic monitoring checks with alerts on every public health URL (gated by inventory `observability.live`; `bun run observability:bootstrap` turns it on), tunnel/remote ingress/DNS, Railway project/default-environment policy and Vault hosting, PlanetScale Postgres branch/role, the Atlas schema inside `secret_store`, every platform GitHub repository and its settings/security/Actions permissions, workspace rules/collaborators/labels/secrets/variables, and publisher files |
| `bootstrap`  | Original OpenBao initialization material and provider-managed serial Shamir unseal requests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `vault`      | KV mount, policies, GitHub JWT auth/roles, userpass users, periodic runtime token, generated credentials, complete dev/prd KV documents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `services`   | Every remaining Railway service, image revision, environment variables, domain and DNS record                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

The `signing` root is retirement-only; see [application decommissioning](../docs/application-decommission.md).

All state and saved plans are encrypted with OpenTofu's PBKDF2/AES-GCM support. `foundation`, `bootstrap`, `vault` and `services` use locked R2 S3 backends. The legacy Fly API returned no apps, so there are no surviving Fly resources to adopt.

`state` keeps its own encrypted local state to break the backend bootstrap cycle; back it up outside the repository with its passphrase. Never delete the only copy of that state.

## Existing services migration

Production adoption completed on 2026-10-01. All five roots were imported or adopted, applied, and verified with zero-change plans before enabling `TOFU_MIGRATION_READY`. Existing service identities, image revisions, database contents and the admin password were preserved. The original initialization record and encrypted bootstrap state are backed up outside the repository.

The steps below document adoption for recovery or another environment. Import blocks declare identities; verify the actual state and plans before enabling CI in any new environment. Obtain the original OpenBao initialization record and existing credentials securely, and preserve them throughout adoption.

1. Install OpenTofu 1.13.0 and the [Atlas CLI](https://atlasgo.io/getting-started). Atlas uses a local disposable PostgreSQL dev database (`schema_dev_url`), defaulting to Docker's PostgreSQL 18. Supply a suitable dev URL if Docker is unavailable.
2. Use a password manager to create a random state passphrase of at least 32 characters. Supply `TF_VAR_state_passphrase`, `TF_VAR_cloudflare_account_id` and `TF_VAR_cloudflare_api_token` without committing values.
3. Initialize and plan `state`; apply its saved plan. Set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from its sensitive `access_key_id` / `secret_access_key` outputs. Set the matching `TF_VAR_state_access_key` / `TF_VAR_state_secret_key` for the GitHub bootstrap bindings. Preserve the encrypted local state and the passphrase independently.
4. Create an ignored `backend.backend.json` in each remote root. Use the example below, changing the root's state key. Initialize each root with `-backend-config=backend.backend.json`. Supply the same settings without `key` as `TF_VAR_state_backend` in `vault` and `services`. Credentials come from the AWS environment; never embed them in backend configuration.
5. Supply required provider inputs using ignored tfvars or `TF_VAR_*`. `foundation` requires an account-scoped Railway token, a GitHub PAT with repository/Actions/workflow permissions, the PlanetScale service token id and token, and `vault_inputs`. `vault_inputs` is JSON containing **complete** `secrets.dev`, `secrets.prd` and `admin_passwords`. Export every existing KV field into that input before adopting KV resources; applying a partial map would remove omitted fields. Do not log or commit the export. Derived infrastructure fields and generated runtime credentials are managed by resources and override matching manual fields. `DATABASE_URL` is one of those derived fields: both KV documents take the foundation database URL.
6. Import the existing Railway project. Import every service, custom domain and existing variable collection using the addresses below. The PlanetScale branch resource creates the database `personal` when it is absent. Keep current image tags and current schema configuration while adopting. Add import blocks for remaining existing resources rather than allowing duplicate creation. Atlas owns the contents of `secret_store` only (each resource is scoped by `search_path`); its `secret_store` schema preserves the storage tables and migration-history table. Inspect its schema diff for destructive changes.
7. Import `bootstrap`'s `vaultoperator_init.vault` from a protected file containing the original initialization output (`keys`, `keys_base64`, `root_token`). Recover it from the existing `crvouga.kv` record through a trusted database session if necessary. **Do not initialize a new seal against the existing database.** The encrypted bootstrap state replaces the old script's reliance on that database row. The row is retained as application data; no script mutates it.
8. Import the KV mount, policies, auth backends/roles, users and both KV documents into `vault`. The current runtime token can be replaced with the managed periodic token only as part of a reviewed rotation. Preserve existing `TURBO_TOKEN` and 9router credentials in `secrets` during adoption so clients keep working.
9. Review saved plans for all roots. Resolve every proposed destroy/replacement and duplicate before applying. Apply in order: `foundation`, `bootstrap`, `vault`, `services`, serially with `-parallelism=1`. Then verify every public endpoint and a remote-cache write/read. Set the foundation input `migration_ready = true` and apply it only after adoption and checks; it enables the OpenTofu-managed `TOFU_MIGRATION_READY` repository variable. CI fails closed until this variable is true.

Example backend (non-secret; `foundation.tfstate` is root-specific):

```json
{
  "bucket": "crvouga-tofu-state",
  "key": "foundation.tfstate",
  "region": "auto",
  "endpoints": { "s3": "https://<account-id>.r2.cloudflarestorage.com" },
  "skip_credentials_validation": true,
  "skip_region_validation": true,
  "skip_requesting_account_id": true,
  "skip_metadata_api_check": true,
  "use_path_style": true,
  "use_lockfile": true
}
```

```bash
tofu -chdir=packages/infra/tofu/foundation init -backend-config=backend.backend.json
tofu -chdir=packages/infra/tofu/foundation plan -parallelism=1 -out=adopt.tfplan
tofu -chdir=packages/infra/tofu/foundation apply -parallelism=1 adopt.tfplan
```

Import addresses (quote module addresses containing brackets):

| Resource            | Address                                                      | Provider import ID                                                    |
| ------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------- |
| Railway project     | `railway_project.workspace` in foundation                    | Project UUID                                                          |
| Postgres branch     | `planetscale_postgres_branch.openbao` in foundation          | `{"database":"personal","id":"<branch id>","organization":"crvouga"}` |
| Vault service       | `module.vault_service.railway_service.this` in foundation    | Service UUID                                                          |
| Hosted service      | `module.service["<id>"].railway_service.this` in services    | Service UUID                                                          |
| Internal service    | `module.internal_service["<id>"].railway_service.this`       | Service UUID (`internal: true`: no custom domain or DNS record)       |
| Custom domain       | Same module, `railway_custom_domain.this`                    | `<service-id>:production:<hostname>`                                  |
| Variable collection | Same module, `railway_variable_collection.this`              | `<service-id>:production:<var-name>:...`                              |
| Cloudflare zone     | `cloudflare_zone.primary` in foundation                      | Zone ID                                                               |
| R2 bucket           | `cloudflare_r2_bucket.shared["development" or "production"]` | `<account-id>/<bucket>/default`                                       |
| Tunnel              | `cloudflare_zero_trust_tunnel_cloudflared.router`            | `<account-id>/<tunnel-id>`                                            |
| Custom firewall     | `cloudflare_ruleset.custom["<id>"]`                          | `zones/<zone-id>/<ruleset-id>`                                        |
| GitHub repository   | `github_repository.workspace` or `.application["<name>"]`    | Repository name                                                       |
| GitHub repo policy  | Actions/workflow permissions, collaborators and labels       | Repository name                                                       |
| GitHub environment  | `github_repository_environment.application["<repo>:<name>"]` | `<repo>:<environment>`                                                |
| GitHub secret       | `github_actions_secret.repository["<repo>:<name>"]`          | `<repo>:<secret-name>`                                                |
| Init material       | `vaultoperator_init.vault` in bootstrap                      | `file:///absolute/path/to/protected-init.json`                        |
| KV mount            | `vault_mount.secret` in vault                                | `secret`                                                              |
| Policy              | `vault_policy.this["<name>"]`                                | Policy name                                                           |
| JWT auth            | `vault_jwt_auth_backend.github`                              | `jwt`                                                                 |
| JWT role            | `vault_jwt_auth_backend_role.github["github-actions"]`       | `auth/jwt/role/github-actions`                                        |
| Userpass user       | `vault_generic_endpoint.admin["<username>"]`                 | `auth/userpass/users/<username>`                                      |
| Userpass auth       | `vault_auth_backend.userpass`                                | `userpass`                                                            |
| KV document         | `vault_kv_secret_v2.personal["dev" or "prd"]`                | `secret/data/personal/<config>`                                       |

Providers without import support (Railway settings) adopt existing configuration through their initial create/update operation; review their desired values before applying. A locally managed tunnel must be migrated to remote ingress without replacing its UUID; verify the Cloudflare provider's plan and connector cutover before applying.

Cloudflare 5.26.0 also cannot import `cloudflare_zone_dns_settings`. Its initial create operation edits the existing zone's singleton DNS settings; review that update rather than adding an unsupported import block. SOA and nameserver TTL overrides require Cloudflare Enterprise entitlement. The inventory deliberately omits them so the provider preserves Cloudflare defaults rather than submitting unsupported custom settings.

The Postgres branch is `PS_5_AWS_ARM` in `us-east` on PostgreSQL 18 with `replicas = 0`: one primary and no replicas, the cheapest single-node network-attached size. The published PlanetScale provider creates that database from `planetscale_postgres_branch` and reports the replica count, but it does not send a replica count on create. PlanetScale then defaults the branch to two replicas. The branch postcondition rejects any other count before the connection URI is published. Resize the existing branch to the inventory count; replacing it creates the default count again. The role inherits `postgres` so Atlas and the applications can keep creating schemas. Direct connections use `sslmode=require`. `DB_CONNECTION_URI` and `DATABASE_URL` are the same URL; the Vault entrypoint and the Atlas schema resource add `search_path=secret_store` themselves.

## Administrative CLI credentials

### Tailnet policy adoption

Foundation imports the existing tailnet policy as `tailscale_acl.fleet` using
the published Tailscale provider. `foundation/tailscale.tf` captures the
complete live policy after the owner's immediate SSH mitigation, including
unrelated grants, tag owners, tests and service approvals. This first adoption
must plan as an import with no policy changes. Keep the original HuJSON layout
in its HCL literal: the provider compares formatted HuJSON, and reflowing objects
can otherwise trigger an update despite identical JSON values.
The resource refuses an overwrite
without import, prevents destruction and never resets the policy on removal.
Policy values are sensitive in plans; saved plans and state stay encrypted.
Authentication reuses `vault_inputs.secrets.prd.TAILSCALE_API_TOKEN`, already
owned by the Vault root and supplied by the infrastructure workflow. Missing
credentials fail planning rather than disabling policy management.

This baseline retains the existing member-to-self `accept` rule; it does not
complete scoped unattended access or automatic recovery. Track those rollout
gates in [personal#481](https://github.com/crvouga/personal/issues/481) and
[homelab#446](https://github.com/crvouga/homelab/issues/446). Do not close the
consumer issue on adoption alone. Narrow authorization only with verified
destination ownership and client paths, preserving unrelated policy content and
testing denied users as well as allowed connections. Generic recovery belongs
in homelab. The existing Maintenance health drift plan includes foundation;
this adoption does not introduce a separate policy controller.

The Vault root publishes `secret/infra/operator` from the existing CI bootstrap
environment. This document contains the state access key, state decryption
passphrase and deployment GitHub credential needed by `bun run vault:edit`.
It is outside `personal/*`: only the administrator policy can read it;
application and CI read policies cannot. Never copy it into runtime secret maps.
GitHub retains the independent bootstrap credentials for recovery when Vault is
unavailable. No new keys or state encryption material are generated for this
projection.

After `vault login` as an administrator, the editor loads infrastructure
credentials automatically and prompts only for selected secret changes and saved
plan approval. Missing operator setup produces a single actionable error, never
a prompt for R2 credentials. The same automatic resolution serves `vault:fix`.
Deploy the Vault root through CI once to establish the document; subsequent
Vault applies keep it current. `bun run health --only vault` checks its presence
and required fields when the caller has admin access; restricted tokens skip
that check.

## Public image pulls

All container images must be public and anonymously pullable. The inventory
rejects private registry credentials, and `bun run health --only images` checks
anonymous GHCR pulls without requiring Vault access. Railway's private registry
feature requires a paid plan and is not used.

The shared publisher prefers the OpenTofu-managed `DEPLOY_DISPATCH_TOKEN`,
whose PAT needs `write:packages` as well as repository/workflow access. Existing
packages can be linked to a different repository, so a caller's `GITHUB_TOKEN`
may lack package write permission despite `packages: write`. The caller token
remains a fallback when no platform token is supplied.

## Bundled Cloudflare Workers

For a Worker hosted on its own delegated Cloudflare zone, record its source
repository, full commit, workspace package, build output and bundle SHA-256
under `cloudflare.bundled_workers` in the inventory. Add the dedicated domain and
its proxied apex and wildcard DNS records to the same inventory. Cloudflare
Universal SSL provides apex and first-level wildcard coverage once the zone is
active. Verify TLS on a generated subdomain before sending users to it.

The deploy workflow builds the approved public revision in a job with read-only
GitHub permissions and no cloud credentials. A separate job verifies the hash
and Workers Free upload size, then publishes the JavaScript as an checksum-addressed
release asset. Foundation verifies the hash again before applying
the saved plan. This allows local and scheduled drift plans to use the same
artifact without rebuilding application source.

The Worker, bindings, Durable Object migrations, routes and DNS are owned by
foundation. Approval of a source update happens through the inventory PR. The
production workflow uses the existing `CF_API_TOKEN` Actions secret for
OpenTofu. The app repository and consumers receive no deployment credentials.

## External application ownership

External application repositories own their database schemas and migrations,
image publisher workflows, and application validation. This platform owns the
shared database and hosting services, DNS, secret delivery, and generic
repository policy. Keep application behavior out of platform resource logic.

Set `managed_publisher = false` in a repository's inventory entry when it owns
its publisher. The repository can still call the shared image build/deploy
workflow. `required_status_checks` declares default-branch checks generically;
`status_check_integrations` overrides the GitHub Actions integration ID per check
when another GitHub App supplies a status.
Vault registry entries with `generated = true` receive independent generated
secrets in their declared `configs`; their values survive resource renames.

Pickflix's schema and publisher ownership transfers to `crvouga/pickflix-v1`.
The foundation `removed` blocks use `destroy = false`: applying them only forgets
ownership, preserving the live `pickflix` schema, tables, data and publisher file.
The app adopts existing tables in place and supplies its missing primary keys.
Its migrations remain confined to `pickflix`, without a `public` fallback.
Apply this ownership handoff before merging the application migration PR, so
image deployment cannot reconcile the old schema and remove the new keys.
The branch ruleset and generated credentials move to generic resource addresses;
review the saved plans to confirm no table destruction, credential rotation,
workflow overwrite or branch protection removal.

Mockingbird also owns its protected publisher. Its `removed` block forgets the
platform file resource without rewriting or deleting the live workflow. Its
existing ruleset moves to the generic resource address with Commitlint and Check
required, the same two checks Mockingbird's own `bun run pr:ready ruleset` enforces.
GitGuardian is not required there: it never reports on Mockingbird's pull requests,
so requiring it blocked every merge.

## Normal operations

`bun run infra`, `infra:bootstrap`, `infra:vault`, `infra:services` and `infra:state` forward arguments directly to OpenTofu. Review with `plan`; apply the reviewed saved plan. Stateful resources use `prevent_destroy`; decommissioning requires an explicit reviewed OpenTofu change, never an API deletion script.

CI uses [.github/actions/tofu](../../../.github/actions/tofu/action.yml) for initialization, saved plans and serialized applies. It preserves all existing service image revisions when changing a subset of services. Local services plans must supply the complete deployed `image_tags` map from `tofu output -json image_tags`; incomplete maps fail validation. A service that was just added to the inventory has no output yet: the action and `bun run health --drift` add it at `default_image_tag`, so supply it the same way locally. Application image building remains Docker CI work. All platform images must be public. Railway pulls GHCR images anonymously; the inventory rejects private registry credentials, and `bun run health --only images` verifies anonymous pulls. There is no visibility-setting bypass script or dashboard instruction.

GitHub publisher files are `github_repository_file` resources rendered from [the shared template](modules/inventory/publish.yml.tftpl). The integration guide renders that same template. Resource edits, new hosting entries and secret values all go through OpenTofu.

The foundation root is authoritative for every platform repository's configurable GitHub control plane. Every repository has managed metadata and features, default branch, Actions policy and default workflow-token permissions, security scanning, vulnerability alerts and Dependabot security updates. The workspace repository additionally owns its ruleset, collaborators, issue labels, Actions secrets and Actions variables. The `main` ruleset requires a pull request, the `Check` check (the temporary `Required` compatibility status stays until migration is verified). This personally owned repository cannot use GitHub merge queues, which require an organization owner. The optional queue block is emitted only when declared in the inventory; required checks remain strict and merges use merge commits. Direct pushes and force pushes stay refused. Git history, pull requests, issues, workflow runs, releases, packages and artifacts are application or collaboration data rather than infrastructure resources.

The pinned GitHub 6.13.0 provider exposes non-provider secret patterns in its schema but does not send or read that setting. It is deliberately omitted from desired settings until a provider supports its full lifecycle; declaring it produces perpetual drift. Secret scanning and push protection remain explicitly managed. Railway environment reads include both environment and project IDs so the GraphQL provider can preserve every mutation input across refreshes.

Repository secret names are declared in `github.repositories[*].actions_secrets` in the inventory. Their values already live in GitHub Secrets. OpenTofu lists metadata and imports existing secrets without needing or copying plaintext values into Vault. It ignores secret value and rotation timestamp changes, and prevents deletion; a missing name is omitted from adoption and reported in `unavailable_repository_secrets`. The schema-only empty value is never written during adoption, as verified with the real pinned provider against a mock API that rejects every mutation. Bootstrap credentials and newly generated secrets retain their existing OpenTofu value ownership.

The check-name migration keeps a temporary `Required` job alongside `Check`. First land CI with both statuses reporting, then apply the reviewed foundation saved plan to require only `Check`. Read back the live ruleset and verify a successful pull-request and merge-queue run before removing the compatibility job. Declaring the new context here does not prove it has been applied.

Optional credential-dependent integration checks report `SKIP` for missing, malformed or rejected credentials and continue independent checks. CI runs these as nonblocking steps in Check. Local `check:ci` attempts a bounded Vault read and always runs core checks with local caching. Actual core failures still fail the suite; an active deployment's required credentials and production smoke test still fail that deployment. Public health probes and services OpenTofu deploys do not import unrelated third-party credentials.

The credentials that let OpenTofu reach each provider, the state-encryption passphrase and the initial state-backend credentials are bootstrap trust anchors. They must be supplied from outside the state they unlock. Scoped credentials created after that boundary—including state and object-store tokens—are OpenTofu resources.

To adopt a rotated Railway account token already stored in Vault, run the
**Vault inputs fix** workflow on `main` with `from_vault=RAILWAY_TOKEN`.
Use `dry_run=true` first to review the saved-plan changes, then run with
`dry_run=false` to apply. This explicitly adopts the production Vault token into
both saved Vault input documents and the `RAILWAY_TOKEN` Actions secret through
OpenTofu. Other input fields are preserved, and unattended runs refuse unrelated
changes or secret replacements. The workflow uses CI's existing state credentials;
no local state passphrase is needed. Other fields selected through `--from-vault`
continue to update only the saved Vault inputs.

`bun run health --drift` reports drift without applying anything: it runs `tofu plan -lock=false -detailed-exitcode` in every initialized root (one with `backend.backend.json` and its inputs, as in the migration steps above), prints only the addresses that would change, and writes no plan file. It needs the deployed `vault_image_tag` and `image_tags`; when `TF_VAR_vault_image_tag` / `TF_VAR_image_tags` are unset it reads them from `tofu output`. CI's [Maintenance Health job](../../../.github/workflows/maintenance.yml) does this daily through the tofu action's `prepare` mode, which initializes a root and stops before planning or applying.

Validate with `bun run check:infra`; regenerate the integration guide with `bun run llms:sync`. Never commit state, saved plans, initialization files, secret tfvars or credentials.

Production CI verifies access to the adopted Railway project with a targeted,
refresh-only OpenTofu plan after core checks and before image builds or Vault deployment.
When OpenTofu requires additional targets for pending resource moves, the probe
includes the exact suggested endpoints and replans once. Other errors stop it
immediately. It never saves or applies a plan or writes state, and has a two-minute
timeout. Failed preflight blocks publication, deployment and smoke;
PR checks and sibling image publishing do not need production credentials.

The shared CI OpenTofu action makes at most three plan attempts, retrying only
when every diagnostic is a recognized temporary read failure: Cloudflare GET
429/5xx, PostgreSQL connection-slot exhaustion, a dropped database connection,
or an Atlas inspection TCP read timeout.
During planning only, a temporary PATH adapter bounds each Atlas schema
inspection and apply/clean dry-run to two minutes. Its explicit timeout
diagnostic uses the same bounded plan retry policy, avoiding the operating
system's roughly 17-minute dead-connection wait observed in CI. Other Atlas
commands, including real schema applies, keep their original behavior. The
adapter is removed when planning exits and is never used by the apply step.
Authorization, configuration, unknown and mixed failures stop after one attempt.
Backoff starts at 15 seconds and doubles; Cloudflare `retry_after` is honored up
to two minutes, and a longer hint stops retries. State-lock acquisition waits at
most 30 seconds. Each failed plan is deleted; only the successful saved plan is
displayed and applied once. Apply failures are never replayed automatically.
Terminal plan failures emit a GitHub error annotation and job summary; the CI
result job lists failed/cancelled stages instead of leaving a chain of skipped
jobs as the only deployment signal.

### New application namespace allocation

A service can opt into foundation-owned empty namespace allocation with
`database_schema` and `manage_database_schema = true`. The generic
`postgresql_schema.application` resource creates only that namespace and prevents
its destruction. Application repositories retain exclusive ownership of their
Atlas migrations, tables and migration history. Existing schemas without this
opt-in remain externally owned; no legacy schema is adopted implicitly.

The `moviefinder` entry allocates the new namespace for `crvouga/moviefinder` and
hosts its image in the existing personal Railway project. It preserves all
three legacy MovieFinder deployments. The foundation already feeds the same
opaque DATABASE_URL into dev and prd; this change does not alter that platform
contract or claim separate physical databases. MovieFinder local development
uses embedded PostgreSQL and never connects to the shared development URL.

`MOVIEFINDER_AUTH_SECRET` is a new generated Vault field, delivered through the
services alongside DATABASE_URL and TMDB_API_READ_ACCESS_TOKEN. No existing auth
key or secret input is rotated. Production Google sign-in uses the shared relay
registration `app-0067b6ae-9579-4afb-8f3c-3be747f4f26f`, registered through the
authorized production operator console on 2026-10-25. Its callbacks are
`https://moviefinder.chrisvouga.dev/api/auth/callback/auth-relay` and
`https://www.moviefinder.app/api/auth/callback/auth-relay`; its lease expires
2027-10-25 and must be renewed through the relay console before then. The public
issuer/client ID are projected by the service inventory. Mail remains unconfigured.

The additional `www.moviefinder.app` domain attaches to the same Railway service
through inventory `aliases`; `moviefinder.chrisvouga.dev`, its application origin
and its registered authentication callback remain present.
`MOVIEFINDER_ADDITIONAL_ORIGINS` adds only `https://www.moviefinder.app`; the
application scopes authentication, cookies and CSRF checks to each exact origin. The existing
Cloudflare apex redirect preserves paths and query strings when sending
`moviefinder.app` to `www.moviefinder.app`. The services root owns alias registration,
verification and traffic DNS. Apply the foundation DNS ownership handoff before
services imports the existing www record ID and replaces the obsolete AAAA record
with its Railway CNAME (the pinned provider requires replacement for type changes).
The alias uses Cloudflare proxying and the zone's explicit `full` TLS mode,
Railway's documented configuration: browsers validate Cloudflare's certificate,
and Cloudflare encrypts the origin connection even while Railway's custom-domain
certificate is blocked by a Let's Encrypt limit. `full` does not validate the
origin certificate's hostname; the primary zone's `strict` policy is unchanged.
Domain HTTPS, service readiness, DNS and
TLS health checks cover the additional hostname.

Apply the approved foundation allocation before running MovieFinder's guarded
production Atlas workflow. No application DDL is reconciled by this platform.

## Staged authentication relay

The `auth-hosting` root owns the public Bun/Hono UI/API gateway and private Keycloak services, with two gateway replicas, one Keycloak replica and one admin-tunnel connector replica per instance. Every Railway service sleeps when idle. `auth` owns each independent realm, Google upstream, signing keys and the two bootstrap system clients. Consuming applications and exact allowed callbacks are registered in the Google-protected UI and stored as runtime data in isolated PostgreSQL schemas, never in an inventory project allowlist. `foundation/auth-relay.tf` owns their restricted roles, schemas and schema-scoped Atlas definitions in the existing shared database. The Vault root stores setup/system/database credentials; it reuses the existing Google credential inputs. No Google secrets reach consuming applications.

The [Deploy workflow](../../../.github/workflows/deploy.yml) applies the roots in order once `auth_relay.enabled` is true (and the gateway/Vault projection once `auth_relay.live` is true); the `auth` root reaches Keycloak's private admin API only through the foundation-owned Cloudflare Tunnel and Access application. Use `bun run infra:auth` and `bun run infra:auth-hosting`; realm states use distinct encrypted keys `auth-production.tfstate` and `auth-nonproduction.tfstate`. The feature stays disabled until [operations/adoption gates](../../auth-relay/operations.md) and [acceptance](../../auth-relay/acceptance.md) pass. The [integration recipe](../../auth-relay/README.md) describes UI registration and framework-neutral OIDC settings. Runtime registration is the explicitly authorized application-data exception; cloud provisioning and Atlas schema changes remain exclusively OpenTofu-owned.

`auth-development` is a loopback-only fixture root used by auth-relay's `dev`
command. It owns only that worktree's local schema, Atlas scratch database and
OIDC system identities; it has no cloud or Vault provider. Its state/plans are
encrypted in `.superset/.auth-dev/`, and its wrapper rejects unrelated resources
and all deletes before applying a saved plan. Never use this root for adoption
or production migrations.

## Auth agent credential delivery

The Vault root's [auth-agents.tf](vault/auth-agents.tf) owns isolated generated
registration credentials and exact-repository/subject GitHub JWT read roles. Its
complete `auth_agent_credentials` input map travels in `TOFU_VAULT_INPUTS` and is
preserved by the secret editor. Default `{}` provisions nothing. Supply separate
credential ids for dev/prd; each isolated document contains only
`AUTH_RELAY_AGENT_TOKEN`. The public `auth_agent_credentials` output contains paths,
role names and SHA-256 fingerprints, never raw values. Credentials remain in Vault
and encrypted OpenTofu state. Import existing resources before adoption; generated
KV documents have destroy protection.

Project callback scopes and client registrations remain runtime application data
in the relay's Atlas-managed schema. Operators approve a fingerprint through
**Agent access** after verifying ownership. Increment a credential's `generation`
for rotation, apply its reviewed saved plan, then update the existing runtime grant
fingerprint. Omission from the complete input map is blocked by KV destroy
protection; revoke runtime access first and treat permanent removal as a separately
reviewed infrastructure change. See [agent onboarding](../../auth-relay/README.md#agent-registration).

The shared Turbo/Nix cache service is retired. The services root removes its
Railway service, variable collection, domain and DNS records. The vault root
removes the isolated publisher document, policy and both JWT roles, and filters
retired Turbo credentials out of older complete secret inputs. The foundation
root gives both shared R2 buckets a lifecycle rule that deletes everything under
`turbo-cache/` one day after upload, at no request cost; nothing writes that
prefix any more.

## Fleet state bucket

The homelab fleet state lives under `dev-fleet/` in the shared production
bucket (`dedicated_object_stores.fleet-state` names that bucket and prefix).
R2 tokens cannot be scoped to a key prefix, so the `fleet-state` token, and the
`secret/fleet-recovery/state` document Vault writes from it, now reach the whole
production bucket. Beszel keeps its own bucket: PocketBase writes backups at
the bucket root and its backups API lists and deletes any key in the bucket.

The former dedicated bucket, `crvouga-fleet-state`, is deleted. To move fleet
state to another bucket again: point `dedicated_object_stores.fleet-state` at
it, let the deploy re-scope the token and rewrite `secret/fleet-recovery/state`,
then on the manager run `bun run fleet state --init` with the new credentials
(`HOMELAB_BUCKET_ACCESS_KEY_ID` / `HOMELAB_BUCKET_SECRET_ACCESS_KEY`),
`bun run fleet state --push` and `bun run fleet:sync`. homelab seeds an empty
location from the manager's local copy, so no objects need copying.

## Application retirement

See [application decommissioning](../docs/application-decommission.md) before applying the retirement records. The renamed `services` root continues to use the existing `fleet.tfstate` object; changing that key would detach all unrelated Railway services from their state.

## Repository rename: workspace → personal

`crvouga/personal` is the canonical GitHub repository. The inventory's
`github.infra_repo`, locally built service source repositories, reusable workflow
defaults, deployment guard, OCI source labels and machine bootstrap URLs use it.
The R2 state keys, Railway service IDs, image prefix, resource addresses named
`workspace`, ruleset ID and application namespaces remain stable; a source
repository rename does not require recreating infrastructure.

Three GitHub provider resources (`github_issue_labels`, vulnerability alerts and
Dependabot security updates) force replacement when their repository slug changes.
`foundation/repository-rename.tf` forgets their old `.workspace` state bindings with
`destroy = false`, while `repository.tf` imports those same live objects at
`.personal` addresses. The dispatch secret binding moves from `["workspace"]` to
`["personal"]`. Other GitHub resources update their repository reference in place.
No label, security setting, secret, repository or ruleset is deleted to adopt the
rename. Keep the historical removed/moved blocks so older state can still converge.

During this one-time adoption, the normal saved-plan step runs
`scripts/ci/repository-rename-plan.ts` before any apply. It permits only in-place
GitHub updates, imported no-ops and the three explicit forget operations; it
rejects real-resource creations, deletions, replacements, changed numeric repository
identities and unrelated cloud changes. The one local-only exception is replacing
`time_sleep.vault_start`: its 90-second wait may repeat when the renamed source
metadata changes its trigger, provided the Vault image and database trigger stay
identical. This does not recreate or redeploy the Vault service. If it refuses a plan, review the encrypted state and
saved plan instead of bypassing the gate. Once no old repository bindings remain,
ordinary deployment planning continues normally. Production remains reachable only
through the main-branch CI/deployment path; never apply from a feature branch.

### Volume-backed deployment recovery and diagnostics

The conditional untaint step in `.github/actions/tofu/action.yml` is retained
for Railway provider 0.6.2. That provider can create a service and volume, then
return a null volume read-back and leave the existing service tainted. The
step inspects state and only untaints `fleet-controller` and `zoomies` when
marked tainted; the ordinary refreshed saved plan and `prevent_destroy`
remain authoritative. Remove this compatibility step only after a provider
upgrade proves volume creation/read-back and subsequent plans are stable.
A successful untaint does not establish application readiness.

For [issue #172](https://github.com/crvouga/personal/issues/172), the services
plans in runs `41172245925`, `41173195633` and `41173237414` completed without
replacing Fleet. The Fleet diagnostic run still rejected deployment
`9e1007de-1495-4f0f-86ed-c1cf67c140b2`: its runtime reported a missing Litestream
`.ltx` file under `/var/lib/fleet/.fleet.db-litestream`, self-fenced, and failed
startup. This is evidence for the owning application's
[issue #9](https://github.com/crvouga/fleet/issues/9), not evidence that a larger
platform readiness timeout will repair its replication state.

The Maintenance workflow's `deployment-logs` task reads build and runtime
logs for explicit deployment UUIDs without planning, applying, restarting or
changing any service:

```sh
gh workflow run maintenance.yml --repo crvouga/personal --ref main \
  -f task=deployment-logs \
  -f deployment_ids=9e1007de-1495-4f0f-86ed-c1cf67c140b2
```

Use a comma-separated list for multiple deployments. The normal rollout
verifier includes both log types on terminal failure: an image pull can fail
before runtime logs exist. Missing logs are not proof of a successful start.
The selected-image and volume-writer checks must still pass before declaring
a release healthy. Preserve the volume and replication data while diagnosing
an application startup failure.

Read-only object metadata and retention-rule diagnostics are also available:

```sh
gh workflow run maintenance.yml --ref <diagnostic-branch> -f task=storage-metadata -f storage_key=fleet-api/production/fleet-owner.json
```

This reads production object headers and bucket lock rules without printing
object contents, credentials or signed URLs. It never changes the ownership
record, retention rules or stored data.

## Local proxy public hostname

Inventory `cloudflare.additional_tunnels.cli-proxy` declares the remotely configured tunnel for `cli-proxy.chrisvouga.dev`. Entries with `credential_path` opt into foundation-owned DNS/token outputs and an isolated vault-root document containing `TUNNEL_TOKEN`. This does not rewrite shared personal secrets. The connector is a pinned local runtime run by [homelab](https://github.com/crvouga/homelab) (`cliproxy/`), with API-key authentication enforced by the proxy. Cloud provisioning remains OpenTofu-only; see homelab's stable HTTPS and recovery runbooks. The existing Tailscale Service remains available.

Inventory `cloudflare.additional_tunnels.beszel` does the same for the fleet dashboard at `beszel.chrisvouga.dev`: tunnel, proxied DNS and the isolated `secret/beszel/tunnel` document. The hub runs on the fleet manager, which reads it with the operator's own Vault session; homelab's monitoring policy starts the pinned connector next to the hub. The `beszel-hub-read` grant on the `fleet-worker-chris-vouga-ms-a2` token predates that move and is removed by a reviewed token rotation (the managed token is protected from replacement).
