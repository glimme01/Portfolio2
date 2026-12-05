// src/data/verlauf.js
// Merkt sich lokal im Browser, welche Tools du offen hattest. Nichts geht an einen Server.
// Daraus macht die Zange in der Lobby ihre Sprüche und den Streifen "Zuletzt".

import { TOOLS_DATA } from './toolsData';

const KEY = 'mools-verlauf';
const MAX_ZULETZT = 6;

function leer() {
  return { zaehler: {}, zuletzt: [], letzterBesuch: 0 };
}

export function leseVerlauf() {
  try {
    const roh = JSON.parse(localStorage.getItem(KEY));
    if (!roh || !Array.isArray(roh.zuletzt) || typeof roh.zaehler !== 'object') return leer();
    // Nur Tools behalten, die es noch gibt
    const ids = new Set(TOOLS_DATA.map((t) => t.id));
    return { ...roh, zuletzt: roh.zuletzt.filter((id) => ids.has(id)) };
  } catch {
    return leer();
  }
}

// Welches Tool gehört zu dieser Adresse? /bilder teilt sich zwei Tools über ?tab=
export function toolZuAdresse(pathname, search) {
  if (pathname === '/bilder') {
    const tab = new URLSearchParams(search).get('tab');
    return TOOLS_DATA.find((t) => t.id === (tab === 'convert' ? 'bild-konverter' : 'bild-kompressor'));
  }
  return TOOLS_DATA.find((t) => t.path === pathname);
}

export function merkeBesuch(toolId) {
  const v = leseVerlauf();
  v.zaehler[toolId] = (v.zaehler[toolId] || 0) + 1;
  v.zuletzt = [toolId, ...v.zuletzt.filter((id) => id !== toolId)].slice(0, MAX_ZULETZT);
  v.letzterBesuch = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // Privates Fenster ohne Speicher: dann vergisst die Zange halt alles
  }
}

export function vergissVerlauf() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nichts zu vergessen
  }
}

// Was die Zange zum zuletzt benutzten Tool sagt
const SPRUECHE = {
  noten: 'Noten gecheckt. Und, wie schlimm?',
  qr: 'QR-Code gemacht. Hoffentlich kein Rickroll.',
  umrechner: 'Wie viele Zoll waren das nochmal?',
  waehrung: 'Urlaub geplant oder nur geträumt?',
  'bild-kompressor': 'Bild wieder zu groß für die Mail?',
  'bild-konverter': 'Schon wieder ein .webp, das keiner öffnen kann?',
  pomodoro: '25 Minuten gelernt oder nur den Tab offen gehabt?',
  'text-transformer': 'Wieder Fancy-Schrift für die Bio?',
  cps: 'Lebt deine Maus noch?',
  wuerfel: 'Hat der Würfel für dich entschieden?',
  wordle: 'Schon wieder Wordle? Das Wort bleibt heute dasselbe.',
  vektorrennen: 'Wieder aus der Kurve geflogen?',
  heftrand: 'Der Tintenkiller hat dich gekriegt, oder?',
  passer: 'Druck wieder schief geworden?',
  nagelzieher: 'Wie viele Nägel hast du krumm gezogen?',
  passwort: 'Neues Passwort? Nicht auf den Zettel am Monitor schreiben.',
  farben: 'Welche Farbe wars diesmal?',
  speed: 'Internet wieder lahm?',
};

const EINE_WOCHE = 7 * 24 * 60 * 60 * 1000;

export function zangenSpruch(v, jetzt = Date.now()) {
  const letzte = v.zuletzt[0];
  if (!letzte) return null;
  if (v.letzterBesuch && jetzt - v.letzterBesuch > EINE_WOCHE) return 'Lange nicht gesehen.';

  const n = v.zaehler[letzte] || 0;
  const tool = TOOLS_DATA.find((t) => t.id === letzte);
  if (n >= 10 && tool) return `Zum ${n}. Mal ${tool.title}. Alles okay bei dir?`;
  return SPRUECHE[letzte] || null;
}
