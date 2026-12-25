export const START_MINUTE = 14 * 60 + 12;
export const NODES = {
  bhubaneswar: { name: 'Bhubaneswar', x: 150, y: 70 },
  bus: { name: 'Near Pipili', x: 220, y: 135 },
  pipili: { name: 'Pipili', x: 290, y: 200 },
  satyabadi: { name: 'Satyabadi', x: 350, y: 360 },
  puri: { name: 'Puri', x: 450, y: 500 },
  brahmagiri: { name: 'Brahmagiri', x: 240, y: 520 },
  nimapada: { name: 'Nimapada', x: 560, y: 210 },
  gop: { name: 'Gop', x: 660, y: 280 },
  ramchandi: { name: 'Ramchandi', x: 650, y: 420 },
  konark: { name: 'Konark', x: 820, y: 340 },
  konarkBase: { name: 'Konark team base', x: 900, y: 365 },
};

// Schematic demo graph. Each road connects two junctions in either direction.
export const ROADS = [
  { id: 'bhubaneswar-bus', name: 'Bhubaneswar–Pipili approach', a: 'bhubaneswar', b: 'bus', clear: 12 },
  { id: 'pipili-bus', name: 'Pipili approach', a: 'bus', b: 'pipili', clear: 14 },
  { id: 'nh316-pipili', name: 'NH316 · Pipili–Satyabadi', a: 'pipili', b: 'satyabadi', clear: 33 },
  { id: 'nh316-puri', name: 'NH316 · Satyabadi–Puri', a: 'satyabadi', b: 'puri', clear: 30 },
  { id: 'puri-brahmagiri', name: 'Puri–Brahmagiri road', a: 'puri', b: 'brahmagiri', clear: 40, bends: [[380, 520], [300, 528]] },
  { id: 'satyabadi-brahmagiri', name: 'Satyabadi–Brahmagiri road', a: 'satyabadi', b: 'brahmagiri', clear: 42 },
  { id: 'pipili-nimapada', name: 'Pipili–Nimapada road', a: 'pipili', b: 'nimapada', clear: 24 },
  { id: 'nimapada-gop', name: 'Nimapada–Gop road', a: 'nimapada', b: 'gop', clear: 15 },
  { id: 'gop-konark', name: 'Gop–Konark road', a: 'gop', b: 'konark', clear: 21 },
  { id: 'gop-ramchandi', name: 'Gop–Ramchandi road', a: 'gop', b: 'ramchandi', clear: 13 },
  { id: 'marine-drive-konark-ramchandi', name: 'Marine Drive · Konark–Ramchandi', a: 'konark', b: 'ramchandi', clear: 16, disrupted: 50, bends: [[765, 373], [711, 398]] },
  { id: 'marine-drive-puri-ramchandi', name: 'Marine Drive · Puri–Ramchandi', a: 'puri', b: 'ramchandi', clear: 28, bends: [[525, 471], [600, 440]] },
  { id: 'konark-base', name: 'Konark base access', a: 'konarkBase', b: 'konark', clear: 5 },
];

export const TEAM_DEFS = [
  { id: 'boat', name: 'Boat team', base: 'puri', kind: 'boat', seats: 8 },
  { id: 'B', name: 'Team B', base: 'pipili', kind: 'vehicle', seats: 10 },
  { id: 'C', name: 'Team C', base: 'konarkBase', kind: 'vehicle', seats: 10 },
];

export const CALL_DEFS = [
  { id: 1, node: 'brahmagiri', people: 6, urgency: 'red', needs: 'boat', at: -10 },
  { id: 2, node: 'satyabadi', people: 3, urgency: 'red', at: -7 },
  { id: 3, node: 'ramchandi', people: 14, urgency: 'red', at: -4 },
  { id: 4, node: 'gop', people: 40, urgency: 'yellow', at: -22 },
  { id: 5, node: 'nimapada', people: 8, urgency: 'yellow', at: -14 },
  { id: 6, node: 'bus', people: 22, urgency: 'green', needs: 'vehicle', at: -32 },
];

export const EVENT_LABELS = { flood: 'Flood report', clear: 'Clear report', close: 'Road closure' };
export const FANI_EVENTS = [
  { id: 1, road: 'marine-drive-konark-ramchandi', type: 'flood', at: 4 },
  { id: 2, road: 'puri-brahmagiri', type: 'close', at: 8 },
];

export const roadById = Object.fromEntries(ROADS.map((road) => [road.id, road]));
const TARGETS = { red: 60, yellow: 180, green: 360 };
const EVENT_KINDS = { flood: 'report', clear: 'report', close: 'closure' };
const HANDLING_MINUTES = 15;
const REPLAN_THRESHOLD = 0.25;

export function roadPoints(road) {
  const a = NODES[road.a];
  const b = NODES[road.b];
  return [[a.x, a.y], ...(road.bends ?? []), [b.x, b.y]];
}

export function pointOnRoad(leg, fraction = leg.progress) {
  const road = roadById[leg.id];
  const points = roadPoints(road);
  if (leg.from !== road.a) points.reverse();

  const lengths = points.slice(1).map(([x, y], index) =>
    Math.hypot(x - points[index][0], y - points[index][1]));
  let distance = lengths.reduce((total, length) => total + length, 0) * fraction;
  for (const [index, length] of lengths.entries()) {
    if (distance <= length) {
      const [x, y] = points[index];
      const [nextX, nextY] = points[index + 1];
      return { x: x + (nextX - x) * distance / length, y: y + (nextY - y) * distance / length };
    }
    distance -= length;
  }
  const [x, y] = points.at(-1);
  return { x, y };
}

function minutesFor(road, probability) {
  const disrupted = road.disrupted ?? road.clear * 1.25;
  return road.clear + probability * (disrupted - road.clear);
}

function shortestRoute(start, destination, beliefs) {
  const best = new Map([[start, 0]]);
  const frontier = [{ node: start, minutes: 0, legs: [] }];

  while (frontier.length) {
    frontier.sort((a, b) => b.minutes - a.minutes);
    const candidate = frontier.pop();
    if (candidate.minutes > best.get(candidate.node)) continue;
    if (candidate.node === destination) return candidate;

    for (const road of ROADS) {
      const to = road.a === candidate.node ? road.b : road.b === candidate.node ? road.a : null;
      if (!to || beliefs[road.id].closed) continue;
      const minutes = minutesFor(road, beliefs[road.id].probability);
      const total = candidate.minutes + minutes;
      if (total >= (best.get(to) ?? Infinity)) continue;

      best.set(to, total);
      frontier.push({
        node: to,
        minutes: total,
        legs: [...candidate.legs, { id: road.id, from: candidate.node, to, minutes, progress: 0 }],
      });
    }
  }
  return null;
}

function acceptsCall(team, call) {
  return !call.needs || team.kind === call.needs;
}

function routeText(legs) {
  return legs.map((leg) => roadById[leg.id].name).join(' → ');
}

function routeMinutes(team) {
  const current = team.leg ? team.leg.minutes * (1 - team.leg.progress) : 0;
  return current + team.route.reduce((minutes, leg) => minutes + leg.minutes, 0);
}

function routeIds(legs) {
  return legs.map((leg) => leg.id).join(',');
}

function callName(call) {
  return `Call ${call.id} · ${NODES[call.node].name}`;
}

export function buildReplay({ events, duration }) {
  const schedule = events.slice().sort((a, b) => a.at - b.at);
  const teams = TEAM_DEFS.map((team) => ({
    ...team, node: team.base, state: 'Available', job: null, goal: null,
    leg: null, route: [], until: 0,
  }));
  const calls = CALL_DEFS.map((call) => ({
    ...call, remaining: call.people, team: null, firstArrival: null, lastTeam: null,
  }));
  const beliefs = Object.fromEntries(ROADS.map((road) => [road.id, {
    probability: 0.20, closed: false, reports: 0, lastReport: null, plannedProbability: 0.20,
  }]));
  const frames = [];
  const log = [];
  let tick = 0;
  let nextEvent = 0;
  const record = (kind, title, detail) => log.push({ tick, kind, title, detail });
  const jobFor = (team) => calls.find((call) => call.id === team.job);

  function beginTrip(team, call, route, returning = false) {
    team.goal = returning ? team.base : call.node;
    team.state = returning ? 'Returning for another trip' : 'En route';
    team.route = route.legs;
    team.leg = null;
  }

  function reachDestination(team, at) {
    const call = jobFor(team);
    if (team.goal === null || team.node !== team.goal) return;
    if (!call) {
      team.state = 'Available';
      team.goal = null;
      return;
    }
    if (team.state === 'Returning for another trip') {
      team.state = 'En route';
      team.goal = call.node;
      const route = shortestRoute(team.node, team.goal, beliefs);
      if (route) {
        team.route = route.legs;
        record('decision', `${team.name} starts another trip`,
          `${callName(call)} has ${call.remaining} people still waiting.`);
      } else {
        release(team, call, 'The team reached base, but the call is now unreachable.');
      }
      return;
    }
    if (call.firstArrival === null) call.firstArrival = at;
    team.state = 'On scene';
    team.until = at + HANDLING_MINUTES;
    record('arrival', `${team.name} arrived`, `${callName(call)} · ${call.remaining} people waiting.`);
  }

  function release(team, call, reason) {
    if (call) {
      call.team = null;
      record('decision', `${team.name} released ${callName(call)}`, reason);
    }
    team.job = null;
    team.goal = null;
    team.leg = null;
    team.route = [];
    team.state = 'Available';
  }

  function finishHandling(team) {
    const call = jobFor(team);
    const assisted = Math.min(call.remaining, team.seats);
    call.remaining -= assisted;
    record('arrival', `${assisted} people assisted`,
      `${callName(call)} · ${call.remaining ? `${call.remaining} still waiting` : 'Service complete'}.`);

    if (call.remaining === 0) {
      call.team = null;
      release(team, null);
      return;
    }

    const route = shortestRoute(team.node, team.base, beliefs);
    if (route) beginTrip(team, call, route, true);
    else release(team, call, 'There is no open route back to base for the next trip.');
  }

  function replan(team) {
    if (!team.job || team.state === 'On scene') return false;
    const call = jobFor(team);
    const previous = [...(team.leg ? [team.leg] : []), ...team.route];
    const oldEta = routeMinutes(team);
    const previousFromJunction = team.route.some((leg) => beliefs[leg.id].closed)
      ? Infinity : team.route.reduce((total, leg) =>
        total + minutesFor(roadById[leg.id], beliefs[leg.id].probability), 0);
    const previousDirection = team.leg?.to;
    let retreating = team.leg?.retreating;

    if (team.leg && beliefs[team.leg.id].closed && !retreating) {
      const { from, to, progress } = team.leg;
      team.leg = { ...team.leg, from: to, to: from, progress: 1 - progress, retreating: true };
      retreating = true;
    }

    const start = team.leg ? team.leg.to : team.node;
    const newRoute = shortestRoute(start, team.goal, beliefs);
    if (!newRoute) {
      if (team.leg) {
        team.goal = null;
        team.route = [];
        team.state = 'Returning to junction';
        call.team = null;
        team.job = null;
        record('decision', `${team.name} released ${callName(call)}`,
          'No open route remains from the next junction. Another eligible team can take the call.');
      } else {
        release(team, call, 'The destination is unreachable on open roads.');
      }
      return true;
    }

    team.route = newRoute.legs;
    const next = [...(team.leg ? [team.leg] : []), ...team.route];
    if (routeIds(previous) === routeIds(next) && previousDirection === team.leg?.to) return false;

    let reason = `From the next junction, the new route costs ${Math.ceil(newRoute.minutes)} min versus ${Math.ceil(previousFromJunction)} min for the old one at current risk.`;
    if (retreating && previousDirection !== team.leg?.to) {
      reason = `Turns back on ${roadById[team.leg.id].name} after the closure.`;
    } else if (!Number.isFinite(previousFromJunction)) {
      reason = 'The previous route uses a road that just closed.';
    }
    record('decision', `${team.name} changed route`,
      `${callName(call)} · ${reason} New route: ${routeText(retreating ? newRoute.legs : next) || 'ends at the junction'}. Estimated travel remaining ${Math.ceil(oldEta)} → ${Math.ceil(routeMinutes(team))} min.`);
    return true;
  }

  function assignAvailable() {
    let count = 0;
    const queue = calls.filter((call) => !call.team && call.remaining)
      .sort((a, b) => TARGETS[a.urgency] - TARGETS[b.urgency] || a.at - b.at || a.id - b.id);

    for (const call of queue) {
      const choices = teams.filter((team) => team.state === 'Available' && acceptsCall(team, call))
        .map((team) => ({ team, route: shortestRoute(team.node, call.node, beliefs) }))
        .filter((option) => option.route)
        .sort((a, b) => a.route.minutes - b.route.minutes);
      if (!choices.length) continue;

      const { team, route } = choices[0];
      const replaced = call.lastTeam && call.lastTeam !== team.id;
      const previous = TEAM_DEFS.find((option) => option.id === call.lastTeam);
      call.team = team.id;
      call.lastTeam = team.id;
      team.job = call.id;
      beginTrip(team, call, route);
      count += 1;
      record('decision', replaced ? `${team.name} takes over from ${previous.name}` : `${team.name} assigned`,
        `${callName(call)} · ${routeText(route.legs) || 'Already at location'} · ${Math.ceil(route.minutes)} min travel.`);
      if (!route.legs.length) reachDestination(team, tick);
    }
    return count;
  }

  function advanceTeam(team) {
    if (!team.leg && !team.route.length) return;
    let time = 1;
    while (time > 1e-8) {
      team.leg ??= team.route.shift();
      if (!team.leg) break;
      const leg = team.leg;
      const remaining = (1 - leg.progress) * leg.minutes;
      if (remaining > time + 1e-8) {
        leg.progress += time / leg.minutes;
        break;
      }
      time -= remaining;
      team.node = leg.to;
      team.leg = null;
      if (!team.route.length) {
        if (team.goal === null) team.state = 'Available';
        else reachDestination(team, tick);
        break;
      }
    }
  }

  for (tick = 0; tick <= duration; tick += 1) {
    if (tick > 0) {
      // Advance to this minute boundary using the routes active in the preceding minute.
      for (const team of teams) {
        if (team.state === 'On scene') {
          if (tick >= team.until) finishHandling(team);
        } else {
          advanceTeam(team);
        }
      }
      for (const belief of Object.values(beliefs)) {
        belief.probability = 0.10 + 0.70 * belief.probability;
      }
    }

    let observed = false;
    let closure = false;
    while (schedule[nextEvent]?.at === tick) {
      const event = schedule[nextEvent++];
      const road = roadById[event.road];
      const belief = beliefs[event.road];
      const title = `${EVENT_LABELS[event.type]} · ${road.name}`;
      const kind = EVENT_KINDS[event.type];
      if (event.type === 'close') {
        closure ||= !belief.closed;
        belief.closed = true;
        record(kind, title, 'Confirmed closure. This road is removed from future routing.');
      } else {
        observed = true;
        const prior = belief.probability;
        const flooded = prior * (event.type === 'flood' ? 0.80 : 0.20);
        const clear = (1 - prior) * (event.type === 'flood' ? 0.20 : 0.80);
        belief.probability = flooded / (flooded + clear);
        belief.reports += 1;
        belief.lastReport = tick;
        record(kind, title,
          `Flood estimate ${Math.round(prior * 100)}% → ${Math.round(belief.probability * 100)}%.`);
      }
    }

    const shifted = Object.values(beliefs).some((belief) =>
      !belief.closed && Math.abs(belief.probability - belief.plannedProbability) > REPLAN_THRESHOLD);
    let changed = false;
    if (closure || shifted) {
      for (const team of teams) changed = replan(team) || changed;
      for (const belief of Object.values(beliefs)) belief.plannedProbability = belief.probability;
    }
    if (assignAvailable()) changed = true;
    if ((observed || closure) && !changed) {
      record('decision', 'Assignments held', closure || shifted
        ? 'The existing assignments and routes still work with this update.'
        : 'The risk shift stayed within the replanning threshold.');
    }

    frames.push({
      teams: teams.map((team) => {
        const legs = [...(team.leg ? [team.leg] : []), ...team.route];
        return {
          id: team.id, state: team.state, job: team.job, node: team.node,
          leg: team.leg ? { ...team.leg } : null, roads: legs.map((leg) => leg.id),
          eta: team.state === 'En route' || team.state === 'Returning for another trip'
            ? tick + Math.ceil(routeMinutes(team)) : null,
        };
      }),
      calls: calls.map((call) => ({
        ...call, target: call.at + TARGETS[call.urgency],
        reason: call.team === null && call.remaining
          ? teams.some((team) => acceptsCall(team, call)) ? 'Waiting for an available team with an open route' : 'No eligible team'
          : null,
      })),
      roads: Object.fromEntries(ROADS.map((road) => [road.id, {
        ...beliefs[road.id], minutes: minutesFor(road, beliefs[road.id].probability),
      }])),
    });
  }
  return { frames, log };
}
