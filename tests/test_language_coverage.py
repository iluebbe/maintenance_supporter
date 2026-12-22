"""Every place that lists languages follows one list.

``tests/test_i18n.py`` names the languages once (``_EXPECTED_LANGUAGES``).
Until 2026-12-19 a table with a text per language was tied to that list by a
test of its own, written by whoever remembered. The region names hung on a
second list written by hand, the date formats, the helper that adds a text to
every locale file and two scripts on none: a pull request that brought a new
language as four files would have gone green without any of them.

So nothing is registered by hand here. The sources are searched for every
collection of language codes:

- Python: dict keys, sets, lists and tuples in the integration and scripts/,
  and dict keys that end in a language (``name_de``)
- TypeScript: lists and object keys in frontend-src/
- JSON: objects keyed by language under data/
- folders whose files or subfolders are named after languages
- the documents: a run of language codes in a sentence or a table
- the sources once more, as text: a comment or a docstring that lists the
  languages ("lang keys: de es fr …")

Each one names every language, or it stands in ``DECIDED`` with the languages
it leaves out and the reason. A ``DECIDED`` entry has to add up to the full
list, so a new language is a decision in every one of them, never an
oversight.
"""

from __future__ import annotations

import ast
import json
import os
import re
from collections.abc import Iterable, Iterator
from pathlib import Path
from typing import Any, NamedTuple

import pytest

from .test_docs_counts_in_sync import _LIVE_DOCS
from .test_i18n import _COMPONENT, _EXPECTED_LANGUAGES, _FRONTEND_LANGUAGES, _NATIVE_SCRIPTS

_ROOT = Path(__file__).resolve().parents[1]
_FRONTEND_SRC = _COMPONENT / "frontend-src"

#: Every language, as the tables spell it ("pt-br", "zh").
ALL: frozenset[str] = frozenset(_FRONTEND_LANGUAGES)

# A code as Home Assistant spells it ("pt-BR", "zh-Hans") or as the tables do,
# exactly: "DE" is a country.
_SPELLINGS: dict[str, str] = {code: code for code in ALL}
_SPELLINGS.update({code: code.lower().replace("zh-hans", "zh") for code in _EXPECTED_LANGUAGES})

_CODE = r"[a-z]{2}(?:-[A-Za-z]{2,4})?"
_CODE_SHAPED = re.compile(_CODE)
# Two codes are a remark ("pt" beside "pt-br"), three are a list.
_FEWEST = 3


class Found(NamedTuple):
    where: str
    line: int
    languages: frozenset[str]
    unknown: frozenset[str]


_LATIN = frozenset({"cs", "da", "de", "en", "es", "fi", "fr", "hu", "it", "nb", "nl", "pl", "pt", "pt-br", "sk", "sl", "sv", "tr"})

#: Lists that are a choice: the languages each one leaves out, and why.
#: Together with the list itself they have to be every language. Each code is
#: written out: "every language but these" would take a new one in unasked.
DECIDED: dict[str, tuple[frozenset[str], str]] = {
    "custom_components/maintenance_supporter/helpers/i18n.py:DECIMAL_COMMA_LANGUAGES": (
        frozenset({"en", "hi", "ja", "ko", "zh", "zh-hant"}),
        "these write a decimal point",
    ),
    "custom_components/maintenance_supporter/helpers/intent_speech.py:FEW_FORM_LANGUAGES": (
        frozenset({"da", "de", "en", "es", "fi", "fr", "hi", "hu", "it", "ja", "ko", "nb", "nl", "pt", "pt-br", "sk", "sl", "sv", "tr", "zh", "zh-hant"}),
        "their spoken answers have no form of their own for 2 to 4 (Slovenian has a dual besides: its answers are worded to fit any number)",
    ),
    "custom_components/maintenance_supporter/frontend-src/styles.ts:BLANK_BEFORE_PERCENT": (
        frozenset({"da", "en", "es", "hi", "hu", "it", "ja", "ko", "nb", "nl", "pl", "pt", "pt-br", "ru", "sl", "tr", "uk", "zh", "zh-hant"}),
        "Home Assistant writes their percent without a blank; the list mirrors its own",
    ),
    "custom_components/maintenance_supporter/assist_sentences/": (
        frozenset({"cs", "da", "fi", "hi", "hu", "ja", "ko", "nb", "pl", "pt", "pt-br", "ru", "sk", "sl", "sv", "tr", "uk", "zh", "zh-hant"}),
        "sentence patterns are written for six languages; every language has the answers",
    ),
    "custom_components/maintenance_supporter/helpers/intent_match.py:_FILLER": (
        frozenset({"cs", "hi", "hu", "ja", "ko", "pl", "ru", "sk", "sl", "uk", "zh", "zh-hant"}),
        "no article or connector of theirs stands in front of a spoken name; the English ones apply",
    ),
    "custom_components/maintenance_supporter/helpers/intent_match.py:_OTHERWISE": (
        frozenset({"cs", "da", "fi", "hi", "hu", "ja", "ko", "nb", "pl", "pt", "pt-br", "ru", "sk", "sl", "sv", "tr", "uk", "zh", "zh-hant"}),
        "the words that make a sentence no completion; only the six languages with sentence patterns bring sentences here",
    ),
    "custom_components/maintenance_supporter/helpers/intent_match.py:_ASKS_FIRST": (
        frozenset({"cs", "da", "fi", "hi", "hu", "ja", "ko", "nb", "pl", "pt", "pt-br", "ru", "sk", "sl", "sv", "tr", "uk", "zh", "zh-hant"}),
        "the verbs a question starts with, for the same six",
    ),
    "custom_components/maintenance_supporter/helpers/parts.py:_DEFAULT_SEARCH_TEMPLATES": (
        frozenset({"cs", "da", "en", "fi", "hi", "hu", "ko", "nb", "pt", "ru", "sk", "sl", "uk", "zh", "zh-hant"}),
        "no shop of the language's own: the search for a part goes to the general one",
    ),
    "scripts/build_template_history.py:LANGS": (
        frozenset({"sk", "sl", "zh-hant"}),
        "the table was frozen with 2.118: a later language has no earlier wording",
    ),
    # Which languages are not written in Latin letters: a text of theirs that
    # has Latin words and none of their own script is untranslated English.
    "tests/test_i18n.py:_NATIVE_SCRIPTS": (_LATIN, "written in Latin letters"),
    "scripts/add_locale_key.py:NATIVE_SCRIPTS": (_LATIN, "written in Latin letters"),
}

#: What looks like a list of languages and is something else.
NOT_LANGUAGES: dict[str, str] = {
    "custom_components/maintenance_supporter/frontend-src/styles.ts:case decimal_comma": "Intl locales that write 1.234,5: a number format of the profile",
    "custom_components/maintenance_supporter/frontend-src/styles.ts:case space_comma": "Intl locales that write 1 234,5: a number format of the profile",
}

#: The one list every other follows; this file's own records are judged
#: by adding up, not by being short.
_THE_LIST = "tests/test_i18n.py:_EXPECTED_LANGUAGES"
_THIS_FILE = "tests/test_language_coverage.py:"


def _languages(where: str, line: int, values: Iterable[Any]) -> Found | None:
    """*values* as a collection of languages, when that is what it is: all of
    them shaped like a code, and most of them codes of ours."""
    values = list(values)
    if len(values) < _FEWEST or not all(isinstance(v, str) and _CODE_SHAPED.fullmatch(v) for v in values):
        return None
    known = [v for v in values if v in _SPELLINGS]
    if len(known) < _FEWEST or len(known) * 2 < len(values):
        return None
    return Found(where, line, frozenset(_SPELLINGS[v] for v in known), frozenset(values) - set(known))


# ── Python ─────────────────────────────────────────────────────────────────

_SUFFIXED = re.compile(rf"(.+_)({_CODE})")


def _owner(node: ast.AST, parents: dict[ast.AST, ast.AST]) -> str:
    """The name a literal is assigned to, else the function it stands in."""
    current = node
    while current in parents:
        current = parents[current]
        if isinstance(current, (ast.Assign, ast.AnnAssign)):
            targets = current.targets if isinstance(current, ast.Assign) else [current.target]
            for target in targets:
                if isinstance(target, ast.Name):
                    return target.id
                if isinstance(target, ast.Attribute):
                    return target.attr
        if isinstance(current, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            return f"{current.name}()"
    return "<module>"


def _python_collections(path: Path, rel: str) -> Iterator[Found]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    parents = {child: node for node in ast.walk(tree) for child in ast.iter_child_nodes(node)}
    for node in ast.walk(tree):
        if isinstance(node, ast.Dict):
            parts = node.keys
        elif isinstance(node, (ast.Set, ast.List, ast.Tuple)):
            parts = node.elts
        else:
            continue
        values = [part.value for part in parts if isinstance(part, ast.Constant)]
        if len(values) != len(parts):
            continue
        where = f"{rel}:{_owner(node, parents)}"
        found = _languages(where, node.lineno, values)
        if found:
            yield found
        if isinstance(node, ast.Dict):
            # "name_de", "name_fr", …: fields that end in a language
            fields: dict[str, list[str]] = {}
            for value in values:
                match = _SUFFIXED.fullmatch(value) if isinstance(value, str) else None
                if match:
                    fields.setdefault(match.group(1), []).append(match.group(2))
            for prefix, codes in fields.items():
                found = _languages(f"{where}[{prefix}*]", node.lineno, codes)
                if found:
                    yield found


def _python_files() -> Iterator[tuple[Path, str]]:
    for folder in (_COMPONENT, _ROOT / "scripts"):
        for path in sorted(folder.rglob("*.py")):
            rel = path.relative_to(_ROOT).as_posix()
            if "/frontend-src/" not in rel and "__pycache__" not in rel:
                yield path, rel


# ── TypeScript ─────────────────────────────────────────────────────────────

_GAP = r"(?:\s|//[^\n]*\n|/\*.*?\*/)*"
_QUOTED = rf"""["']({_CODE})["']"""
_TS_LIST = re.compile(rf"""\[{_GAP}((?:{_QUOTED}{_GAP},{_GAP}){{2,}}(?:{_QUOTED}{_GAP},?{_GAP})?)\]""", re.S)
_TS_VALUE = r"""(?:"[^"\n]*"|'[^'\n]*'|`[^`]*`|\[[^\]]*\]|\{[^{}]*\}|[\w.$]+(?:\([^()]*\))?)"""
_TS_KEY = rf"""(?:["']({_CODE})["']|([a-z]{{2}}))\s*:\s*{_TS_VALUE}"""
_TS_OBJECT = re.compile(rf"""\{{{_GAP}((?:{_TS_KEY}{_GAP},{_GAP}){{2,}}(?:{_TS_KEY}{_GAP},?{_GAP})?)\}}""", re.S)
_TS_NAMED = re.compile(r"""(?:const|let|var)\s+([A-Za-z_$][\w$]*)|(case\s+)["']([\w-]+)["']""")


def _ts_owner(text: str, start: int) -> str:
    named = list(_TS_NAMED.finditer(text, max(0, start - 300), start))
    if not named:
        return "?"
    last = named[-1]
    return last.group(1) or f"case {last.group(3)}"


def _ts_collections(path: Path, rel: str) -> Iterator[Found]:
    text = path.read_text(encoding="utf-8", errors="replace")
    for match in _TS_LIST.finditer(text):
        codes = re.findall(_QUOTED, match.group(1))
        found = _languages(f"{rel}:{_ts_owner(text, match.start())}", text.count("\n", 0, match.start()) + 1, codes)
        if found:
            yield found
    for match in _TS_OBJECT.finditer(text):
        codes = [quoted or bare for quoted, bare in re.findall(_TS_KEY, match.group(1))]
        found = _languages(f"{rel}:{_ts_owner(text, match.start())}", text.count("\n", 0, match.start()) + 1, codes)
        if found:
            yield found


def _ts_files(*, tests: bool) -> Iterator[tuple[Path, str]]:
    for path in sorted(_FRONTEND_SRC.rglob("*.ts")):
        inside = path.relative_to(_FRONTEND_SRC).as_posix()
        if inside.startswith(("node_modules/", "locales/", "dist-ds/")) or inside.startswith("__tests__/") != tests:
            continue
        yield path, path.relative_to(_ROOT).as_posix()


# ── JSON, folders, documents ───────────────────────────────────────────────


def _json_collections(node: Any, where: str) -> Iterator[Found]:
    if isinstance(node, dict):
        found = _languages(where, 0, node)
        if found:
            yield found
        for value in node.values():
            yield from _json_collections(value, where)
    elif isinstance(node, list):
        for value in node:
            yield from _json_collections(value, where)


def _folder_collections() -> Iterator[Found]:
    for folder, subfolders, files in os.walk(_COMPONENT):
        subfolders[:] = sorted(name for name in subfolders if name not in ("node_modules", "__pycache__", "dist-ds"))
        names = [*subfolders, *(Path(name).stem for name in files)]
        codes = [name for name in names if name in _SPELLINGS]
        if len(codes) >= _FEWEST:
            where = Path(folder).relative_to(_ROOT).as_posix() + "/"
            yield Found(where, 0, frozenset(_SPELLINGS[code] for code in codes), frozenset())


_RUN = re.compile(rf"(?<![\w-])(?:{_CODE})(?![\w-])(?:[\s,`/|]+(?<![\w-])(?:{_CODE})(?![\w-])){{{_FEWEST - 1},}}")

#: Documents that describe the current state, and the forms a contributor
#: fills in.
_DOCUMENTS = (*_LIVE_DOCS, ".github/ISSUE_TEMPLATE/translation.yml")


def _prose_collections(rel: str, text: str) -> Iterator[Found]:
    """Codes written one after the other, as a sentence, a table cell or a
    comment lists them."""
    for match in _RUN.finditer(text):
        found = _languages(rel, text.count("\n", 0, match.start()) + 1, re.findall(rf"(?<![\w-])(?:{_CODE})(?![\w-])", match.group(0)))
        # a sentence may name a few codes as examples ("de, en, fr, …")
        if found and len(found.languages) * 2 > len(ALL):
            yield found


def _document_collections() -> Iterator[Found]:
    for rel in _DOCUMENTS:
        path = _ROOT / rel
        if path.exists():  # the dev container mounts no docs
            yield from _prose_collections(rel, path.read_text(encoding="utf-8"))


def _comment_collections() -> Iterator[Found]:
    """What a source file says about the languages next to its tables: a
    comment or a docstring that lists them goes stale like any other list,
    and no table check reads it. The tests' own files are read too."""
    tests = ((path, path.relative_to(_ROOT).as_posix()) for path in sorted((_ROOT / "tests").glob("*.py")))
    for path, rel in (*_python_files(), *_ts_files(tests=False), *_ts_files(tests=True), *tests):
        yield from _prose_collections(rel, path.read_text(encoding="utf-8"))


def _everything() -> Iterator[Found]:
    for path, rel in _python_files():
        yield from _python_collections(path, rel)
    # the one table of the tests that judges a language by what it is
    rel = "tests/test_i18n.py"
    yield from (found for found in _python_collections(_ROOT / rel, rel) if found.where == f"{rel}:_NATIVE_SCRIPTS")
    for path, rel in _ts_files(tests=False):
        yield from _ts_collections(path, rel)
    for path in sorted((_COMPONENT / "data").rglob("*.json")):
        rel = path.relative_to(_ROOT).as_posix()
        yield from _json_collections(json.loads(path.read_text(encoding="utf-8")), rel)
    yield from _folder_collections()
    yield from _document_collections()
    yield from _comment_collections()


# ── The gates ──────────────────────────────────────────────────────────────


def _complaints(everything: Iterable[Found]) -> list[str]:
    """One line per place and fault: a table of 979 entries that all lack
    the same language is one finding, not 979."""
    said: dict[tuple[str, str], list[int]] = {}
    for where, line, languages, unknown in everything:
        if where in NOT_LANGUAGES:
            continue
        if unknown:
            said.setdefault((where, f"names {sorted(unknown)}: no language of tests/test_i18n.py"), []).append(line)
        if where in DECIDED:
            left_out = DECIDED[where][0]
            undecided, both = sorted(ALL - languages - left_out), sorted(languages & left_out)
            if undecided:
                fault = f"is a choice nobody has made for {undecided}: add the language to the list, or to what DECIDED says the list leaves out"
                said.setdefault((where, fault), []).append(line)
            if both:
                said.setdefault((where, f"has {both}, which DECIDED says it leaves out"), []).append(line)
            continue
        # English is the key of a table of translations, or built in: a
        # collection without it is whole when it has every other language
        whole = ALL if "en" in languages else ALL - {"en"}
        if languages != whole:
            said.setdefault((where, f"lacks {sorted(whole - languages)}"), []).append(line)
    return [
        where + (f" (line {lines[0]})" if lines[0] else "") + (f", {len(lines)} entries:" if len(lines) > 1 else ":") + f" {fault}"
        for (where, fault), lines in said.items()
    ]


def test_every_list_of_languages_names_them_all() -> None:
    """A table, list, folder or sentence that names languages names every
    one, or is a choice recorded in ``DECIDED`` that leaves no language
    undecided."""
    everything = list(_everything())
    seen = {found.where for found in everything}
    base = "custom_components/maintenance_supporter/"
    for known in (
        "const.py:PANEL_TITLES",
        "templates_i18n.py:_T",
        "templates_i18n.py",  # the comment above the table that lists its keys
        "templates.py:TEMPLATE_CATEGORIES[name_*]",
        "frontend-src/helpers/locale-core.ts:SUPPORTED_LANGS",
        "frontend-src/styles.ts:map",
        "data/regions/names_i18n.json",
        "translations/",
        "assist_sentences/responses/",
    ):
        assert base + known in seen, f"the search no longer finds {known}"
    said = _complaints(everything)
    assert not said, (
        f"{len(said)} place(s) do not follow the list of languages. Give the language its entry there; "
        "where a list is a choice (who writes a decimal comma), record the choice in DECIDED:\n  " + "\n  ".join(sorted(said))
    )


def test_the_recorded_choices_are_still_there() -> None:
    """An entry whose list is gone or renamed guards nothing."""
    seen = {found.where for found in _everything()}
    # the dev container mounts no scripts/: what is not there is not judged
    gone = sorted(where for where in (set(DECIDED) | set(NOT_LANGUAGES)) - seen if (_ROOT / where.split(":")[0]).exists())
    assert not gone, gone
    assert all(why.strip() for _, why in DECIDED.values()) and all(why.strip() for why in NOT_LANGUAGES.values())


def test_a_choice_names_its_languages_one_by_one() -> None:
    """``ALL - {"cs", "pl"}`` as what a list leaves out would take a new
    language in without anyone deciding. The records are literals."""
    tree = ast.parse(Path(__file__).read_text(encoding="utf-8"))
    record = next(node.value for node in tree.body if isinstance(node, ast.AnnAssign) and getattr(node.target, "id", "") == "DECIDED")
    assert isinstance(record, ast.Dict)
    for key, value in zip(record.keys, record.values, strict=True):
        left_out = value.elts[0] if isinstance(value, ast.Tuple) else value
        named = isinstance(left_out, ast.Name) and left_out.id == "_LATIN"
        literal = isinstance(left_out, ast.Call) and getattr(left_out.func, "id", "") == "frozenset" and isinstance(left_out.args[0], ast.Set)
        assert named or literal, getattr(key, "value", key)


def test_no_test_keeps_a_list_of_all_languages_of_its_own() -> None:
    """Three tests carried one (the region names, the template categories,
    the task names of the integrations), so what they guarded followed their
    copy and not the list. A test that needs every language imports it from
    ``tests/test_i18n.py``; a frontend test reads ``NOTIFICATION_LANGUAGES``."""
    own: list[str] = []
    for path in sorted((_ROOT / "tests").rglob("*.py")):
        rel = path.relative_to(_ROOT).as_posix()
        own += [f"{found.where} (line {found.line})" for found in _python_collections(path, rel) if len(found.languages) * 2 > len(ALL) and found.where != _THE_LIST and not found.where.startswith(_THIS_FILE)]
    for path, rel in _ts_files(tests=True):
        own += [f"{found.where} (line {found.line})" for found in _ts_collections(path, rel) if len(found.languages) * 2 > len(ALL)]
    assert not own, own


def test_the_built_locale_files_are_the_source_files() -> None:
    """The panel reads frontend/locales/, the build copies them there. CI's
    comparison of the committed bundle with a fresh build is a ``git diff``,
    which does not see a file that was never committed: a new language's."""

    def texts(folder: Path) -> dict[str, bytes]:
        return {path.name: path.read_bytes().replace(b"\r\n", b"\n") for path in sorted(folder.glob("*.json"))}

    source, built = texts(_FRONTEND_SRC / "locales"), texts(_COMPONENT / "frontend" / "locales")
    assert sorted(built) == sorted(source), sorted(set(built) ^ set(source))
    stale = sorted(name for name in source if built[name] != source[name])
    assert not stale, f"rebuild the frontend: {stale}"


def test_the_helper_that_adds_a_text_judges_like_the_tests() -> None:
    """``scripts/add_locale_key.py`` refuses an untranslated value before the
    tests see it, with a table of its own: Korean was missing in it."""
    script = _ROOT / "scripts" / "add_locale_key.py"
    if not script.exists():
        pytest.skip("scripts/ not mounted in this environment (enforced in CI)")
    table = next(
        node.value
        for node in ast.parse(script.read_text(encoding="utf-8")).body
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "NATIVE_SCRIPTS"
    )
    assert ast.literal_eval(table) == {lang: pattern.pattern for lang, pattern in _NATIVE_SCRIPTS.items() if lang in ALL}


# ── The search itself ──────────────────────────────────────────────────────


def test_a_choice_is_whole_only_with_every_language_on_one_side(monkeypatch: pytest.MonkeyPatch) -> None:
    some = frozenset(sorted(ALL)[:5])
    rest = ALL - some
    monkeypatch.setitem(DECIDED, "a choice", (rest, "a reason"))
    assert _complaints([Found("a choice", 1, some, frozenset())]) == []
    new = sorted(some)[0]
    undecided = _complaints([Found("a choice", 1, some - {new}, frozenset())])
    assert len(undecided) == 1 and new in undecided[0] and "nobody has made" in undecided[0]
    taken = sorted(rest)[0]
    both = _complaints([Found("a choice", 1, some | {taken}, frozenset())])
    assert len(both) == 1 and taken in both[0] and "leaves out" in both[0]
    # a list that grew whole is no choice any more: its record has to go
    assert len(_complaints([Found("a choice", 1, ALL, frozenset())])) == 1


def test_the_search_sees_every_kind_of_place(tmp_path: Path) -> None:
    """What the gates above rest on: a list with a language missing is found
    in every form it is written in."""
    most = sorted(ALL - {"en"})[:-1]
    gone = sorted(ALL - {"en"})[-1]

    python = tmp_path / "tables.py"
    python.write_text(
        f"TABLE = {{{', '.join(f'{code!r}: 1' for code in most)}}}\n"
        f"CODES = frozenset({{{', '.join(repr(code) for code in most)}}})\n"
        f"FIELDS = {{{', '.join(repr('name_' + code) + ': 1' for code in most)}}}\n"
        f"def pick():\n    return [{', '.join(repr(code) for code in most)}]\n",
        encoding="utf-8",
    )
    found = {f.where: f for f in _python_collections(python, "tables.py")}
    assert set(found) == {"tables.py:TABLE", "tables.py:CODES", "tables.py:FIELDS[name_*]", "tables.py:pick()"}
    assert all(f.languages == ALL - {"en", gone} for f in found.values())

    script = tmp_path / "tables.ts"
    script.write_text(
        "const LIST = new Set<string>([\n  " + ", ".join(f'"{code}"' for code in most) + ",\n]);\n"
        "function f() {\n  const map: Record<string, string> = {\n    "
        + ", ".join((f'"{code}"' if "-" in code else code) + f': "{code}-XX"' for code in most[:5])
        + ",\n    // a remark between two rows\n    "
        + ", ".join((f'"{code}"' if "-" in code else code) + f': "{code}-XX"' for code in most[5:])
        + ",\n  };\n}\n",
        encoding="utf-8",
    )
    found = {f.where: f for f in _ts_collections(script, "tables.ts")}
    assert set(found) == {"tables.ts:LIST", "tables.ts:map"}
    assert all(f.languages == ALL - {"en", gone} for f in found.values())

    remark = f"# lang keys: {' '.join(most)} (en = source)\nTABLE = 1\n"
    assert [(f.where, f.line, f.languages) for f in _prose_collections("remark.py", remark)] == [("remark.py", 1, ALL - {"en", gone})]
    assert list(_prose_collections("remark.py", "# as in de, en, fr and it is so\n")) == []

    names = {"AT-1": {code: "x" for code in most}}
    assert [f.languages for f in _json_collections(names, "names.json")] == [ALL - {"en", gone}]

    said = _complaints([*found.values(), Found("names.json", 0, ALL - {gone}, frozenset({"xx"}))])
    assert len(said) == 4 and all(gone in line for line in said[:2]), said
    assert _complaints([Found("a", 1, ALL, frozenset()), Found("b", 1, ALL - {"en"}, frozenset())]) == []

    # what is no list of languages: weekdays, countries, two codes side by side
    assert _languages("x", 1, ["mo", "tu", "we", "th", "fr", "sa", "su"]) is None
    assert _languages("x", 1, ["DE", "AT", "CH"]) is None
    assert _languages("x", 1, ["pt", "pt-br"]) is None
