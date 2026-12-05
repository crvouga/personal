# Delete the retired Gamezilla records while retaining the guard on active DNS.
moved {
  from = cloudflare_dns_record.domain["gamezilla.app:aaaa-0e8d2a4492bfff94"]
  to   = cloudflare_dns_record.retired["gamezilla.app:aaaa-0e8d2a4492bfff94"]
}

moved {
  from = cloudflare_dns_record.domain["gamezilla.app:aaaa-54b29a337bd7d3b6"]
  to   = cloudflare_dns_record.retired["gamezilla.app:aaaa-54b29a337bd7d3b6"]
}

moved {
  from = cloudflare_dns_record.domain["gamezilla.app:aaaa-d3dca6627625ab3a"]
  to   = cloudflare_dns_record.retired["gamezilla.app:aaaa-d3dca6627625ab3a"]
}

moved {
  from = cloudflare_dns_record.domain["gamezilla.app:cname-8c528b048396effb"]
  to   = cloudflare_dns_record.retired["gamezilla.app:cname-8c528b048396effb"]
}

moved {
  from = cloudflare_dns_record.domain["gamezilla.app:cname-aa22fd4baba4f989"]
  to   = cloudflare_dns_record.retired["gamezilla.app:cname-aa22fd4baba4f989"]
}

moved {
  from = cloudflare_dns_record.domain["gamezilla.app:cname-c172393c318050dd"]
  to   = cloudflare_dns_record.retired["gamezilla.app:cname-c172393c318050dd"]
}

moved {
  from = cloudflare_dns_record.domain["gamezilla.app:cname-dd97fa1e255b24cb"]
  to   = cloudflare_dns_record.retired["gamezilla.app:cname-dd97fa1e255b24cb"]
}

removed {
  from = cloudflare_dns_record.retired
  lifecycle { destroy = true }
}
