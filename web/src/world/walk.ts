import { clamp, mix, smooth, type V3 } from "./math";
import { OBJECTS, SEATS, type ObjectName } from "./rooms";

/**
 * The building: a straight run of rooms, one behind the other, joined by
 * doorways on one line. The camera only ever walks straight ahead along that
 * line, eyes level: it never sways, and it never turns its head.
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

/** `sx` and `sy` slide the picture inside its frame, as a view camera does, so the object is well placed without turning. */
export type Pose = { x: number; y: number; z: number; pitch: number; sx: number; sy: number; zoom: number; dim: number };
export type Place = { name: ObjectName; mode?: string };
export const placeOf = (id: string): Place => {
  const [name, mode] = id.split(":");
  return { name: (OBJECTS as readonly string[]).includes(name) ? (name as ObjectName) : "lamp", mode };
};

/** The straight line the camera walks on. It clears every doorway and every object. */
const LINE = { tall: 0.3, wide: 0.1 };
/** How much further the room slides up while you read about its project. */
export const STROLL = 0.35;

export type Spot = { i: number; x: number; z: number; turn: number; size: number };
/** Where an object stands for this shape of screen. */
export function spot(name: ObjectName, wide: boolean): Spot {
  const i = OBJECTS.indexOf(name), s = SEATS[name];
  // Seen from the resting place, the object shows the side it was arranged for.
  const from = Math.atan2(LINE[wide ? "wide" : "tall"] - 1.3, 5.4) * (180 / Math.PI);
  const turn = ((from - s.az) * Math.PI) / 180;
  return { i, x: 1.3 - s.mid * s.size * Math.cos(turn), z: spotOf(i) + s.mid * s.size * Math.sin(turn), turn, size: s.size };
}

export function poseOf(id: string, wide: boolean): Pose {
  const { name, mode } = placeOf(id), i = OBJECTS.indexOf(name);
  const p: Pose = { x: LINE[wide ? "wide" : "tall"], y: 1.62, z: -i * DEEP + (wide ? 0 : 0.2), pitch: 0, sx: wide ? 0 : -0.45, sy: wide ? 0.44 : 0.6, zoom: 1, dim: 1 };
  if (mode === "close") { p.z -= wide ? 0.7 : 0.8; if (!wide) p.sx = -0.52; }
  // The last screen of a project page also holds the footer, so the object moves up to make room.
  if (mode === "next" && !wide) { p.sy = 0.78; p.z += 0.2; }
  // A page of words moves the room up with it, and is read over the dark, polished floor.
  if (mode === "read") { p.z -= wide ? 0.7 : 0.8; p.dim = 0.6; p.sy = wide ? 1.7 : 1.5; if (!wide) p.sx = -0.52; }
  if (mode === "file") { p.z -= wide ? 1.5 : 1.65; p.x = wide ? 0.5 : 1.86; p.y = 2; p.pitch = -0.1; p.sx = 0; p.sy = wide ? 0.36 : 1.07; }
  if (name === "letter") { p.z -= wide ? 1.1 : 0.7; p.y = 1.85; p.pitch = -0.08; if (!wide) p.sx = -0.5; p.sy = wide ? 0.34 : 0.92; }
  return p;
}

/** The way from one place to another. `light` goes down and up again on a journey too long to walk. */
export function between(a: Pose, b: Pose, t: number): Pose & { light: number } {
  if (t <= 0 || a === b) return { ...a, light: 1 };
  if (t >= 1) return { ...b, light: 1 };
  // Nearly an even pace, a little slower beside each object.
  const e = mix(t, t * t * (3 - 2 * t), 0.65);
  const ra = Math.round((0.4 - a.z) / DEEP - 0.3), rb = Math.round((0.4 - b.z) / DEEP - 0.3);
  if (Math.abs(ra - rb) > 1) {
    // Two steps forward into the dark, and out of it again somewhere else.
    const out = t < 0.5, k = out ? smooth(0, 0.5, t) : 1 - smooth(0.5, 1, t);
    const p = out ? a : b;
    return { ...p, z: p.z + (out ? -1.6 : 1.4) * k, light: 1 - smooth(0.6, 1, k) };
  }
  const v = (p: number, q: number) => mix(p, q, e);
  return { x: v(a.x, b.x), y: v(a.y, b.y), z: v(a.z, b.z), pitch: v(a.pitch, b.pitch), sx: v(a.sx, b.sx), sy: v(a.sy, b.sy), zoom: v(a.zoom, b.zoom), dim: v(a.dim, b.dim), light: 1 };
}

export const forward = (p: Pose): V3 => [0, Math.sin(p.pitch), -Math.cos(p.pitch)];
