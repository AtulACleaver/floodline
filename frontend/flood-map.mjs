// Illustrative inundation for the Fani preset in schematic map coordinates.
// These areas are independent of reports and do not confirm road closures.
export const FANI_FLOOD_AREAS = [
  { at: 0, points: [[58, 422], [103, 402], [151, 410], [195, 444], [210, 478], [194, 514], [156, 527], [144, 488], [104, 469], [48, 466]] },
  { at: 4, points: [[600, 380], [645, 369], [681, 377], [724, 366], [763, 359], [787, 373], [761, 398], [717, 420], [666, 431], [632, 432], [601, 420]] },
  { at: 8, points: [[218, 480], [267, 469], [315, 482], [365, 490], [408, 477], [443, 463], [483, 467], [508, 485], [472, 506], [425, 527], [380, 535], [317, 546], [254, 542], [214, 524]] },
];

function containsPoint(points, [x, y]) {
  let inside = false;
  for (const [index, [ax, ay]] of points.entries()) {
    const [bx, by] = points[(index + 1) % points.length];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

function segmentsCross(a, b, c, d) {
  const side = ([ax, ay], [bx, by], [x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

export function overlapsFloodArea(roadPoints, area) {
  if (roadPoints.some((point) => containsPoint(area.points, point))) return true;
  return roadPoints.slice(1).some((to, index) => area.points.some((start, edge) =>
    segmentsCross(roadPoints[index], to, start, area.points[(edge + 1) % area.points.length])));
}
