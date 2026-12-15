export interface Point {
  x: number;
  y: number;
}

export interface PolarPosition extends Point {
  angleDeg: number;
}

/**
 * Clamp radial donut center so the entire outer ring stays inside viewport bounds.
 */
export function clampDonutCenter(
  anchorX: number,
  anchorY: number,
  outerRadius: number,
  viewportW: number,
  viewportH: number,
  margin = 12,
): Point {
  const safeW = Math.max(viewportW, outerRadius * 2 + margin * 2);
  const safeH = Math.max(viewportH, outerRadius * 2 + margin * 2);
  const minX = outerRadius + margin;
  const maxX = safeW - outerRadius - margin;
  const minY = outerRadius + margin;
  const maxY = safeH - outerRadius - margin;

  return {
    x: Math.round(Math.min(maxX, Math.max(minX, anchorX))),
    y: Math.round(Math.min(maxY, Math.max(minY, anchorY))),
  };
}

/**
 * Map a pointer offset (dx, dy) relative to donut center into slice index 0..count-1.
 * Sector 0 is centered at 12 o'clock (-90deg), advancing clockwise.
 * Returns null if inside center deadzone or outside outerLimit.
 */
export function getSliceIndexFromPoint(
  dx: number,
  dy: number,
  count: number,
  innerDeadzone = 26,
  outerLimit = 148,
): number | null {
  if (count <= 0) return null;
  const distance = Math.hypot(dx, dy);
  if (distance < innerDeadzone || distance > outerLimit) {
    return null;
  }

  // Clockwise angle from 12 o'clock (-Y axis)
  let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  if (deg < 0) deg += 360;

  const sectorSize = 360 / count;
  const shifted = (deg + sectorSize / 2) % 360;
  const idx = Math.floor(shifted / sectorSize);
  return Math.min(count - 1, Math.max(0, idx));
}

/**
 * Compute Cartesian offset (x, y) on the ring for slice item placement.
 */
export function getSliceItemPosition(
  index: number,
  count: number,
  itemRadius: number,
): PolarPosition {
  if (count <= 0) {
    return { x: 0, y: 0, angleDeg: -90 };
  }
  const sectorSize = 360 / count;
  const angleDeg = -90 + index * sectorSize;
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.round(Math.cos(rad) * itemRadius * 100) / 100,
    y: Math.round(Math.sin(rad) * itemRadius * 100) / 100,
    angleDeg,
  };
}

const polarToCartesian = (
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): Point => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.round((cx + Math.cos(rad) * radius) * 100) / 100,
    y: Math.round((cy + Math.sin(rad) * radius) * 100) / 100,
  };
};

/**
 * Build an SVG path string describing an annular sector (donut wedge).
 * Uses screen angles where 0deg is 3 o'clock and -90deg is 12 o'clock.
 */
export function describeDonutSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const sweep = endDeg - startDeg;
  if (sweep >= 359.9) {
    // Near full ring fallback using two half-arcs
    const mid = startDeg + 180;
    return [
      describeDonutSectorPath(cx, cy, innerR, outerR, startDeg, mid),
      describeDonutSectorPath(cx, cy, innerR, outerR, mid, endDeg),
    ].join(" ");
  }

  const outerStart = polarToCartesian(cx, cy, outerR, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerR, endDeg);
  const innerEnd = polarToCartesian(cx, cy, innerR, endDeg);
  const innerStart = polarToCartesian(cx, cy, innerR, startDeg);
  const largeArcFlag = sweep > 180 ? 1 : 0;

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}
