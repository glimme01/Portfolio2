// src/components/scrapbook/WashiTape.jsx
// Decorative washi tape strip, rendered as a pure CSS element (no images).

import React from 'react';

/**
 * @param {'horizontal'|'vertical'} orientation
 * @param {'pink'|'mint'|'yellow'|'blue'|'peach'} color
 * @param {string} className
 */
export default function WashiTape({
  orientation = 'horizontal',
  color = 'yellow',
  className = '',
  style = {},
  ...rest
}) {
  return (
    <div
      className={`washi-tape washi-tape--${orientation} washi-tape--${color} ${className}`.trim()}
      aria-hidden="true"
      style={style}
      {...rest}
    />
  );
}
