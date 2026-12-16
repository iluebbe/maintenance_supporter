#!/usr/bin/env python3
"""Minimal AST mutation-testing runner for the pure-logic helpers.

Why not mutmut: 2.5.1 crashes on Python 3.14 (glob API), and 3.x's
trampoline design both fights the pytest-homeassistant-custom-component
harness (its whole-suite stats run aborts) and removes the per-module test
selection this repo's speed depends on. ~200 lines under our control beat a
tool we'd have to fork; see docs/design/mutation-testing.md.

Usage (inside the dev container, on a WORK COPY — never on the bind mount):

    python scripts/mutation_check.py --targets scripts/mutation_targets.json
    python scripts/mutation_check.py --targets ... --only trigger_fallback

For every target module the runner enumerates mutation points, applies one
mutation at a time (writing ``ast.unparse`` output over the module), runs
ONLY the mapped test files, and restores the original afterwards. A test
failure (or timeout, counting as an infinite-loop kill) means the mutant is
KILLED; an exit code 0 means it SURVIVED — a spot the suite cannot see.

Mutation operators (deliberately conservative — no string mutations, they
would rewrite dict keys and produce noise, and no statement deletion):

* comparison flips:  > <-> >=,  < <-> <=,  == <-> !=,  in <-> not in,
  is <-> is not
* boolean flips:     and <-> or
* arithmetic flips:  + <-> -
* unary drop:        not X -> X
* loop flips:        continue <-> break (found by the cosmic-ray comparison:
  a break-for-continue swap survives unless a test puts an unreadable entity
  BEFORE a readable one in the same loop)
* constant flips:    True <-> False, integer/float n -> n + 1

Lines carrying ``# pragma: no mutate`` are skipped.

``--jobs N`` runs N mutants side by side, each job in a copy of its own; with
one job (the default) the module is mutated in place and put back. Home
Assistant is imported once and every mutant's tests run in a fork of that
process: importing it took several times longer than most modules' tests.

Exit code is 0 unless ``--fail-on-survivors`` is given and a mutant survived,
or ``--min-score N`` is given and a module scores below N percent (the gate
CI runs over the modules a pull request changed, ``--changed-against``).
"""

from __future__ import annotations

import argparse
import ast
import copy
import importlib.util
import json
import multiprocessing
import os
import shutil
import subprocess
import sys
import tempfile
import time
from collections import deque
from collections.abc import Iterator, Sequence
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path

# What a job's own copy of the repository holds, and what stays out of it.
_COPIED = ("custom_components", "tests", "pytest.ini", "pyproject.toml")
_NOT_COPIED = ("node_modules", "frontend-src", "__pycache__", "*.js", "*.map")

# What every run loads before it gets to the code under test. The test plugin
# comes before any part of Home Assistant: it patches some of them.
_PRELOADED = ["pytest", "pytest_homeassistant_custom_component.plugins", "homeassistant.components.recorder"]
_PYTEST_ARGS = ["-x", "-q", "-p", "no:cacheprovider", "--no-header"]

_COMPARE_FLIPS: dict[type[ast.cmpop], type[ast.cmpop]] = {
    ast.Gt: ast.GtE,
    ast.GtE: ast.Gt,
    ast.Lt: ast.LtE,
    ast.LtE: ast.Lt,
    ast.Eq: ast.NotEq,
    ast.NotEq: ast.Eq,
    ast.In: ast.NotIn,
    ast.NotIn: ast.In,
    ast.Is: ast.IsNot,
    ast.IsNot: ast.Is,
}
_BINOP_FLIPS: dict[type[ast.operator], type[ast.operator]] = {
    ast.Add: ast.Sub,
    ast.Sub: ast.Add,
}


def _no_mutate_lines(source: str) -> set[int]:
    return {
        i
        for i, line in enumerate(source.splitlines(), start=1)
        if "pragma: no mutate" in line
    }


def _iter_points(tree: ast.AST, skip_lines: set[int]) -> list[tuple[int, int | None, str]]:
    """Return (index, lineno, description) for every mutation point.

    CRITICAL: the enumeration must use the exact traversal the _Mutator
    uses (NodeTransformer's depth-first generic_visit) — a first version
    collected via ast.walk (breadth-first), which mis-addressed every index
    and scrambled the survivor line numbers. A collect-only _Mutator pass
    (target=-1) IS the same traversal by construction.
    """
    collector = _Mutator(target=-1, skip_lines=skip_lines)
    collector.visit(copy.deepcopy(tree))
    return [(i, ln, desc) for i, (ln, desc) in enumerate(collector.seen)]


class _Mutator(ast.NodeTransformer):
    """Apply exactly the target-index mutation (same enumeration as above)."""

    def __init__(self, target: int, skip_lines: set[int]) -> None:
        self.target = target
        self.skip_lines = skip_lines
        self.idx = 0
        self.applied = False
        # (lineno, description) per point, in THIS traversal's order — the
        # collect pass (target=-1) records them so indices line up exactly.
        self.seen: list[tuple[int | None, str]] = []
        self._lineno: int | None = None

    def _hit(self, desc: str) -> bool:
        self.seen.append((self._lineno, desc))
        hit = self.idx == self.target
        self.idx += 1
        if hit:
            self.applied = True
        return hit

    def visit(self, node: ast.AST) -> ast.AST:
        node = super().generic_visit(node)
        lineno = getattr(node, "lineno", None)
        if lineno in self.skip_lines:
            return node
        self._lineno = lineno
        if isinstance(node, ast.Compare):
            new_ops = []
            for op in node.ops:
                if type(op) in _COMPARE_FLIPS:
                    flip = _COMPARE_FLIPS[type(op)]
                    hit = self._hit(f"{type(op).__name__} -> {flip.__name__}")
                    new_ops.append(flip() if hit else op)
                else:
                    new_ops.append(op)
            node.ops = new_ops
        elif isinstance(node, ast.BoolOp):
            flip_name = "Or" if isinstance(node.op, ast.And) else "And"
            if self._hit(f"{type(node.op).__name__} -> {flip_name}"):
                node.op = ast.Or() if isinstance(node.op, ast.And) else ast.And()
        elif isinstance(node, ast.BinOp) and type(node.op) in _BINOP_FLIPS:
            flip2 = _BINOP_FLIPS[type(node.op)]
            if self._hit(f"{type(node.op).__name__} -> {flip2.__name__}"):
                node.op = flip2()
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            if self._hit("drop not"):
                return node.operand
        elif isinstance(node, ast.Continue):
            if self._hit("continue -> break"):
                return ast.Break()
        elif isinstance(node, ast.Break):
            if self._hit("break -> continue"):
                return ast.Continue()
        elif isinstance(node, ast.Constant):
            if node.value is True or node.value is False:
                if self._hit(f"{node.value} -> {not node.value}"):
                    node.value = not node.value
            elif isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
                if self._hit(f"{node.value} -> {node.value + 1}"):
                    node.value = node.value + 1
        return node


def _pytest_here(root: str, test_files: list[str]) -> None:
    """One run of the tests, in a process of its own that starts with
    ``_PRELOADED`` loaded (see :func:`_run_tests`)."""
    nowhere = os.open(os.devnull, os.O_WRONLY)
    os.dup2(nowhere, 1)
    os.dup2(nowhere, 2)
    os.chdir(root)
    sys.path.insert(0, root)  # as ``python -m pytest`` in that folder has it
    import pytest

    raise SystemExit(int(pytest.main([*test_files, *_PYTEST_ARGS])))


def _run_tests(root: Path, test_files: list[str], timeout: int) -> str:
    """'killed', 'survived' or 'timeout' for what is on disk under ``root``."""
    if "forkserver" not in multiprocessing.get_all_start_methods():  # Windows
        try:
            proc = subprocess.run(
                [sys.executable, "-m", "pytest", *test_files, *_PYTEST_ARGS],
                capture_output=True,
                timeout=timeout,
                cwd=root,
            )
        except subprocess.TimeoutExpired:
            return "timeout"
        return "survived" if proc.returncode == 0 else "killed"
    context = multiprocessing.get_context("forkserver")
    context.set_forkserver_preload(_PRELOADED)
    run = context.Process(target=_pytest_here, args=(str(root.resolve()), test_files))
    run.start()
    run.join(timeout)
    if run.is_alive():
        run.kill()
        run.join()
        return "timeout"
    return "survived" if run.exitcode == 0 else "killed"


def _write_module(path: Path, text: str) -> None:
    """``text`` as the module, and no bytecode of what stood there before: a
    file of the same size written within the same second would pass for it."""
    path.write_text(text, encoding="utf-8")
    Path(importlib.util.cache_from_source(str(path))).unlink(missing_ok=True)


@contextmanager
def work_trees(jobs: int) -> Iterator[list[Path]]:
    """Where the mutants are written: the current tree itself for one job,
    for more a copy per job, so that they run side by side."""
    if jobs <= 1:
        yield [Path()]
        return
    with tempfile.TemporaryDirectory(prefix="mutants-") as folder:
        roots = [Path(folder) / str(n) for n in range(jobs)]
        for root in roots:
            for name in _COPIED:
                source = Path(name)
                if source.is_dir():
                    shutil.copytree(source, root / name, ignore=shutil.ignore_patterns(*_NOT_COPIED))
                elif source.is_file():
                    shutil.copy2(source, root / name)
        yield roots


def mutate_module(module: str, test_files: list[str], timeout: int, roots: Sequence[Path] = (Path(),)) -> dict:
    """Run every mutant of ``module``, one at a time in each of ``roots``."""
    original = (roots[0] / module).read_text(encoding="utf-8")
    skip = _no_mutate_lines(original)
    tree = ast.parse(original)
    points = list(_iter_points(tree, skip))

    # Sanity: the mapped tests must PASS unmutated, or every result is noise.
    if _run_tests(roots[0], test_files, timeout) != "survived":
        print(f"!! {module}: mapped tests fail on the ORIGINAL code — fix the mapping first", flush=True)
        return {"module": module, "error": "baseline-red", "points": len(points)}

    waiting = deque(points)
    verdicts: list[tuple[int, int | None, str, str]] = []
    started = time.monotonic()

    def work(root: Path) -> None:
        path = root / module
        try:
            while waiting:
                try:
                    idx, lineno, desc = waiting.popleft()
                except IndexError:
                    return  # another job took the last one
                mutator = _Mutator(idx, skip)
                mutated_tree = mutator.visit(copy.deepcopy(tree))
                if not mutator.applied:
                    continue
                _write_module(path, ast.unparse(ast.fix_missing_locations(mutated_tree)))
                verdicts.append((idx, lineno, desc, _run_tests(root, test_files, timeout)))
        finally:
            _write_module(path, original)

    with ThreadPoolExecutor(len(roots)) as pool:
        for done in [pool.submit(work, root) for root in roots]:
            done.result()

    killed = sum(1 for *_, said in verdicts if said == "killed")
    timeouts = sum(1 for *_, said in verdicts if said == "timeout")
    survivors = [{"line": line, "mutation": desc} for _, line, desc, said in sorted(verdicts) if said == "survived"]
    elapsed = time.monotonic() - started
    total = len(verdicts)
    score = (killed + timeouts) / total * 100 if total else 100.0
    print(f"\n== {module}")
    print(f"   {total} mutants | killed {killed} (+{timeouts} by timeout) | "
          f"SURVIVED {len(survivors)} | score {score:.0f}% | {elapsed:.0f}s")
    for s in survivors:
        print(f"   SURVIVOR  {module}:{s['line']}  {s['mutation']}")
    sys.stdout.flush()
    return {
        "module": module,
        "total": total,
        "killed": killed,
        "timeouts": timeouts,
        "survivors": survivors,
        "score": round(score, 1),
    }


def changed_files(ref: str) -> set[str]:
    """The files that differ between ``ref`` and HEAD (from their merge base)."""
    diff = subprocess.run(
        ["git", "diff", "--name-only", f"{ref}...HEAD"],
        capture_output=True,
        text=True,
        check=True,
    )
    return {line.strip() for line in diff.stdout.splitlines() if line.strip()}


def select_targets(targets: list[dict], only: str | None, changed: set[str] | None) -> list[dict]:
    """The targets a run covers: all, those matching ``only``, and with
    ``changed`` those whose module or one of whose test files is in it (a
    changed test can stop seeing a mutant)."""
    selected = []
    for entry in targets:
        if only and only not in entry["module"]:
            continue
        if changed is not None and not ({entry["module"], *entry["tests"]} & changed):
            continue
        selected.append(entry)
    return selected


def verdict(results: list[dict], min_score: float | None, fail_on_survivors: bool) -> int:
    """The exit code: 1 below the score to hold, with red tests on the
    unchanged code under a score to hold, or with survivors when asked."""
    survivors = sum(len(r.get("survivors", [])) for r in results)
    print(f"\nTOTAL: {survivors} survivor(s) across {len(results)} module(s)")
    if min_score is not None:
        red = [r["module"] for r in results if r.get("error")]
        for module in red:
            print(f"NOT RUN  {module}: its tests fail on the unchanged code")
        below = [r for r in results if "score" in r and r["score"] < min_score]
        for r in below:
            print(f"BELOW {min_score:g}%  {r['module']}: {r['score']}%")
        if below or red:
            return 1
        print(f"every module at or above {min_score:g}%")
    return 1 if (fail_on_survivors and survivors) else 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--targets", required=True, help="JSON mapping file")
    ap.add_argument("--only", help="substring filter on the module path")
    ap.add_argument("--timeout", type=int, default=120, help="per-mutant pytest timeout (s)")
    ap.add_argument("--jobs", type=int, default=1, help="mutants to run side by side, each in a copy of its own")
    ap.add_argument("--report", help="write the JSON report here")
    ap.add_argument("--fail-on-survivors", action="store_true")
    ap.add_argument("--min-score", type=float, help="fail when a module scores below this percentage")
    ap.add_argument(
        "--changed-against",
        metavar="REF",
        help="only the target modules that differ from this git ref (a pull request's base)",
    )
    args = ap.parse_args()

    targets = json.loads(Path(args.targets).read_text(encoding="utf-8"))
    changed: set[str] | None = None
    if args.changed_against:
        changed = changed_files(args.changed_against)
    results = []
    selected = select_targets(targets, args.only, changed)
    if selected:
        with work_trees(args.jobs) as roots:
            for entry in selected:
                results.append(mutate_module(entry["module"], entry["tests"], args.timeout, roots))

    if args.report:
        Path(args.report).write_text(json.dumps(results, indent=2), encoding="utf-8")
    return verdict(results, args.min_score, args.fail_on_survivors)


if __name__ == "__main__":
    raise SystemExit(main())
