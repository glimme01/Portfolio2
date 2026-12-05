// src/components/scrapbook/Sticker.jsx
// A small decorative sticker that can hold an emoji or a Doodle.

import React from 'react';

/**
 * @param {string}  label   – accessibility label
 * @param {React.ReactNode} children – emoji or Doodle
 * @param {'sm'|'md'|'lg'}  size
 */
export default function Sticker({
  label = '',
  size = 'md',
  className = '',
  style = {},
  children,
  ...rest
}) {
  return (
    <span
      className={`sticker sticker--${size} ${className}`.trim()}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
      role={label ? 'img' : undefined}
      style={style}
      {...rest}
    >
      {children}
    </span>
  );
}
