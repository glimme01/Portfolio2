// src/components/InkTrail.jsx
// Der Füller hinterlässt eine dünne Tintenspur, die nach kurzer Zeit trocknet.
// Nur mit Maus, nicht bei reduzierter Bewegung.

import { useEffect, useRef } from 'react';

const LIFETIME = 520; // ms bis die Spur weg ist
const INK = '31, 63, 158';

export default function InkTrail() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    if (!finePointer || reduced || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    let points = [];
    let frame = 0;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw() {
      const now = performance.now();
      points = points.filter((p) => now - p.t < LIFETIME);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (b.t - a.t > 80) continue; // Stift abgesetzt
        const age = (now - b.t) / LIFETIME;
        // Schnelle Striche werden dünner, wie beim echten Füller
        const speed = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(b.t - a.t, 1);
        ctx.strokeStyle = `rgba(${INK}, ${0.55 * (1 - age)})`;
        ctx.lineWidth = Math.max(0.8, 2.6 - speed * 0.9) * (1 - age * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      frame = points.length ? requestAnimationFrame(draw) : 0;
    }

    function onMove(e) {
      if (e.pointerType !== 'mouse') return;
      points.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (points.length > 80) points.shift();
      if (!frame) frame = requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} className="ink-trail" aria-hidden="true" />;
}
