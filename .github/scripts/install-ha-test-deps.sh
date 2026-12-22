#!/usr/bin/env bash
# The Home Assistant test + type-check environment for one CI leg (#144).
#
#   latest  the newest pytest-homeassistant-custom-component, pinned EXACTLY:
#           it pins the newest core, betas included, which is how breaking
#           changes surface here before they reach a user. Pinned so that a
#           resolver unable to install it fails loudly instead of quietly
#           settling on an older core (pip's python_requires filtering once
#           type-checked against stale stubs that way).
#   stable  HA_STABLE_PHT, the pht-cc release matching the current stable core.
#   minimum HA_MIN_PHT, the pht-cc release of the oldest core hacs.json
#           declares — a declared minimum nothing tests is a guess.
#
# holidays: the Workday integration's own dependency, so the real-`holidays`
# loop-safety tests (#87) run instead of skipping. voluptuous_serialize: HA
# 2026.9 stopped pulling it into the test env, but core still lazy-imports it
# for flow-schema serialization, which the options-flow test exercises.
set -euo pipefail
leg="${1:?usage: install-ha-test-deps.sh latest|stable|minimum}"
if [ "$leg" = "stable" ]; then
  pht="${HA_STABLE_PHT:?HA_STABLE_PHT is not set}"
elif [ "$leg" = "minimum" ]; then
  pht="${HA_MIN_PHT:?HA_MIN_PHT is not set}"
else
  pht=$(curl -sf --retry 3 https://pypi.org/pypi/pytest-homeassistant-custom-component/json \
    | python -c 'import json, sys; print(json.load(sys.stdin)["info"]["version"])')
fi
# uv is the installer, so it sees every job: pinned to a release that has been
# out for a week, bumped by hand (Dependabot does not read this script).
python -m pip install --quiet uv==0.13.5
uv pip install --system pytest pytest-cov pytest-xdist "pytest-homeassistant-custom-component==$pht" \
  mypy types-PyYAML babel pypdf holidays voluptuous_serialize
# hassil + home-assistant-intents: the Assist collision tests run our
# sentences next to Home Assistant's built-in ones, at exactly the versions
# this core's conversation integration pins (voice audit 2026-09-30).
conversation_reqs=$(python -c 'import json, pathlib, homeassistant.components as c; print(" ".join(json.loads((pathlib.Path(c.__path__[0]) / "conversation" / "manifest.json").read_text())["requirements"]))')
uv pip install --system $conversation_reqs
# habluetooth: pht-cc patches functions inside it for every test, and nothing in
# the packages above holds its version back. 10.0.0 (2026-12-20) dropped one of
# them and all tests of all legs failed in their setup. This core pins the
# version it runs with in its own constraints file: take that one.
constraints=$(python -c 'import pathlib, homeassistant as h; print(pathlib.Path(h.__path__[0]) / "package_constraints.txt")')
uv pip install --system --constraint "$constraints" habluetooth
python -c 'import homeassistant.const as c; print("Home Assistant", c.__version__, "via pht-cc", "'"$pht"'")'
