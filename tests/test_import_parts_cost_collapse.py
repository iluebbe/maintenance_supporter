"""An imported history entry whose part links fall onto one part (migration
plan, phase 3; left over from the review 2026-12-06, M5).

An entry keeps one link per part. Two links of the file that reach the same
part (the part named once with its object and once without, or two parts of
one name landing on the one part that is here) become one, the last. The
entry's ``parts_cost`` was the sum over both and stayed: the entry said it
had used more than it holds, in every total that counts parts at their use.
"""

from __future__ import annotations

import json
from typing import Any

import pytest
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.const import CONF_TASKS
from custom_components.maintenance_supporter.helpers.object_names import object_named
from custom_components.maintenance_supporter.helpers.parts import MAX_CONSUMES_PER_TASK
from custom_components.maintenance_supporter.websocket.io import _links_fell_together, ws_import_json

from .conftest import call_ws_handler, make_global_entry, make_ws_connection, setup_integration

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")


def _at(hour: int) -> str:
    return f"2026-05-01T{hour:02d}:00:00+00:00"


async def _history(hass: HomeAssistant, entries: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    await setup_integration(hass, make_global_entry(hass))
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe"},
                "parts": [{"id": "p-oil", "name": "Oil", "stock": 9}, {"id": "p-rag", "name": "Rag", "stock": 9}],
                "tasks": [{"name": "Grease spindle", "interval_days": 30, "history": entries}],
            }
        ]
    }
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": "x", "json_content": json.dumps(payload)})
    await hass.async_block_till_done()
    assert conn.send_result.call_args[0][1]["created"] == 1
    lathe = object_named(hass, "Lathe")
    assert lathe is not None
    (task_id,) = lathe.data[CONF_TASKS]
    return {entry["timestamp"]: entry for entry in lathe.runtime_data.store.get_history(task_id)}


async def test_the_cost_is_counted_again_from_the_links_that_are_kept(hass: HomeAssistant) -> None:
    twice = [
        {"part_id": "p-oil", "name": "Oil", "quantity": 1, "unit_cost": 4.0},
        {"part_id": "p-rag", "name": "Rag", "quantity": 2, "unit_cost": 1.5},
        # The same oil again, naming its own object: one link, the last.
        {"entry_id": "old-lathe", "part_id": "p-oil", "name": "Oil", "quantity": 2.5, "unit_cost": 4.0},
    ]
    history = await _history(
        hass,
        [
            {"type": "completed", "timestamp": _at(8), "cost_basis": "use", "parts_cost": 17.0, "used_parts": twice},
            # Nothing fell together: the file's cost stays, whatever it says.
            {"type": "completed", "timestamp": _at(9), "cost_basis": "use", "parts_cost": 99.0, "used_parts": twice[:2]},
            # Fell together, but no link carries a price: the cost is the
            # file's own word and stays.
            {
                "type": "completed",
                "timestamp": _at(10),
                "cost_basis": "use",
                "parts_cost": 12.0,
                "used_parts": [{"part_id": "p-oil", "quantity": 1}, {"entry_id": "old-lathe", "part_id": "p-oil", "quantity": 2}],
            },
            # Fell together, and the entry had no cost: it gets none.
            {"type": "completed", "timestamp": _at(11), "used_parts": [twice[0], twice[2]]},
        ],
    )
    assert [(link["name"], link["quantity"]) for link in history[_at(8)]["used_parts"]] == [("Oil", 2.5), ("Rag", 2)]
    assert history[_at(8)]["parts_cost"] == 13.0  # 2.5 × 4 + 2 × 1.5, not the 17 of three links
    assert history[_at(9)]["parts_cost"] == 99.0
    assert len(history[_at(10)]["used_parts"]) == 1 and history[_at(10)]["parts_cost"] == 12.0
    assert len(history[_at(11)]["used_parts"]) == 1 and "parts_cost" not in history[_at(11)]


def test_what_counts_as_fallen_together() -> None:
    one = [{"part_id": "a"}]
    assert _links_fell_together([{"part_id": "a"}, {"part_id": "a"}], one)
    assert not _links_fell_together([{"part_id": "a"}], one)
    # What the entry never kept is not a link that fell away: junk, a link
    # without a part, and the links past the number an entry holds.
    assert not _links_fell_together(["junk", {"quantity": 2}, {"part_id": " "}, {"part_id": "a"}], one)
    many = [{"part_id": f"p{n}"} for n in range(MAX_CONSUMES_PER_TASK + 5)]
    assert not _links_fell_together(many, many[:MAX_CONSUMES_PER_TASK])
