# Fleet state lives under `dev-fleet/` in the shared production bucket. The
# former dedicated bucket, `crvouga-fleet-state`, was emptied after the manager
# seeded the new location; this apply deletes it. R2 refuses to delete a bucket
# that still holds objects, so a stray object fails the apply without effect.
removed {
  from = cloudflare_r2_bucket.retired_fleet_state
  lifecycle {
    destroy = true
  }
}
