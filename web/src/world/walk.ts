import { clamp, mix, norm, smooth, type V3 } from "./math";
import { OBJECTS, SEATS, type ObjectName } from "./rooms";

/**
 * The building: a straight run of rooms, one behind the other, joined by
 * doorways on one line. The camera only ever walks along that line, eyes level,
 * and turns its head to a side wall when there is something to read.
 */
export const DEEP = 8;
export const ROOM = { half: 2.9, high: 3.9, wall: 0.3, gate: [0.78, 2.62] as const };
/** Front and back of a room, and where its object stands. */
export const frontOf = (i: number) => -i * DEEP + 0.25;
export const backOf = (i: number) => -(i + 1) * DEEP + 0.25 + ROOM.wall;
export const spotOf = (i: number) => -i * DEEP - 5.4;
export const roomAt = (z: number) => clamp(Math.floor((0.25 - z) / DEEP), 0, OBJECTS.length - 1);

/** The frames the still pictures are made in. The live picture is always a crop of one of these, so they line up. */
export const FRAME = { tall: 0.62, wide: 1.6 };
export const FOV = { tall: 50, wide: 36 };

export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; sy: number; zoom: number; dim: number };
export type Place = { name: ObjectName; mode?: string };
export const placeOf = (id: string): Place => {
  const [name, mode] = id.split(":");
  return { name: (OBJECTS as readonly string[]).includes(name) ? (name as ObjectName) : "lamp", mode };
};

export type Spot = { i: number; side: 1 | -1; x: number; z: number; turn: number; size: number };
/** Where an object stands for this shape of screen. */
export function spot(name: ObjectName, wide: boolean): Spot {
  const i = OBJECTS.indexOf(name), s = SEATS[name];
  const side = wide ? 1 : s.side;
  // Seen from the resting place, the object shows the side it was arranged for.
  const from = Math.atan2((wide ? 0.1 : 0.92 * side) - 1.3 * side, 5.4) * (180 / Math.PI);
  const turn = ((from - s.az) * Math.PI) / 180;
  return { i, side, x: 1.3 * side - s.mid * s.size * Math.cos(turn), z: spotOf(i) + s.mid * s.size * Math.sin(turn), turn, size: s.size };
}

export function poseOf(id: string, wide: boolean): Pose {
  const { name, mode } = placeOf(id);
  const { i, side } = spot(name, wide);
  const p: Pose = { x: wide ? 0.1 : 0.92 * side, y: 1.62, z: -i * DEEP + (wide ? 0 : 0.2), yaw: 0, pitch: 0, sy: wide ? 0.44 : 0.6, zoom: 1, dim: 1 };
  if (mode === "close") { p.z -= wide ? 0.7 : 0.8; p.x = wide ? 0.16 : 1.06 * side; }
  // The last screen of a project page also holds the footer, so the object moves up to make room.
  if (mode === "next" && !wide) { p.sy = 0.78; p.z += 0.2; }
  if (mode === "read") { p.x = 0.3 * side; p.y = 1.75; p.z = spotOf(i); p.yaw = (side * Math.PI) / 2; p.sy = 0; p.zoom = wide ? 0.56 : 0.9; p.dim = 0.5; }
  if (mode === "file") { p.z -= wide ? 1.5 : 1.65; p.x = wide ? 0.5 : 1.86 * side; p.y = 2; p.pitch = -0.1; p.sy = wide ? 0.36 : 1.07; }
  if (name === "letter") { p.z -= wide ? 1.1 : 0.7; p.x = wide ? 0.24 : 1.06 * side; p.y = 1.85; p.pitch = -0.08; p.sy = wide ? 0.34 : 0.92; }
  return p;
}

/** The way from one place to another. `light` goes down and up again on a journey too long to walk. */
export function between(a: Pose, b: Pose, t: number): Pose & { light: number } {
  if (t <= 0 || a === b) return { ...a, light: 1 };
  if (t >= 1) return { ...b, light: 1 };
  const e = t * t * (3 - 2 * t);
  const ra = Math.round((0.4 - a.z) / DEEP - 0.3), rb = Math.round((0.4 - b.z) / DEEP - 0.3);
  if (Math.abs(ra - rb) > 1) {
    // Two steps forward into the dark, and out of it again somewhere else.
    const out = t < 0.5, k = out ? smooth(0, 0.5, t) : 1 - smooth(0.5, 1, t);
    const p = out ? a : b;
    return { ...p, z: p.z + (out ? -1.6 : 1.4) * k * (Math.abs(p.yaw) > 0.5 ? 0 : 1), light: 1 - smooth(0.1, 0.96, k) };
  }
  const v = (p: number, q: number, k = e) => mix(p, q, k);
  const o = { x: v(a.x, b.x), y: v(a.y, b.y), z: v(a.z, b.z), yaw: 0, pitch: v(a.pitch, b.pitch), sy: v(a.sy, b.sy), zoom: v(a.zoom, b.zoom), dim: v(a.dim, b.dim), light: 1 };
  const ya = Math.abs(a.yaw) > 0.01, yb = Math.abs(b.yaw) > 0.01;
  o.yaw = ya === yb ? v(a.yaw, b.yaw) : ya ? a.yaw * (1 - smooth(0, 0.6, t)) : b.yaw * smooth(0, 0.66, t);
  // Turn the head first, then walk.
  if (ya !== yb) o.z = v(a.z, b.z, smooth(0.26, 1, t));
  if (ra !== rb) {
    // Straight past the object and through the middle of the doorway.
    const gate = frontOf(Math.max(ra, rb)) + ROOM.wall / 2, f = clamp((o.z - a.z) / (b.z - a.z || 1), 0, 1), g = (gate - a.z) / (b.z - a.z || 1);
    o.x = f < g ? a.x * (1 - smooth(0, g * 0.5, f)) : b.x * smooth(g + (1 - g) * 0.1, 1, f);
  }
  return o;
}

export const forward = (p: Pose): V3 => norm([-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)]);
