// src/tools/PasserTool.jsx
// Passer: Beim Comicdruck liegt die Farbe manchmal neben der schwarzen Kontur.
// Zieh die Farbebene zurück an ihren Platz (ab Runde 3 auch drehen). 5 Bilder, je bis 100 Punkte.

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { IconPasser, IconRefresh } from '../components/Icons';

const RUNDEN = 5;
const BEST_KEY = 'mools-passer-best';
const FARBE = { y: '#ffd84a', r: '#e5432f', c: '#35b8e8', w: '#ffffff' };

// Strahlen der Sonne einmal ausrechnen
const STRAHLEN = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const p = (r, da) => `${100 + Math.cos(a + da) * r},${100 + Math.sin(a + da) * r}`;
  return { t: 'polygon', points: `${p(48, -0.18)} ${p(82, 0)} ${p(48, 0.18)}`, c: 'r' };
});

// Motive aus einfachen Formen in einer 200er-Box: c = Druckfarbe der Fläche
const MOTIVE = [
  {
    name: 'Zange',
    formen: [
      { t: 'polygon', points: '88,36 98,36 101,100 84,100', c: 'w' },
      { t: 'polygon', points: '112,36 102,36 99,100 116,100', c: 'w' },
      { t: 'polygon', points: '86,106 98,112 84,186 62,182', c: 'r' },
      { t: 'polygon', points: '114,106 102,112 116,186 138,182', c: 'r' },
      { t: 'circle', cx: 100, cy: 102, r: 15, c: 'c' },
    ],
  },
  {
    name: 'Haus',
    formen: [
      { t: 'rect', x: 50, y: 92, width: 100, height: 80, c: 'y' },
      { t: 'polygon', points: '38,96 100,38 162,96', c: 'r' },
      { t: 'rect', x: 88, y: 128, width: 24, height: 44, c: 'c' },
      { t: 'rect', x: 60, y: 106, width: 20, height: 20, c: 'c' },
      { t: 'rect', x: 120, y: 106, width: 20, height: 20, c: 'c' },
    ],
  },
  {
    name: 'Fisch',
    formen: [
      { t: 'polygon', points: '90,72 112,48 124,74', c: 'r' },
      { t: 'ellipse', cx: 94, cy: 102, rx: 56, ry: 33, c: 'c' },
      { t: 'polygon', points: '146,102 182,70 182,134', c: 'y' },
      { t: 'circle', cx: 68, cy: 94, r: 9, c: 'w' },
    ],
  },
  {
    name: 'Sonne',
    formen: [...STRAHLEN, { t: 'circle', cx: 100, cy: 100, r: 40, c: 'y' }],
  },
  {
    name: 'Rakete',
    formen: [
      { t: 'polygon', points: '86,150 100,186 114,150', c: 'y' },
      { t: 'polygon', points: '76,118 54,162 76,152', c: 'r' },
      { t: 'polygon', points: '124,118 146,162 124,152', c: 'r' },
      { t: 'polygon', points: '100,26 126,80 126,152 74,152 74,80', c: 'c' },
      { t: 'circle', cx: 100, cy: 96, r: 14, c: 'y' },
    ],
  },
  {
    name: 'Pilz',
    formen: [
      { t: 'rect', x: 80, y: 104, width: 40, height: 62, c: 'w' },
      { t: 'path', d: 'M36 112 Q100 8 164 112 Z', c: 'r' },
      { t: 'circle', cx: 78, cy: 80, r: 10, c: 'w' },
      { t: 'circle', cx: 118, cy: 66, r: 8, c: 'w' },
      { t: 'circle', cx: 136, cy: 96, r: 7, c: 'w' },
    ],
  },
];

function Form({ f, kontur }) {
  const { t, c, ...attr } = f;
  const Tag = t;
  return kontur ? (
    <Tag {...attr} fill="none" stroke="#0f0f12" strokeWidth="4" strokeLinejoin="round" />
  ) : (
    <Tag {...attr} fill={FARBE[c]} />
  );
}

function zufall(min, max) {
  return min + Math.random() * (max - min);
}

function neueRunde(runde, letztesMotiv) {
  let motiv;
  do {
    motiv = Math.floor(Math.random() * MOTIVE.length);
  } while (motiv === letztesMotiv);
  const winkel = Math.random() * Math.PI * 2;
  const weite = zufall(26, 46);
  const drehen = runde >= 2;
  return {
    motiv,
    drehen,
    x: Math.cos(winkel) * weite,
    y: Math.sin(winkel) * weite,
    rot: drehen ? (Math.random() < 0.5 ? -1 : 1) * zufall(8, 22) : 0,
  };
}

function bewerte(v) {
  const daneben = Math.hypot(v.x, v.y);
  return Math.max(0, Math.min(100, Math.round(100 - daneben * 3.2 - Math.abs(v.rot) * 3.5)));
}

function urteil(p) {
  if (p >= 95) return 'Wie gedruckt.';
  if (p >= 80) return 'Sieht keiner.';
  if (p >= 55) return 'Geht als Kunst durch.';
  return 'Das ist jetzt Pop-Art.';
}

function leseBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export default function PasserTool() {
  usePageMeta(
    'Passer',
    'Comic-Druck ist verrutscht: Zieh die Farbebene zurück unter die schwarze Kontur. 5 Bilder, je bis 100 Punkte.'
  );

  const [runde, setRunde] = useState(0);
  const [lage, setLage] = useState(() => neueRunde(0, -1));
  const [phase, setPhase] = useState('SPIEL'); // SPIEL, GEDRUCKT, ENDE
  const [punkte, setPunkte] = useState([]);
  const [best, setBest] = useState(leseBest);
  const [neuerBest, setNeuerBest] = useState(false);
  const svgRef = useRef(null);
  const zugRef = useRef(null);

  const motiv = MOTIVE[lage.motiv];
  const summe = punkte.reduce((a, b) => a + b, 0);

  // Bildschirmpunkt in SVG-Koordinaten umrechnen, damit Ziehen auf jeder Größe stimmt
  const svgPunkt = useCallback((e) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }, []);

  const verschiebe = useCallback((dx, dy, drot = 0) => {
    setLage((l) => ({
      ...l,
      x: Math.max(-80, Math.min(80, l.x + dx)),
      y: Math.max(-80, Math.min(80, l.y + dy)),
      rot: l.drehen ? Math.max(-35, Math.min(35, l.rot + drot)) : 0,
    }));
  }, []);

  function onPointerDown(e) {
    if (phase !== 'SPIEL') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    zugRef.current = svgPunkt(e);
  }

  function onPointerMove(e) {
    if (!zugRef.current) return;
    const p = svgPunkt(e);
    verschiebe(p.x - zugRef.current.x, p.y - zugRef.current.y);
    zugRef.current = p;
  }

  function onPointerUp() {
    zugRef.current = null;
  }

  function drucken() {
    const p = bewerte(lage);
    setPunkte((alt) => [...alt, p]);
    setPhase('GEDRUCKT');
  }

  function weiter() {
    if (runde + 1 >= RUNDEN) {
      setPhase('ENDE');
      if (summe > best) {
        setBest(summe);
        setNeuerBest(true);
        try {
          localStorage.setItem(BEST_KEY, String(summe));
        } catch {
          // ohne Speicher eben ohne Bestwert
        }
      }
      return;
    }
    setRunde(runde + 1);
    setLage(neueRunde(runde + 1, lage.motiv));
    setPhase('SPIEL');
  }

  function nochmal() {
    setRunde(0);
    setPunkte([]);
    setNeuerBest(false);
    setLage(neueRunde(0, lage.motiv));
    setPhase('SPIEL');
  }

  // Tastatur: Pfeile schieben, Q/E drehen, Enter druckt
  useEffect(() => {
    function onKey(e) {
      if (phase !== 'SPIEL' || e.target.tagName === 'INPUT') return;
      const schritt = e.shiftKey ? 6 : 1.5;
      const tasten = {
        ArrowLeft: [-schritt, 0, 0],
        ArrowRight: [schritt, 0, 0],
        ArrowUp: [0, -schritt, 0],
        ArrowDown: [0, schritt, 0],
        q: [0, 0, -1],
        e: [0, 0, 1],
      };
      if (tasten[e.key]) {
        e.preventDefault();
        verschiebe(...tasten[e.key]);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        drucken();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const letzte = punkte[punkte.length - 1];

  return (
    <div className="tool-workspace">
      <div className="tool-page-header">
        <div className="tool-page-title-row">
          <div className="tool-page-heading">
            <div className="tool-page-icon" aria-hidden="true">
              <IconPasser width={28} height={28} />
            </div>
            <div>
              <h1>Passer</h1>
              <p className="tool-page-desc">
                Die Druckerei hat gepennt: Zieh die Farbe zurück unter die schwarze Kontur.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="spiel-hud" aria-live="polite">
        <span className="erzaehlkasten">
          Bild {Math.min(runde + 1, RUNDEN)} / {RUNDEN}
        </span>
        <span className="erzaehlkasten">{summe} Punkte</span>
        <span className="erzaehlkasten spiel-hud-best">Bestwert {best}</span>
      </div>

      <div className="card passer-buehne">
        <svg
          ref={svgRef}
          className={`passer-svg ${phase === 'SPIEL' ? 'passer-ziehbar' : ''}`}
          viewBox="0 0 200 200"
          role="img"
          aria-label={`${motiv.name}, Farbe verschoben`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <rect x="0" y="0" width="200" height="200" fill="#fff" />
          <g
            className="passer-farbe"
            transform={`translate(${lage.x} ${lage.y}) rotate(${lage.rot} 100 100)`}
          >
            {motiv.formen.map((f, i) => (
              <Form key={i} f={f} />
            ))}
          </g>
          <g pointerEvents="none">
            {motiv.formen.map((f, i) => (
              <Form key={i} f={f} kontur />
            ))}
          </g>
        </svg>

        {phase === 'GEDRUCKT' && (
          <div className="spiel-knall" role="status">
            <strong>{letzte}</strong>
            <span>{urteil(letzte)}</span>
          </div>
        )}
      </div>

      {phase === 'SPIEL' && (
        <div className="spiel-steuerung">
          {lage.drehen && (
            <label className="passer-drehen">
              <span>Drehen</span>
              <input
                type="range"
                min="-35"
                max="35"
                step="0.5"
                value={lage.rot}
                onChange={(e) => setLage((l) => ({ ...l, rot: Number(e.target.value) }))}
              />
            </label>
          )}
          <button type="button" className="btn btn-primary btn-block" onClick={drucken}>
            Drucken!
          </button>
          <p className="spiel-tipp">Ziehen mit Finger oder Maus. Tastatur: Pfeile, Q/E zum Drehen, Enter druckt.</p>
        </div>
      )}

      {phase === 'GEDRUCKT' && (
        <div className="spiel-steuerung">
          <button type="button" className="btn btn-primary btn-block" onClick={weiter}>
            {runde + 1 >= RUNDEN ? 'Abrechnung' : 'Nächstes Bild'}
          </button>
        </div>
      )}

      {phase === 'ENDE' && (
        <div className="card spiel-ende">
          <h2>{summe} von {RUNDEN * 100}</h2>
          <p>{neuerBest ? 'Neuer Bestwert.' : `Bestwert bleibt ${best}.`}</p>
          <p className="text-muted">Einzeln: {punkte.join(' · ')}</p>
          <button type="button" className="btn btn-primary" onClick={nochmal}>
            <IconRefresh width={16} height={16} /> Nochmal
          </button>
        </div>
      )}
    </div>
  );
}
