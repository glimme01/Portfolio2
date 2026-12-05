// src/components/scrapbook/scrapUtils.js
// Utility: derive a deterministic rotation from a seed (array index, string hash, etc.)
// Using this avoids Math.random() in render which causes hydration flicker.

/**
 * Returns a rotation in degrees in the range [-maxDeg, maxDeg] derived
 * deterministically from an integer seed.
 */
export function deriveRotation(seed, maxDeg = 3) {
  // Knuth's multiplicative hash — maps seed to a stable float in [0, 1)
  const normalised = ((seed * 2654435761) >>> 0) / 0xffffffff;
  return (normalised - 0.5) * 2 * maxDeg;
}
