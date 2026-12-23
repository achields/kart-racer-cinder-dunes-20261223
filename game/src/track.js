// Cinder Dunes circuit: a closed desert loop described by its
// centreline. Everything else (road edge, checkpoints, racing
// line, minimap) is derived from these points, so the track can
// be reshaped by editing one list.
'use strict';

const TRACK = (() => {
  // Centreline control points in world units, clockwise from
  // the start straight at the bottom: a fast desert bowl with
  // one tight hairpin at the top-left and a kink on the right.
  const ring = [
    [-620, 380], [-220, 500], [260, 525], [700, 450],
    [980, 250], [1050, -60], [930, -380], [620, -560],
    [260, -640], [-140, -600], [-420, -430], [-560, -140],
    [-700, 90],
  ];

  // Catmull-Rom sampling: smooth closed spline through the ring.
  function sample(points, perSegment) {
    const out = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n];
      const p1 = points[i];
      const p2 = points[(i + 1) % n];
      const p3 = points[(i + 2) % n];
      for (let j = 0; j < perSegment; j++) {
        const t = j / perSegment;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push({ x, y });
      }
    }
    return out;
  }

  const centre = sample(ring, 14);
  const count = centre.length;

  // Per-point heading, normal and cumulative distance.
  let length = 0;
  for (let i = 0; i < count; i++) {
    const a = centre[i];
    const b = centre[(i + 1) % count];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const seg = Math.hypot(dx, dy);
    a.heading = Math.atan2(dy, dx);
    a.nx = -dy / (seg || 1);
    a.ny = dx / (seg || 1);
    a.dist = length;
    length += seg;
  }

  const ROAD_HALF = 92;      // half the drivable width
  const SHOULDER = 26;       // rumble strip beyond the asphalt

  function nearest(x, y, hint) {
    // Search a window around the last known index; karts move
    // smoothly, so the nearest centre point never jumps far.
    let best = hint || 0;
    let bestD = Infinity;
    const span = 46;
    for (let k = -span; k <= span; k++) {
      const i = ((hint || 0) + k + count * 2) % count;
      const dx = centre[i].x - x;
      const dy = centre[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    const p = centre[best];
    const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
    return { index: best, point: p, lateral, dist: Math.sqrt(bestD) };
  }

  function pointAt(index, lateral) {
    const i = Math.floor(index);
    const p = centre[((i % count) + count) % count];
    return {
      x: p.x + p.nx * (lateral || 0),
      y: p.y + p.ny * (lateral || 0),
      heading: p.heading,
    };
  }

  // Item crates sit in two rows, offset either side of centre,
  // and boost pads hug the inside of the fast corners.
  const crates = [];
  for (const at of [0.10, 0.30, 0.52, 0.74, 0.92]) {
    const i = Math.floor(at * count);
    crates.push({ ...pointAt(i, -42), index: i, taken: 0 });
    crates.push({ ...pointAt(i, 42), index: i, taken: 0 });
  }
  const pads = [];
  for (const at of [0.20, 0.44, 0.66, 0.86]) {
    const i = Math.floor(at * count);
    pads.push({ ...pointAt(i, 0), index: i });
  }

  // Scenery: cacti, rocks and dune ridges scattered off-road,
  // seeded so every visit sees the same desert.
  let seed = 20261223;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const scenery = [];
  for (let i = 0; i < 260; i++) {
    const x = -1050 + rand() * 2500;
    const y = -1050 + rand() * 1950;
    let clear = true;
    for (let j = 0; j < count; j += 4) {
      const dx = centre[j].x - x;
      const dy = centre[j].y - y;
      if (dx * dx + dy * dy < 170 * 170) { clear = false; break; }
    }
    if (!clear) continue;
    const kind = rand();
    scenery.push({
      x, y,
      kind: kind < 0.34 ? 'cactus' : kind < 0.62 ? 'rock' : 'tuft',
      size: 0.7 + rand() * 0.9,
      lean: rand() * 0.5 - 0.25,
    });
  }

  const bounds = { minX: -1100, minY: -1100, maxX: 1500, maxY: 950 };

  return {
    centre, count, length, ROAD_HALF, SHOULDER,
    nearest, pointAt, crates, pads, scenery, bounds,
    startIndex: 0,
  };
})();
