// src/tools/TextTransformerTool.jsx
// Fancy Text Transformer & Unicode Font Generator für MOOLS
// Unterstützt Bold, Fraktur, Script, Double-Struck, Small Caps, Case-Conversions und 1-Klick-Kopieren

import React, { useState, useMemo } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { IconCopy, IconCheck, IconClear } from '../components/Icons';

// Unicode Map Helper
function mapChars(text, charMap) {
  return Array.from(text)
    .map((c) => charMap[c] || c)
    .join('');
}

// Erzeugt Alphabet-Mappings von normalem A-Z / a-z / 0-9 zu Unicode-Offsets
function createAlphaMap(upperStart, lowerStart, digitStart) {
  const map = {};
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';

  if (upperStart) {
    for (let i = 0; i < upper.length; i++) {
      map[upper[i]] = String.fromCodePoint(upperStart + i);
    }
  }
  if (lowerStart) {
    for (let i = 0; i < lower.length; i++) {
      map[lower[i]] = String.fromCodePoint(lowerStart + i);
    }
  }
  if (digitStart) {
    for (let i = 0; i < digits.length; i++) {
      map[digits[i]] = String.fromCodePoint(digitStart + i);
    }
  }
  return map;
}

// Maps
const BOLD_SANS = createAlphaMap(0x1d5d4, 0x1d5ee, 0x1d7ec);
const BOLD_SERIF = createAlphaMap(0x1d400, 0x1d41a, 0x1d7ce);
const ITALIC_SANS = createAlphaMap(0x1d608, 0x1d622);
const BOLD_ITALIC_SANS = createAlphaMap(0x1d63c, 0x1d656);
const MONOSPACE = createAlphaMap(0x1d670, 0x1d68a, 0x1d7f6);
const DOUBLE_STRUCK = {
  ...createAlphaMap(0x1d538, 0x1d552, 0x1d7d8),
  C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ',
};
const FRAKTUR = {
  ...createAlphaMap(0x1d504, 0x1d51e),
  C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ',
};
const BOLD_FRAKTUR = createAlphaMap(0x1d56c, 0x1d586);
const SCRIPT = {
  ...createAlphaMap(0x1d49c, 0x1d4b6),
  B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ',
  e: 'ℯ', g: 'ℊ', o: 'ℴ',
};
const BOLD_SCRIPT = createAlphaMap(0x1d4d0, 0x1d4ea);

// Circled
// ① beginnt bei 1 (U+2460), die Null liegt separat bei U+24EA
const CIRCLED = {
  ...createAlphaMap(0x24b6, 0x24d0, 0x2460 - 1),
  0: '⓪',
};

// Squared
const SQUARED = createAlphaMap(0x1f130, 0x1f130);

// Fullwidth: ASCII ! bis ~ liegen um 0xFEE0 verschoben, Leerzeichen wird zu U+3000
function toFullwidth(text) {
  return Array.from(text)
    .map((c) => {
      const code = c.codePointAt(0);
      if (code === 0x20) return '\u3000';
      if (code >= 0x21 && code <= 0x7e) return String.fromCodePoint(code + 0xfee0);
      return c;
    })
    .join('');
}

// Wörter inkl. Umlauten für Case-Konvertierungen
function splitWords(text) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

// Small Caps Map
const SMALL_CAPS_MAP = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
  j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
  s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
  A: 'ᴀ', B: 'ʙ', C: 'ᴄ', D: 'ᴅ', E: 'ᴇ', F: 'ꜰ', G: 'ɢ', H: 'ʜ', I: 'ɪ',
  J: 'ᴊ', K: 'ᴋ', L: 'ʟ', M: 'ᴍ', N: 'ɴ', O: 'ᴏ', P: 'ᴘ', Q: 'ǫ', R: 'ʀ',
  S: 'ꜱ', T: 'ᴛ', U: 'ᴜ', V: 'ᴠ', W: 'ᴡ', X: 'x', Y: 'ʏ', Z: 'ᴢ',
};

// Upside down map
const UPSIDE_DOWN_MAP = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ',
  j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ',
  s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: '𐐒', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I',
  J: 'ſ', K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ò', R: 'ᴚ',
  S: 'S', T: '┴', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ',
  '8': '8', '9': '6', '0': '0', '.': '˙', ',': "'", '!': '¡', '?': '¿',
};

// Combining diacritics
function combineChars(text, combiningChar) {
  return Array.from(text).map((c) => c + combiningChar).join('');
}

export default function TextTransformerTool() {
  usePageMeta('Fancy Text Transformer & Unicode Fonts — MOOLS');

  const [inputText, setInputText] = useState('Tools ohne Bullshit');
  const [copiedId, setCopiedId] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // all, fonts, cases, effects

  // Kopier-Handler
  const handleCopy = (text, id) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 1800);
      })
      .catch((err) => console.error('Kopieren fehlgeschlagen', err));
  };

  // Transformationen berechnen
  const transformations = useMemo(() => {
    const raw = inputText || '';
    if (!raw) return [];

    return [
      // FANCY FONTS
      {
        id: 'bold-sans',
        name: 'Bold (Sans-Serif)',
        category: 'fonts',
        badge: 'BELIEBT',
        result: mapChars(raw, BOLD_SANS),
      },
      {
        id: 'bold-serif',
        name: 'Bold (Serif)',
        category: 'fonts',
        result: mapChars(raw, BOLD_SERIF),
      },
      {
        id: 'italic-sans',
        name: 'Italic Kursiv',
        category: 'fonts',
        result: mapChars(raw, ITALIC_SANS),
      },
      {
        id: 'bold-italic',
        name: 'Bold & Italic (Fett-Kursiv)',
        category: 'fonts',
        badge: 'HIGHLIGHT',
        result: mapChars(raw, BOLD_ITALIC_SANS),
      },
      {
        id: 'monospace',
        name: 'Monospace (Schreibmaschine)',
        category: 'fonts',
        result: mapChars(raw, MONOSPACE),
      },
      {
        id: 'fraktur-gothic',
        name: 'Fraktur / Gothic',
        category: 'fonts',
        result: mapChars(raw, FRAKTUR),
      },
      {
        id: 'bold-fraktur',
        name: 'Bold Fraktur',
        category: 'fonts',
        result: mapChars(raw, BOLD_FRAKTUR),
      },
      {
        id: 'script-handwriting',
        name: 'Script (Schreibschrift)',
        category: 'fonts',
        result: mapChars(raw, SCRIPT),
      },
      {
        id: 'bold-script',
        name: 'Bold Script',
        category: 'fonts',
        result: mapChars(raw, BOLD_SCRIPT),
      },
      {
        id: 'double-struck',
        name: 'Double-Struck (Blackboard)',
        category: 'fonts',
        result: mapChars(raw, DOUBLE_STRUCK),
      },
      {
        id: 'small-caps',
        name: 'Small Capitals (Kapitälchen)',
        category: 'fonts',
        badge: 'AESTHETIC',
        result: mapChars(raw, SMALL_CAPS_MAP),
      },
      {
        id: 'circled',
        name: 'Circled (Eingekreist)',
        category: 'effects',
        result: mapChars(raw, CIRCLED),
      },
      {
        id: 'squared',
        name: 'Squared (Im Quadrat)',
        category: 'effects',
        result: mapChars(raw, SQUARED),
      },
      {
        id: 'upside-down',
        name: 'Upside Down (Kopfstehend)',
        category: 'effects',
        result: Array.from(raw).reverse().map((c) => UPSIDE_DOWN_MAP[c] || c).join(''),
      },
      {
        id: 'strikethrough',
        name: 'Durchgestrichen (S̶t̶r̶i̶k̶e̶)',
        category: 'effects',
        result: combineChars(raw, '\u0336'),
      },
      {
        id: 'underline',
        name: 'Unterstrichen (U̲n̲d̲e̲r̲l̲i̲n̲e̲)',
        category: 'effects',
        result: combineChars(raw, '\u0332'),
      },
      {
        id: 'sparkles',
        name: 'Sparkles / Glitzer',
        category: 'effects',
        result: `✧･ﾟ:* ${raw} *:･ﾟ✧`,
      },
      {
        id: 'fullwidth',
        name: 'Vaporwave / Fullwidth',
        category: 'effects',
        result: toFullwidth(raw),
      },
      // CASE CONVERSIONS
      {
        id: 'uppercase',
        name: 'GROSSBUCHSTABEN (UPPERCASE)',
        category: 'cases',
        result: raw.toUpperCase(),
      },
      {
        id: 'lowercase',
        name: 'kleinbuchstaben (lowercase)',
        category: 'cases',
        result: raw.toLowerCase(),
      },
      {
        id: 'titlecase',
        name: 'Title Case (Erster Buchstabe Groß)',
        category: 'cases',
        result: raw.toLowerCase().replace(/(^|\s)(\S)/g, (m, space, chr) => space + chr.toUpperCase()),
      },
      {
        id: 'sponge-mock',
        name: 'sPoNgEbOb MoCkInG',
        category: 'cases',
        result: Array.from(raw).map((c, i) => (i % 2 === 0 ? c.toLowerCase() : c.toUpperCase())).join(''),
      },
      {
        id: 'camelcase',
        name: 'camelCase',
        category: 'cases',
        result: splitWords(raw)
          .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
          .join(''),
      },
      {
        id: 'kebab-case',
        name: 'kebab-case',
        category: 'cases',
        result: splitWords(raw).join('-'),
      },
      {
        id: 'snake_case',
        name: 'snake_case',
        category: 'cases',
        result: splitWords(raw).join('_'),
      },
    ];
  }, [inputText]);

  const filteredTransformations = useMemo(() => {
    if (activeTab === 'all') return transformations;
    return transformations.filter((t) => t.category === activeTab);
  }, [transformations, activeTab]);

  // Statistiken
  const charCount = Array.from(inputText).length;
  const wordCount = inputText.trim() ? inputText.trim().split(/\s+/).length : 0;

  return (
    <div className="tool-container">
      <div className="tool-header">
        <h1 className="tool-title">TEXT-TRANSFORMER & FANCY STYLES</h1>
        <p className="tool-subtitle">
          Wandle deinen Text in fette 𝗕𝗼𝗹𝗱-Fonts, Fraktur, Schreibschrift, Kapitälchen und Case-Styles um — mit sofortigem 1-Klick-Kopieren für Social Media, Bio oder Chat.
        </p>
      </div>

      <div className="card text-transformer-card">
        {/* Eingabe-Bereich */}
        <div className="transformer-input-block">
          <div className="transformer-input-header">
            <label htmlFor="fancy-text-input" className="form-label" style={{ fontWeight: 800 }}>
              DEIN TEXT:
            </label>
            <div className="transformer-stats">
              <span>{charCount} Zeichen</span>
              <span>•</span>
              <span>{wordCount} Wörter</span>
            </div>
          </div>

          <div className="transformer-textarea-wrap">
            <textarea
              id="fancy-text-input"
              rows={3}
              className="input-field transformer-textarea"
              placeholder="Schreibe oder füge deinen Text hier ein..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
            {inputText && (
              <button
                type="button"
                className="transformer-clear-btn"
                onClick={() => setInputText('')}
                title="Eingabe leeren"
              >
                <IconClear width={16} height={16} />
              </button>
            )}
          </div>

          {/* Schnelle Beispiel-Vorschläge */}
          <div className="transformer-presets">
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>BEISPIELE:</span>
            <button type="button" className="btn btn-xs btn-outline" onClick={() => setInputText('Tools ohne Bullshit')}>
              Tools ohne Bullshit
            </button>
            <button type="button" className="btn btn-xs btn-outline" onClick={() => setInputText('Follow for more tips & tricks')}>
              Instagram Bio
            </button>
            <button type="button" className="btn btn-xs btn-outline" onClick={() => setInputText('Wichtig: Treffpunkt um 18:00 Uhr')}>
              Ankündigung
            </button>
          </div>
        </div>

        {/* Tab-Filter */}
        <div className="transformer-tabs">
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('all')}
          >
            ALLE ({transformations.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'fonts' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('fonts')}
          >
            FANCY FONTS
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'effects' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('effects')}
          >
            EFFEKTE & DEKO
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'cases' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('cases')}
          >
            CASES (UPPER/LOWER/CAMEL)
          </button>
        </div>

        {/* Ergebnis-Raster */}
        <div className="transformer-grid">
          {filteredTransformations.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className={`transformer-card ${isCopied ? 'transformer-card--copied' : ''}`}
                onClick={() => handleCopy(item.result, item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCopy(item.result, item.id);
                  }
                }}
                title="Klicken zum Kopieren"
              >
                <div className="transformer-card-top">
                  <span className="transformer-card-title">{item.name}</span>
                  {item.badge && <span className="transformer-badge">{item.badge}</span>}
                </div>

                <div className="transformer-preview" dir="auto">
                  {item.result || <span style={{ opacity: 0.4 }}>Keine Vorschau</span>}
                </div>

                <div className="transformer-card-bottom">
                  <button
                    type="button"
                    className={`btn btn-sm ${isCopied ? 'btn-success' : 'btn-secondary'} transformer-copy-btn`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(item.result, item.id);
                    }}
                  >
                    {isCopied ? (
                      <>
                        <IconCheck width={15} height={15} />
                        <span>KOPIERT!</span>
                      </>
                    ) : (
                      <>
                        <IconCopy width={15} height={15} />
                        <span>KOPIEREN</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
