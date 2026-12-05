// src/games/vektorrennen.js
// Spiellogik fürs Vektorrennen (Autorennen auf Karopapier), ohne React.
//
// Regeln: Jedes Auto hat Position p und Geschwindigkeit v (beides Gitterpunkte).
// Pro Zug darf v in x und y um höchstens 1 geändert werden, dann p' = p + v'.
// Verlässt die Strecke p -> p' die Fahrbahn: Unfall, das Auto bleibt stehen (v = 0).
// Gewonnen hat, wer mit den wenigsten Zügen eine Runde schafft. Die Runde wird
// zu Ende gespielt, damit alle gleich viele Züge hatten.

export const GRID_W = 40;
export const GRID_H = 26;

// Strecken als grobe Mittellinie (Kontrollpunkte). Die erste Kante muss nach
// rechts zeigen, dort liegt Start/Ziel.
const TRACK_DEFS = [
  {
    id: 'pausenhof',
    name: 'Pausenhof',
    hint: 'breit und gemütlich',
    halfWidth: 3,
    points: [[8, 5], [32, 5], [36, 9], [36, 17], [32, 21], [8, 21], [4, 17], [4, 9]],
  },
  {
    id: 'schulweg',
    name: 'Schulweg',
    hint: 'eng, mit zwei Haken',
    halfWidth: 2.3,
    points: [
      [6, 4], [20, 4], [24, 9], [28, 4], [35, 4], [37, 8], [37, 20], [33, 23],
      [26, 23], [22, 16], [18, 23], [7, 23], [3, 19], [3, 8],
    ],
  },
  {
    id: 'treppenhaus',
    name: 'Treppenhaus',
    hint: 'Zickzack, nichts für Raser',
    halfWidth: 2.2,
    points: [
      [5, 4], [16, 4], [20, 8], [24, 4], [36, 4], [37, 8], [31, 12], [37, 16],
      [36, 22], [24, 22], [20, 18], [16, 22], [4, 22], [3, 17], [9, 13], [3, 9],
    ],
  },
];

// Chaikin-Glättung für eine geschlossene Linie
function chaikin(points, rounds) {
  let pts = points;
  for (let r = 0; r < rounds; r++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      next.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by]);
      next.push([0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by]);
    }
    pts = next;
  }
  return pts;
}

function buildTrack(def) {
  const line = chaikin(def.points, 3);
  const segs = [];
  let total = 0;
  for (let i = 0; i < line.length; i++) {
    const a = line[i];
    const b = line[(i + 1) % line.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], len, s0: total });
    total += len;
  }

  const hw = def.halfWidth;
  const startX = Math.round(line[0][0]);
  const startY = line[0][1];

  // Startplätze: Gitterpunkte auf der Ziellinie, mit etwas Abstand zum Rand
  const slots = [];
  for (let y = Math.ceil(startY - hw + 0.2); y <= Math.floor(startY + hw - 0.2); y++) {
    slots.push([startX, y]);
  }

  return {
    ...def,
    line,
    segs,
    length: total,
    finish: { x: startX, y1: startY - hw, y2: startY + hw },
    slots,
    cache: new Map(),
  };
}

export const TRACKS = TRACK_DEFS.map(buildTrack);

// Nächster Punkt auf der Mittellinie: Abstand und Bogenlänge
function nearest(track, x, y) {
  let best = Infinity;
  let bestS = 0;
  for (const g of track.segs) {
    const dx = g.bx - g.ax;
    const dy = g.by - g.ay;
    let t = ((x - g.ax) * dx + (y - g.ay) * dy) / (g.len * g.len || 1);
    t = Math.max(0, Math.min(1, t));
    const px = g.ax + t * dx;
    const py = g.ay + t * dy;
    const d = (x - px) * (x - px) + (y - py) * (y - py);
    if (d < best) {
      best = d;
      bestS = g.s0 + t * g.len;
    }
  }
  return { dist: Math.sqrt(best), s: bestS };
}

export function onTrack(track, x, y) {
  return nearest(track, x, y).dist <= track.halfWidth;
}

export function progressAt(track, x, y) {
  const key = `p${x},${y}`;
  if (!track.cache.has(key)) track.cache.set(key, nearest(track, x, y).s);
  return track.cache.get(key);
}

// Fortschritt zwischen zwei Punkten, über die Ziellinie hinweg gerechnet
export function progressDelta(track, from, to) {
  let d = progressAt(track, to[0], to[1]) - progressAt(track, from[0], from[1]);
  const L = track.length;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}

// Prüft die Strecke a -> b. Liefert null wenn sauber, sonst den Unfallpunkt.
export function crashPoint(track, a, b) {
  const key = `c${a[0]},${a[1]},${b[0]},${b[1]}`;
  if (track.cache.has(key)) return track.cache.get(key);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(len / 0.1));
  let hit = null;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    if (!onTrack(track, x, y)) {
      hit = [x, y];
      break;
    }
  }
  track.cache.set(key, hit);
  return hit;
}

// Die neun möglichen Ziele für ein Auto
export function candidates(track, car, blocked) {
  const out = [];
  for (let ax = -1; ax <= 1; ax++) {
    for (let ay = -1; ay <= 1; ay++) {
      const v = [car.v[0] + ax, car.v[1] + ay];
      const to = [car.p[0] + v[0], car.p[1] + v[1]];
      const occupied = (v[0] !== 0 || v[1] !== 0) && blocked.some((q) => q[0] === to[0] && q[1] === to[1]);
      const crash = occupied ? null : crashPoint(track, car.p, to);
      out.push({ to, v, crash, occupied });
    }
  }
  return out;
}

// Computergegner: sucht ein paar Züge voraus den größten sicheren Fortschritt
export function botMove(track, car, blocked) {
  const opts = candidates(track, car, blocked).filter((c) => !c.occupied);
  const DEPTH = 4;

  function search(p, v, depth) {
    if (depth === 0) return 0;
    let best = -Infinity;
    for (let ax = -1; ax <= 1; ax++) {
      for (let ay = -1; ay <= 1; ay++) {
        const nv = [v[0] + ax, v[1] + ay];
        const np = [p[0] + nv[0], p[1] + nv[1]];
        if (crashPoint(track, p, np)) continue;
        const gain = progressDelta(track, p, np) + search(np, nv, depth - 1);
        if (gain > best) best = gain;
      }
    }
    // Sackgasse: von hier aus geht nur noch Unfall
    return best === -Infinity ? -1000 : best;
  }

  let choice = null;
  let bestScore = -Infinity;
  for (const c of opts) {
    if (c.crash) continue;
    const score =
      progressDelta(track, car.p, c.to) +
      search(c.to, c.v, DEPTH - 1) -
      0.05 * Math.hypot(c.v[0], c.v[1]) +
      Math.random() * 0.4; // etwas Zufall, damit er nicht jedes Mal gleich fährt
    if (score > bestScore) {
      bestScore = score;
      choice = c;
    }
  }
  // Nur noch Unfälle möglich: dann wenigstens bremsen
  if (!choice) {
    choice = opts.reduce((a, b) => (Math.hypot(a.v[0], a.v[1]) <= Math.hypot(b.v[0], b.v[1]) ? a : b), opts[0]);
  }
  return choice;
}
