// src/tools/PomodoroTool.jsx
// Pomodoro & Fokus-Timer für MOOLS
// Mit Web Audio Gong, Zyklus-Zähler, anpassbaren Phasen und Aufgaben-Fokus

import React, { useState, useEffect, useRef } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { IconRefresh, IconArrowRight } from '../components/Icons';

// Synthetisiert einen warmen Meditations-Gong / Glocken-Klang via Web Audio API
function playFocusChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const freqs = [528, 792, 1056, 1584]; // Harmonische Wohlklang-Obertöne (Solfeggio 528Hz)
    const now = ctx.currentTime;

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const peakGain = 0.25 / (idx + 1);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8 + idx * 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 3.5);
    });

    setTimeout(() => {
      try { ctx.close(); } catch { /* bereits geschlossen */ }
    }, 4000);
  } catch (err) {
    console.warn('Audio chime failed:', err);
  }
}

const MODES = {
  focus: { id: 'focus', title: 'FOKUS', defaultMinutes: 25, badge: '🎯 KONZENTRATION' },
  shortBreak: { id: 'shortBreak', title: 'KURZE PAUSE', defaultMinutes: 5, badge: '☕ DURCHATMEN' },
  longBreak: { id: 'longBreak', title: 'LANGE PAUSE', defaultMinutes: 15, badge: '🛋️ ENTSPANNEN' },
};

const customDurations = {
  focus: MODES.focus.defaultMinutes,
  shortBreak: MODES.shortBreak.defaultMinutes,
  longBreak: MODES.longBreak.defaultMinutes,
};

export default function PomodoroTool() {
  usePageMeta('Pomodoro & Fokus-Timer');

  const [mode, setMode] = useState('focus');

  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [taskText, setTaskText] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const totalDuration = customDurations[mode] * 60;
  // Absoluter Endzeitpunkt: Hintergrund-Tabs drosseln setInterval, daher wird die
  // Restzeit aus der Uhrzeit berechnet statt pro Tick heruntergezählt
  const endTimeRef = useRef(null);

  // Tab-Titel aktualisieren
  useEffect(() => {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (isRunning) {
      document.title = `(${timeFormatted}) ${MODES[mode].title} — MOOLS`;
    } else {
      document.title = 'Pomodoro & Fokus-Timer — Moritzfreund Tools';
    }
  }, [timeLeft, isRunning, mode]);

  // Timer Tick
  useEffect(() => {
    if (!isRunning) return;
    endTimeRef.current = Date.now() + timeLeft * 1000;
    const id = setInterval(() => {
      setTimeLeft(Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000)));
    }, 250);
    return () => clearInterval(id);
  }, [isRunning]); // eslint-disable-line react-hooks/exhaustive-deps -- timeLeft nur beim Start lesen

  // Nächste Phase einleiten (Fokus -> Pause, Pause -> Fokus)
  const advancePhase = () => {
    if (mode === 'focus') {
      const newCount = completedSessions + 1;
      setCompletedSessions(newCount);
      const next = newCount % 4 === 0 ? 'longBreak' : 'shortBreak';
      setMode(next);
      setTimeLeft(customDurations[next] * 60);
    } else {
      setMode('focus');
      setTimeLeft(customDurations.focus * 60);
    }
  };

  // Phasenende
  useEffect(() => {
    if (!isRunning || timeLeft > 0) return;
    setIsRunning(false);
    if (soundEnabled) playFocusChime();
    advancePhase();
  }, [isRunning, timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const switchMode = (newMode) => {
    setIsRunning(false);
    setMode(newMode);
    setTimeLeft(customDurations[newMode] * 60);
  };

  const toggleTimer = () => {
    setIsRunning((prev) => !prev);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(customDurations[mode] * 60);
  };

  const addMinutes = (mins) => {
    if (isRunning) {
      endTimeRef.current = Math.max(Date.now(), endTimeRef.current + mins * 60 * 1000);
    }
    setTimeLeft((prev) => Math.max(0, prev + mins * 60));
  };

  const skipPhase = () => {
    setIsRunning(false);
    advancePhase();
  };

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const progressPercent = Math.round(Math.min(100, Math.max(0, ((totalDuration - timeLeft) / totalDuration) * 100)));

  return (
    <div className="tool-container">
      <div className="tool-header">
        <h1 className="tool-title">POMODORO & FOKUS-TIMER</h1>
        <p className="tool-subtitle">
          Strukturierte 25/5-Minuten-Sessions mit warmem Klanggong, Zyklus-Zähler und sauberem Neo-Brutalismus-Interface.
        </p>
      </div>

      <div className="card pomodoro-card">
        {/* Modus-Wähler (Fokus, Pause, Lange Pause) */}
        <div className="pomodoro-modes">
          <button
            type="button"
            className={`btn ${mode === 'focus' ? 'btn-primary' : 'btn-secondary'} pomodoro-mode-btn`}
            onClick={() => switchMode('focus')}
          >
            🎯 FOKUS ({customDurations.focus}m)
          </button>
          <button
            type="button"
            className={`btn ${mode === 'shortBreak' ? 'btn-primary' : 'btn-secondary'} pomodoro-mode-btn`}
            onClick={() => switchMode('shortBreak')}
          >
            ☕ PAUSE ({customDurations.shortBreak}m)
          </button>
          <button
            type="button"
            className={`btn ${mode === 'longBreak' ? 'btn-primary' : 'btn-secondary'} pomodoro-mode-btn`}
            onClick={() => switchMode('longBreak')}
          >
            🛋️ LANGE PAUSE ({customDurations.longBreak}m)
          </button>
        </div>

        {/* Aufgabe eingeben */}
        <div className="pomodoro-task-row">
          <input
            type="text"
            className="input-field pomodoro-task-input"
            placeholder="Woran möchtest du dich gerade konzentrieren? (z.B. Kapitel 4 lesen, Code debuggen...)"
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
            aria-label="Aktueller Fokus"
          />
        </div>

        {/* Riesige Timer-Anzeige */}
        <div className="pomodoro-display-box">
          <div className="pomodoro-phase-badge">{MODES[mode].badge}</div>
          <div className="pomodoro-digits" aria-live="polite">
            <span className="pomodoro-time-chunk">{String(mins).padStart(2, '0')}</span>
            <span className="pomodoro-colon">:</span>
            <span className="pomodoro-time-chunk">{String(secs).padStart(2, '0')}</span>
          </div>

          {/* Retro Fortschrittsbalken */}
          <div className="pomodoro-progress-bar-wrap" role="progressbar" aria-valuenow={progressPercent} aria-valuemin="0" aria-valuemax="100">
            <div
              className="pomodoro-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Zyklus-Punkte (z. B. 4 Sessions) */}
          <div className="pomodoro-cycle-row" title={`Abgeschlossene Sessions: ${completedSessions}`}>
            <span className="pomodoro-cycle-label">ZYKLUS (BIS ZUR LANGEN PAUSE):</span>
            <div className="pomodoro-dots">
              {[0, 1, 2, 3].map((idx) => {
                const filled = completedSessions % 4 > idx || (completedSessions > 0 && completedSessions % 4 === 0 && mode === 'longBreak');
                return (
                  <span
                    key={idx}
                    className={`pomodoro-dot ${filled ? 'pomodoro-dot--filled' : ''}`}
                    aria-hidden="true"
                  >
                    {filled ? '🍅' : '⚪'}
                  </span>
                );
              })}
            </div>
            <span className="pomodoro-total-count">Gesamt: {completedSessions}</span>
          </div>
        </div>

        {/* Haupt-Steuerung */}
        <div className="pomodoro-controls">
          <button
            type="button"
            className={`btn btn-lg ${isRunning ? 'btn-danger' : 'btn-primary'} pomodoro-start-btn`}
            onClick={toggleTimer}
          >
            {isRunning ? '⏸️ PAUSIEREN' : mode === 'focus' ? '▶️ FOKUS STARTEN' : '▶️ PAUSE STARTEN'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={resetTimer}
            title="Auf Anfang setzen"
          >
            <IconRefresh width={18} height={18} />
            <span>RESET</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={skipPhase}
            title="Diese Phase überspringen"
          >
            <IconArrowRight width={18} height={18} />
            <span>ÜBERSPRINGEN</span>
          </button>
        </div>

        {/* Schnell-Zusatzminuten & Gong-Option */}
        <div className="pomodoro-extra-bar">
          <div className="pomodoro-quick-add">
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>SCHNELLWAHL:</span>
            <button type="button" className="btn btn-xs btn-outline" onClick={() => addMinutes(1)}>+1 Min</button>
            <button type="button" className="btn btn-xs btn-outline" onClick={() => addMinutes(5)}>+5 Min</button>
            <button type="button" className="btn btn-xs btn-outline" onClick={() => addMinutes(-1)}>-1 Min</button>
          </div>

          <label className="pomodoro-sound-toggle">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
            />
            <span>🔔 Sound-Gong bei Phasenende</span>
          </label>
        </div>
      </div>
    </div>
  );
}
