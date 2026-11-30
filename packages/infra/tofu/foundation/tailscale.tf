# Adopt the complete live policy, including the owner's immediate SSH mitigation.
# Narrowing SSH authorization is a separate rollout: do not restore check rules
# or change device ownership before the client recovery path is available.
provider "tailscale" {
  api_key = jsondecode(var.vault_inputs).secrets.prd.TAILSCALE_API_TOKEN
}

resource "tailscale_acl" "fleet" {
  # Leave optional overwrite/reset switches unset: their safe default is false,
  # and setting them explicitly forces an unnecessary update after import.
  acl = sensitive(<<-POLICY
{
	"tagOwners": {
		"tag:mac-studio-ssh": ["autogroup:admin"],
		"tag:ai-proxy":       ["crvouga@gmail.com"],
		"tag:ai-client":      ["crvouga@gmail.com"]
	},
	"ipsets": {"ipset:except-mac-studio-ssh": [
		"add 0.0.0.0/1",
		"add 128.0.0.0/1",
		"add ::/1",
		"add 8000::/1",
		"remove 100.66.35.50",
		"remove fd7a:115c:a1e0::ac36:2333",
		"remove 100.94.28.4",
		"remove fd7a:115c:a1e0::5001:1cdc"
	]},
	"grants": [
		{
			"src": ["*"],
			"dst": ["100.94.28.4", "fd7a:115c:a1e0::5001:1cdc"],
			"ip":  ["tcp:1-2221", "tcp:2223-65535", "udp:*", "1:*", "58:*"]
		},
		{
			"src": ["100.84.75.20", "fd7a:115c:a1e0::c836:4b15"],
			"dst": ["100.94.28.4", "fd7a:115c:a1e0::5001:1cdc"],
			"ip":  ["tcp:2222"]
		},
		{"src": ["*"], "dst": ["ipset:except-mac-studio-ssh"], "ip": ["*"]},
		{
			"src": ["*"],
			"dst": ["100.66.35.50", "fd7a:115c:a1e0::ac36:2333"],
			"ip":  ["tcp:1-21", "tcp:23-65535", "udp:*", "1:*", "58:*"]
		},
		{
			"src": ["100.84.75.20"],
			"dst": ["100.66.35.50", "fd7a:115c:a1e0::ac36:2333"],
			"ip":  ["tcp:22"]
		},
		{
			"src": ["crvouga@gmail.com", "tag:ai-client", "tag:mac-studio-ssh"],
			"dst": ["svc:ai-proxy"],
			"ip":  ["tcp:443"]
		}
	],
	"ssh": [{
		"action": "accept",
		"src":    ["autogroup:member"],
		"dst":    ["autogroup:self"],
		"users":  ["autogroup:nonroot", "root"]
	}, {
		"action": "accept",
		"src":    ["crvouga@gmail.com"],
		"dst":    ["tag:mac-studio-ssh"],
		"users":  ["chrisvouga"]
	}],
	"tests": [{"src": "100.84.75.20", "proto": "tcp", "accept": ["100.94.28.4:2222"]}, {
		"src":    "100.66.35.50",
		"proto":  "tcp",
		"deny":   ["100.94.28.4:2222"],
		"accept": ["100.94.28.4:22", "100.94.28.4:2223"]
	}, {
		"src":   "fd7a:115c:a1e0::ac36:2333",
		"proto": "tcp",
		"deny":  ["[fd7a:115c:a1e0::5001:1cdc]:2222"]
	}, {
		"src":    "100.84.75.20",
		"proto":  "tcp",
		"accept": ["100.66.35.50:22", "100.66.35.50:23"]
	}, {
		"src":    "100.94.28.4",
		"proto":  "tcp",
		"deny":   ["100.66.35.50:22"],
		"accept": ["100.66.35.50:23", "100.84.75.20:22"]
	}],
	"sshTests": [{
		"src":    "crvouga@gmail.com",
		"dst":    ["tag:mac-studio-ssh"],
		"deny":   ["root", "nobody"],
		"accept": ["chrisvouga"]
	}],
	"nodeAttrs":     [{"target": ["autogroup:member"], "attr": ["funnel"]}],
	"autoApprovers": {"services": {"svc:ai-proxy": ["tag:ai-proxy"]}}
}
POLICY
  )

  lifecycle {
    prevent_destroy = true
  }
}

import {
  to = tailscale_acl.fleet
  id = "acl"
}
