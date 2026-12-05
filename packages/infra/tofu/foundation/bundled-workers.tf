# The deploy workflow builds approved application revisions without cloud credentials.
locals {
  bundled_workers = try(local.config.cloudflare.bundled_workers, {})
  bundled_worker_routes = merge({}, [
    for id, worker in local.bundled_workers : {
      "${id}:control" = { worker = id, domain = worker.domain, pattern = "${worker.domain}/*" }
      "${id}:fleet"   = { worker = id, domain = worker.domain, pattern = "*.${worker.domain}/*" }
    }
  ]...)
}

# Pin the published build by SHA-256 so all foundation plans read the same code.
data "http" "worker_bundle" {
  for_each = local.bundled_workers
  url      = "https://github.com/${local.config.github.infra_repo}/releases/download/worker-${each.key}-${each.value.bundle.sha256}/worker.js"

  lifecycle {
    postcondition {
      condition     = self.status_code == 200 && sha256(self.response_body) == each.value.bundle.sha256
      error_message = "The approved Worker bundle is missing or its checksum differs from inventory."
    }
  }
}

resource "cloudflare_workers_script" "bundled" {
  for_each           = local.bundled_workers
  account_id         = var.cloudflare_account_id
  script_name        = each.key
  main_module        = "worker.js"
  content_type       = "application/javascript+module"
  content            = data.http.worker_bundle[each.key].response_body
  compatibility_date = each.value.compatibility_date
  migrations         = each.value.migrations

  bindings = concat(
    [{ type = "plain_text", name = each.value.domain_binding, text = each.value.domain }],
    [for name, class in each.value.durable_objects : {
      type = "durable_object_namespace", name = name, class_name = class
    }],
    [for name, limit in each.value.rate_limits : {
      type   = "ratelimit", name = name, namespace_id = limit.namespace_id
      simple = { limit = limit.limit, period = limit.period }
    }]
  )

  annotations = { workers_tag = each.value.bundle.revision }
  lifecycle { prevent_destroy = true }
}

resource "cloudflare_workers_script_subdomain" "bundled" {
  for_each         = cloudflare_workers_script.bundled
  account_id       = var.cloudflare_account_id
  script_name      = each.value.script_name
  enabled          = false
  previews_enabled = false
}

resource "cloudflare_workers_route" "bundled" {
  for_each = local.bundled_worker_routes
  zone_id  = local.domain_zone_ids[each.value.domain]
  pattern  = each.value.pattern
  script   = cloudflare_workers_script.bundled[each.value.worker].script_name
}
