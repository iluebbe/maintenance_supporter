"""The release ZIP: what HACS installs, built on every CI run.

``hacs.json`` declares ``zip_release``, so a release is exactly the content of
``maintenance_supporter.zip``. Until 2.125.1 the workflow zipped the whole
integration folder, the 516 files of ``frontend-src/`` included: TypeScript
sources, 285 test files and browser scripts that Home Assistant never loads.
The ZIP was only ever built by the release itself, so nothing saw it before.

``scripts/build_release_zip.py`` builds it now, for the workflow and for
these tests.
"""

from __future__ import annotations

import importlib.util
import json
import sys
import zipfile
from pathlib import Path
from types import ModuleType

import pytest

from .test_i18n import _COMPONENT, _EXPECTED_LANGUAGES, _FRONTEND_LANGUAGES

_ROOT = Path(__file__).resolve().parents[1]
_SCRIPT = _ROOT / "scripts" / "build_release_zip.py"
_WORKFLOW = _ROOT / ".github" / "workflows" / "release-zip.yaml"


def _builder() -> ModuleType:
    if not _SCRIPT.exists():
        pytest.skip("scripts/ not mounted in this environment (enforced in CI)")
    spec = importlib.util.spec_from_file_location("build_release_zip", _SCRIPT)
    assert spec and spec.loader
    if spec.name not in sys.modules:
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
    return sys.modules[spec.name]


@pytest.fixture(scope="module")
def release(tmp_path_factory: pytest.TempPathFactory) -> tuple[Path, set[str]]:
    target = tmp_path_factory.mktemp("release") / "maintenance_supporter.zip"
    names = _builder().build(target)
    with zipfile.ZipFile(target) as archive:
        assert archive.testzip() is None
        assert sorted(archive.namelist()) == sorted(names)
    return target, set(names)


def test_the_integration_sits_at_the_zip_root(release: tuple[Path, set[str]]) -> None:
    target, names = release
    for name in ("manifest.json", "__init__.py", "strings.json", "services.yaml", "icons.json"):
        assert name in names
    with zipfile.ZipFile(target) as archive:
        shipped = json.loads(archive.read("manifest.json"))
    assert shipped == json.loads((_COMPONENT / "manifest.json").read_text(encoding="utf-8"))


def test_nothing_that_only_development_needs_ships(release: tuple[Path, set[str]]) -> None:
    _, names = release
    assert not [name for name in names if name.startswith("frontend-src/")], "the TypeScript sources and their tests"
    for part in ("__pycache__", "node_modules", "__tests__"):
        assert not [name for name in names if part in name.split("/")], part
    assert not [name for name in names if name.endswith((".pyc", ".pyo", ".ts", ".map"))]
    # browser scripts for development end in .mjs; the two that ship are the PDF reader
    assert {name for name in names if name.endswith(".mjs")} == {"frontend/vendor/pdf.min.mjs", "frontend/vendor/pdf.worker.min.mjs"}


def test_every_python_module_ships(release: tuple[Path, set[str]]) -> None:
    _, names = release
    modules = {path.relative_to(_COMPONENT).as_posix() for path in _COMPONENT.rglob("*.py") if "frontend-src" not in path.parts}
    assert modules and modules <= names


def test_the_built_frontend_ships_whole(release: tuple[Path, set[str]]) -> None:
    """The panel, the cards, the strategy, every chunk they load and the
    texts of every language. A missing chunk is a panel that never opens."""
    _, names = release
    built = {path.relative_to(_COMPONENT).as_posix() for path in (_COMPONENT / "frontend").rglob("*") if path.is_file() and "__pycache__" not in path.parts}
    assert built <= names
    for bundle in ("maintenance-panel.js", "maintenance-card.js", "maintenance-calendar-card.js", "maintenance-strategy-shim.js"):
        assert f"frontend/{bundle}" in names
    for language in _FRONTEND_LANGUAGES:
        assert f"frontend/locales/{language}.json" in names, language


def test_the_texts_of_every_language_ship(release: tuple[Path, set[str]]) -> None:
    _, names = release
    for language in _EXPECTED_LANGUAGES:
        assert f"translations/{language}.json" in names, language
    for language in _FRONTEND_LANGUAGES:
        assert f"assist_sentences/responses/{language}.json" in names, language
        # what a reminder and a calendar event say (helpers/string_tables.py)
        assert f"data/notification_strings/{language}.json" in names, language
        assert f"data/calendar_strings/{language}.json" in names, language
    sentences = {path.relative_to(_COMPONENT).as_posix() for path in (_COMPONENT / "assist_sentences").rglob("*.yaml")}
    assert sentences and sentences <= names, "without them the classic voice agent matches none of our intents"


def test_the_data_files_ship(release: tuple[Path, set[str]]) -> None:
    _, names = release
    data = {path.relative_to(_COMPONENT).as_posix() for path in (_COMPONENT / "data").rglob("*") if path.is_file() and "__pycache__" not in path.parts}
    assert {"data/climate/koppen_0p5.bin", "data/climate/temp_1p0.bin"} <= data <= names


def test_caches_of_a_working_copy_stay_out(tmp_path: Path) -> None:
    """A clean checkout has none of these; a developer's folder does."""
    root = tmp_path / "maintenance_supporter"
    for file in (
        "manifest.json",
        "helpers/parts.py",
        "helpers/__pycache__/parts.cpython-314.pyc",
        "frontend/maintenance-panel.js",
        "frontend/node_modules/left/index.js",
        "frontend-src/maintenance-panel.ts",
        "frontend-src/__tests__/panel.test.ts",
        "frontend-src/node_modules/lit/index.js",
        "data/frontend-src/kept.json",
        "stray.pyc",
    ):
        (root / file).parent.mkdir(parents=True, exist_ok=True)
        (root / file).write_text("x", encoding="utf-8")
    names = _builder().build(tmp_path / "out.zip", root)
    # only the folder at the integration's root is the source folder
    assert names == ["data/frontend-src/kept.json", "frontend/maintenance-panel.js", "helpers/parts.py", "manifest.json"]


def test_the_release_workflow_builds_with_the_script() -> None:
    if not _WORKFLOW.exists():
        pytest.skip(".github/ not mounted in this environment (enforced in CI)")
    workflow = _WORKFLOW.read_text(encoding="utf-8")
    assert "python3 scripts/build_release_zip.py" in workflow
    assert "zip -r" not in workflow, "the whole folder, the sources included"
