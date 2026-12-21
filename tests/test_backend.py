# Smoke tests for the simplified FloodLine skeleton.
import json
from pathlib import Path

from backend import dispatch, models, risk, routing, simulator

ROOT = Path(__file__).resolve().parents[1]


def test_backend_modules_importable():
    assert all([models, risk, routing, dispatch, simulator])


def test_scenarios_and_sample_snapshot_valid_json():
    for path in [
        ROOT / "scenarios" / "tiny_graph.json",
        ROOT / "scenarios" / "fani_puri_01.json",
        ROOT / "snapshots" / "sample_tick_003.json",
    ]:
        data = json.loads(path.read_text())
        assert isinstance(data, dict)


def test_frontend_assets_present():
    for name in ["index.html", "styles.css", "app.js"]:
        assert (ROOT / "frontend" / name).is_file()
