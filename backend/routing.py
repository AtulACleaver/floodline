# Shortest-path road routing (skeleton).
from __future__ import annotations

from backend.models import Route


# Straight-line lower bound in minutes between two nodes.
def heuristic_min(graph: dict, node_a: str, node_b: str) -> float:
    raise NotImplementedError


# Find the lowest-cost route in minutes, or None if unreachable.
def find_route(
    graph: dict,
    start: str,
    goal: str,
    closed: set[str] | None = None,
    cost_min: dict[str, float] | None = None,
) -> Route | None:
    raise NotImplementedError
