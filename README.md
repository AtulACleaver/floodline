# FloodLine

Offline flood-response simulator for a Puri coast Cyclone Fani scenario.
It helps a district control-room officer decide which rescue team to send to which call, and by which road.

## Project Structure

| Path | Purpose |
| --- | --- |
| `backend/` | Python backend files (`models.py`, `risk.py`, `routing.py`, `dispatch.py`, `simulator.py`) |
| `frontend/` | Control-room dashboard UI (HTML + CSS + JS + offline fonts) |

## Setup

    python3 -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt

## Frontend

    python3 -m http.server 8000
    # Scenario simulator: http://localhost:8000/frontend/

Choose **Cyclone Fani** for the preset road events or **Custom** for an empty schedule, then click a road to add an event. Start a run to play it, jump to an event, or scrub the timeline. Edits to the schedule take effect when you start a new run.

The interactive preview runs in the browser on a schematic Puri coast graph. Calls, road events, and team movements are simulated. It uses local risk-based routing and assigns available teams by priority and travel time while the Python backend is under development.

The Fani preset also shows an illustrative flood extent as the timeline advances. Where that extent crosses a road, the map flags the overlap. A confirmed closure removes only the named road from new routes.
