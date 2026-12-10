# Run 48433404808 destroyed both Mockingbird Railway services and their
# chrisvouga.dev DNS records, but Railway cascade-deleted mockingbird-fleet's
# custom domain (03bb61aa-f184-4957-a3c6-f936bb3bb08b) before the provider
# could delete it, leaving one stale state entry that cannot be refreshed.
moved {
  from = module.retired_mockingbird_fleet.railway_custom_domain.this
  to   = railway_custom_domain.retired_mockingbird_fleet
}

removed {
  from = railway_custom_domain.retired_mockingbird_fleet
  lifecycle {
    destroy = false
  }
}
