# Adopt the complete live policy, including the owner's immediate SSH mitigation.
# Narrowing SSH authorization is a separate rollout: do not restore check rules
# or change device ownership before the client recovery path is available.
provider "tailscale" {
  api_key = jsondecode(var.vault_inputs).secrets.prd.TAILSCALE_API_TOKEN
}

resource "tailscale_acl" "fleet" {
  acl                        = sensitive(file("${path.module}/tailscale-policy.json"))
  overwrite_existing_content = false
  reset_acl_on_destroy       = false

  lifecycle {
    prevent_destroy = true
  }
}

import {
  to = tailscale_acl.fleet
  id = "acl"
}
