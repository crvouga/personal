# Retire Mockingbird Railway services and their chrisvouga.dev DNS records while
# keeping prevent_destroy intact on active services.
moved {
  from = module.service["mockingbird-docs"]
  to   = module.retired_mockingbird_docs
}

removed {
  from = module.retired_mockingbird_docs
  lifecycle {
    destroy = true
  }
}

moved {
  from = module.service["mockingbird-fleet"]
  to   = module.retired_mockingbird_fleet
}

removed {
  from = module.retired_mockingbird_fleet
  lifecycle {
    destroy = true
  }
}
