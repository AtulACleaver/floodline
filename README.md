# FloodLine

Offline flood-response simulator for a Puri coast Cyclone Fani scenario.
It helps a district control-room officer decide which rescue team to send to which call, and by which road.

## Project Structure

| Path | Purpose |
| --- | --- |
| `backend/` | Minimal Python backend skeleton (`models.py`, `risk.py`, `routing.py`, `dispatch.py`, `simulator.py`) |
| `frontend/` | Control-room dashboard UI (HTML + CSS + JS + offline fonts) |
| `scenarios/` | Scenario and graph JSON definitions |
| `snapshots/` | Output snapshot JSON files read by the frontend |
| `tests/` | Backend and structure smoke tests |

## Setup

    python3 -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt
    pytest -q

## Frontend

    python3 -m http.server 8000
    # Interactive 4-step Example Run: http://localhost:8000/frontend/
    # Sample snapshot:               http://localhost:8000/frontend/?snapshot=../snapshots/sample_tick_003.json
