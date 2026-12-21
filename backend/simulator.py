# Simulation loop that generates snapshot JSON files for the frontend (skeleton).
from __future__ import annotations

from pathlib import Path


# Run a scenario tick-by-tick and write tick_###.json snapshots.
def run(scenario_path: str | Path, out_dir: str | Path = "snapshots") -> None:
    raise NotImplementedError


if __name__ == "__main__":
    run("scenarios/fani_puri_01.json")
