# Core data models for FloodLine.
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class RoadBelief:
    road_id: str
    p_flooded: float = 0.20
    reports: int = 0
    last_report_tick: int | None = None
    closed: bool = False


@dataclass
class Route:
    nodes: list[str]
    road_ids: list[str]
    km: float
    travel_min: float


@dataclass
class Team:
    id: str
    agency: str
    base_node: str
    kind: str  # "boat" | "vehicle"
    seats: int


@dataclass
class Call:
    id: int
    node: str
    place: str
    people: int
    level: str  # "red" | "yellow" | "green"
    called_at_min: int
    needs: list[str] = field(default_factory=list)


@dataclass
class Assignment:
    team_id: str
    call_id: int
    travel_min: float
    arrive_min: int
    margin_min: int
    trips: int
