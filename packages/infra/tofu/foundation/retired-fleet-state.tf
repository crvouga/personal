# Fleet state now lives under `dev-fleet/` in the shared production bucket.
# The former dedicated bucket stays managed and protected, untouched, until the
# manager has seeded the new location (packages/infra/tofu/README.md, "Fleet
# state bucket"); a follow-up change empties and then deletes it.
moved {
  from = cloudflare_r2_bucket.dedicated["fleet-state"]
  to   = cloudflare_r2_bucket.retired_fleet_state
}

resource "cloudflare_r2_bucket" "retired_fleet_state" {
  account_id = var.cloudflare_account_id
  name       = "crvouga-fleet-state"
  lifecycle { prevent_destroy = true }
}
