# Turborepo remote caching is retired and nothing writes `turbo-cache/` any
# more. R2 lifecycle rules delete its leftover artifacts by age without billed
# requests. A lifecycle configuration replaces the bucket's whole rule set, so
# the first rule keeps R2's default seven-day multipart-upload abort. The rules
# are listed in the order R2 returns them, so plans do not show a reorder.
resource "cloudflare_r2_bucket_lifecycle" "shared" {
  for_each    = cloudflare_r2_bucket.shared
  account_id  = var.cloudflare_account_id
  bucket_name = each.value.name
  rules = [
    {
      id                                 = "abort-incomplete-multipart-uploads"
      enabled                            = true
      conditions                         = { prefix = "" }
      abort_multipart_uploads_transition = { condition = { type = "Age", max_age = 604800 } }
    },
    {
      id                        = "expire-retired-turbo-cache"
      enabled                   = true
      conditions                = { prefix = "turbo-cache/" }
      delete_objects_transition = { condition = { type = "Age", max_age = 86400 } }
    },
  ]
}
