# Retire Mockingbird platform infrastructure: the public-fleets Durable Object
# Worker, the pending emulates.dev Cloudflare zone and DNS records, and the
# mockingbird_fleet PostgreSQL schema. Docs now deploy directly from
# crvouga/mockingbird to Cloudflare Workers Static Assets on mockingbird.codes.
moved {
  from = cloudflare_workers_script.bundled["mockingbird-public-fleets"]
  to   = cloudflare_workers_script.retired_mockingbird_public_fleets
}

removed {
  from = cloudflare_workers_script.retired_mockingbird_public_fleets
  lifecycle {
    destroy = true
  }
}

moved {
  from = cloudflare_dns_record.domain["emulates.dev:fleet-control"]
  to   = cloudflare_dns_record.retired_emulates_dev["fleet-control"]
}

moved {
  from = cloudflare_dns_record.domain["emulates.dev:fleet-hosts"]
  to   = cloudflare_dns_record.retired_emulates_dev["fleet-hosts"]
}

moved {
  from = cloudflare_dns_record.domain["emulates.dev:spf"]
  to   = cloudflare_dns_record.retired_emulates_dev["spf"]
}

moved {
  from = cloudflare_dns_record.domain["emulates.dev:dmarc"]
  to   = cloudflare_dns_record.retired_emulates_dev["dmarc"]
}

# The first retirement apply (run 48430020592) destroyed the emulates.dev
# Cloudflare zone first, which cascade-deleted its DNS records and DNSSEC
# resource on Cloudflare. Cloudflare returns 403 for sub-resources under a
# deleted zone, so forget those already-deleted zone sub-resources from state.
removed {
  from = cloudflare_dns_record.retired_emulates_dev
  lifecycle {
    destroy = false
  }
}

moved {
  from = cloudflare_zone_dnssec.domain["emulates.dev"]
  to   = cloudflare_zone_dnssec.retired_emulates_dev
}

removed {
  from = cloudflare_zone_dnssec.retired_emulates_dev
  lifecycle {
    destroy = false
  }
}

moved {
  from = cloudflare_zone.domain["emulates.dev"]
  to   = cloudflare_zone.retired_emulates_dev
}

removed {
  from = cloudflare_zone.retired_emulates_dev
  lifecycle {
    destroy = true
  }
}

moved {
  from = postgresql_schema.application["mockingbird-fleet"]
  to   = postgresql_schema.retired_mockingbird_fleet
}

removed {
  from = postgresql_schema.retired_mockingbird_fleet
  lifecycle {
    destroy = true
  }
}
