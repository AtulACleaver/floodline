import {
  START_MINUTE, NODES, ROADS, TEAM_DEFS, CALL_DEFS, FANI_EVENTS, EVENT_LABELS,
  buildReplay, pointOnRoad, roadById, roadPoints,
} from './simulation.mjs?v=2';
import { FANI_FLOOD_AREAS, overlapsFloodArea } from './flood-map.mjs';

const byId = (id) => document.getElementById(id);
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const timeText = (minutes) => {
  const time = (minutes + 1440) % 1440;
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
};
const atClock = (tick) => timeText(START_MINUTE + tick);
const roadSelect = byId('road-select');
const scrubber = byId('scrubber');
const durationInput = byId('duration');
const eventMinute = byId('event-minute');
const floodLayer = byId('flood-layer');
const state = {
  events: [], nextId: 3, floodAreas: [],
  selectedRoad: null, duration: 70, replay: null, position: 0, playing: false,
  dirty: false, frameRequest: 0, lastTimestamp: null, displayedTick: null,
};

const roadPaths = Object.fromEntries(ROADS.map((road) => [
  road.id, roadPoints(road).map((point) => point.join(',')).join(' '),
]));
const faniAreas = FANI_FLOOD_AREAS.map((area) => ({
  ...area,
  roads: new Set(ROADS.filter((road) => overlapsFloodArea(roadPoints(road), area)).map((road) => road.id)),
}));
const mapRoads = byId('map-roads');
mapRoads.innerHTML = ROADS.map((road) => {
  const closureMarks = [0.32, 0.68].map((fraction) => {
    const { x, y } = pointOnRoad({ id: road.id, from: road.a }, fraction);
    return `<g transform="translate(${x} ${y})"><circle r="9"></circle><path d="M-3.5-3.5l7 7m0-7l-7 7"></path></g>`;
  }).join('');
  return `
  <g class="road-edge" data-road="${road.id}" role="button" tabindex="0" aria-label="${escape(road.name)}" aria-pressed="false">
    <title>${escape(road.name)}</title>
    <polyline class="road-hit" points="${roadPaths[road.id]}"></polyline>
    <polyline class="road-outline" points="${roadPaths[road.id]}"></polyline>
    <polyline class="road-line" points="${roadPaths[road.id]}"></polyline>
    <g class="closure-marks" aria-hidden="true">${closureMarks}</g>
  </g>`;
}).join('');
roadSelect.innerHTML = '<option value="">Choose a road</option>' + [...ROADS]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((road) => `<option value="${road.id}">${escape(road.name)}</option>`).join('');

const placeOffsets = {
  bhubaneswar: [12, -7], pipili: [12, -15], puri: [12, -13], konark: [10, -18],
};
byId('map-places').innerHTML = Object.entries(placeOffsets).map(([id, [dx, dy]]) => {
  const { x, y, name } = NODES[id];
  return `<text class="map-place" x="${x + dx}" y="${y + dy}" text-anchor="${dx < 0 ? 'end' : 'start'}">${name}</text>`;
}).join('');

const callOffsets = {
  brahmagiri: [-16, -15], satyabadi: [16, -10], ramchandi: [15, 24],
  gop: [15, -13], nimapada: [12, -22], bus: [-15, 3],
};
byId('map-calls').innerHTML = CALL_DEFS.map((call) => {
  const { x, y, name } = NODES[call.node];
  const [dx, dy] = callOffsets[call.node];
  return `<g data-call="${call.id}" transform="translate(${x} ${y})">
    <path class="call-pin" d="M0-8 8 0 0 8-8 0Z"></path>
    <g transform="translate(${dx} ${dy})" text-anchor="${dx < 0 ? 'end' : 'start'}">
      <text class="map-place">${name}</text>
      <text class="map-call-label" y="18">Call · ${call.people} people</text>
    </g>
  </g>`;
}).join('');
byId('map-teams').innerHTML = TEAM_DEFS.map((team) => `
  <g data-team="${team.id}">
    <circle class="team-pin" r="7"></circle>
    <g class="team-tag" transform="translate(0 14)">
      <rect x="${team.kind === 'boat' ? -41 : -35}" width="${team.kind === 'boat' ? 82 : 70}" height="24" rx="6"></rect>
      <text y="12">${team.name}</text>
    </g>
  </g>`).join('');

function currentTick() {
  return Math.floor(state.position);
}

function currentFrame() {
  return state.replay?.frames[currentTick()];
}

function activeFloodAreas() {
  return state.floodAreas.filter((area) => area.at <= currentTick());
}

function drawFloodAreas() {
  byId('map-flood').innerHTML = floodLayer.checked
    ? activeFloodAreas().map((area) =>
      `<polygon class="flood-area" points="${area.points.map((point) => point.join(',')).join(' ')}"></polygon>`).join('')
    : '';
}

function roadReadout(roadStates = currentFrame()?.roads) {
  const road = roadById[state.selectedRoad];
  if (!road) {
    byId('road-readout').textContent = 'Select a road to see its status.';
    return;
  }
  const belief = roadStates?.[road.id];
  const closed = Boolean(belief?.closed);
  const overlaps = activeFloodAreas().some((area) => area.roads.has(road.id));
  const status = closed ? 'Closed' : 'Open to routing';
  const details = closed ? 'Excluded from new routes.'
    : !belief ? `${road.clear} min in clear conditions`
    : belief.probability === null ? 'No flood estimate' : `${Math.round(belief.probability * 100)}% flood risk · ${Math.ceil(belief.minutes)} min expected`;
  const age = belief?.lastReport != null
    ? `<span>Last report ${currentTick() - belief.lastReport} min ago</span>` : '';
  const exposure = overlaps && !closed ? '<p class="exposure-note">Overlaps the simulated flood area. Closure unconfirmed.</p>' : '';
  byId('road-readout').innerHTML = `<div class="road-readout-head"><strong>${escape(road.name)}</strong>
    <span class="road-status${closed ? ' is-closed' : ''}">${status}</span></div>
    <div class="road-readout-details"><span>${details}</span>${age}</div>${exposure}`;
}

function selectRoad(id) {
  state.selectedRoad = id || null;
  roadSelect.value = id || '';
  for (const edge of mapRoads.querySelectorAll('.road-edge')) {
    edge.setAttribute('aria-pressed', String(edge.dataset.road === id));
  }
  roadReadout();
}

function updateRoadStyles(beliefs) {
  for (const edge of mapRoads.querySelectorAll('.road-edge')) {
    const belief = beliefs?.[edge.dataset.road];
    edge.classList.toggle('closed', Boolean(belief?.closed));
    edge.classList.toggle('risky', !belief?.closed && belief?.probability >= 0.50);
    const status = belief?.closed ? ', closed' : belief?.probability >= 0.50 ? ', high flood risk' : '';
    edge.setAttribute('aria-label', roadById[edge.dataset.road].name + status);
  }
}

function chooseMapRoad(target) {
  const edge = target.closest('.road-edge');
  if (!edge) return;
  selectRoad(edge.dataset.road);
  if (window.matchMedia('(max-width: 800px)').matches) {
    byId('event-panel').scrollIntoView({ block: 'nearest' });
  }
}

mapRoads.addEventListener('click', (event) => chooseMapRoad(event.target));
mapRoads.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    chooseMapRoad(event.target);
  }
});
roadSelect.addEventListener('change', () => selectRoad(roadSelect.value));
floodLayer.addEventListener('change', drawFloodAreas);

function drawPositions() {
  const frame = currentFrame();
  const fraction = state.position - currentTick();
  const nextFrame = state.replay?.frames[currentTick() + 1];
  for (const [index, def] of TEAM_DEFS.entries()) {
    const team = frame?.teams[index];
    const next = nextFrame?.teams[index];
    let point = NODES[team?.node ?? def.base];

    if (team?.leg) {
      const leg = team.leg;
      const continuing = next?.leg?.id === leg.id && next.leg.from === leg.from;
      const endsAtJunction = next?.node === leg.to;
      const end = continuing ? next.leg.progress : endsAtJunction ? 1 : leg.progress;
      point = pointOnRoad(leg, leg.progress + (end - leg.progress) * fraction);
    } else if (next?.leg?.from === team?.node && next?.leg) {
      point = pointOnRoad(next.leg, next.leg.progress * fraction);
    }
    byId('map-teams').querySelector(`[data-team="${def.id}"]`)
      .setAttribute('transform', `translate(${point.x} ${point.y})`);
  }
}

function drawRoutes(teams, beliefs) {
  const roads = new Set((teams ?? []).flatMap((team) => team.roads));
  byId('map-routes').innerHTML = [...roads].filter((id) => !beliefs[id]?.closed).map((id) =>
    `<polyline class="map-route" points="${roadPaths[id]}"></polyline>`).join('');
}

function renderTeams(frame) {
  const enRoute = frame?.teams.filter((team) => team.state !== 'Available' && team.state !== 'On scene').length ?? 0;
  byId('team-summary').textContent = frame ? `${enRoute} moving · ${frame.teams.length} teams` : '3 teams ready';
  byId('team-cards').innerHTML = TEAM_DEFS.map((def, index) => {
    const team = frame?.teams[index];
    const call = CALL_DEFS.find((item) => item.id === team?.job);
    const retreat = team?.leg?.retreating ? `Turning back on ${roadById[team.leg.id].name}` : '';
    const route = team?.roads.slice(retreat ? 1 : 0).map((id) => roadById[id].name).join(' → ');
    const purpose = call
      ? `Call ${call.id} · ${NODES[call.node].name}${team.eta !== null ? ` · ETA ${atClock(team.eta)}` : ''}`
      : `${NODES[team?.node ?? def.base].name} · ${def.seats} seats`;
    return `<li class="team-card">
      <div class="team-title"><i class="team-dot" aria-hidden="true"></i>
      <strong>${def.name}</strong><small>${team?.state ?? 'At base'}</small></div>
      <p>${escape(purpose)}</p>${retreat ? `<p class="retreat-note">${escape(retreat)}</p>` : ''}
      ${route ? `<p>${escape(route)}</p>` : ''}
    </li>`;
  }).join('');
}

function renderCalls(frame, tick) {
  const total = CALL_DEFS.reduce((people, call) => people + call.people, 0);
  const waiting = frame?.calls.reduce((people, call) => people + call.remaining, 0) ?? total;
  byId('call-summary').textContent = `${waiting} people waiting · ${total - waiting} assisted`;
  byId('call-rows').innerHTML = CALL_DEFS.map((def, index) => {
    const call = frame?.calls[index];
    const team = frame?.teams.find((option) => option.id === call?.team);
    const first = call?.firstArrival ?? (team?.state === 'En route' ? team.eta : null);
    const target = call?.target ?? def.at + { red: 60, yellow: 180, green: 360 }[def.urgency];
    const late = first !== null ? first > target : tick > target;
    let assignment = frame ? call.reason : 'Awaiting start';
    if (team) assignment = TEAM_DEFS.find((option) => option.id === team.id).name;
    if (call?.remaining === 0) assignment = 'Complete';
    return `<tr><th scope="row">${def.id} · ${NODES[def.node].name}</th>
      <td class="priority ${def.urgency}">${def.urgency}</td>
      <td>${call?.remaining ?? def.people} of ${def.people}</td><td>${escape(assignment)}</td>
      <td class="${late ? 'late' : ''}">${first === null ? '—' : `${atClock(first)}${call?.firstArrival === null ? ' est.' : ''}`}</td>
      <td>${atClock(target)}</td></tr>`;
  }).join('');
  for (const [index, marker] of [...byId('map-calls').children].entries()) {
    marker.setAttribute('opacity', frame?.calls[index].remaining === 0 ? '0.25' : '1');
  }
}

function renderLog(tick) {
  const entries = state.replay?.log.filter((entry) => entry.tick <= tick) ?? [];
  const latest = entries.findLast((entry) => entry.kind === 'decision');
  const summary = byId('latest-decision');
  summary.hidden = !latest;
  if (latest) {
    summary.innerHTML = `<time>${atClock(latest.tick)}</time><div><strong>${escape(latest.title)}</strong><p>${escape(latest.detail)}</p></div>`;
  }
  byId('decision-log').innerHTML = entries.length
    ? entries.slice().reverse().map(({ tick: minute, title, detail }) => `
      <li><time>${atClock(minute)}</time><div><strong>${escape(title)}</strong><p>${escape(detail)}</p></div></li>`).join('')
    : '<li class="empty"><p>Start the simulation to see how teams are assigned.</p></li>';
}

function updateRunStatus() {
  let status = 'Ready to start';
  if (state.replay) {
    if (state.position >= state.duration) status = 'Run complete';
    else status = state.playing ? 'Running' : 'Paused';
  }
  byId('run-status').textContent = state.dirty ? `${status} · edits apply on restart` : status;
  byId('play').textContent = state.playing ? 'Pause' : state.position >= state.duration && state.replay ? 'Replay' : 'Play';
}

function renderFrame(force = false) {
  const tick = currentTick();
  drawPositions();
  if (tick === state.displayedTick && !force) return;
  state.displayedTick = tick;
  const frame = currentFrame();
  byId('clock').textContent = atClock(tick);
  byId('elapsed').textContent = `${tick} / ${state.duration} min`;
  scrubber.value = tick;
  scrubber.setAttribute('aria-valuetext', `${tick} of ${state.duration} simulated minutes, ${atClock(tick)}`);
  drawFloodAreas();
  updateRoadStyles(frame?.roads);
  drawRoutes(frame?.teams, frame?.roads);
  roadReadout();
  renderTeams(frame);
  renderCalls(frame, tick);
  renderLog(tick);
  renderInspector(frame, tick);
}

function showTimelineMarks() {
  const markers = new Map();
  const entries = state.replay?.log ?? state.events.map((event) => ({
    tick: event.at, kind: event.type === 'close' ? 'closure' : 'report',
    title: `${EVENT_LABELS[event.type]} · ${roadById[event.road].name}`,
  }));
  for (const entry of entries) {
    if (entry.tick === 0 || entry.tick > state.duration) continue;
    const group = markers.get(entry.tick) ?? { titles: [], kind: entry.kind };
    if (entry.kind === 'closure' || entry.kind === 'report') group.kind = entry.kind;
    group.titles.push(entry.title);
    markers.set(entry.tick, group);
  }
  byId('timeline-markers').innerHTML = [...markers.entries()].map(([tick, group]) => {
    const title = `${atClock(tick)} · ${group.titles.join(' · ')}`;
    return `<button class="timeline-marker ${group.kind}" style="left:${tick / state.duration * 100}%"
      data-tick="${tick}" title="${escape(title)}" aria-label="${escape(title)}" ${state.replay ? '' : 'disabled'}></button>`;
  }).join('');
}

function renderSchedule() {
  const sorted = state.events.slice().sort((a, b) => a.at - b.at);
  byId('schedule').innerHTML = sorted.length
    ? sorted.map((event) => `<li>
        <time class="schedule-time">${atClock(event.at)}</time>
        <div><strong>${EVENT_LABELS[event.type]}</strong><small>${escape(roadById[event.road].name)} · +${event.at} min</small></div>
        <button class="remove" type="button" data-event="${event.id}" aria-label="Remove ${escape(EVENT_LABELS[event.type])} on ${escape(roadById[event.road].name)} at minute ${event.at}">Remove</button>
      </li>`).join('')
    : '<li class="empty">No road events scheduled.</li>';
}

function stopPlayback() {
  window.cancelAnimationFrame(state.frameRequest);
  state.playing = false;
  state.lastTimestamp = null;
  updateRunStatus();
}

function animationFrame(timestamp) {
  if (!state.playing) return;
  const rate = Number(byId('speed').value) / 60;
  if (state.lastTimestamp !== null) {
    state.position = Math.min(state.duration, state.position + (timestamp - state.lastTimestamp) * rate / 1000);
  }
  state.lastTimestamp = timestamp;
  renderFrame();
  if (state.position >= state.duration) stopPlayback();
  else state.frameRequest = window.requestAnimationFrame(animationFrame);
}

function play() {
  if (state.position >= state.duration) state.position = 0;
  state.playing = true;
  state.lastTimestamp = null;
  updateRunStatus();
  renderFrame();
  state.frameRequest = window.requestAnimationFrame(animationFrame);
}

function seek(tick) {
  stopPlayback();
  state.position = Math.max(0, Math.min(state.duration, tick));
  renderFrame();
  updateRunStatus();
}

function updateTimelineBounds() {
  scrubber.max = state.duration;
  byId('end-label').textContent = `+${state.duration} min`;
  scrubber.disabled = !state.replay;
  byId('play').disabled = !state.replay;
  byId('skip').disabled = !state.replay;
  showTimelineMarks();
}

function noteEdit() {
  state.dirty = Boolean(state.replay);
  byId('start').textContent = state.replay ? 'Start new run' : 'Start simulation';
  updateRunStatus();
  if (!state.replay) showTimelineMarks();
}

function setScenario(scenario) {
  stopPlayback();
  const fani = scenario === 'fani';
  state.events = fani ? FANI_EVENTS.map((event) => ({ ...event })) : [];
  state.floodAreas = fani ? faniAreas : [];
  byId('historical-source').hidden = !fani;
  floodLayer.closest('label').hidden = !fani;
  state.replay = null;
  state.position = 0;
  state.dirty = false;
  byId('event-feedback').textContent = '';
  byId('event-type').value = 'flood';
  eventMinute.value = Math.min(4, Number(durationInput.value) || 70);
  byId('start').textContent = 'Start simulation';
  if (durationInput.validity.valid) state.duration = Number(durationInput.value);
  selectRoad(null);
  renderSchedule();
  updateTimelineBounds();
  updateRunStatus();
  renderFrame(true);
}

for (const option of document.querySelectorAll('[name="scenario"]')) {
  option.addEventListener('change', () => {
    state.events = option.value === 'fani' ? FANI_EVENTS.map(e=>({...e})) : [];
    renderSchedule(); noteEdit();
  });
}

function durationValid() {
  if (!durationInput.reportValidity()) return false;
  const duration = Number(durationInput.value);
  const lastEvent = Math.max(0, ...state.events.map((event) => event.at));
  if (lastEvent > duration) {
    byId('event-feedback').textContent = `A road event is scheduled at +${lastEvent} min. Extend the run or remove that event.`;
    return false;
  }
  return true;
}

durationInput.addEventListener('input', () => {
  if (!durationInput.validity.valid) return;
  eventMinute.max = durationInput.value;
  if (!durationValid()) return;
  byId('event-feedback').textContent = '';
  if (!state.replay) {
    state.duration = Number(durationInput.value);
    updateTimelineBounds();
    renderFrame(true);
  }
  noteEdit();
});

byId('event-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!durationValid()) return;
  const at = Number(eventMinute.value);
  const road = roadSelect.value;
  const type = byId('event-type').value;
  const feedback = byId('event-feedback');
  if (state.events.some((item) => item.at === at && item.type === type && item.road === road)) {
    feedback.textContent = 'That event is already scheduled.';
    return;
  }
  state.events.push({ id: state.nextId++, road, type, at });
  feedback.textContent = state.replay ? 'Event added. Start a new run to apply it.' : '';
  renderSchedule();
  noteEdit();
});

byId('schedule').addEventListener('click', (event) => {
  const button = event.target.closest('[data-event]');
  if (!button) return;
  state.events = state.events.filter((item) => item.id !== Number(button.dataset.event));
  byId('event-feedback').textContent = state.replay ? 'Event removed. Start a new run to apply it.' : '';
  if (!state.replay && durationValid()) {
    state.duration = Number(durationInput.value);
    updateTimelineBounds();
    renderFrame(true);
  }
  renderSchedule();
  noteEdit();
});

byId('start').addEventListener('click', () => {
  if (!durationValid()) return;
  stopPlayback();
  state.duration = Number(durationInput.value);
  state.position = 0;
  state.dirty = false;
  const fani = document.querySelector('[name="scenario"]:checked').value === 'fani';
  state.floodAreas = fani ? faniAreas : [];
  byId('scenario-name').textContent = fani ? 'Cyclone Fani' : 'Custom';
  floodLayer.closest('label').hidden = byId('historical-source').hidden = !fani;
  state.schedule = state.events.slice();
  byId('editor').close();
  showView('overview');
  state.replay = buildReplay({ events: state.events, duration: state.duration });
  byId('start').textContent = 'Start new run';
  byId('event-feedback').textContent = '';
  updateTimelineBounds();
  renderFrame(true);
  play();
});

byId('play').addEventListener('click', () => state.playing ? stopPlayback() : play());
byId('skip').addEventListener('click', () => {
  const wasPlaying = state.playing;
  seek(currentTick() + 10);
  if (wasPlaying && state.position < state.duration) play();
});
scrubber.addEventListener('input', () => seek(Number(scrubber.value)));
byId('timeline-markers').addEventListener('click', (event) => {
  const marker = event.target.closest('[data-tick]');
  if (marker) seek(Number(marker.dataset.tick));
});

function renderSnapshot(snapshot) {
  byId('scenario-setup').hidden = true;
  byId('timeline-panel').hidden = true;
  byId('event-panel').hidden = true;
  byId('map-flood').replaceChildren();
  floodLayer.closest('label').hidden = true;
  byId('snapshot-status').hidden = false;
  byId('snapshot-status').textContent = `Snapshot · ${snapshot.time}. ${snapshot.alert?.title ?? ''} ${snapshot.alert?.detail ?? ''}`;
  const beliefs = Object.fromEntries(snapshot.roads.map((road) => [road.id, {
    closed: road.closed, probability: road.p_flooded, minutes: road.drive_min,
  }]));
  updateRoadStyles(beliefs);
  byId('road-readout').textContent = 'Road conditions shown at the saved snapshot time.';
  byId('team-summary').textContent = `${snapshot.teams.length} teams · ${snapshot.time}`;
  byId('team-cards').innerHTML = snapshot.teams.map((team) => `<li class="team-card">
    <div class="team-title"><strong>${escape(team.id)}</strong><small>${escape(team.status.replaceAll('_', ' '))}</small></div>
    <p>${escape(team.to_call ? `Call ${team.to_call} · ETA ${team.arrives ?? '—'}` : 'Available')}</p>
    <p>${escape(team.route.join(' → '))}</p></li>`).join('');
  byId('call-summary').textContent = `${snapshot.calls.length} calls at ${snapshot.time}`;
  byId('call-rows').innerHTML = snapshot.calls.map((call) => `<tr>
    <th scope="row">${escape(call.id)} · ${escape(call.place)}</th><td>${escape(call.level)}</td>
    <td>${escape(call.people)}</td><td>${escape(call.team ?? 'Unassigned')}</td>
    <td>${escape(call.arrives ?? '—')}</td><td>${escape(call.target_by)}</td></tr>`).join('');
  byId('decision-log').innerHTML = snapshot.log.slice().reverse().map((entry) =>
    `<li><time>${escape(entry.time)}</time><p>${escape(entry.text)}</p></li>`).join('');
}

function showView(name) {
  for (const button of document.querySelectorAll('[data-view]')) {
    const active = button.dataset.view === name;
    button.setAttribute('aria-pressed', active);
    byId(button.dataset.view).hidden = !active;
  }
}
for (const button of document.querySelectorAll('[data-view]')) {
  button.onclick = () => { showView(button.dataset.view); renderFrame(true); };
}
showView('overview');
byId('edit').onclick = () => { stopPlayback(); byId('editor').showModal(); };
byId('expand').onclick = () => { stopPlayback(); byId('table').showModal(); };
function nextTick() {
  return state.replay?.log.find(item => item.tick > currentTick())?.tick ?? state.duration;
}
byId('next').onclick = () => seek(nextTick());
function pickCall(index) {
  state.focus = index;
  showView('queue');
  renderFrame(true);
}
byId('choices').onclick = e => {
  const button = e.target.closest('[data-index]');
  if (button) pickCall(Number(button.dataset.index));
};
byId('map-calls').onclick = e => {
  const marker = e.target.closest('[data-call]');
  if (marker && state.replay) pickCall([...marker.parentNode.children].indexOf(marker));
};
byId('watch').onclick = e => {
  const button = e.target.closest('[data-road]');
  if (button) { seek(Number(button.dataset.at)); selectRoad(button.dataset.road); }
};
function renderInspector(frame, tick) {
  if (!frame) return;
  byId('next').disabled = tick >= state.duration;
  const sum = calls => calls.reduce((n,c) => n+c.remaining,0);
  const waiting = sum(frame.calls);
  const total = CALL_DEFS.reduce((n,c) => n+c.people,0);
  byId('metrics').innerHTML = [[waiting,'Waiting'],[sum(frame.calls.filter(c=>!c.team)),'Unassigned'],[total-waiting,'Assisted']]
    .map(([n,label])=>`<div><b>${n}</b>${label}</div>`).join('');
  const events = state.schedule.filter(e=>e.at>=tick).sort((a,b)=>a.at-b.at);
  const now = events[0]?.at === tick;
  const latest = state.replay.log.filter(e=>e.tick===tick && e.kind!=='report' && e.kind!=='closure');
  const headline = tick===state.duration ? 'Run complete' : now ? 'What changed' : 'Watch next';
  byId('watch').innerHTML = `<h2>${headline}</h2>` + events.slice(0,2).map(e=>{
    const teams = (e.at===tick && tick ? state.replay.frames[tick-1] : frame).teams;
    const names = teams.flatMap((t,i)=>t.roads.includes(e.road)?[TEAM_DEFS[i].name]:[]);
    return `<button data-road="${e.road}" data-at="${e.at}" class="${e.at===tick?'current':''}">
    <time>${atClock(e.at)}</time><span><strong>${EVENT_LABELS[e.type]}</strong><br>${escape(roadById[e.road].name)}
    ${names.length ? '<small>'+names.join(', ')+(e.at===tick?' · affected route':' · currently on route')+'</small>':''}</span></button>`;
  }).join('') + (tick===state.duration ? `<p>${total-waiting} of ${total} assisted · ${waiting} waiting</p>` :
    (!events.length ? `<p>${nextTick()===state.duration?'Run ends':'Next update'} at ${atClock(nextTick())}</p>` : '')) +
    (tick ? latest.map(e=>`<p><strong>${escape(e.title)}</strong> · ${escape(e.detail)}</p>`).join('') : '');
  const index = state.focus ?? 0;
  byId('choices').innerHTML = frame.calls.map((c,i)=>{
    const def = CALL_DEFS[i];
    const team = TEAM_DEFS.find(t=>t.id===c.team);
    const marker = byId('map-calls').children[i];
    marker.querySelector('.map-call-label').textContent = c.remaining ? c.remaining+' waiting' : 'Assisted';
    marker.querySelector('path').style.stroke = !byId('queue').hidden && index===i ? '#ffcf66' : '';
    return `<button data-index="${i}" aria-pressed="${index===i}"><strong>${NODES[def.node].name}</strong><span>${c.remaining} waiting</span><small class="priority ${def.urgency}">${def.urgency}</small><small>${!c.remaining?'Complete':team?.name??'Unassigned'}</small></button>`;
  }).join('');
  const call = frame.calls[index];
  const eta = call.firstArrival ?? frame.teams.find(t=>t.id===call.team)?.eta;
  byId('details').innerHTML = `<h2>${NODES[CALL_DEFS[index].node].name}</h2>
    <p>${call.firstArrival==null?'ETA':'First arrival'} ${eta==null?'—':atClock(eta)} · Target ${atClock(call.target)}</p>
    <p>${eta==null?escape(call.reason):Math.abs(eta-call.target)+' min '+(eta>call.target?'late':'ahead of target')}</p>`;
}

setScenario('fani');
const snapshotPath = new URLSearchParams(window.location.search).get('snapshot');
if (!snapshotPath) { byId('start').click(); stopPlayback(); } else {
  document.body.classList.add('snapshot'); byId('table').setAttribute('open','');
  fetch(snapshotPath)
    .then((response) => {
      if (!response.ok) throw new Error('Snapshot could not be loaded');
      return response.json();
    })
    .then(renderSnapshot)
    .catch(() => {
      document.body.classList.remove('snapshot'); byId('table').close(); byId('start').click(); stopPlayback(); byId('editor').showModal();
      byId('event-feedback').textContent = 'The saved snapshot could not be loaded.';
    });
}
