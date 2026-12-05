mock_provider "http" {
  mock_data "http" {
    defaults = { status_code = 200, response_body = "export default {};" }
  }
}

mock_provider "railway" {
  mock_resource "railway_project" {
    defaults = {
      id = "12345678-1234-4234-8234-123456789012"
    }
  }
  mock_resource "railway_service" {
    defaults = { id = "12345678-1234-4234-8234-123456789014" }
  }
}
mock_provider "graphql" {}
mock_provider "tailscale" {}
mock_provider "cloudflare" {
  mock_resource "cloudflare_zone" {
    defaults = { id = "83db052d18159889dd290724ac7d52d9" }
  }
  mock_data "cloudflare_api_token_permission_groups_list" {
    defaults = { result = [{ id = "r2-write-permission", name = "Workers R2 Storage Bucket Item Write", scopes = [] }] }
  }
}
mock_provider "github" {
  mock_data "github_actions_secrets" {
    defaults = {
      secrets = [for name in ["DEPLOY_DISPATCH_TOKEN", "DOCKER_USERNAME", "DOCKER_PASSWORD", "DOPPLER_SERVICE_TOKEN", "GENEBYGENE_CLIENT_ID", "GENEBYGENE_CLIENT_SECRET", "JUNCTION_API_KEY", "PADDLE_API_KEY", "STRIPE_SECRET_KEY"] : {
        name       = name
        created_at = "2026-10-01T00:00:00Z"
        updated_at = "2026-10-01T00:00:00Z"
      }]
    }
  }
}
mock_provider "planetscale" {}
mock_provider "neon" {}
mock_provider "atlas" {}
mock_provider "postgresql" {}
mock_provider "time" {}
mock_provider "random" {}
mock_provider "grafana" {
  mock_resource "grafana_cloud_stack" {
    defaults = { id = "123456", url = "https://chrisvouga.grafana.net", otlp_url = "https://otlp-gateway-prod-us-east-0.grafana.net/otlp" }
  }
}
mock_provider "grafana" {
  alias = "synthetic"
  mock_data "grafana_synthetic_monitoring_probes" {
    defaults = { probes = { Ohio = 1, Oregon = 2 } }
  }
  mock_resource "grafana_synthetic_monitoring_check" {
    defaults = { id = "42" }
  }
}

# The service module has its own tests. The Railway mock cannot synthesize
# the computed ID inside the configured default_environment object.
override_module {
  target  = module.vault_service
  outputs = { id = "12345678-1234-4234-8234-123456789014" }
}

variables {
  railway_token                = "test-railway-token"
  cloudflare_api_token         = "test-cloudflare-token"
  github_token                 = "test-github-token"
  cloudflare_zone_id           = "test-zone-id"
  cloudflare_account_id        = "test-account-id"
  planetscale_service_token_id = "test-planetscale-token-id"
  planetscale_service_token    = "test-planetscale-token"
  state_access_key             = "test-state-key"
  state_secret_key             = "test-state-secret"
  vault_inputs                 = jsonencode({ secrets = { prd = { TAILSCALE_API_TOKEN = "test-tailscale-token" } }, admin_passwords = {} })
}

run "complete_adoption_plan" {
  command = plan
  assert {
    condition = alltrue([for id, store in local.config.dedicated_object_stores :
      toset(keys(jsondecode(one(cloudflare_account_token.dedicated_storage[id].policies).resources))) == toset([
        "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${store.bucket}"
      ])
      ]) && alltrue([for id, store in local.own_bucket_stores :
      !contains(keys(jsondecode(one(cloudflare_account_token.r2.policies).resources)), "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${store.bucket}")
    ])
    error_message = "Dedicated store tokens must reach only their one bucket, and the shared application token must exclude buckets a dedicated store owns."
  }
  assert {
    condition     = local.config.dedicated_object_stores["fleet-state"].bucket == local.config.object_stores[index(local.config.object_stores[*].id, "production")].bucket && !contains(keys(cloudflare_r2_bucket.dedicated), "fleet-state")
    error_message = "Fleet state must share the production bucket under its prefix and have no bucket of its own."
  }
  assert {
    condition     = planetscale_postgres_branch.openbao.cluster_size == "PS_5_AWS_ARM" && planetscale_postgres_branch.openbao.region == "us-east" && planetscale_postgres_branch.openbao.major_version == "18"
    error_message = "The database must stay the smallest single-region network-attached size."
  }
  assert {
    condition     = planetscale_postgres_branch_role.openbao.inherited_roles == toset(["postgres"])
    error_message = "The database role must inherit the built-in owner role so schema changes keep working."
  }
  assert {
    condition     = toset(keys(github_repository_file.publish)) == toset([for name, settings in local.application_repositories : name if try(settings.managed_publisher, true)])
    error_message = "Foundation adoption must preserve every platform-managed publisher."
  }
  assert {
    condition     = length(github_actions_secret.repository) == 31 && length(output.unavailable_repository_secrets) == 0
    error_message = "GitHub-only secrets must be adopted without a duplicate plaintext Vault input."
  }
  assert {
    condition = toset(keys(cloudflare_r2_bucket_lifecycle.shared)) == toset(keys(cloudflare_r2_bucket.shared)) && alltrue([for lifecycle in cloudflare_r2_bucket_lifecycle.shared :
      length([for rule in lifecycle.rules : rule if rule.enabled && rule.conditions.prefix == "turbo-cache/" && rule.delete_objects_transition.condition.max_age == 86400]) == 1 &&
      alltrue([for rule in lifecycle.rules : rule.delete_objects_transition == null if rule.conditions.prefix != "turbo-cache/"])
    ])
    error_message = "Every shared bucket must expire the retired Turborepo cache prefix after one day and delete nothing else."
  }
}


run "missing_secrets_skip_only_their_resources" {
  command = plan
  override_data {
    target = data.github_actions_secrets.repository["mockingbird"]
    values = { secrets = [] }
  }
  assert {
    condition     = length(github_actions_secret.repository) == 26 && length(output.unavailable_repository_secrets) == 5
    error_message = "Missing Mockingbird credentials must not block unrelated foundation resources or other repositories' secrets."
  }
}

run "unrelated_invalid_vault_values_do_not_block_adoption" {
  command = plan
  variables {
    vault_inputs = jsonencode({ secrets = { prd = { DOCKER_PASSWORD = "  ", TAILSCALE_API_TOKEN = "test-tailscale-token" } }, admin_passwords = {} })
  }
  assert {
    condition     = length(github_actions_secret.repository) == 31
    error_message = "GitHub secret adoption must not depend on the content of unrelated Vault fields."
  }
}

run "application_owned_publisher" {
  command = plan
  assert {
    condition     = alltrue([for name, settings in local.application_repositories : !contains(keys(github_repository_file.publish), name) if !try(settings.managed_publisher, true)])
    error_message = "Repositories that own their publisher must not have it overwritten by the platform."
  }
  assert {
    condition     = alltrue([for name, ruleset in github_repository_ruleset.application_default_branch : ruleset.enforcement == "active" && toset([for check in one(ruleset.rules).required_status_checks[0].required_check : check.context]) == toset(local.application_repositories[name].required_status_checks)])
    error_message = "Transferring publisher ownership must preserve required application checks."
  }
  assert {
    condition     = alltrue([for name, ruleset in github_repository_ruleset.application_default_branch : toset(one(ruleset.rules).pull_request[0].allowed_merge_methods) == toset(try(local.application_repositories[name].allowed_merge_methods, ["merge"]))]) && toset(one(github_repository_ruleset.application_default_branch["gitty"].rules).pull_request[0].allowed_merge_methods) == toset(["squash"])
    error_message = "Each application ruleset must allow exactly the repository's declared merge methods; gitty merges by squash only."
  }
}

run "personal_repository_merge_gate" {
  command = plan
  assert {
    condition     = length(one(github_repository_ruleset.main.rules).merge_queue) == 0
    error_message = "GitHub rejects merge queues for personally owned repositories."
  }
  assert {
    condition     = !one(github_repository_ruleset.main.rules).required_status_checks[0].strict_required_status_checks_policy && toset([for check in one(github_repository_ruleset.main.rules).required_status_checks[0].required_check : check.context]) == toset(["Check"]) && toset(one(github_repository_ruleset.main.rules).pull_request[0].allowed_merge_methods) == toset(["squash"])
    error_message = "main requires the fast Check result (not up to date) and squash-only PRs."
  }
  assert {
    condition     = one(github_repository_ruleset.main.rules).required_linear_history && one(github_repository_ruleset.main.rules).pull_request[0].required_approving_review_count == 0 && length(github_repository_ruleset.main.bypass_actors) == 0
    error_message = "main keeps linear history, zero approvals and no bypass while agents share the human identity."
  }
  assert {
    condition     = !github_repository.workspace.allow_merge_commit && github_repository.workspace.allow_squash_merge && !github_repository.workspace.allow_rebase_merge && github_repository.workspace.squash_merge_commit_title == "PR_TITLE" && github_repository.workspace.squash_merge_commit_message == "PR_BODY" && github_repository.workspace.allow_auto_merge && github_repository.workspace.delete_branch_on_merge && github_repository.workspace.allow_update_branch
    error_message = "Squash merges use the PR title and body; auto-merge, branch updates and branch deletion stay on."
  }
  assert {
    condition     = github_actions_repository_permissions.workspace.allowed_actions == "selected" && github_actions_repository_permissions.workspace.sha_pinning_required && github_workflow_repository_permissions.workspace.default_workflow_permissions == "read"
    error_message = "Actions are allowlisted, SHA-pinned and get a read-only default token."
  }
  assert {
    condition     = length(setsubtract(["agent-generated", "needs-human", "do-not-merge", "stale", "ready", "deps", "drift"], [for label in github_issue_labels.personal.label : label.name])) == 0
    error_message = "The agent workflow labels must exist."
  }
}

run "personal_repository_freeze" {
  command = plan
  variables {
    freeze = true
  }
  assert {
    condition     = contains([for check in one(github_repository_ruleset.main.rules).required_status_checks[0].required_check : check.context], "frozen")
    error_message = "Freezing must require the unreported frozen check."
  }
}

run "protected_publisher_handoff" {
  command = plan
  assert {
    condition     = !contains(keys(github_repository_file.publish), "mockingbird")
    error_message = "The platform must not write Mockingbird's protected publisher directly."
  }
  assert {
    condition = alltrue([for check in one(github_repository_ruleset.application_default_branch["mockingbird"].rules).required_status_checks[0].required_check : check.integration_id == {
      Commitlint = 15368
      Check      = 15368
    }[check.context]]) && length(one(github_repository_ruleset.application_default_branch["mockingbird"].rules).required_status_checks[0].required_check) == 2
    error_message = "Mockingbird's main must require exactly Commitlint and Check from GitHub Actions, matching its own pr-ready ruleset."
  }
}

run "application_namespace_allocation_is_opt_in" {
  command = plan
  assert {
    condition     = toset(keys(postgresql_schema.application)) == toset(["moviefinder", "mockingbird-fleet", "lanes"]) && postgresql_schema.application["moviefinder"].name == "moviefinder" && postgresql_schema.application["mockingbird-fleet"].name == "mockingbird_fleet" && postgresql_schema.application["lanes"].name == "lanes" && alltrue([for schema in values(postgresql_schema.application) : schema.if_not_exists])
    error_message = "Allocate only the new namespace; never adopt or alter existing application schemas."
  }
}

run "local_proxy_public_route" {
  command = plan
  assert {
    condition     = cloudflare_dns_record.local_tunnel["cli-proxy"].name == "cli-proxy.chrisvouga.dev" && cloudflare_dns_record.local_tunnel["cli-proxy"].proxied
    error_message = "The canonical hostname must use Cloudflare HTTPS to the managed tunnel."
  }
  assert {
    condition     = cloudflare_zero_trust_tunnel_cloudflared_config.additional["cli-proxy"].config.ingress[0].service == "http://proxy:8317"
    error_message = "Tunnel traffic must reach the proxy inside its Compose network."
  }
}

run "dashboard_public_route" {
  command = plan
  assert {
    condition     = cloudflare_dns_record.local_tunnel["beszel"].name == "beszel.chrisvouga.dev" && cloudflare_dns_record.local_tunnel["beszel"].proxied
    error_message = "The dashboard hostname must use Cloudflare HTTPS to the managed tunnel."
  }
  assert {
    condition     = cloudflare_zero_trust_tunnel_cloudflared_config.additional["beszel"].config.ingress[0].service == "http://hub:8090"
    error_message = "Tunnel traffic must reach the Beszel hub inside its Compose network."
  }
}

run "replication_roles_are_direct_and_replication_capable" {
  command = plan
  assert {
    condition     = toset(keys(planetscale_postgres_branch_role.replication)) == toset(["lanes-zero-replication"]) && planetscale_postgres_branch_role.replication["lanes-zero-replication"].with_replication && toset(planetscale_postgres_branch_role.replication["lanes-zero-replication"].inherited_roles) == toset(["postgres"])
    error_message = "Each declared replication role needs REPLICATION, which PlanetScale grants only to roles inheriting postgres."
  }
}

run "homelab_dashboard_and_router_dns" {
  command = plan
  assert {
    condition     = cloudflare_dns_record.additional["gl-mt3000.chrisvouga.dev_A"].name == "gl-mt3000.chrisvouga.dev" && cloudflare_dns_record.additional["gl-mt3000.chrisvouga.dev_A"].type == "A" && cloudflare_dns_record.additional["gl-mt3000.chrisvouga.dev_A"].content == "192.168.8.1" && !cloudflare_dns_record.additional["gl-mt3000.chrisvouga.dev_A"].proxied
    error_message = "GL-MT3000 must resolve via an unproxied Cloudflare A record to 192.168.8.1."
  }
  assert {
    condition     = cloudflare_workers_script.static["homelab-dashboard"].script_name == "homelab-dashboard" && cloudflare_workers_custom_domain.static["homelab-dashboard"].hostname == "homelab.chrisvouga.dev" && cloudflare_workers_custom_domain.static["homelab-dashboard"].service == "homelab-dashboard"
    error_message = "The homelab dashboard Worker must serve homelab.chrisvouga.dev."
  }
}

run "bundled_worker_routes_and_bindings" {
  command = plan

  assert {
    condition     = cloudflare_workers_script.bundled["foundation-worker-fixture"].content == "export default {};"
    error_message = "Worker upload must use the content from the verified release asset."
  }
  assert {
    condition     = cloudflare_workers_script.bundled["foundation-worker-fixture"].migrations.new_sqlite_classes == tolist(["Fleet"])
    error_message = "Worker rollout must create the SQLite Durable Object namespace."
  }
  assert {
    condition = alltrue([
      for route in ["control", "fleet"] :
      cloudflare_workers_route.bundled["foundation-worker-fixture:${route}"].script == "foundation-worker-fixture"
    ])
    error_message = "Both control and wildcard routes must target the deployed Worker."
  }
  assert {
    condition     = cloudflare_workers_script_subdomain.bundled["foundation-worker-fixture"].enabled == false
    error_message = "Workers must serve from the managed routes rather than workers.dev."
  }
}
