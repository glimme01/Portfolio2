// src/components/ComicLink.jsx
// Link mit Seitenwechsel wie im Comic: die neue Seite wischt diagonal über die alte.
// BrowserRouter kann keine View Transitions, also starten wir sie hier selbst.

import React from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';

export default function ComicLink({ to, onClick, ...rest }) {
  const navigate = useNavigate();

  function handleClick(e) {
    onClick?.(e);
    // Neuer Tab, Mittelklick usw. bleiben normales Link-Verhalten
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!document.startViewTransition) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    e.preventDefault();
    const transition = document.startViewTransition(() => {
      flushSync(() => navigate(to));
    });
    // Schnell zweimal getippt: der erste Wisch wird übersprungen, das ist kein Fehler
    transition.ready.catch(() => {});
    transition.finished.catch(() => {});
  }

  return <Link to={to} onClick={handleClick} {...rest} />;
}
