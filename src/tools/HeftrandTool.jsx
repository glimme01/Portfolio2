// src/tools/HeftrandTool.jsx
// Heftrand: Strichmännchen klettert die Heftseite hoch, bevor der Tintenkiller es erwischt.
// Gezeichnet auf Canvas, gesteuert durch Ziehen von Händen und Füßen (mehrere Finger gleichzeitig).

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { IconClimb } from '../components/Icons';
import { W, GRAB_RADIUS, createGame, step, limbAt, grabLimb, dragLimb, releaseLimb, holdNear } from '../games/heftrand';

const INK = '#1f3f9e';
const PENCIL = '#6b7180';
const RED = '#c8222b';
const HIGHLIGHT = 'rgba(249, 239, 85, 0.85)';
const FONT = '"Playwrite DE Grund", cursive';
const REACH = { hand: 2.5, foot: 2.6 };

function readBest() {
  try {
    const v = parseInt(localStorage.getItem('mools_heftrand_best'), 10);
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function writeBest(v) {
  try {
    localStorage.setItem('mools_heftrand_best', String(v));
  } catch {
    // Ohne Speicher gilt der Bestwert nur bis zum Neuladen
  }
}

// Zweigelenk-Glied: Ellbogen/Knie nach außen geknickt
function joint(ax, ay, bx, by, len, side) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.min(Math.hypot(dx, dy), len * 0.999) || 0.001;
  const half = len / 2;
  const h = Math.sqrt(Math.max(0, half * half - (d / 2) * (d / 2)));
  const mx = ax + dx / 2;
  const my = ay + dy / 2;
  const nx = -dy / (Math.hypot(dx, dy) || 1);
  const ny = dx / (Math.hypot(dx, dy) || 1);
  const sgn = side * (dy >= 0 ? 1 : -1);
  return [mx + nx * h * sgn, my + ny * h * sgn];
}

export default function HeftrandTool() {
  usePageMeta(
    'Heftrand',
    'Kletterspiel auf Karopapier: Zieh Hände und Füße des Strichmännchens zu den Griffen und kletter weg, bevor der Tintenkiller dich erwischt.'
  );

  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const viewRef = useRef({ w: 300, h: 400, s: 25, cam: -1 });
  const pointersRef = useRef(new Map());
  const [phase, setPhase] = useState('start'); // 'start' | 'play' | 'over'
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(readBest);
  const [newBest, setNewBest] = useState(false);
  const bestRef = useRef(best);

  // Canvas an Platz und Bildschirmhöhe anpassen, damit alles ohne Scrollen passt
  const layout = useCallback(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const avail = wrap.clientWidth;
    // Platz unter der klebenden Kopfzeile (80px, am Handy 60px)
    const navbar = window.innerWidth <= 600 ? 60 : 80;
    const maxH = Math.max(320, window.innerHeight - navbar - 24);
    const w = Math.floor(Math.min(avail, maxH * 0.75));
    const h = Math.floor(w / 0.75);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    viewRef.current = { ...viewRef.current, w, h, s: w / W, dpr };
  }, []);

  useEffect(() => {
    layout();
    const ro = new ResizeObserver(layout);
    if (wrapRef.current) ro.observe(wrapRef.current);
    window.addEventListener('resize', layout);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', layout);
    };
  }, [layout]);

  const toWorld = (clientX, clientY) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - rect.left) / v.s, y: v.cam + (v.h - (clientY - rect.top)) / v.s };
  };

  // ======================================================================
  // ZEICHNEN
  // ======================================================================
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    if (!canvas || !g) return;
    const ctx = canvas.getContext('2d');
    const { w, h, s, cam, dpr = 1 } = viewRef.current;
    const X = (x) => x * s;
    const Y = (y) => h - (y - cam) * s;
    const visTop = cam + h / s;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#f6f8fb';
    ctx.fillRect(0, 0, w, h);

    // Kästchen
    ctx.strokeStyle = 'rgba(64,104,168,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      ctx.moveTo(Math.round(X(x)) + 0.5, 0);
      ctx.lineTo(Math.round(X(x)) + 0.5, h);
    }
    for (let y = Math.floor(cam); y <= visTop + 1; y++) {
      ctx.moveTo(0, Math.round(Y(y)) + 0.5);
      ctx.lineTo(w, Math.round(Y(y)) + 0.5);
    }
    ctx.stroke();

    // Roter Korrekturrand
    ctx.strokeStyle = 'rgba(224,82,90,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(W - 0.7), 0);
    ctx.lineTo(X(W - 0.7), h);
    ctx.stroke();

    // Höhenlineal am linken Rand
    ctx.fillStyle = PENCIL;
    ctx.font = `${Math.max(10, s * 0.32)}px ${FONT}`;
    ctx.textAlign = 'left';
    for (let y = Math.ceil((cam - g.startY) / 5) * 5; y + g.startY <= visTop; y += 5) {
      if (y <= 0) continue;
      const yy = Y(y + g.startY);
      ctx.fillRect(0, yy, s * (y % 10 === 0 ? 0.45 : 0.25), 1.5);
      if (y % 10 === 0) ctx.fillText(String(y), 3, yy - 4);
    }

    // Bestwert als Rotstift-Linie
    if (bestRef.current > 0) {
      const by = Y(bestRef.current + g.startY);
      if (by > -20 && by < h + 20) {
        ctx.strokeStyle = RED;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(0, by);
        ctx.lineTo(w, by);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = RED;
        ctx.textAlign = 'right';
        ctx.fillText(`Bestwert ${bestRef.current}`, X(W - 0.9), by - 5);
        ctx.textAlign = 'left';
      }
    }

    // Heftkante unten
    if (Y(0) < h + 4) {
      ctx.fillStyle = '#d9dfeb';
      ctx.fillRect(0, Y(0), w, h - Y(0));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, Y(0));
      ctx.lineTo(w, Y(0));
      ctx.stroke();
    }

    // Griffe, die die gezogenen Glieder gerade erreichen können
    const dragging = g.limbs.filter((l) => l.drag);
    const reachable = new Set();
    for (const l of dragging) {
      const a = l.kind === 'hand' ? g.S : g.P;
      for (const hd of g.holds) {
        if (!hd.gone && Math.hypot(hd.x - a.x, hd.y - a.y) <= REACH[l.kind] + GRAB_RADIUS * 0.6) reachable.add(hd.id);
      }
      const near = holdNear(g, l, l.x, l.y);
      if (near && near !== 'boden') reachable.add(`hot${near.id}`);
    }

    for (const hd of g.holds) {
      if (hd.y < cam - 1 || hd.y > visTop + 1) continue;
      const x = X(hd.x);
      const y = Y(hd.y);
      const alpha = hd.gone ? 1 - hd.fade : 1;
      ctx.globalAlpha = alpha;
      if (reachable.has(`hot${hd.id}`)) {
        ctx.fillStyle = HIGHLIGHT;
        ctx.beginPath();
        ctx.arc(x, y, s * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (reachable.has(hd.id)) {
        ctx.strokeStyle = 'rgba(224,196,0,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, s * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
      const r = s * 0.3;
      if (hd.type === 'ecke') {
        // Nachgezogene Kästchenecke
        const rot = (hd.id % 4) * (Math.PI / 2);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(2.5, s * 0.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r, r * 0.1);
        ctx.lineTo(-r * 0.05, r * 0.05);
        ctx.lineTo(r * 0.1, -r);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2.5, s * 0.07), 0, Math.PI * 2);
        ctx.fill();
      } else if (hd.type === 'klammer') {
        // Büroklammer
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((hd.id * 37) % 180) * (Math.PI / 180));
        ctx.strokeStyle = '#7d8597';
        ctx.lineWidth = Math.max(2, s * 0.06);
        const L = s * 0.42;
        const H = s * 0.13;
        ctx.beginPath();
        ctx.moveTo(L * 0.6, -H * 0.4);
        ctx.lineTo(-L * 0.8, -H * 0.4);
        ctx.arc(-L * 0.8, 0, H * 0.4, -Math.PI / 2, Math.PI / 2, true);
        ctx.lineTo(L, H * 0.4);
        ctx.arc(L, 0, H, Math.PI / 2, -Math.PI / 2, true);
        ctx.lineTo(-L, -H);
        ctx.arc(-L, 0, H, -Math.PI / 2, Math.PI / 2, true);
        ctx.lineTo(L * 0.4, H);
        ctx.stroke();
        ctx.restore();
      } else if (hd.type === 'bleistift') {
        // Bleistiftgekritzel, wird beim Festhalten blasser
        const worn = Math.min(1, hd.t / 2.2);
        ctx.globalAlpha = alpha * (1 - worn * 0.7);
        ctx.strokeStyle = '#555b66';
        ctx.lineWidth = Math.max(1.5, s * 0.05);
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.ellipse(x + (k - 1) * 1.5, y + (k % 2) * 1.5, r * (0.9 + k * 0.08), r * (0.7 + k * 0.05), k * 0.6, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (worn > 0.05 && !hd.gone) {
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x, y, r * worn, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hd.type === 'klecks') {
        // Tintenklecks, zittert wenn man abrutscht
        const wob = hd.t > 0 ? Math.sin(g.time * 40) * s * 0.04 * hd.t : 0;
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(x + wob, y, r * 1.05, 0, Math.PI * 2);
        ctx.arc(x + r * 0.95 + wob, y - r * 0.6, r * 0.3, 0, Math.PI * 2);
        ctx.arc(x - r * 0.9 + wob, y + r * 0.7, r * 0.25, 0, Math.PI * 2);
        ctx.arc(x + r * 0.3 + wob, y + r * 1.25, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(x - r * 0.35 + wob, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Radierkrümel
    ctx.fillStyle = '#8a8f99';
    for (const c of g.crumbs) {
      ctx.globalAlpha = Math.max(0, c.life);
      ctx.fillRect(X(c.x), Y(c.y), 3, 3);
    }
    ctx.globalAlpha = 1;

    // Strichmännchen
    const lw = Math.max(3, s * 0.13);
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Greifbare Enden leicht markieren, das gezogene mit Textmarker
    for (const l of g.limbs) {
      if (l.drag) {
        ctx.fillStyle = HIGHLIGHT;
        ctx.beginPath();
        ctx.arc(X(l.x), Y(l.y), s * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (phase === 'play' && !g.over) {
        ctx.strokeStyle = 'rgba(31,63,158,0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(X(l.x), Y(l.y), s * 0.42, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = lw;

    ctx.beginPath();
    ctx.moveTo(X(g.S.x), Y(g.S.y));
    ctx.lineTo(X(g.P.x), Y(g.P.y));
    for (const l of g.limbs) {
      const a = l.kind === 'hand' ? g.S : g.P;
      const [jx, jy] = joint(a.x, a.y, l.x, l.y, REACH[l.kind], l.kind === 'hand' ? -l.side : l.side);
      ctx.moveTo(X(a.x), Y(a.y));
      ctx.lineTo(X(jx), Y(jy));
      ctx.lineTo(X(l.x), Y(l.y));
    }
    ctx.stroke();

    for (const l of g.limbs) {
      ctx.beginPath();
      if (l.kind === 'hand') {
        ctx.arc(X(l.x), Y(l.y), lw * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(X(l.x), Y(l.y));
        ctx.lineTo(X(l.x + l.side * 0.3), Y(l.y));
        ctx.stroke();
      }
    }

    // Kopf mit Blick nach oben, beim Fallen erschrocken
    const hx = X(g.S.x + (g.S.x - g.P.x) * 0.3);
    const hy = Y(g.S.y + 0.55);
    const hr = s * 0.36;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    const look = g.falling ? 0 : -hr * 0.25;
    ctx.beginPath();
    ctx.arc(hx - hr * 0.35, hy + look, Math.max(1.5, hr * 0.13), 0, Math.PI * 2);
    ctx.arc(hx + hr * 0.35, hy + look, Math.max(1.5, hr * 0.13), 0, Math.PI * 2);
    ctx.fill();
    if (g.falling) {
      ctx.beginPath();
      ctx.arc(hx, hy + hr * 0.4, hr * 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tintenkiller: radiert von unten alles weiß
    if (g.killer.active) {
      const ky = Y(g.killer.y);
      if (ky < h + 10) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          ctx.lineTo(x, ky + Math.sin(x * 0.045 + g.time * 3) * 4);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(64,104,168,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const yy = ky + Math.sin(x * 0.045 + g.time * 3) * 4;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
        if (ky + 30 < h) {
          ctx.fillStyle = 'rgba(64,104,168,0.55)';
          ctx.font = `${Math.max(12, s * 0.4)}px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText('Tintenkiller', w / 2, ky + Math.max(24, s * 0.8));
          ctx.textAlign = 'left';
        }
      }
    }

    // Höhe oben links
    ctx.fillStyle = INK;
    ctx.font = `${Math.max(16, s * 0.6)}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${g.score}`, s * 0.6, Math.max(28, s * 0.95));
    ctx.fillStyle = PENCIL;
    ctx.font = `${Math.max(11, s * 0.3)}px ${FONT}`;
    ctx.fillText('Kästchen', s * 0.6, Math.max(44, s * 1.45));
  }, [phase]);

  // ======================================================================
  // SPIELSCHLEIFE
  // ======================================================================
  useEffect(() => {
    if (!gameRef.current) {
      gameRef.current = createGame();
      viewRef.current.cam = -1;
    }
    // Nur im Dev-Server: Zugriff für Tests im Browser
    if (import.meta.env.DEV) window.__heftrand = { gameRef, viewRef };
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let shown = -1;

    const frame = (now) => {
      const g = gameRef.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (phase === 'play' && !g.over) {
        acc += dt;
        while (acc >= 1 / 120) {
          step(g, 1 / 120);
          acc -= 1 / 120;
        }
      }

      // Kamera: Kopf im unteren Drittel halten, nie unter den Tintenkiller
      const v = viewRef.current;
      const visH = v.h / v.s;
      const target = Math.max(g.S.y - visH * 0.38, g.killer.active ? g.killer.y - 1.2 : -1, -1);
      v.cam += (target - v.cam) * (1 - Math.exp(-dt * 5));

      draw();

      if (g.score !== shown) {
        shown = g.score;
        setScore(g.score);
      }
      if (phase === 'play' && g.over) {
        // Alle Finger loslassen
        pointersRef.current.clear();
        if (g.score > bestRef.current) {
          bestRef.current = g.score;
          writeBest(g.score);
          setBest(g.score);
          setNewBest(true);
        }
        setPhase('over');
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Im Hintergrund pausieren, danach ohne Zeitsprung weiter
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [phase, draw]);

  // Schrift fürs Canvas nachladen, dann neu zeichnen
  useEffect(() => {
    if (document.fonts?.load) document.fonts.load(`20px ${FONT}`).then(draw).catch(() => {});
  }, [draw]);

  const start = () => {
    gameRef.current = createGame();
    viewRef.current.cam = -1;
    pointersRef.current.clear();
    setNewBest(false);
    setScore(0);
    setPhase('play');
    wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // ======================================================================
  // FINGER & MAUS: jedes Glied einzeln, mehrere gleichzeitig
  // ======================================================================
  const onPointerDown = (e) => {
    if (phase !== 'play') return;
    e.preventDefault();
    const g = gameRef.current;
    const p = toWorld(e.clientX, e.clientY);
    const radius = Math.max(1.1, 40 / viewRef.current.s);
    const i = limbAt(g, p.x, p.y, radius);
    if (i < 0) return;
    grabLimb(g, i, p.x, p.y);
    pointersRef.current.set(e.pointerId, i);
    try {
      // Finger behalten, auch wenn er kurz das Canvas verlässt
      canvasRef.current.setPointerCapture(e.pointerId);
    } catch {
      // Manche Browser kennen den Zeiger nicht (z. B. künstliche Events): ohne Capture weiter
    }
  };

  const onPointerMove = (e) => {
    const i = pointersRef.current.get(e.pointerId);
    if (i === undefined) return;
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    dragLimb(gameRef.current, i, p.x, p.y);
  };

  const onPointerUp = (e) => {
    const i = pointersRef.current.get(e.pointerId);
    if (i === undefined) return;
    pointersRef.current.delete(e.pointerId);
    releaseLimb(gameRef.current, i);
  };

  return (
    <div className="tool-workspace hr">
      <div className="tool-page-header hr-header">
        <div className="tool-page-title-row">
          <div className="tool-page-heading">
            <div className="tool-page-icon" aria-hidden="true">
              <IconClimb width={28} height={28} />
            </div>
            <div>
              <h1>Heftrand</h1>
              <p className="tool-page-desc">Kletter die Seite hoch, bevor der Tintenkiller dich wegradiert.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="hr-stage" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="hr-canvas"
          role="img"
          aria-label={`Heftrand, Höhe ${score} Kästchen`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onContextMenu={(e) => e.preventDefault()}
        />

        {phase === 'start' && (
          <div className="hr-overlay">
            <div className="hr-karte card">
              <h2 className="vr-h2">So geht&apos;s</h2>
              <p>
                Zieh eine Hand oder einen Fuß mit dem Finger zu einem Griff und lass los. Gelbe Kreise zeigen, was du
                erreichst. Stehen die Füße hoch, kommst du mit den Händen weiter.
              </p>
              <p>
                Bleistift-Griffe radieren sich weg, auf Tintenklecksen rutschst du ab. Von unten kommt der Tintenkiller.
              </p>
              <p className="hr-ipad">Mit zwei Fingern kannst du zwei Glieder gleichzeitig ziehen.</p>
              <button type="button" className="btn btn-primary hr-los" onClick={start}>
                Losklettern
              </button>
              {best > 0 && <p className="vr-best">Dein Bestwert: {best} Kästchen</p>}
            </div>
          </div>
        )}

        {phase === 'over' && (
          <div className="hr-overlay">
            <div className="hr-karte card" role="dialog" aria-label="Ergebnis">
              <h2 className="vr-h2">Weggeradiert</h2>
              <p className="hr-hoehe">
                {score} Kästchen hoch
              </p>
              {newBest ? <p className="vr-rekord">Neuer Bestwert</p> : best > 0 && <p className="vr-best">Bestwert: {best}</p>}
              <button type="button" className="btn btn-primary hr-los" onClick={start}>
                Nochmal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
