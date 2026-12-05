"""Build ``maintenance_supporter.zip``, the file HACS installs.

``hacs.json`` declares ``zip_release``, so HACS unpacks this ZIP into
``custom_components/maintenance_supporter`` and has no other source. Its
content is the integration folder at the ZIP root, without what only
development needs:

* ``frontend-src/``: the TypeScript sources, their tests and the browser
  scripts. Home Assistant loads the built ``frontend/`` only. Up to 2.125.1
  the whole folder went out with every release (516 files, 5.6 MB).
* caches and dependencies a working copy may hold (``__pycache__``,
  ``node_modules``, compiled Python).

The release workflow (``.github/workflows/release-zip.yaml``) calls this
script. ``tests/test_release_zip.py`` builds the ZIP on every CI run, so a
file that is missing, or one that should not ship, is seen before a release
and not by it.

    py -X utf8 scripts/build_release_zip.py [target.zip]
"""

from __future__ import annotations

import os
import sys
import zipfile
from pathlib import Path, PurePosixPath

INTEGRATION = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"

#: Folders at the integration's root that only development needs.
DEV_ONLY = frozenset({"frontend-src"})
#: Folders a working copy may hold at any depth; a clean checkout has none.
CACHES = frozenset({"__pycache__", "node_modules"})
COMPILED = (".pyc", ".pyo")


def release_files(root: Path = INTEGRATION) -> list[PurePosixPath]:
    """Every file that ships, relative to the integration folder, sorted."""
    files: list[PurePosixPath] = []
    for folder, subfolders, names in os.walk(root):
        relative = Path(folder).relative_to(root)
        at_root = not relative.parts
        # prune in place: a node_modules tree is never walked
        subfolders[:] = sorted(name for name in subfolders if name not in CACHES and not (at_root and name in DEV_ONLY))
        files.extend(PurePosixPath(relative.as_posix()) / name for name in names if not name.endswith(COMPILED))
    return sorted(files)


def build(target: Path, root: Path = INTEGRATION) -> list[str]:
    """Write the ZIP and return the names in it."""
    names: list[str] = []
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file in release_files(root):
            archive.write(root / file, file.as_posix())
            names.append(file.as_posix())
    return names


def main() -> int:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("maintenance_supporter.zip")
    names = build(target)
    if "manifest.json" not in names:
        print("manifest.json is not at the ZIP root", file=sys.stderr)
        return 1
    print(f"{target}: {len(names)} files, {target.stat().st_size / 1_000_000:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
