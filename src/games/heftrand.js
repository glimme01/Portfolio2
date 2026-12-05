// src/games/heftrand.js
// Spiellogik für "Heftrand": ein Strichmännchen klettert eine endlose Heftseite hoch.
// Ohne React und ohne Zeichnen, damit sie sich auch ohne Browser testen lässt.
//
// Einheiten sind Kästchen, y zeigt nach oben. Der Körper ist eine Puppe: sein
// Mittelpunkt C pendelt sich ruhig zwischen allem ein, was sich gerade festhält
// (Hände ziehen ihn unter sich, Füße stemmen ihn über sich). Hält nichts mehr,
// fällt er. Überdehnte Glieder rutschen ab. Von unten radiert der Tintenkiller.

export const W = 12;

const G = 22;
const HALF_TORSO = 0.65;
const LIMB = {
  // offset: wo der Körper hin will, wenn nur dieses Glied hält
  hand: { max: 2.5, offset: -(1.0 + HALF_TORSO) },
  foot: { max: 2.6, offset: 1.8 + HALF_TORSO },
};
export const GRAB_RADIUS = 0.9;
const ERASE_TIME = 2.2; // Bleistiftgriffe halten so lange
const SLIP_TIME = 1.1; // auf Tintenklecksen rutscht man nach so langer Zeit ab

const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function pickType(y) {
  const r = Math.random();
  const pPencil = clamp((y - 12) / 120, 0, 0.35);
  const pBlot = clamp((y - 25) / 150, 0, 0.25);
  if (r < pPencil) return 'bleistift';
  if (r < pPencil + pBlot) return 'klecks';
  if (r < pPencil + pBlot + 0.2) return 'klammer';
  return 'ecke';
}

const newHold = (g, x, y, type) => ({ id: g.nextId++, x, y, type, t: 0, gone: false, fade: 0 });

function addRow(g) {
  // Unten dicht wie eine Leiter zum Reinkommen, weiter oben auch mal eine Lücke
  g.genY += g.genY < 20 ? 1 : [1, 1, 2][randInt(0, 2)];
  // Hauptweg: nie weiter als zwei Kästchen zur Seite, damit es immer weitergeht
  g.pathX = clamp(g.pathX + randInt(-2, 2), 1, W - 2);
  g.holds.push(newHold(g, g.pathX, g.genY, pickType(g.genY)));
  const extras = Math.random() < 0.8 ? (Math.random() < 0.35 ? 2 : 1) : 0;
  for (let k = 0; k < extras; k++) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const x = clamp(g.pathX + dir * randInt(2, 4), 1, W - 2);
    if (!g.holds.some((h) => h.x === x && h.y === g.genY)) g.holds.push(newHold(g, x, g.genY, pickType(g.genY + 10)));
  }
}

export function createGame() {
  const g = {
    C: { x: 6, y: 2.45, vx: 0, vy: 0 },
    S: { x: 6, y: 3.1 },
    P: { x: 6, y: 1.8 },
    holds: [],
    nextId: 1,
    genY: 4,
    pathX: 6,
    limbs: [],
    killer: { y: -3, active: false },
    time: 0,
    startY: 3.1,
    maxY: 3.1,
    score: 0,
    over: false,
    falling: false,
    crumbs: [],
  };
  const h1 = newHold(g, 5, 4, 'ecke');
  const h2 = newHold(g, 7, 4, 'ecke');
  // Erste Tritte für die Füße, sonst kommt man von der Heftkante nicht weg
  g.holds.push(h1, h2, newHold(g, 5, 2, 'ecke'), newHold(g, 7, 2, 'klammer'));
  g.limbs = [
    { kind: 'hand', side: -1, x: 5, y: 4, hold: h1.id, drag: false, tx: 0, ty: 0 },
    { kind: 'hand', side: 1, x: 7, y: 4, hold: h2.id, drag: false, tx: 0, ty: 0 },
    { kind: 'foot', side: -1, x: 5.3, y: 0, hold: 'boden', drag: false, tx: 0, ty: 0 },
    { kind: 'foot', side: 1, x: 6.7, y: 0, hold: 'boden', drag: false, tx: 0, ty: 0 },
  ];
  while (g.genY < 30) addRow(g);
  pose(g, 0);
  return g;
}

const anchorOf = (g, limb) => (limb.kind === 'hand' ? g.S : g.P);

// Nächster freier Griff für ein Glied an Position (x, y)
export function holdNear(g, limb, x, y) {
  let best = null;
  let bestD = GRAB_RADIUS;
  for (const h of g.holds) {
    if (h.gone) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  if (best) return best;
  // Füße können auf der Heftkante stehen, solange der Tintenkiller sie nicht geschluckt hat
  if (limb.kind === 'foot' && y < 0.6 && !g.killer.active) return 'boden';
  return null;
}

export function limbAt(g, x, y, radius) {
  let best = -1;
  let bestD = radius;
  g.limbs.forEach((l, i) => {
    if (l.drag) return;
    const d = Math.hypot(l.x - x, l.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

export function grabLimb(g, i, x, y) {
  const l = g.limbs[i];
  if (!l || g.over) return;
  l.drag = true;
  l.tx = x;
  l.ty = y;
  l.hold = null;
}

export function dragLimb(g, i, x, y) {
  const l = g.limbs[i];
  if (!l || !l.drag) return;
  l.tx = x;
  l.ty = y;
}

export function releaseLimb(g, i) {
  const l = g.limbs[i];
  if (!l || !l.drag) return;
  l.drag = false;
  const h = holdNear(g, l, l.x, l.y);
  if (h === 'boden') {
    l.hold = 'boden';
    l.y = 0;
  } else if (h) {
    l.hold = h.id;
    l.x = h.x;
    l.y = h.y;
  }
}

// Schulter und Hüfte aus dem Mittelpunkt, leicht zu den Händen geneigt
function pose(g, lean) {
  g.S.x = g.C.x + lean;
  g.S.y = g.C.y + HALF_TORSO;
  g.P.x = g.C.x - lean * 0.4;
  g.P.y = g.C.y - HALF_TORSO;
}

export function step(g, dt) {
  if (g.over) return;
  g.time += dt;

  // Griffe altern: Bleistift wird wegradiert, Kleckse sind rutschig
  for (const h of g.holds) {
    if (h.gone) {
      h.fade = Math.min(1, h.fade + dt * 3);
      continue;
    }
    const holding = g.limbs.filter((l) => l.hold === h.id);
    if (holding.length) {
      h.t += dt;
      if (h.type === 'bleistift' && h.t > ERASE_TIME) {
        h.gone = true;
        holding.forEach((l) => (l.hold = null));
        for (let k = 0; k < 12; k++) {
          g.crumbs.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2.5, life: 1 });
        }
      } else if (h.type === 'klecks' && h.t > SLIP_TIME) {
        holding.forEach((l) => (l.hold = null));
        h.t = 0;
      }
    } else if (h.type === 'klecks') {
      h.t = 0;
    }
  }

  const attached = g.limbs.filter((l) => l.hold !== null && !l.drag);
  const hands = attached.filter((l) => l.kind === 'hand');
  const feet = attached.filter((l) => l.kind === 'foot');
  const supported = hands.length > 0 || feet.length >= 2;
  g.falling = !supported;

  if (supported) {
    // Ziel: Stehen die Füße, stemmen sie den Körper hoch und die Arme halten nur fest.
    // Ohne Füße hängt man an den Händen. Danach in Reichweite aller Griffe schieben.
    const carriers = feet.length ? feet : hands;
    let tx = 0;
    let ty = 0;
    for (const l of carriers) {
      tx += l.x - l.side * 0.25;
      ty += l.y + LIMB[l.kind].offset;
    }
    tx /= carriers.length;
    ty /= carriers.length;
    if (feet.length && hands.length) {
      // Zur Seite lehnt man sich trotzdem Richtung Hände
      tx = tx * 0.5 + (hands.reduce((sum, l) => sum + l.x, 0) / hands.length) * 0.5;
    }
    for (let it = 0; it < 6; it++) {
      for (const l of attached) {
        const ax = tx;
        const ay = ty + (l.kind === 'hand' ? HALF_TORSO : -HALF_TORSO);
        const d = Math.hypot(l.x - ax, l.y - ay);
        const max = LIMB[l.kind].max * 0.97;
        if (d > max) {
          tx += ((l.x - ax) / d) * (d - max);
          ty += ((l.y - ay) / d) * (d - max);
        }
      }
    }
    const k = 1 - Math.exp(-dt * 7);
    g.C.x += (tx - g.C.x) * k;
    g.C.y += (ty - g.C.y) * k;
    g.C.vx = 0;
    g.C.vy = 0;
  } else {
    g.C.vy -= G * dt;
    g.C.vx *= 0.98;
    g.C.x += g.C.vx * dt;
    g.C.y += g.C.vy * dt;
  }

  g.C.x = clamp(g.C.x, 0.6, W - 0.6);
  // Auf der Heftkante kann man stehen, bis der Tintenkiller sie wegradiert
  if (!g.killer.active && g.C.y < 2.45) {
    g.C.y = 2.45;
    g.C.vy = 0;
  }

  const handX = hands.length ? hands.reduce((s, l) => s + l.x, 0) / hands.length : g.C.x;
  pose(g, clamp((handX - g.C.x) * 0.25, -0.4, 0.4));

  // Überdehnte Glieder rutschen ab (das am weitesten gedehnte zuerst)
  let worst = null;
  let worstOver = 0.25;
  for (const l of attached) {
    const a = anchorOf(g, l);
    const over = Math.hypot(l.x - a.x, l.y - a.y) - LIMB[l.kind].max;
    if (over > worstOver) {
      worstOver = over;
      worst = l;
    }
  }
  if (worst) worst.hold = null;

  // Gezogene Glieder folgen dem Finger, freie baumeln
  for (const l of g.limbs) {
    const a = anchorOf(g, l);
    const max = LIMB[l.kind].max;
    if (l.drag) {
      const dx = l.tx - a.x;
      const dy = l.ty - a.y;
      const d = Math.hypot(dx, dy);
      const s = d > max ? max / d : 1;
      l.x = a.x + dx * s;
      l.y = a.y + dy * s;
    } else if (l.hold === null) {
      const hx = a.x + l.side * (l.kind === 'hand' ? 0.7 : 0.45);
      const hy = a.y + (l.kind === 'hand' ? (g.falling ? 1.6 : -1.7) : -2.1);
      const s = 1 - Math.exp(-dt * 10);
      l.x += (hx - l.x) * s;
      l.y += (hy - l.y) * s;
    }
  }

  // Krümel vom Radieren
  for (const c of g.crumbs) {
    c.vy -= 9 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.life -= dt * 1.2;
  }
  g.crumbs = g.crumbs.filter((c) => c.life > 0);

  // Tintenkiller: startet, sobald man losklettert, und wird mit der Höhe schneller
  const height = g.maxY - g.startY;
  if (!g.killer.active && (height > 1.5 || g.time > 6)) g.killer.active = true;
  if (g.killer.active) {
    const speed = Math.min(0.8, 0.2 + height * 0.005);
    g.killer.y += speed * dt;
    // Nie zu weit zurück, sonst gibt es keinen Druck
    g.killer.y = Math.max(g.killer.y, g.P.y - 11);
  }

  g.maxY = Math.max(g.maxY, g.S.y);
  g.score = Math.max(0, Math.floor(g.maxY - g.startY));

  if (g.killer.active && g.P.y < g.killer.y + 0.2) g.over = true;

  while (g.genY < g.maxY + 25) addRow(g);
  g.holds = g.holds.filter((h) => h.y > g.killer.y - 3 && !(h.gone && h.fade >= 1));
}
