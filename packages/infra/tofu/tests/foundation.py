"""Plan foundation with real provider schemas and mocked cloud responses."""

from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

tofu_root = Path(__file__).resolve().parents[1]
packages = tofu_root.parents[1]
env = dict(os.environ)
env.setdefault("TF_VAR_state_passphrase", "validation-only-passphrase-never-used-for-real-state")
tests = tofu_root / "tests/foundation.tftest.hcl"
# Runs before the first run block: mock providers, overrides and variables.
shared = tests.read_text().split('\nrun "', 1)[0]


def plan(directory, test, live=False):
    # Mirror sibling packages so the authentication relay schema resolves.
    mirror = Path(directory) / "packages"
    root = mirror / "infra/tofu/foundation"
    root.mkdir(parents=True)
    modules = root.parent / "modules"
    document = json.loads((tofu_root / "modules/inventory/inventory.tf.json").read_text())
    config = document["locals"]["inventory"]
    # Use local fixture code while exercising the same provider schema as production.
    workers = config["cloudflare"].setdefault("bundled_workers", {})
    workers["foundation-worker-fixture"] = {
        "domain": config["zone"],
        "domain_binding": "FLEET_DOMAIN",
        "compatibility_date": "2026-01-01",
        "durable_objects": {"FLEETS": "Fleet"},
        "migrations": {"new_tag": "v1", "new_sqlite_classes": ["Fleet"]},
        "rate_limits": {"CLAIMS_BY_IP": {"namespace_id": "1001", "limit": 5, "period": 60}},
        "bundle": {"revision": "0" * 40},
    }
    for worker in workers.values():
        worker["bundle"]["sha256"] = sha256(b"export default {};").hexdigest()
    if live:
        config["observability"]["live"] = True
    shutil.copytree(tofu_root / "modules", modules, ignore=shutil.ignore_patterns(".terraform"))
    (modules / "inventory/inventory.tf.json").write_text(json.dumps(document))
    (mirror / "auth-relay").symlink_to(packages / "auth-relay", target_is_directory=True)
    (mirror / "infra/homelab-dashboard").symlink_to(packages / "infra/homelab-dashboard", target_is_directory=True)
    for source in (tofu_root / "foundation").glob("*.tf"):
        # OpenTofu 1.13's mock providers panic on ImportResourceState. Only the
        # isolated test copy omits import blocks; production adoption retains them.
        text = re.sub(r"(?ms)^import \{\n.*?^\}\n", "", source.read_text())
        (root / source.name).write_text(text)
    for name in ["variables.tf.json", ".terraform.lock.hcl"]:
        shutil.copyfile(tofu_root / "foundation" / name, root / name)
    (root / "foundation.tftest.hcl").write_text(test)
    for args in [("init", "-backend=false", "-input=false", "-lockfile=readonly"), ("test", "-no-color")]:
        result = subprocess.run(
            [shutil.which("tofu"), "-chdir=" + str(root), *args],
            env=env, capture_output=True, text=True,
        )
        if result.returncode:
            raise RuntimeError(result.stdout[-6000:] + result.stderr[-6000:])
    print("\n".join(line for line in result.stdout.splitlines()
                    if line.startswith("foundation.tftest.hcl") or line.startswith("  run ")
                    or line.startswith("Success!")))


with tempfile.TemporaryDirectory(prefix="workspace-tofu-foundation-") as directory:
    plan(directory, tests.read_text())
with tempfile.TemporaryDirectory(prefix="workspace-tofu-foundation-live-") as directory:
    plan(directory, shared + "\n" + (tofu_root / "tests/foundation-observability.tftest.hcl").read_text(), live=True)
