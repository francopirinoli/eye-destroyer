export interface Vec2 {
  x: number;
  y: number;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function normalize(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 1, y: 0 };
  return { x: x / len, y: y / len };
}

export function angleBetween(ax: number, ay: number, bx: number, by: number): number {
  return Math.atan2(by - ay, bx - ax);
}

export function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = wrapAngle(b - a);
  return a + diff * t;
}

export function angleDiff(a: number, b: number): number {
  return Math.abs(wrapAngle(b - a));
}

export function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { distSq: number; t: number; closestX: number; closestY: number } {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  let t = 0;
  if (lenSq > 1e-6) {
    t = clamp((wx * vx + wy * vy) / lenSq, 0, 1);
  }
  const closestX = ax + vx * t;
  const closestY = ay + vy * t;
  const dx = px - closestX;
  const dy = py - closestY;
  return { distSq: dx * dx + dy * dy, t, closestX, closestY };
}

export function circleRectOverlap(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const nearestX = clamp(cx, rx, rx + rw);
  const nearestY = clamp(cy, ry, ry + rh);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < cr * cr;
}

export function resolveCircleRect(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): { x: number; y: number; collided: boolean; nx: number; ny: number } {
  const nearestX = clamp(cx, rx, rx + rw);
  const nearestY = clamp(cy, ry, ry + rh);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const dSq = dx * dx + dy * dy;
  if (dSq >= cr * cr) {
    return { x: cx, y: cy, collided: false, nx: 0, ny: 0 };
  }
  if (dSq > 1e-6) {
    const d = Math.sqrt(dSq);
    const push = cr - d;
    const nx = dx / d;
    const ny = dy / d;
    return { x: cx + nx * push, y: cy + ny * push, collided: true, nx, ny };
  }
  // Center is inside rect — push along shallowest axis
  const leftPen = cx - rx;
  const rightPen = rx + rw - cx;
  const topPen = cy - ry;
  const botPen = ry + rh - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, botPen);
  if (minPen === leftPen) return { x: rx - cr, y: cy, collided: true, nx: -1, ny: 0 };
  if (minPen === rightPen) return { x: rx + rw + cr, y: cy, collided: true, nx: 1, ny: 0 };
  if (minPen === topPen) return { x: cx, y: ry - cr, collided: true, nx: 0, ny: -1 };
  return { x: cx, y: ry + rh + cr, collided: true, nx: 0, ny: 1 };
}
