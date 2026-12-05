// src/tools/NagelzieherTool.jsx
// Nagelzieher: Halten zieht den Nagel mit der Zange raus, immer schneller.
// Solange er im Brett steckt, wackelt das Brett. Sobald die Spitze frei ist: loslassen.
// Zu früh rutscht er zurück, zu spät knickt er um. 10 Nägel, jeder etwas schneller.

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { IconNail, IconRefresh } from '../components/Icons';

const NAEGEL = 10;
const BEST_KEY = 'mools-nagel-best';
const BRETT_Y = 170;
const SICHTBAR_START = 18;

function neuerNagel(nr) {
  return {
    nr,
    tiefe: 45 + Math.random() * 40, // wie weit er noch im Holz steckt, sieht man nicht
    p: 0, // wie weit schon gezogen
    tempo: 40 * (1 + nr * 0.11),
    fenster: Math.max(0.16, 0.34 - nr * 0.018), // Sekunden zum Loslassen, wenn er frei ist
    zustand: 'BEREIT', // BEREIT, ZIEHEN, FREI, RAUS, KNICK
    halteZeit: 0,
    freiSeit: 0,
    punkte: 0,
    wackelX: 0,
    wackelY: 0,
  };
}

function leseBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export default function NagelzieherTool() {
  usePageMeta(
    'Nagelzieher',
    'Halten zieht den Nagel raus. Loslassen, sobald er frei ist, sonst knickt er um. 10 Nägel, jeder schneller.'
  );

  // Spielstand lebt in Refs (die Schleife ändert ihn 60× pro Sekunde),
  // gezeichnet wird ein Abzug davon im State
  const [anfang] = useState(() => neuerNagel(0));
  const nagelRef = useRef(anfang);
  const summeRef = useRef(0);
  const haltenRef = useRef(false);
  const rafRef = useRef(0);
  const zeitRef = useRef(0);
  const weiterRef = useRef(0);
  const [nagel, setNagel] = useState(anfang);
  const [summe, setSumme] = useState(0);
  const [sauber, setSauber] = useState(0);
  const [ende, setEnde] = useState(false);
  const [best, setBest] = useState(leseBest);
  const [neuerBest, setNeuerBest] = useState(false);

  const zeigen = useCallback(() => setNagel({ ...nagelRef.current }), []);

  const naechster = useCallback(() => {
    const n = nagelRef.current;
    if (n.nr + 1 < NAEGEL) {
      nagelRef.current = neuerNagel(n.nr + 1);
      zeigen();
      return;
    }
    setEnde(true);
    const gesamt = summeRef.current;
    if (gesamt > leseBest()) {
      setBest(gesamt);
      setNeuerBest(true);
      try {
        localStorage.setItem(BEST_KEY, String(gesamt));
      } catch {
        // ohne Speicher eben ohne Bestwert
      }
    }
  }, [zeigen]);

  const fertig = useCallback(
    (zustand, punkte) => {
      const n = nagelRef.current;
      n.zustand = zustand;
      n.punkte = punkte;
      n.wackelX = 0;
      n.wackelY = 0;
      summeRef.current += punkte;
      setSumme(summeRef.current);
      if (zustand === 'RAUS') setSauber((s) => s + 1);
      zeigen();
      clearTimeout(weiterRef.current);
      weiterRef.current = setTimeout(naechster, 1000);
    },
    [naechster, zeigen]
  );

  const greifen = useCallback(() => {
    const n = nagelRef.current;
    if (ende || n.zustand !== 'BEREIT' || haltenRef.current) return;
    haltenRef.current = true;
    n.zustand = 'ZIEHEN';
    n.halteZeit = 0;
    zeitRef.current = performance.now();

    // Spielschleife: läuft nur, solange gehalten wird
    function schritt(t) {
      const dt = Math.min(0.05, (t - zeitRef.current) / 1000);
      zeitRef.current = t;
      if (n.zustand !== 'ZIEHEN' && n.zustand !== 'FREI') return;

      n.halteZeit += dt;
      n.p += n.tempo * dt * (1 + n.halteZeit * 1.5);
      if (n.zustand === 'ZIEHEN' && n.p >= n.tiefe) {
        n.zustand = 'FREI';
        n.freiSeit = t;
      }
      if (n.zustand === 'FREI' && (t - n.freiSeit) / 1000 > n.fenster) {
        fertig('KNICK', 0);
        return;
      }
      // Brett wackelt nur, solange der Nagel noch drinsteckt: das ist dein Zeichen
      const steckt = n.zustand === 'ZIEHEN';
      n.wackelX = steckt ? (Math.random() - 0.5) * 3 : 0;
      n.wackelY = steckt ? (Math.random() - 0.5) * 2 : 0;
      zeigen();
      rafRef.current = requestAnimationFrame(schritt);
    }
    rafRef.current = requestAnimationFrame(schritt);
  }, [ende, fertig, zeigen]);

  const loslassen = useCallback(() => {
    if (!haltenRef.current) return;
    haltenRef.current = false;
    cancelAnimationFrame(rafRef.current);
    const n = nagelRef.current;
    if (n.zustand === 'ZIEHEN') {
      // Zu früh: rutscht halb zurück ins Holz
      n.p *= 0.5;
      n.zustand = 'BEREIT';
      n.wackelX = 0;
      n.wackelY = 0;
      zeigen();
    } else if (n.zustand === 'FREI') {
      const spaet = (performance.now() - n.freiSeit) / 1000;
      fertig('RAUS', 100 + Math.round(60 * Math.max(0, 1 - spaet / n.fenster)));
    }
  }, [fertig, zeigen]);

  // Leertaste halten am Rechner
  useEffect(() => {
    function runter(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        greifen();
      }
    }
    function hoch(e) {
      if (e.code === 'Space') {
        e.preventDefault();
        loslassen();
      }
    }
    window.addEventListener('keydown', runter);
    window.addEventListener('keyup', hoch);
    return () => {
      window.removeEventListener('keydown', runter);
      window.removeEventListener('keyup', hoch);
    };
  }, [greifen, loslassen]);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(weiterRef.current);
    },
    []
  );

  function nochmal() {
    clearTimeout(weiterRef.current);
    nagelRef.current = neuerNagel(0);
    summeRef.current = 0;
    zeigen();
    setSumme(0);
    setSauber(0);
    setEnde(false);
    setNeuerBest(false);
  }

  const n = nagel;
  const steckt = n.zustand === 'ZIEHEN';
  const kopfY = BRETT_Y - SICHTBAR_START - n.p;
  const spitzeY = BRETT_Y + (n.tiefe - n.p);
  const wackeln = steckt ? `translate(${n.wackelX} ${n.wackelY})` : undefined;
  // Die Zange ist kopfüber: ihre Backen sitzen am unteren Bildrand
  const zangeY = n.zustand === 'BEREIT' ? kopfY - 96 : kopfY - 80;

  return (
    <div className="tool-workspace">
      <div className="tool-page-header">
        <div className="tool-page-title-row">
          <div className="tool-page-heading">
            <div className="tool-page-icon" aria-hidden="true">
              <IconNail width={28} height={28} />
            </div>
            <div>
              <h1>Nagelzieher</h1>
              <p className="tool-page-desc">
                Halten zieht. Wackelt das Brett nicht mehr, ist er frei: sofort loslassen.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="spiel-hud" aria-live="polite">
        <span className="erzaehlkasten">
          Nagel {Math.min(n.nr + 1, NAEGEL)} / {NAEGEL}
        </span>
        <span className="erzaehlkasten">{summe} Punkte</span>
        <span className="erzaehlkasten spiel-hud-best">Bestwert {best}</span>
      </div>

      <div
        className="card nagel-buehne"
        onPointerDown={(e) => {
          greifen();
          // Finger darf beim Halten vom Brett rutschen, ohne dass losgelassen wird
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Pointer schon weg: dann eben ohne Capture
          }
        }}
        onPointerUp={loslassen}
        onPointerCancel={loslassen}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg viewBox="0 0 300 260" className="nagel-svg" role="img" aria-label="Nagel im Brett mit Zange">
          <rect x="0" y="0" width="300" height="260" fill="#fff" />

          {/* Nagel: liegt hinter dem Brett, damit der Teil im Holz verdeckt ist */}
          <g className={n.zustand === 'RAUS' ? 'nagel-fliegt' : undefined}>
            {n.zustand === 'KNICK' ? (
              <polyline
                points={`150,${BRETT_Y + 4} 150,${kopfY + (BRETT_Y - kopfY) * 0.45} 176,${kopfY + 14}`}
                fill="none"
                stroke="#0f0f12"
                strokeWidth="10"
                strokeLinejoin="round"
              />
            ) : (
              <>
                <rect x="146" y={kopfY} width="8" height={spitzeY - kopfY - 6} fill="#b9bec5" stroke="#0f0f12" strokeWidth="2.5" />
                <polygon
                  points={`146,${spitzeY - 6} 154,${spitzeY - 6} 150,${spitzeY + 4}`}
                  fill="#b9bec5"
                  stroke="#0f0f12"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </>
            )}
            {n.zustand !== 'KNICK' && (
              <rect x="136" y={kopfY - 7} width="28" height="8" rx="2" fill="#b9bec5" stroke="#0f0f12" strokeWidth="2.5" />
            )}
          </g>

          {/* Brett mit Maserung */}
          <g transform={wackeln}>
            <rect x="18" y={BRETT_Y} width="264" height="104" rx="3" fill="#d99a52" stroke="#0f0f12" strokeWidth="4" />
            <path d="M30 190 C80 184 120 196 170 188 S250 186 272 192" fill="none" stroke="#a5672b" strokeWidth="2.5" />
            <path d="M30 214 C70 208 130 222 190 212 S250 210 272 218" fill="none" stroke="#a5672b" strokeWidth="2.5" />
            <path d="M40 232 C90 228 150 238 270 230" fill="none" stroke="#a5672b" strokeWidth="2" />
            {steckt && (
              <text x="214" y="160" className="nagel-geraeusch">
                knirsch
              </text>
            )}
          </g>

          {/* Zange aus dem Logo, kopfüber, greift den Nagelkopf */}
          {n.zustand !== 'KNICK' && n.zustand !== 'RAUS' && (
            <image
              href="/logo.png?v=3"
              x="127"
              y={zangeY}
              width="46"
              height="90"
              className={`nagel-zange ${steckt || n.zustand === 'FREI' ? 'nagel-zange-zu' : ''}`}
              style={{ imageRendering: 'pixelated' }}
            />
          )}
        </svg>

        {n.zustand === 'RAUS' && (
          <div className="spiel-knall" role="status">
            <strong>PLOPP!</strong>
            <span>+{n.punkte}</span>
          </div>
        )}
        {n.zustand === 'KNICK' && (
          <div className="spiel-knall spiel-knall-rot" role="status">
            <strong>KNICK!</strong>
            <span>Zu lange gezogen</span>
          </div>
        )}
      </div>

      {!ende ? (
        <p className="spiel-tipp">
          Finger aufs Brett und halten (am Rechner: Leertaste). Zu früh loslassen: Nagel rutscht halb zurück.
        </p>
      ) : (
        <div className="card spiel-ende">
          <h2>{summe} Punkte</h2>
          <p>
            {sauber} von {NAEGEL} Nägeln sauber raus.
          </p>
          <p className="text-muted">{neuerBest ? 'Neuer Bestwert.' : `Bestwert: ${best}`}</p>
          <button type="button" className="btn btn-primary" onClick={nochmal}>
            <IconRefresh width={16} height={16} /> Nochmal
          </button>
        </div>
      )}
    </div>
  );
}
