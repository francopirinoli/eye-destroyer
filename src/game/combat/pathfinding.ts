import { angleBetween, circleRectOverlap, clamp } from '../../engine/math';
import {
  Enemy,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  TILE_SIZE,
  TileKind,
} from '../types';

const GRID_CELLS = ROOM_COLS * ROOM_ROWS;

export function isGroundedTileBlocked(tile: TileKind): boolean {
  return (
    tile === 'rock' ||
    tile === 'cracked_rock' ||
    tile === 'pit' ||
    tile === 'urn' ||
    tile === 'pillar' ||
    tile === 'barrel' ||
    tile === 'turret' ||
    tile === 'sarcophagus' ||
    tile === 'brazier' ||
    tile === 'prism_pillar' ||
    tile === 'spore_bulb' ||
    tile === 'astral_beacon' ||
    tile === 'vigilance_pillar'
  );
}

export function isProjectileTileBlocked(tile: TileKind): boolean {
  return (
    tile === 'rock' ||
    tile === 'cracked_rock' ||
    tile === 'urn' ||
    tile === 'pillar' ||
    tile === 'barrel' ||
    tile === 'turret' ||
    tile === 'sarcophagus' ||
    tile === 'brazier' ||
    tile === 'prism_pillar' ||
    tile === 'spore_bulb' ||
    tile === 'astral_beacon' ||
    tile === 'vigilance_pillar'
  );
}

export function getWaterCurrentVector(tile: TileKind): { dx: number; dy: number } | null {
  if (tile === 'water_e') return { dx: 1, dy: 0 };
  if (tile === 'water_w') return { dx: -1, dy: 0 };
  if (tile === 'water_n') return { dx: 0, dy: -1 };
  if (tile === 'water_s') return { dx: 0, dy: 1 };
  return null;
}

export function isNonBlockingFloorTile(tile: TileKind): boolean {
  return (
    tile === 'floor' ||
    tile === 'spikes' ||
    tile === 'toggle_spikes' ||
    tile === 'water_n' ||
    tile === 'water_s' ||
    tile === 'water_e' ||
    tile === 'water_w' ||
    tile === 'slime_vent' ||
    tile === 'conduit_plate' ||
    tile === 'lava_vent' ||
    tile === 'ice_floor' ||
    tile === 'mycelium' ||
    tile === 'warp_sigil' ||
    tile === 'bubble_vent'
  );
}

function tileMoveCost(tile: TileKind): number {
  if (tile === 'spikes' || tile === 'toggle_spikes') return 2.8;
  if (tile === 'lava_vent') return 2.1;
  if (tile === 'slime_vent') return 1.75;
  if (tile === 'conduit_plate') return 1.55;
  return 1.0;
}

function worldToTile(wx: number, wy: number): { col: number; row: number } {
  const col = clamp(Math.floor((wx - ROOM_OFFSET_X) / TILE_SIZE), 0, ROOM_COLS - 1);
  const row = clamp(Math.floor((wy - ROOM_OFFSET_Y) / TILE_SIZE), 0, ROOM_ROWS - 1);
  return { col, row };
}

function tileCenterWorld(col: number, row: number): { x: number; y: number } {
  return {
    x: ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2,
    y: ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2,
  };
}

/**
 * Checks whether a grounded enemy circle can travel directly from (x1, y1) to (x2, y2)
 * without clipping any rock, pit, pillar, urn, barrel, or turret.
 */
export function hasClearGroundedPath(
  room: RoomData,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const totalDist = Math.hypot(dx, dy);
  const probeR = clamp(radius - 1, 4, 12.5);
  const steps = Math.max(1, Math.ceil(totalDist / 6));

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    const c0 = clamp(Math.floor((px - ROOM_OFFSET_X) / TILE_SIZE), 0, ROOM_COLS - 1);
    const r0 = clamp(Math.floor((py - ROOM_OFFSET_Y) / TILE_SIZE), 0, ROOM_ROWS - 1);

    const rMin = Math.max(0, r0 - 1);
    const rMax = Math.min(ROOM_ROWS - 1, r0 + 1);
    const cMin = Math.max(0, c0 - 1);
    const cMax = Math.min(ROOM_COLS - 1, c0 + 1);

    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        if (!isGroundedTileBlocked(room.tiles[r][c])) continue;
        const rx = ROOM_OFFSET_X + c * TILE_SIZE + 2;
        const ry = ROOM_OFFSET_Y + r * TILE_SIZE + 2;
        if (circleRectOverlap(px, py, probeR, rx, ry, TILE_SIZE - 4, TILE_SIZE - 4)) {
          return false;
        }
      }
    }
  }
  return true;
}

/** Checks whether a straight projectile ray between two points is unobstructed by solid tiles (pits do not block shots). */
export function hasClearProjectileLOS(
  room: RoomData,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const totalDist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(totalDist / 8));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    const col = Math.floor((px - ROOM_OFFSET_X) / TILE_SIZE);
    const row = Math.floor((py - ROOM_OFFSET_Y) / TILE_SIZE);
    if (col < 0 || col >= ROOM_COLS || row < 0 || row >= ROOM_ROWS) return false;
    if (isProjectileTileBlocked(room.tiles[row][col])) return false;
  }
  return true;
}

interface FlowCacheEntry {
  targetCol: number;
  targetRow: number;
  mask0: number;
  mask1: number;
  mask2: number;
  distField: Float32Array;
}

const roomFlowCache = new WeakMap<RoomData, FlowCacheEntry>();

function computeBlockedMasks(room: RoomData): [number, number, number] {
  let m0 = 0;
  let m1 = 0;
  let m2 = 0;
  for (let r = 0; r < ROOM_ROWS; r++) {
    const rowTiles = room.tiles[r];
    for (let c = 0; c < ROOM_COLS; c++) {
      if (!isGroundedTileBlocked(rowTiles[c])) continue;
      const idx = r * ROOM_COLS + c;
      if (idx < 31) m0 |= 1 << idx;
      else if (idx < 62) m1 |= 1 << (idx - 31);
      else m2 |= 1 << (idx - 62);
    }
  }
  return [m0, m1, m2];
}

const ORTHO_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const DIAG_DIRS: readonly [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * Computes (or returns cached) 91-cell weighted Dijkstra distance field to (targetX, targetY).
 * Automatically invalidates whenever any obstacle breaks or target changes tile!
 */
function getDistanceField(room: RoomData, targetX: number, targetY: number): Float32Array {
  const { col: tc, row: tr } = worldToTile(targetX, targetY);
  const [m0, m1, m2] = computeBlockedMasks(room);

  const cached = roomFlowCache.get(room);
  if (
    cached &&
    cached.targetCol === tc &&
    cached.targetRow === tr &&
    cached.mask0 === m0 &&
    cached.mask1 === m1 &&
    cached.mask2 === m2
  ) {
    return cached.distField;
  }

  const distField = new Float32Array(GRID_CELLS);
  distField.fill(Infinity);
  const visited = new Uint8Array(GRID_CELLS);

  // If the target sits on a walkable tile, seed directly; otherwise (e.g., player levitating over a pit!),
  // seed the closest walkable perimeter tiles so grounded enemies advance cleanly to the edge!
  if (!isGroundedTileBlocked(room.tiles[tr][tc])) {
    distField[tr * ROOM_COLS + tc] = 0;
  } else {
    let bestD = Infinity;
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (isGroundedTileBlocked(room.tiles[r][c])) continue;
        const ctr = tileCenterWorld(c, r);
        const d = Math.hypot(ctr.x - targetX, ctr.y - targetY);
        if (d < bestD) bestD = d;
      }
    }
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (isGroundedTileBlocked(room.tiles[r][c])) continue;
        const ctr = tileCenterWorld(c, r);
        const d = Math.hypot(ctr.x - targetX, ctr.y - targetY);
        if (d <= bestD + TILE_SIZE * 0.6) {
          distField[r * ROOM_COLS + c] = (d - bestD) / TILE_SIZE;
        }
      }
    }
  }

  // Dijkstra across all 91 cells (linear min-scan is allocation-free and faster than heap for N=91)
  for (let iter = 0; iter < GRID_CELLS; iter++) {
    let bestIdx = -1;
    let bestVal = Infinity;
    for (let i = 0; i < GRID_CELLS; i++) {
      if (!visited[i] && distField[i] < bestVal) {
        bestVal = distField[i];
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    visited[bestIdx] = 1;

    const r = Math.floor(bestIdx / ROOM_COLS);
    const c = bestIdx - r * ROOM_COLS;

    // 4 orthogonal neighbors
    for (const [dc, dr] of ORTHO_DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= ROOM_COLS || nr < 0 || nr >= ROOM_ROWS) continue;
      const nTile = room.tiles[nr][nc];
      if (isGroundedTileBlocked(nTile)) continue;
      const nIdx = nr * ROOM_COLS + nc;
      if (visited[nIdx]) continue;
      const nd = bestVal + tileMoveCost(nTile);
      if (nd < distField[nIdx]) distField[nIdx] = nd;
    }

    // 4 diagonal neighbors ONLY when both flanking orthogonal cells are clear (prevents corner-clipping!)
    for (const [dc, dr] of DIAG_DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= ROOM_COLS || nr < 0 || nr >= ROOM_ROWS) continue;
      const nTile = room.tiles[nr][nc];
      if (isGroundedTileBlocked(nTile)) continue;
      if (isGroundedTileBlocked(room.tiles[r][nc]) || isGroundedTileBlocked(room.tiles[nr][c])) continue;
      const nIdx = nr * ROOM_COLS + nc;
      if (visited[nIdx]) continue;
      const nd = bestVal + 1.4142 * tileMoveCost(nTile);
      if (nd < distField[nIdx]) distField[nIdx] = nd;
    }
  }

  roomFlowCache.set(room, {
    targetCol: tc,
    targetRow: tr,
    mask0: m0,
    mask1: m1,
    mask2: m2,
    distField,
  });
  return distField;
}

function findBestDownhillNeighbor(
  room: RoomData,
  distField: Float32Array,
  c: number,
  r: number,
): { col: number; row: number } | null {
  let bestCol = c;
  let bestRow = r;
  let bestVal = distField[r * ROOM_COLS + c];

  for (const [dc, dr] of ORTHO_DIRS) {
    const nc = c + dc;
    const nr = r + dr;
    if (nc < 0 || nc >= ROOM_COLS || nr < 0 || nr >= ROOM_ROWS) continue;
    if (isGroundedTileBlocked(room.tiles[nr][nc])) continue;
    const v = distField[nr * ROOM_COLS + nc];
    if (v < bestVal - 0.001) {
      bestVal = v;
      bestCol = nc;
      bestRow = nr;
    }
  }

  for (const [dc, dr] of DIAG_DIRS) {
    const nc = c + dc;
    const nr = r + dr;
    if (nc < 0 || nc >= ROOM_COLS || nr < 0 || nr >= ROOM_ROWS) continue;
    if (isGroundedTileBlocked(room.tiles[nr][nc])) continue;
    if (isGroundedTileBlocked(room.tiles[r][nc]) || isGroundedTileBlocked(room.tiles[nr][c])) continue;
    const v = distField[nr * ROOM_COLS + nc];
    if (v < bestVal - 0.001) {
      bestVal = v;
      bestCol = nc;
      bestRow = nr;
    }
  }

  if (bestCol === c && bestRow === r) return null;
  return { col: bestCol, row: bestRow };
}

/**
 * Computes a smooth obstacle-avoiding chase angle for grounded enemies toward (targetX, targetY).
 * Flying enemies bypass tile obstacles and head straight toward target.
 */
export function getGroundedChaseAngle(
  room: RoomData,
  enemy: Enemy,
  targetX: number,
  targetY: number,
): number {
  const directAngle = angleBetween(enemy.x, enemy.y, targetX, targetY);
  if (enemy.flying) return directAngle;

  // Direct unobstructed path -> move straight without unnecessary grid zig-zagging
  if (hasClearGroundedPath(room, enemy.x, enemy.y, targetX, targetY, enemy.radius)) {
    return directAngle;
  }

  const distField = getDistanceField(room, targetX, targetY);
  let { col: ec, row: er } = worldToTile(enemy.x, enemy.y);

  // If enemy slightly overlaps a blocked tile boundary, snap start lookup to nearest reachable tile
  if (isGroundedTileBlocked(room.tiles[er][ec]) || !Number.isFinite(distField[er * ROOM_COLS + ec])) {
    let bestC = ec;
    let bestR = er;
    let bestScore = Infinity;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = ec + dc;
        const nr = er + dr;
        if (nc < 0 || nc >= ROOM_COLS || nr < 0 || nr >= ROOM_ROWS) continue;
        if (isGroundedTileBlocked(room.tiles[nr][nc])) continue;
        const dVal = distField[nr * ROOM_COLS + nc];
        if (!Number.isFinite(dVal)) continue;
        const ctr = tileCenterWorld(nc, nr);
        const score = dVal * TILE_SIZE + Math.hypot(ctr.x - enemy.x, ctr.y - enemy.y) * 0.4;
        if (score < bestScore) {
          bestScore = score;
          bestC = nc;
          bestR = nr;
        }
      }
    }
    ec = bestC;
    er = bestR;
  }

  if (!Number.isFinite(distField[er * ROOM_COLS + ec])) {
    return steerGroundedLocal(room, enemy, directAngle);
  }

  // Trace up to 3 downhill waypoints and aim for the furthest visible waypoint (smooth string-pulling!)
  const waypoints: { x: number; y: number }[] = [];
  let curC = ec;
  let curR = er;
  for (let step = 0; step < 3; step++) {
    const next = findBestDownhillNeighbor(room, distField, curC, curR);
    if (!next) break;
    waypoints.push(tileCenterWorld(next.col, next.row));
    curC = next.col;
    curR = next.row;
  }

  if (waypoints.length === 0) {
    return steerGroundedLocal(room, enemy, directAngle);
  }

  // Prefer the furthest lookahead waypoint that has clean circle clearance
  for (let i = waypoints.length - 1; i >= 0; i--) {
    const wp = waypoints[i];
    if (hasClearGroundedPath(room, enemy.x, enemy.y, wp.x, wp.y, enemy.radius)) {
      return angleBetween(enemy.x, enemy.y, wp.x, wp.y);
    }
  }

  // If even the immediate next tile center is corner-blocked because we're hugging a rock edge,
  // first center cleanly inside our current walkable tile before turning!
  const ownCenter = tileCenterWorld(ec, er);
  if (Math.hypot(ownCenter.x - enemy.x, ownCenter.y - enemy.y) > 4) {
    return angleBetween(enemy.x, enemy.y, ownCenter.x, ownCenter.y);
  }
  return angleBetween(enemy.x, enemy.y, waypoints[0].x, waypoints[0].y);
}

/**
 * Local obstacle-avoidance steering for strafing/kiting grounded enemies so they curve cleanly
 * around pillars, rocks, and walls rather than getting pinned in corners.
 */
export function steerGroundedLocal(
  room: RoomData,
  enemy: Enemy,
  desiredAngle: number,
  probeDist = 22,
): number {
  if (enemy.flying) return desiredAngle;

  const sign = enemy.id % 2 === 0 ? 1 : -1;
  const offsets = [0, 0.52 * sign, -0.52 * sign, 1.05 * sign, -1.05 * sign, 1.57 * sign, -1.57 * sign, Math.PI];

  const minX = ROOM_OFFSET_X + enemy.radius + 3;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - enemy.radius - 3;
  const minY = ROOM_OFFSET_Y + enemy.radius + 3;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - enemy.radius - 3;

  for (const off of offsets) {
    const cand = desiredAngle + off;
    const px = enemy.x + Math.cos(cand) * probeDist;
    const py = enemy.y + Math.sin(cand) * probeDist;
    if (px < minX || px > maxX || py < minY || py > maxY) continue;
    if (hasClearGroundedPath(room, enemy.x, enemy.y, px, py, enemy.radius)) {
      return cand;
    }
  }

  return desiredAngle;
}
