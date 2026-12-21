# Rescue team-to-call dispatch planner (skeleton).
from __future__ import annotations

from backend.models import Assignment, Call, Team


# Assign rescue teams to calls.
def plan(
    teams: list[Team],
    calls: list[Call],
    now_min: int,
    route_minutes,
) -> list[Assignment]:
    raise NotImplementedError


# Return True when a closure, new call, or risk shift requires replanning.
def should_replan(
    event_type: str,
    old_cost_min: dict[str, float],
    new_cost_min: dict[str, float],
) -> bool:
    raise NotImplementedError
