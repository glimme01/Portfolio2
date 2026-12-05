// src/pages/Lobby.jsx
// MOOLS — Tools ohne Bullshit
// Eine Comic-Seite: MOOLS knallt rein, die Zange aus dem Logo fragt, was du brauchst.
// Jedes Fach ist ein Streifen mit dem Namen seitlich im Steg, jedes Tool ein Panel.

import React, { useState, useMemo } from 'react';
import ComicLink from '../components/ComicLink';
import { usePageMeta } from '../hooks/usePageMeta';
import { TOOLS_DATA, CATEGORIES } from '../data/toolsData';
import { LINKS_DATA } from '../data/linksData';
import { leseVerlauf, vergissVerlauf, zangenSpruch } from '../data/verlauf';
import {
  IconQr,
  IconPassword,
  IconConverter,
  IconCurrency,
  IconGrades,
  IconImageCompress,
  IconImageConvert,
  IconColor,
  IconDice,
  IconWordle,
  IconSpeed,
  IconCps,
  IconPomodoro,
  IconTextTransformer,
  IconRace,
  IconClimb,
  IconPasser,
  IconNail,
  IconClear,
} from '../components/Icons';

// Icon-Map
const iconMap = {
  IconQr,
  IconPassword,
  IconConverter,
  IconCurrency,
  IconGrades,
  IconImageCompress,
  IconImageConvert,
  IconColor,
  IconDice,
  IconWordle,
  IconSpeed,
  IconCps,
  IconPomodoro,
  IconTextTransformer,
  IconRace,
  IconClimb,
  IconPasser,
  IconNail,
};

// Druckfarbe je Fach, fest am Fach, damit sie beim Suchen nicht wechselt
const FACH_FARBEN = ['var(--cyan)', 'var(--paper)', 'var(--yellow)', 'var(--red)'];

// Jeder Streifen liegt ein bisschen schief auf der Seite
const KIPP = ['-0.6deg', '0.5deg', '-0.35deg', '0.7deg', '-0.5deg'];

// Neigung der Stege zwischen Panels in px (+ = unten nach rechts), von Hand gemischt
const NEIGUNG = [18, -12, 24, -20, 10, -26, 14, -8, 22, -16, 12, -22];

// Kleine Drehungen für Symbole und Reinflug, damit nichts im Gleichschritt steht
const DREH = [-5, 4, -2, 6, -7, 3, -4, 5, -3, 7, -6, 2];

// Längerer Name, breiteres Panel
function panelBreite(title) {
  return Math.max(1, Math.round((title.length / 14) * 10) / 10);
}

// Ecken eines Panels aus den Neigungen seiner linken und rechten Stege
function panelEcken(kL, kR) {
  const lt = Math.max(-kL, 0);
  const lb = Math.max(kL, 0);
  const rt = Math.max(kR, 0);
  const rb = Math.max(-kR, 0);
  return {
    '--lt': `${lt}px`,
    '--lb': `${lb}px`,
    '--rt': `${rt}px`,
    '--rb': `${rb}px`,
    '--pl': `${Math.max(lt, lb)}px`,
    '--pr': `${Math.max(rt, rb)}px`,
  };
}

// Panels eines Streifens: Nachbarn teilen sich die Neigung ihres Stegs
function streifenEcken(anzahl, start) {
  const steg = (j) => NEIGUNG[(start + j + NEIGUNG.length) % NEIGUNG.length];
  return Array.from({ length: anzahl }, (_, i) => panelEcken(steg(i - 1), steg(i)));
}

const TITEL = [
  { ch: 'M', r: -4, y: '0%' },
  { ch: 'O', r: 3, y: '-6%' },
  { ch: 'O', r: -2, y: '4%' },
  { ch: 'L', r: 5, y: '-3%' },
  { ch: 'S', r: -3, y: '5%' },
];

export default function Lobby() {
  usePageMeta('Tools ohne Bullshit');

  const [searchTerm, setSearchTerm] = useState('');
  // Zählt Tastendrücke, damit die Zange bei jedem einmal schnappt
  const [schnapp, setSchnapp] = useState(0);
  // Was du zuletzt offen hattest, nur aus diesem Browser
  const [verlauf, setVerlauf] = useState(leseVerlauf);
  const spruch = zangenSpruch(verlauf);
  const zuletzt = verlauf.zuletzt
    .slice(0, 3)
    .map((id) => TOOLS_DATA.find((t) => t.id === id))
    .filter(Boolean);

  // Gefilterte Tools nach Suchbegriff
  const filteredTools = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return TOOLS_DATA;

    return TOOLS_DATA.filter((tool) => {
      const matchTitle = tool.title.toLowerCase().includes(term);
      const matchDesc = tool.description.toLowerCase().includes(term);
      const matchTags = tool.tags.some((tag) => tag.toLowerCase().includes(term));
      // Die Liste markiert Live-Tools mit "online", also soll man danach auch suchen können
      const badgeWords = tool.badge === 'LIVE' ? ['online', 'live'] : ['offline'];
      const matchBadge = badgeWords.some((w) => w.startsWith(term));
      return matchTitle || matchDesc || matchTags || matchBadge;
    });
  }, [searchTerm]);

  // Nach Fächern gruppiert, leere Fächer fallen weg
  const subjects = CATEGORIES.map((cat) => ({
    ...cat,
    tools: filteredTools.filter((t) => t.category === cat.id),
  })).filter((cat) => cat.tools.length > 0);

  // Andere Seiten laufen durch dieselbe Suche
  const filteredLinks = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return LINKS_DATA;
    return LINKS_DATA.filter((l) =>
      [l.title, l.description, l.host, ...l.tags, ...l.notes, ...(l.games || [])].some((s) =>
        s.toLowerCase().includes(term)
      )
    );
  }, [searchTerm]);

  // Fortlaufende Nummer je Panel: steuert, wann es reinknallt
  const order = Object.fromEntries(subjects.flatMap((c) => c.tools).map((t, i) => [t.id, i]));
  const toolCount = Object.keys(order).length;

  return (
    <div className="comic">
      {/* ====================================================================
          SPLASH: MOOLS KNALLT REIN, DIE ZANGE FRAGT
          ==================================================================== */}
      <header className="splash">
        <div className="splash-strahlen" aria-hidden="true" />

        <div className="splash-links">
          <h1 className="titel" aria-label="MOOLS">
            {TITEL.map((b, i) => (
              <span
                key={i}
                className="titel-buchstabe"
                aria-hidden="true"
                style={{ '--i': i, '--r': `${b.r}deg`, '--y': b.y }}
              >
                {b.ch}
              </span>
            ))}
          </h1>
          <p className="erzaehlkasten splash-rechnung" aria-label="Moritz plus Tools ergibt Mools">
            <span aria-hidden="true">
              MO<del>RITZ</del> + <del>TO</del>OLS = MOOLS
            </span>
          </p>
        </div>

        <div className="splash-rechts">
          <span className="figur" aria-hidden="true">
            <span key={schnapp} className={schnapp ? 'figur-schnapp' : undefined}>
              <img src="/logo.png?v=3" alt="" width="92" height="180" />
            </span>
          </span>
          <label htmlFor="comic-suche" className="blase blase-frage">
            {spruch && <span className="blase-spruch">{spruch}</span>}
            Was brauchst du?
          </label>
          <div className="blase blase-antwort">
            <input
              id="comic-suche"
              aria-label="Was brauchst du?"
              type="search"
              placeholder="z. B. noten"
              autoComplete="off"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setSchnapp((n) => n + 1);
              }}
            />
            {searchTerm && (
              <button
                type="button"
                className="blase-leeren"
                onClick={() => setSearchTerm('')}
                title="Suche leeren"
                aria-label="Suche leeren"
              >
                <IconClear width={18} height={18} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ====================================================================
          ZULETZT: DIE ZANGE WEISS NOCH, WAS DU OFFEN HATTEST
          ==================================================================== */}
      {!searchTerm && zuletzt.length > 0 && (
        <section
          className="streifen streifen-zuletzt"
          aria-labelledby="fach-zuletzt"
          style={{ '--farbe': 'var(--paper)', '--kipp': '0.3deg' }}
        >
          <h2 id="fach-zuletzt" className="streifen-name">
            Zuletzt
          </h2>
          <ul className="panels">
            {zuletzt.map((tool, i) => {
              const IconComp = iconMap[tool.icon] || IconQr;
              const ecken = streifenEcken(zuletzt.length, 4);
              const n = verlauf.zaehler[tool.id] || 0;
              return (
                <li key={tool.id} style={{ '--lang': 1, '--i': i, '--rein': `${DREH[(i + 6) % DREH.length]}deg` }}>
                  <ComicLink
                    to={tool.path}
                    className="panel-tool panel-zuletzt"
                    style={{ ...ecken[i], '--r': `${DREH[(i + 2) % DREH.length]}deg` }}
                  >
                    <span className="panel-icon" aria-hidden="true">
                      <IconComp width={22} height={22} />
                    </span>
                    <span className="panel-titel">{tool.title}</span>
                    <span className="panel-desc">{n === 1 ? 'einmal offen gehabt' : `${n}× offen gehabt`}</span>
                  </ComicLink>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="btn btn-xs zuletzt-vergessen"
            onClick={() => {
              vergissVerlauf();
              setVerlauf(leseVerlauf());
            }}
          >
            Vergessen
          </button>
        </section>
      )}

      {/* ====================================================================
          STREIFEN: JE FACH EINE REIHE PANELS, NAME SEITLICH IM STEG
          ==================================================================== */}
      {subjects.length === 0 && filteredLinks.length === 0 ? (
        <div className="card comic-leer">
          <p>
            <del>{searchTerm}</del> gibt&apos;s hier nicht.
          </p>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setSearchTerm('')}>
            Suche leeren
          </button>
        </div>
      ) : (
        subjects.map((cat, si) => {
          const fi = CATEGORIES.findIndex((c) => c.id === cat.id);
          const ecken = streifenEcken(cat.tools.length, fi * 3);
          return (
            <section
              key={cat.id}
              className="streifen"
              aria-labelledby={`fach-${cat.id}`}
              style={{ '--farbe': FACH_FARBEN[fi % FACH_FARBEN.length], '--kipp': KIPP[si % KIPP.length] }}
            >
              <h2 id={`fach-${cat.id}`} className="streifen-name">
                {cat.title}
              </h2>
              <ul className="panels">
                {cat.tools.map((tool, ti) => {
                  const IconComp = iconMap[tool.icon] || IconQr;
                  const n = order[tool.id];
                  return (
                    <li
                      key={tool.id}
                      style={{
                        '--lang': panelBreite(tool.title),
                        '--i': n,
                        '--rein': `${DREH[(n + 3) % DREH.length]}deg`,
                      }}
                    >
                      <ComicLink
                        to={tool.path}
                        className="panel-tool"
                        style={{
                          ...ecken[ti],
                          '--r': `${DREH[n % DREH.length]}deg`,
                          '--raster-winkel': `${(n * 67) % 360}deg`,
                        }}
                      >
                        <span className="panel-icon" aria-hidden="true">
                          <IconComp width={24} height={24} />
                        </span>
                        <span className="panel-titel">
                          {tool.title}
                          {tool.badge === 'LIVE' && (
                            <span className="panel-schild" title="Braucht Internet">
                              online
                            </span>
                          )}
                        </span>
                        <span className="panel-desc">{tool.description}</span>
                        <span className="panel-pfad" aria-hidden="true">
                          {tool.path.split('?')[0]}
                        </span>
                      </ComicLink>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}

      {/* ====================================================================
          MEHR VON MIR: ANDERE SEITEN MIT VORSCHAU
          ==================================================================== */}
      {filteredLinks.length > 0 && (
        <section
          className="streifen"
          aria-labelledby="fach-links"
          style={{ '--farbe': 'var(--paper)', '--kipp': KIPP[subjects.length % KIPP.length] }}
        >
          <h2 id="fach-links" className="streifen-name">
            Mehr von mir
          </h2>
          <ul className="panels">
            {filteredLinks.map((link, i) => {
              const ecken = streifenEcken(filteredLinks.length, 7);
              return (
                <li key={link.id} style={{ '--lang': 1, '--i': toolCount + i, '--rein': `${DREH[i % DREH.length]}deg` }}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="panel-tool panel-link"
                    style={{ ...ecken[i], '--r': `${DREH[(i + 5) % DREH.length] / 3}deg`, '--raster-winkel': `${i * 90 + 45}deg` }}
                  >
                    <span className="panel-bild" aria-hidden="true">
                      {link.preview ? (
                        <img src={link.preview} alt="" loading="lazy" width="800" height="499" />
                      ) : (
                        <span className="panel-spiele">
                          {link.games.map((g) => (
                            <span key={g}>{g}</span>
                          ))}
                        </span>
                      )}
                      <span className="erzaehlkasten">{link.host} ↗</span>
                    </span>
                    <span className="panel-titel">
                      {link.title}
                      {link.notes.map((note) => (
                        <span key={note} className="panel-schild">
                          {note}
                        </span>
                      ))}
                    </span>
                    <span className="panel-desc">
                      {link.description}
                      <span className="sr-only"> ({link.host}, öffnet in neuem Tab)</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
