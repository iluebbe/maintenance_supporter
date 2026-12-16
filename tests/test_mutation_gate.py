"""The mutation runner as a gate (``scripts/mutation_check.py``).

CI runs it over the pure-logic modules a pull request changed and holds
each to a score. Held here: which targets a change selects, when the run
fails, that the runner still finds and kills a real mutant end to end, and
and that every target names files that exist and a logic module (mutating
the coordinator or a surface would mostly measure the harness).
"""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest
import yaml

ROOT = Path(__file__).parent.parent
SCRIPT = ROOT / "scripts" / "mutation_check.py"
TARGETS = ROOT / "scripts" / "mutation_targets.json"


@pytest.fixture(scope="module")
def runner() -> Any:
    spec = importlib.util.spec_from_file_location("mutation_check", SCRIPT)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["mutation_check"] = module
    spec.loader.exec_module(module)
    return module


SOME = [
    {"module": "pkg/helpers/schedule.py", "tests": ["tests/test_schedule.py", "tests/test_anchor.py"]},
    {"module": "pkg/helpers/status.py", "tests": ["tests/test_status.py"]},
    {"module": "pkg/helpers/numbers.py", "tests": ["tests/test_numbers.py"]},
]


def _modules(entries: list[dict[str, Any]]) -> list[str]:
    return [entry["module"].rsplit("/", 1)[-1] for entry in entries]


def test_a_run_covers_what_the_change_touched(runner: Any) -> None:
    assert _modules(runner.select_targets(SOME, None, None)) == ["schedule.py", "status.py", "numbers.py"]
    assert _modules(runner.select_targets(SOME, "status", None)) == ["status.py"]
    assert _modules(runner.select_targets(SOME, None, {"pkg/helpers/status.py", "README.md"})) == ["status.py"]
    # A changed test of a target counts: it can stop seeing a mutant.
    assert _modules(runner.select_targets(SOME, None, {"tests/test_anchor.py"})) == ["schedule.py"]
    assert runner.select_targets(SOME, None, {"docs/x.md"}) == []
    assert runner.select_targets(SOME, None, set()) == [], "an empty change selects nothing, not everything"
    assert _modules(runner.select_targets(SOME, "numbers", {"pkg/helpers/status.py", "pkg/helpers/numbers.py"})) == ["numbers.py"]


def test_the_score_to_hold(runner: Any, capsys: pytest.CaptureFixture[str]) -> None:
    good = {"module": "a.py", "score": 92.0, "survivors": [{"line": 3, "mutation": "x"}]}
    edge = {"module": "b.py", "score": 80.0, "survivors": []}
    weak = {"module": "c.py", "score": 79.9, "survivors": [{"line": 1, "mutation": "y"}]}
    red = {"module": "d.py", "error": "baseline-red", "points": 4}

    assert runner.verdict([good, edge], 80, False) == 0
    assert "every module at or above 80%" in capsys.readouterr().out
    assert runner.verdict([good, weak], 80, False) == 1
    assert "BELOW 80%  c.py: 79.9%" in capsys.readouterr().out
    assert runner.verdict([good, red], 80, False) == 1, "red tests give no verdict to pass on"
    assert "NOT RUN  d.py" in capsys.readouterr().out
    assert runner.verdict([], 80, False) == 0, "nothing changed, nothing to hold"
    # Without a score to hold the run is the audit it was.
    assert runner.verdict([weak, red], None, False) == 0
    assert runner.verdict([good], None, True) == 1
    assert runner.verdict([edge], None, True) == 0


def test_the_runner_kills_a_mutant_and_names_a_survivor(runner: Any, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """End to end on a module of three lines, with the tests run in this
    process instead of a pytest per mutant."""
    module = tmp_path / "limit.py"
    module.write_text("def over(value, limit):\n    return value > limit\n", encoding="utf-8")
    original = module.read_text(encoding="utf-8")
    seen: list[str] = []

    def run_tests(test_files: list[str], timeout: int, *, strict: bool) -> str:
        namespace: dict[str, Any] = {}
        exec(module.read_text(encoding="utf-8"), namespace)  # the mutant under test
        seen.append(module.read_text(encoding="utf-8"))
        over = namespace["over"]
        ok = over(5, 3) is True and over(1, 3) is False
        if strict:
            ok = ok and over(3, 3) is False
        return "survived" if ok else "killed"

    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(runner, "_run_tests", lambda root, files, timeout: run_tests(files, timeout, strict=False))
    weak = runner.mutate_module("limit.py", ["test_limit.py"], 5)
    assert weak["total"] == 1 and weak["survivors"] == [{"line": 2, "mutation": weak["survivors"][0]["mutation"]}]
    assert weak["score"] == 0.0, "> for >= goes unseen without a test at the limit"
    assert module.read_text(encoding="utf-8") == original, "the module is put back"
    assert any(">=" in text for text in seen), "a mutant was written and run"

    monkeypatch.setattr(runner, "_run_tests", lambda root, files, timeout: run_tests(files, timeout, strict=True))
    strict = runner.mutate_module("limit.py", ["test_limit.py"], 5)
    assert (strict["killed"], strict["survivors"], strict["score"]) == (1, [], 100.0)
    assert runner.verdict([weak], 80, False) == 1 and runner.verdict([strict], 80, False) == 0


def test_jobs_work_in_copies_and_find_the_same(runner: Any, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """``--jobs``: every mutant runs once, in a copy, and the tree the run was
    started in is never written to."""
    package = tmp_path / "custom_components"
    package.mkdir()
    (package / "limit.py").write_text(
        "def inside(value, low, high):\n    return value > low and value < high\n\n\ndef far(value):\n    return value > 9\n",
        encoding="utf-8",
    )
    (package / "app.js").write_text("// not needed by a test", encoding="utf-8")
    (tmp_path / "tests").mkdir()
    monkeypatch.chdir(tmp_path)
    module = "custom_components/limit.py"
    original = (tmp_path / module).read_text(encoding="utf-8")
    written: list[str] = []

    def run_tests(root: Path, test_files: list[str], timeout: int) -> str:
        assert root != Path(), "a copy, not the tree itself"
        text = (root / module).read_text(encoding="utf-8")
        if text != original:
            written.append(text)
        namespace: dict[str, Any] = {}
        exec(text, namespace)  # the mutant under test
        inside = namespace["inside"]
        return "survived" if inside(2, 1, 3) and not inside(1, 1, 3) and not inside(3, 1, 3) else "killed"

    monkeypatch.setattr(runner, "_run_tests", run_tests)
    with runner.work_trees(3) as roots:
        assert len(set(roots)) == 3 and not any((root / "custom_components/app.js").exists() for root in roots)
        result = runner.mutate_module(module, ["tests/test_limit.py"], 5, roots)
        assert all((root / module).read_text(encoding="utf-8") == original for root in roots), "put back for the next module"
    assert not roots[0].exists(), "the copies are gone"
    assert len(written) == len(set(written)) == result["total"] == 5
    # Nothing asks about far(): its comparison and its limit survive, named in the order of the file.
    assert [row["line"] for row in result["survivors"]] == [6, 6] and result["killed"] == 3
    with runner.work_trees(1) as here:
        assert here == [Path()], "one job works in place"


def test_a_whole_run_from_the_command_line(tmp_path: Path) -> None:
    """The runner as CI calls it, on a package of one function: the real
    processes, the copies, the report and the exit code."""
    package = tmp_path / "custom_components" / "small"
    package.mkdir(parents=True)
    (package / "__init__.py").write_text("", encoding="utf-8")
    (package / "limit.py").write_text("def reached(value, limit):\n    return value >= limit\n\n\ndef next_one(n):\n    return n + 1\n", encoding="utf-8")
    tests = tmp_path / "tests"
    tests.mkdir()
    (tests / "test_limit.py").write_text(
        "from custom_components.small.limit import next_one, reached\n\n\n"
        "def test_limit():\n    assert reached(3, 3) and not reached(2, 3)\n    assert next_one(0) > 0\n",
        encoding="utf-8",
    )
    (tmp_path / "pytest.ini").write_text("[pytest]\nasyncio_mode = auto\n", encoding="utf-8")
    targets = tmp_path / "targets.json"
    targets.write_text(json.dumps([{"module": "custom_components/small/limit.py", "tests": ["tests/test_limit.py"]}]), encoding="utf-8")
    run = subprocess.run(
        [sys.executable, str(SCRIPT), "--targets", str(targets), "--jobs", "2", "--min-score", "80", "--report", "report.json"],
        cwd=tmp_path,
        capture_output=True,
        text=True,
        timeout=300,
    )
    assert (tmp_path / "report.json").is_file(), run.stdout + run.stderr
    report = json.loads((tmp_path / "report.json").read_text(encoding="utf-8"))[0]
    # ``>=`` and ``+`` are seen to change, ``1 -> 2`` is not.
    assert (report["total"], report["killed"], report["timeouts"]) == (3, 2, 0), run.stdout + run.stderr
    assert report["survivors"] == [{"line": 6, "mutation": "1 -> 2"}]
    assert run.returncode == 1 and "BELOW 80%" in run.stdout


def test_every_target_exists_and_is_a_logic_module() -> None:
    targets = json.loads(TARGETS.read_text(encoding="utf-8"))
    assert len({entry["module"] for entry in targets}) == len(targets), "a module is listed once"
    for entry in targets:
        module = ROOT / entry["module"]
        assert module.is_file(), entry["module"]
        inside = entry["module"].removeprefix("custom_components/maintenance_supporter/")
        assert inside.startswith(("helpers/", "models/", "domain/")), f"{inside}: not a logic module"
        assert entry["tests"], entry["module"]
        for test in entry["tests"]:
            assert (ROOT / test).is_file(), test


def test_ci_runs_the_gate_over_a_pull_requests_changes() -> None:
    workflow = yaml.safe_load((ROOT / ".github" / "workflows" / "tests.yaml").read_text(encoding="utf-8"))
    job = workflow["jobs"]["mutation"]
    assert job["if"] == "github.event_name == 'pull_request'"
    command = job["steps"][-1]["run"]
    assert "scripts/mutation_check.py" in command and "--changed-against" in command and "--min-score 80" in command
    assert "--jobs 4" in command, "the largest module alone takes over an hour one mutant at a time"
    checkout = next(step for step in job["steps"] if str(step.get("uses", "")).startswith("actions/checkout"))
    assert checkout["with"]["fetch-depth"] == 0, "the base branch must be there to compare with"
    assert job["continue-on-error"] is True, "it reports, by decision (2026-12-16)"


def test_a_weekly_run_covers_every_target() -> None:
    """A push to master passes no pull request; the weekly run looks at all
    modules, and keeps the list of survivors also when it is red."""
    workflow = yaml.safe_load((ROOT / ".github" / "workflows" / "mutation.yaml").read_text(encoding="utf-8"))
    triggers = workflow[True]  # YAML 1.1 reads the key "on" as true
    assert set(triggers) == {"schedule", "workflow_dispatch"}, "never on a push or a pull request"
    steps = workflow["jobs"]["mutation"]["steps"]
    command = next(step["run"] for step in steps if "mutation_check.py" in str(step.get("run", "")))
    assert "--targets scripts/mutation_targets.json" in command and "--min-score 80" in command
    assert "--jobs 4" in command, "more than 800 mutants: one at a time they outlast the job"
    assert "--only" not in command and "--changed-against" not in command
    upload = steps[-1]
    assert upload["if"] == "always()" and upload["with"]["path"] in command


def test_the_browser_test_of_the_dialogs_blocks() -> None:
    workflow = yaml.safe_load((ROOT / ".github" / "workflows" / "tests.yaml").read_text(encoding="utf-8"))
    steps = workflow["jobs"]["e2e-lifecycle"]["steps"]
    runs = [step for step in steps if "npm test" in str(step.get("run", "")) and "--project=" in str(step.get("run", ""))]
    assert any("--project=desktop-1400" in step["run"] and "--project=phone-390" in step["run"] for step in runs)
    assert not any(step.get("continue-on-error") for step in steps)
