# Personal CLI

`personal` is this repository's command for platform and workstation
operations. It runs from the checkout (`bun run personal …`, or the launcher
`bun run personal:install` puts on PATH) and is no longer published.

| Command       | Scope                                                    |
| ------------- | -------------------------------------------------------- |
| `infra-*`     | Platform operations: health, domains, Vault, passwords   |
| `workstation` | This machine's tools, network and launcher               |
| `commands`    | Command catalog plus the agent usage contract (`--json`) |

Fleet machines, T3 provider instances and the CLI proxy are managed by
[homelab](https://github.com/crvouga/homelab), not by this CLI. Run them
from the checkout with `bash scripts/dev/project-action.sh fleet-sync`
(`homelab converge`; also `fleet-preview`, `fleet-status`, `fleet-health`,
`fleet-repair`, `infra-cliproxy` for `proxy`), or with `bun run fleet <command>`.

```sh
bun run personal                      # help
bun run personal commands --json      # catalog for agents
bun run personal workstation tools check
bun run personal infra-vault run --config dev -- COMMAND
```

The checkout is `--workspace`, `PERSONAL_WORKSPACE`, the closest `mise.toml`,
then the current directory.
