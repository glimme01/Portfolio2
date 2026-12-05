// src/tools/VektorrennenTool.jsx
// Vektorrennen: das Autorennen von hinten aus dem Karo-Heft, für Finger, Maus und Tastatur.
// 1 bis 4 Leute an einem Gerät, jeder Platz wahlweise Mensch oder Computer.

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { IconRace, IconRefresh } from '../components/Icons';
import { TRACKS, GRID_W, GRID_H, candidates, botMove, progressDelta } from '../games/vektorrennen';

const COLORS = [
  { name: 'Blau', color: '#1f3f9e' },
  { name: 'Rot', color: '#c8222b' },
  { name: 'Grün', color: '#1d8a4c' },
  { name: 'Bleistift', color: '#4a4f5c' },
];

const KIND_LABEL = { human: 'Mensch', bot: 'Computer', off: 'aus' };
const KIND_NEXT = { human: 'bot', bot: 'off', off: 'human' };

// Ziffernblock-Belegung: 7 8 9 / 4 5 6 / 1 2 3, die 5 heißt "Tempo halten"
const NUMPAD = {
  7: [-1, -1], 8: [0, -1], 9: [1, -1],
  4: [-1, 0], 5: [0, 0], 6: [1, 0],
  1: [-1, 1], 2: [0, 1], 3: [1, 1],
};

const trackPath = (track) => 'M' + track.line.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' L') + ' Z';

function readBest(trackId) {
  try {
    const v = parseInt(localStorage.getItem(`mools_vr_best_${trackId}`), 10);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

function writeBest(trackId, moves) {
  try {
    localStorage.setItem(`mools_vr_best_${trackId}`, String(moves));
  } catch {
    // Kein Speicher: Bestwert gilt nur für diese Sitzung
  }
}

function createRace(setup) {
  const track = TRACKS.find((t) => t.id === setup.trackId);
  const active = setup.players.map((kind, i) => ({ kind, i })).filter((p) => p.kind !== 'off');
  const n = active.length;
  const slots = track.slots;
  const slotFor = (j) => (n === 1 ? slots[Math.floor(slots.length / 2)] : slots[Math.round((j * (slots.length - 1)) / (n - 1))]);

  return {
    trackId: track.id,
    turn: 0,
    round: 1,
    done: false,
    event: null,
    cars: active.map((p, j) => {
      const start = slotFor(j);
      return {
        id: p.i,
        ...COLORS[p.i],
        kind: p.kind,
        p: [...start],
        v: [0, 0],
        path: [[...start]],
        cum: 0,
        moves: 0,
        crashes: 0,
        finished: false,
        overshoot: 0,
        splats: [],
      };
    }),
  };
}

function applyMove(race, choice) {
  const track = TRACKS.find((t) => t.id === race.trackId);
  const cars = race.cars.map((c) => ({ ...c }));
  const car = cars[race.turn];
  car.moves += 1;
  let type = 'move';

  if (choice.crash) {
    car.v = [0, 0];
    car.crashes += 1;
    car.splats = [...car.splats, choice.crash];
    type = 'crash';
  } else {
    car.cum += progressDelta(track, car.p, choice.to);
    car.p = choice.to;
    car.v = choice.v;
    car.path = [...car.path, choice.to];
    if (car.cum >= track.length) {
      car.finished = true;
      car.overshoot = car.cum - track.length;
      type = 'finish';
    }
  }

  // Nächster in dieser Runde, sonst Rundenende
  let next = cars.findIndex((c, k) => k > race.turn && !c.finished);
  let round = race.round;
  let done = false;
  if (next === -1) {
    if (cars.some((c) => c.finished) || round >= 200) {
      done = true;
      next = race.turn;
    } else {
      next = cars.findIndex((c) => !c.finished);
      round += 1;
    }
  }

  return { ...race, cars, turn: next, round, done, event: { type, carId: car.id, at: choice.crash || choice.to, key: `${car.id}-${car.moves}` } };
}

function ranking(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished) return a.moves - b.moves || b.overshoot - a.overshoot;
    return b.cum - a.cum;
  });
}

// Kleine Streckenvorschau für die Auswahl
function TrackThumb({ track }) {
  return (
    <svg viewBox={`-1 -1 ${GRID_W + 2} ${GRID_H + 2}`} className="vr-thumb" aria-hidden="true">
      <path d={trackPath(track)} fill="none" stroke="var(--ink)" strokeWidth={track.halfWidth * 2 + 0.5} strokeLinejoin="round" />
      <path d={trackPath(track)} fill="none" stroke="#fff" strokeWidth={track.halfWidth * 2 - 0.3} strokeLinejoin="round" />
      <line x1={track.finish.x} y1={track.finish.y1} x2={track.finish.x} y2={track.finish.y2} stroke="var(--teacher-red)" strokeWidth="0.6" />
    </svg>
  );
}

export default function VektorrennenTool() {
  usePageMeta(
    'Vektorrennen',
    'Das Autorennen auf Karopapier: Tempo pro Zug um ein Kästchen ändern, nicht aus der Kurve fliegen. 1 bis 4 Spieler an einem Gerät, auch gegen den Computer.'
  );

  const [setup, setSetup] = useState({ trackId: 'pausenhof', players: ['human', 'bot', 'off', 'off'] });
  const [race, setRace] = useState(null);
  const [hover, setHover] = useState(null);
  const [pendingCrash, setPendingCrash] = useState(null);
  const [best, setBest] = useState(() => readBest('pausenhof'));
  const [newBest, setNewBest] = useState(false);
  const svgRef = useRef(null);
  const tapRef = useRef(null);

  // Hochkant (iPad aufrecht, Handy): Brett um 90° drehen, damit es den Schirm füllt
  const [hoch, setHoch] = useState(() => window.matchMedia('(orientation: portrait)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(orientation: portrait)');
    const onChange = (e) => setHoch(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const track = useMemo(() => TRACKS.find((t) => t.id === (race ? race.trackId : setup.trackId)), [race, setup.trackId]);
  const activeCount = setup.players.filter((p) => p !== 'off').length;

  const car = race && !race.done ? race.cars[race.turn] : null;
  const isHumanTurn = car && car.kind === 'human';

  const options = useMemo(() => {
    if (!car) return [];
    const blocked = race.cars.filter((c) => c.id !== car.id).map((c) => c.p);
    return candidates(track, car, blocked);
  }, [race, car, track]);

  const gridPath = useMemo(() => {
    let d = '';
    for (let x = 0; x <= GRID_W; x++) d += `M${x} 0V${GRID_H}`;
    for (let y = 0; y <= GRID_H; y++) d += `M0 ${y}H${GRID_W}`;
    return d;
  }, []);

  const startRace = useCallback(() => {
    setRace(createRace(setup));
    setHover(null);
    setPendingCrash(null);
    setNewBest(false);
  }, [setup]);

  const move = useCallback((choice) => {
    setPendingCrash(null);
    setHover(null);
    setRace((r) => (r && !r.done ? applyMove(r, choice) : r));
  }, []);

  // Menschlicher Zug: sichere Felder sofort, Unfall erst nach zweitem Tippen
  const pick = useCallback(
    (choice) => {
      if (!choice || choice.occupied) return;
      if (choice.crash) {
        const key = choice.to.join(',');
        if (pendingCrash !== key) {
          setPendingCrash(key);
          return;
        }
      }
      move(choice);
    },
    [pendingCrash, move]
  );

  // Computer fährt mit kurzer Pause, damit man zusehen kann
  useEffect(() => {
    if (!race || race.done || !car || car.kind !== 'bot') return undefined;
    const id = window.setTimeout(() => {
      const blocked = race.cars.filter((c) => c.id !== car.id).map((c) => c.p);
      move(botMove(track, car, blocked));
    }, 520);
    return () => window.clearTimeout(id);
  }, [race, car, track, move]);

  // Bestwert prüfen, wenn das Rennen vorbei ist
  useEffect(() => {
    if (!race || !race.done) return;
    const humans = race.cars.filter((c) => c.kind === 'human' && c.finished);
    if (!humans.length) return;
    const top = Math.min(...humans.map((c) => c.moves));
    const old = readBest(race.trackId);
    if (old === null || top < old) {
      writeBest(race.trackId, top);
      setBest(top);
      setNewBest(true);
    }
  }, [race]);

  // Tastatur: Ziffernblock-Logik
  useEffect(() => {
    if (!isHumanTurn) return undefined;
    const onKey = (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      const key = NUMPAD[e.key];
      if (!key) return;
      e.preventDefault();
      // Gedrehtes Brett: "rechts" auf dem Schirm ist im Spiel "unten"
      const a = hoch ? [key[1], key[0]] : key;
      const target = options.find((o) => o.v[0] === car.v[0] + a[0] && o.v[1] === car.v[1] + a[1]);
      pick(target);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHumanTurn, options, car, pick, hoch]);

  // Bildschirmkoordinaten -> Gitter, nächstes erlaubtes Ziel in Reichweite
  const nearestOption = (e) => {
    const svg = svgRef.current;
    if (!svg || !isHumanTurn) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const screen = pt.matrixTransform(svg.getScreenCTM().inverse());
    const loc = hoch ? { x: screen.y, y: screen.x } : screen;
    let bestOpt = null;
    let bestD = 0.95;
    for (const o of options) {
      if (o.occupied) continue;
      const d = Math.hypot(o.to[0] - loc.x, o.to[1] - loc.y);
      if (d < bestD) {
        bestD = d;
        bestOpt = o;
      }
    }
    return bestOpt;
  };

  // Tippen erst beim Loslassen werten, damit Scrollen keinen Zug auslöst
  const onPointerDown = (e) => {
    tapRef.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    const start = tapRef.current;
    tapRef.current = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
    pick(nearestOption(e));
  };
  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const o = nearestOption(e);
    setHover(o ? o.to.join(',') : null);
  };

  const chooseTrack = (id) => {
    setSetup((s) => ({ ...s, trackId: id }));
    setBest(readBest(id));
  };

  const cyclePlayer = (i) => {
    setSetup((s) => {
      const players = [...s.players];
      players[i] = KIND_NEXT[players[i]];
      // Mindestens einer muss mitfahren
      if (players.every((p) => p === 'off')) players[i] = 'human';
      return { ...s, players };
    });
  };

  // Wackeln bei jedem Unfall: zwei gleiche Animationen im Wechsel starten sie neu,
  // ohne das Brett neu aufzubauen
  const totalCrashes = race ? race.cars.reduce((n, c) => n + c.crashes, 0) : 0;
  const shakeClass = totalCrashes === 0 ? '' : totalCrashes % 2 ? 'vr-wackeln-a' : 'vr-wackeln-b';

  // ======================================================================
  // EINRICHTEN
  // ======================================================================
  if (!race) {
    return (
      <div className="tool-workspace-wide vr">
        <div className="tool-page-header">
          <div className="tool-page-title-row">
            <div className="tool-page-heading">
              <div className="tool-page-icon" aria-hidden="true">
                <IconRace width={28} height={28} />
              </div>
              <div>
                <h1>Vektorrennen</h1>
                <p className="tool-page-desc">Das Autorennen von der letzten Heftseite.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card vr-setup">
          <p className="vr-regeln">
            Pro Zug darfst du dein Tempo in jede Richtung um ein Kästchen ändern. Die Punkte zeigen, wo du landen kannst.
            Fährst du aus der Strecke, gibt&apos;s einen Unfall und dein Auto steht. Wer mit den wenigsten Zügen eine Runde
            schafft, gewinnt.
          </p>

          <h2 className="vr-h2">Strecke</h2>
          <div className="vr-tracks" role="radiogroup" aria-label="Strecke">
            {TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={setup.trackId === t.id}
                className={`vr-track ${setup.trackId === t.id ? 'active' : ''}`}
                onClick={() => chooseTrack(t.id)}
              >
                <TrackThumb track={t} />
                <span className="vr-track-name">{t.name}</span>
                <span className="vr-track-hint">{t.hint}</span>
              </button>
            ))}
          </div>

          <h2 className="vr-h2">Wer fährt mit?</h2>
          <div className="vr-players">
            {COLORS.map((c, i) => (
              <button
                key={c.name}
                type="button"
                className={`vr-player vr-player-${setup.players[i]}`}
                onClick={() => cyclePlayer(i)}
                aria-label={`${c.name}: ${KIND_LABEL[setup.players[i]]}, antippen zum Wechseln`}
              >
                <span className="vr-dot" style={{ background: c.color }} aria-hidden="true" />
                <span className="vr-player-name">{c.name}</span>
                <span className="vr-player-kind">{KIND_LABEL[setup.players[i]]}</span>
              </button>
            ))}
          </div>

          <div className="vr-start-row">
            <button type="button" className="btn btn-primary vr-go" onClick={startRace} disabled={activeCount === 0}>
              Los geht&apos;s
            </button>
            {best !== null && <span className="vr-best">Bestwert hier: {best} Züge</span>}
          </div>
        </div>
      </div>
    );
  }

  // ======================================================================
  // RENNEN
  // ======================================================================
  const preview = isHumanTurn ? options.find((o) => o.to.join(',') === (pendingCrash || hover)) : null;
  const inertia = car ? [car.p[0] + car.v[0], car.p[1] + car.v[1]] : null;

  return (
    <div className="tool-workspace-wide vr">
      <div className="vr-hud">
        {race.done ? (
          <span className="vr-turn">Rennen vorbei</span>
        ) : (
          <span className="vr-turn" aria-live="polite">
            <span className="vr-dot" style={{ background: car.color }} aria-hidden="true" />
            {car.name} {car.kind === 'bot' ? 'überlegt …' : 'ist dran'}
          </span>
        )}
        <span className="vr-stand">
          {race.cars.map((c) => (
            <span key={c.id} className={`vr-stand-item ${c.finished ? 'fertig' : ''}`}>
              <span className="vr-dot" style={{ background: c.color }} aria-hidden="true" />
              {c.moves}
              {c.crashes > 0 && <span className="vr-unfaelle" title="Unfälle"> ✗{c.crashes}</span>}
            </span>
          ))}
        </span>
        <span className="vr-hud-actions">
          <button type="button" className="btn btn-sm btn-secondary" onClick={startRace}>
            <IconRefresh width={14} height={14} /> Nochmal
          </button>
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => setRace(null)}>
            Andere Strecke
          </button>
        </span>
      </div>

      {pendingCrash && (
        <p className="vr-warnung" role="alert">
          Da fliegst du raus. Nochmal tippen, wenn du&apos;s trotzdem willst.
        </p>
      )}

      <div className={`vr-board ${shakeClass}`}>
        <svg
          ref={svgRef}
          viewBox={hoch ? `-1 -1 ${GRID_H + 2} ${GRID_W + 2}` : `-1 -1 ${GRID_W + 2} ${GRID_H + 2}`}
          className={`vr-svg ${hoch ? 'vr-hoch' : ''}`}
          role="img"
          aria-label={`Strecke ${track.name}`}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHover(null)}
        >
          <g transform={hoch ? 'matrix(0 1 1 0 0 0)' : undefined}>
          <rect x="-1" y="-1" width={GRID_W + 2} height={GRID_H + 2} fill="#e6ecf6" />
          <path d={trackPath(track)} fill="none" stroke="var(--ink)" strokeWidth={track.halfWidth * 2 + 0.18} strokeLinejoin="round" />
          <path d={trackPath(track)} fill="none" stroke="#fff" strokeWidth={track.halfWidth * 2 - 0.02} strokeLinejoin="round" />
          <path d={gridPath} stroke="rgba(64,104,168,0.28)" strokeWidth="0.04" fill="none" />

          {/* Start/Ziel: doppelter Rotstift-Strich */}
          <line x1={track.finish.x - 0.15} y1={track.finish.y1} x2={track.finish.x - 0.15} y2={track.finish.y2} stroke="var(--teacher-red)" strokeWidth="0.1" />
          <line x1={track.finish.x + 0.15} y1={track.finish.y1} x2={track.finish.x + 0.15} y2={track.finish.y2} stroke="var(--teacher-red)" strokeWidth="0.1" />

          {/* Spuren und Unfälle */}
          {race.cars.map((c) => (
            <g key={`trail-${c.id}`} style={{ color: c.color }}>
              <polyline points={c.path.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="0.11" strokeLinejoin="round" strokeLinecap="round" opacity="0.85" />
              {c.path.length > 1 && (
                <line
                  key={c.path.length}
                  className="vr-neu"
                  pathLength="1"
                  x1={c.path[c.path.length - 2][0]}
                  y1={c.path[c.path.length - 2][1]}
                  x2={c.path[c.path.length - 1][0]}
                  y2={c.path[c.path.length - 1][1]}
                  stroke="currentColor"
                  strokeWidth="0.16"
                  strokeLinecap="round"
                />
              )}
              {c.path.map((p, k) => (
                <circle key={k} cx={p[0]} cy={p[1]} r="0.13" fill="currentColor" />
              ))}
              {c.splats.map((s, k) => (
                <g key={`s${k}`} className="vr-klecks" style={{ transformOrigin: `${s[0]}px ${s[1]}px` }}>
                  <circle cx={s[0]} cy={s[1]} r="0.55" fill="currentColor" opacity="0.8" />
                  <circle cx={s[0] + 0.6} cy={s[1] - 0.35} r="0.2" fill="currentColor" opacity="0.8" />
                  <circle cx={s[0] - 0.5} cy={s[1] + 0.5} r="0.16" fill="currentColor" opacity="0.8" />
                  <circle cx={s[0] + 0.25} cy={s[1] + 0.7} r="0.1" fill="currentColor" opacity="0.8" />
                </g>
              ))}
            </g>
          ))}

          {/* Mögliche Ziele für den Menschen am Zug */}
          {isHumanTurn && (
            <g className="vr-ziele">
              <circle cx={inertia[0]} cy={inertia[1]} r="1.45" fill="none" stroke={car.color} strokeWidth="0.05" strokeDasharray="0.2 0.2" opacity="0.6" />
              {preview && (
                <line x1={car.p[0]} y1={car.p[1]} x2={preview.to[0]} y2={preview.to[1]} stroke={preview.crash ? 'var(--teacher-red)' : car.color} strokeWidth="0.09" strokeDasharray="0.25 0.18" />
              )}
              {options.map((o) => {
                if (o.occupied) return null;
                const key = o.to.join(',');
                const hot = preview && preview.to.join(',') === key;
                return o.crash ? (
                  <g key={key} className="vr-ziel-unfall" opacity={hot ? 1 : 0.7}>
                    <line x1={o.to[0] - 0.22} y1={o.to[1] - 0.22} x2={o.to[0] + 0.22} y2={o.to[1] + 0.22} />
                    <line x1={o.to[0] - 0.22} y1={o.to[1] + 0.22} x2={o.to[0] + 0.22} y2={o.to[1] - 0.22} />
                  </g>
                ) : (
                  <circle
                    key={key}
                    cx={o.to[0]}
                    cy={o.to[1]}
                    r={hot ? 0.38 : 0.3}
                    fill={hot ? 'var(--highlighter)' : '#fff'}
                    stroke={car.color}
                    strokeWidth="0.09"
                    className="vr-ziel"
                  />
                );
              })}
            </g>
          )}

          {/* Autos */}
          {race.cars.map((c, k) => (
            <g key={`car-${c.id}`} className="vr-auto" style={{ transform: `translate(${c.p[0]}px, ${c.p[1]}px)` }}>
              {!race.done && k === race.turn && <circle r="0.75" fill="none" stroke={c.color} strokeWidth="0.08" className="vr-puls" />}
              <circle r="0.42" fill={c.color} stroke="#fff" strokeWidth="0.1" />
            </g>
          ))}
          </g>

          {/* Beschriftung außerhalb der Drehung, damit sie lesbar bleibt */}
          {hoch ? (
            <text x={track.finish.y2 + 0.4} y={track.finish.x + 0.25} className="vr-ziel-text">
              Start / Ziel
            </text>
          ) : (
            <text x={track.finish.x} y={track.finish.y1 - 0.5} className="vr-ziel-text" textAnchor="middle">
              Start / Ziel
            </text>
          )}
        </svg>

        {race.done && (
          <div className="vr-ende card" role="dialog" aria-label="Ergebnis">
            <h2 className="vr-h2">Ergebnis</h2>
            <ol className="vr-rangliste">
              {ranking(race.cars).map((c) => (
                <li key={c.id}>
                  <span className="vr-dot" style={{ background: c.color }} aria-hidden="true" />
                  <span className="vr-rang-name">
                    {c.name}
                    {c.kind === 'bot' && <span className="vr-rang-bot"> (Computer)</span>}
                  </span>
                  <span className="vr-rang-wert">
                    {c.finished ? `${c.moves} Züge` : 'nicht angekommen'}
                    {c.crashes > 0 && `, ${c.crashes} ${c.crashes === 1 ? 'Unfall' : 'Unfälle'}`}
                  </span>
                </li>
              ))}
            </ol>
            {newBest && <p className="vr-rekord">Neuer Bestwert auf {track.name}: {best} Züge</p>}
            <div className="vr-start-row">
              <button type="button" className="btn btn-primary" onClick={startRace}>
                Nochmal
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setRace(null)}>
                Andere Strecke
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="vr-tipp">
        Antippen oder klicken. Mit Tastatur geht&apos;s über den Ziffernblock: 5 hält das Tempo, 8 nach oben, 6 nach rechts.
      </p>
    </div>
  );
}
