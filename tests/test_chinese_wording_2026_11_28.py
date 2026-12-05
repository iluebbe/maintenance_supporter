"""Chinese wording, round of 2026-11-28.

The Simplified Chinese had three kinds of gap against the English, found
while the Traditional Chinese was made from it:

- "object" written as the word for a Home Assistant device
- texts that stopped before the English did (a sentence, an example, a
  paragraph)
- the list's "Filter" written as the part one cleans

The first is checked for every text of both Chinese variants, the others for
the entries that had the gap.
"""

from __future__ import annotations

import re

import pytest

from .test_i18n import _FRONTEND_LOCALES, _TRANSLATIONS, _load, _strings

# (config flow file, panel file, the word(s) for a device)
VARIANTS = {
    "zh-Hans": ("zh-Hans.json", "zh.json", ("设备",)),
    "zh-Hant": ("zh-Hant.json", "zh-hant.json", ("裝置", "設備")),
}
_OBJECT = re.compile(r"\bobjects?\b", re.IGNORECASE)
# English words a "device" word may stand for beside an object
_DEVICE = re.compile(r"\b(device|appliance|equipment|machine|unit)s?\b", re.IGNORECASE)


def _texts(folder_file: tuple[str, str]) -> tuple[dict[str, str], dict[str, str]]:
    folder, name = folder_file
    base = _TRANSLATIONS if folder == "translations" else _FRONTEND_LOCALES
    return _strings(_load(base / "en.json")), _strings(_load(base / name))


@pytest.mark.parametrize("variant", VARIANTS)
@pytest.mark.parametrize("folder", ["translations", "locales"])
def test_an_object_is_not_called_a_device(variant: str, folder: str) -> None:
    flow, panel, device_words = VARIANTS[variant]
    english, chinese = _texts((folder, flow if folder == "translations" else panel))
    wrong = {
        key: chinese[key]
        for key, text in english.items()
        if key in chinese and _OBJECT.search(text) and not _DEVICE.search(text) and any(word in chinese[key] for word in device_words)
    }
    assert not wrong, f"the English says object, the Chinese says device: {wrong}"


@pytest.mark.parametrize("variant", VARIANTS)
def test_the_object_label_matches_the_objects_tab(variant: str) -> None:
    """A column head and a field label: the word the tab uses."""
    _, panel, _ = VARIANTS[variant]
    chinese = _load(_FRONTEND_LOCALES / panel)
    assert chinese["object"] == chinese["objects"] == chinese["qr_print_objects"]
    assert chinese["objects"] in chinese["qr_print_load"]


@pytest.mark.parametrize("variant", VARIANTS)
def test_the_flow_texts_say_all_the_english_says(variant: str) -> None:
    flow, _, _ = VARIANTS[variant]
    english, chinese = _texts(("translations", flow))

    until = chinese["options.step.edit_task.data_description.ends_until"]
    assert chinese["options.step.edit_task.data.ends_count"] in until, "it names the field that overrides it"

    assert chinese["options.step.opt_calendar.data_description.day"] == chinese["config.step.calendar.data_description.day"], (
        "one English text, one Chinese: the day is clamped to the month's length"
    )

    phases = chinese["options.step.edit_phases.data_description.phases_text"]
    assert re.search(r"（例如：[^）]+ / [^）]+ / [^）]+）", phases), "the example cycle"

    key = "issues.missing_global_entry.fix_flow.step.init.description"
    assert chinese[key].count("\n\n") == english[key].count("\n\n") == 2
    assert "**" in chinese[key].split("\n\n")[2], "the last paragraph names the Ignore button"


@pytest.mark.parametrize("variant", VARIANTS)
def test_the_action_hint_names_every_example_and_the_log_line(variant: str) -> None:
    _, panel, _ = VARIANTS[variant]
    hint = _load(_FRONTEND_LOCALES / panel)["on_complete_action_target_hint"]
    for part in ("button.press", "counter.increment", "input_button.press", "Referenced entities ... missing or not currently available"):
        assert part in hint


def test_the_list_filter_is_not_a_part() -> None:
    """Simplified Chinese: 过滤器 is the thing in a range hood."""
    chinese = _load(_FRONTEND_LOCALES / "zh.json")
    assert chinese["filter_label"] == chinese["qr_print_filter"] == chinese["beta_filters"] == "筛选"


def test_the_weibull_scale_is_a_scale() -> None:
    """尺度 (scale), not 尺寸 (size)."""
    name = "entity.sensor.maintenance_task.state_attributes.weibull_eta.name"
    assert "尺度" in _strings(_load(_TRANSLATIONS / "zh-Hans.json"))[name]
    assert "尺度" in _strings(_load(_TRANSLATIONS / "zh-Hant.json"))[name]
