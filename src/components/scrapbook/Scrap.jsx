// src/components/scrapbook/Scrap.jsx
// A scrapbook card that wraps content with a deterministic rotation and paper texture.
// variant: 'kraft' | 'polaroid' | 'notepad' | 'ticket'
// rotation: number (degrees). Derive with deriveRotation() from scrapUtils.js.

import React from 'react';

const VARIANT_CLASSES = {
  kraft: 'scrap scrap--kraft',
  polaroid: 'scrap scrap--polaroid',
  notepad: 'scrap scrap--notepad',
  ticket: 'scrap scrap--ticket',
};

export default function Scrap({
  variant = 'kraft',
  rotation = 0,
  className = '',
  style = {},
  children,
  ...rest
}) {
  const cls = `${VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.kraft} ${className}`.trim();
  const transform = rotation !== 0 ? `rotate(${rotation.toFixed(2)}deg)` : undefined;
  return (
    <div
      className={cls}
      style={transform ? { transform, ...style } : style}
      {...rest}
    >
      {children}
    </div>
  );
}
