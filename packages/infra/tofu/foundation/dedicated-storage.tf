# A dedicated store either owns its bucket or names a shared bucket and keeps
# to its key prefix there. R2 tokens cannot be scoped to a prefix, so a store
# on a shared bucket gets a token for that whole bucket.
locals {
  shared_bucket_names = toset([for store in local.config.object_stores : store.bucket])
  own_bucket_stores   = { for id, store in local.config.dedicated_object_stores : id => store if !contains(local.shared_bucket_names, store.bucket) }
}

resource "cloudflare_r2_bucket" "dedicated" {
  for_each   = local.own_bucket_stores
  account_id = var.cloudflare_account_id
  name       = each.value.bucket
  lifecycle { prevent_destroy = true }
}

resource "cloudflare_account_token" "dedicated_storage" {
  for_each   = local.config.dedicated_object_stores
  account_id = var.cloudflare_account_id
  name       = each.key
  policies = [{
    effect            = "allow"
    permission_groups = [{ id = one(data.cloudflare_api_token_permission_groups_list.r2.result).id }]
    resources         = jsonencode({ "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${each.value.bucket}" = "*" })
  }]
  depends_on = [cloudflare_r2_bucket.dedicated, cloudflare_r2_bucket.shared]
}

output "dedicated_object_store_keys" {
  sensitive = true
  value = { for id, token in cloudflare_account_token.dedicated_storage : id => {
    access_key_id = token.id, secret_access_key = sha256(token.value)
  } }
}
