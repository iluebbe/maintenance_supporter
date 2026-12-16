"""The texts the integration writes itself, per language, shipped as JSON.

Home Assistant's translation files cover what its own frontend renders (the
config flows, entity names, exceptions). The reminder pushed to a phone and
the description of a calendar event are written by this integration, in the
notification language or in Home Assistant's, and their texts were two dict
literals in Python (1,180 lines of ``notification_manager.py``, 460 of
``calendar.py``). They live in ``data/<table>/<language>.json`` now, one file
per language like the Assist responses, so a translator works on one file
and touches no code.

Reading a file blocks, and the texts are needed in the event loop: a push is
written there, and so is the calendar's state. The setup path therefore reads
a table in the executor before anything can ask for it (:func:`async_load`:
the notification manager when it loads its bookkeeping, the calendar platform
before it adds its entity). From then on a text is a dict lookup.

A table that is asked before anything loaded it (a unit test that calls a
formatter directly, a script) reads its files on the spot. That is fine
outside the event loop, and the integration once set up never relies on it:
``tests/test_string_tables.py`` sets it up from a cold cache and fails on a
read in the loop.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator, Mapping
from pathlib import Path

from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def _read_table(folder: Path) -> dict[str, dict[str, str]]:
    """Blocking read of one table: every ``<language>.json`` in ``folder``.

    A file that cannot be read costs its language (which then reads English,
    see :func:`.i18n.format_text`) and not the setup.
    """
    table: dict[str, dict[str, str]] = {}
    if not folder.is_dir():
        _LOGGER.warning("No texts found at %s", folder)
        return table
    for path in sorted(folder.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                raise TypeError("not a JSON object")
        except (OSError, ValueError, TypeError):
            _LOGGER.warning("Could not read the texts in %s", path, exc_info=True)
            continue
        table[path.stem] = {str(key): str(value) for key, value in data.items()}
    return table


class StringTable(Mapping[str, Mapping[str, str]]):
    """One table, ``language -> key -> text``, from ``data/<name>/``.

    Read-only, and a ``Mapping`` instead of a dict on purpose: every way of
    reading one (``table["de"]``, ``in``, ``get``, iterating, ``set(table)``)
    goes through the three methods at the bottom, so none of them can see the
    table before its files were read.
    """

    def __init__(self, name: str) -> None:
        self.name = name
        self._languages: dict[str, dict[str, str]] | None = None

    @property
    def loaded(self) -> bool:
        """Whether the files were read (by :func:`async_load` or on demand)."""
        return self._languages is not None

    def load(self) -> None:
        """Read the files, once (blocking: run it in the executor)."""
        self._table()

    def _table(self) -> dict[str, dict[str, str]]:
        languages = self._languages
        if languages is None:
            languages = self._languages = _read_table(DATA_DIR / self.name)
        return languages

    def __getitem__(self, language: str) -> Mapping[str, str]:
        return self._table()[language]

    def __iter__(self) -> Iterator[str]:
        return iter(self._table())

    def __len__(self) -> int:
        return len(self._table())


def _load(tables: list[StringTable]) -> None:
    for table in tables:
        table.load()


async def async_load(hass: HomeAssistant, *tables: StringTable) -> None:
    """Read ``tables`` in the executor, each once per process."""
    cold = [table for table in tables if not table.loaded]
    if cold:
        await hass.async_add_executor_job(_load, cold)
