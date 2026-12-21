# Road flood risk estimator (skeleton).
from __future__ import annotations


# Advance flood probability one tick.
def predict(p_flooded: float) -> float:
    raise NotImplementedError


# Update flood probability from a road report (or None if no report).
def update(p_predicted: float, report_positive: bool | None) -> float:
    raise NotImplementedError


# Convert flood probability to expected drive time in minutes.
def expected_minutes(
    p_flooded: float,
    t_clear: float,
    t_half: float,
    t_back: float,
    t_detour: float,
) -> float:
    raise NotImplementedError
