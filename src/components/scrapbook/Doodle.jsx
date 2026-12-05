// src/components/scrapbook/Doodle.jsx
// Hand-drawn SVG doodles: flower, star, arrow, underline.

import React from 'react';

const DOODLES = {
  flower: (
    <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="20" cy="20" r="5" fill="currentColor" opacity="0.85" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const x = 20 + Math.cos(rad) * 11;
        const y = 20 + Math.sin(rad) * 11;
        return <circle key={i} cx={x} cy={y} r="4" fill="currentColor" opacity="0.6" />;
      })}
    </svg>
  ),
  star: (
    <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M20 4 L22.9 14.4 L33.5 14.4 L24.8 20.9 L27.7 31.4 L20 24.9 L12.3 31.4 L15.2 20.9 L6.5 14.4 L17.1 14.4 Z"
        fill="currentColor"
        opacity="0.8"
        strokeLinejoin="round"
      />
    </svg>
  ),
  arrow: (
    <svg viewBox="0 0 48 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M2 12 Q16 6 36 12"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M30 7 L38 12 L30 17"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  ),
  underline: (
    <svg viewBox="0 0 80 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M2 6 Q20 2 40 6 Q60 10 78 6"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
    </svg>
  ),
};

/**
 * @param {'flower'|'star'|'arrow'|'underline'} name
 * @param {number} size  – pixel size (width)
 * @param {string} color – CSS color value, defaults to currentColor via className
 */
export default function Doodle({
  name = 'star',
  size = 32,
  className = '',
  style = {},
  ...rest
}) {
  const svg = DOODLES[name] ?? DOODLES.star;
  return (
    <span
      className={`doodle doodle--${name} ${className}`.trim()}
      style={{ display: 'inline-block', width: size, height: 'auto', flexShrink: 0, ...style }}
      aria-hidden="true"
      {...rest}
    >
      {svg}
    </span>
  );
}
