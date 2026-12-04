# Static HTML dashboards served directly from Cloudflare Workers on custom domains.
locals {
  static_workers = try(local.config.cloudflare.static_workers, {})
}

resource "cloudflare_workers_script" "static" {
  for_each           = local.static_workers
  account_id         = var.cloudflare_account_id
  script_name        = each.value.script_name
  main_module        = "worker.mjs"
  compatibility_date = "2026-10-01"
  content            = <<-EOT
    const HTML = ${jsonencode(file("${path.module}/../../${each.value.html_file}"))};
    export default {
      fetch() {
        return new Response(HTML, {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "public, max-age=60",
            "x-robots-tag": "noindex, nofollow",
            "x-content-type-options": "nosniff",
            "referrer-policy": "no-referrer"
          }
        });
      }
    };
  EOT
}

resource "cloudflare_workers_custom_domain" "static" {
  for_each    = local.static_workers
  account_id  = var.cloudflare_account_id
  zone_id     = cloudflare_zone.primary.id
  hostname    = each.value.hostname
  service     = cloudflare_workers_script.static[each.key].script_name
  environment = "production"
}
