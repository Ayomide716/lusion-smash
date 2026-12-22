import type { V3 } from "./math";

/** The rooms in the order you walk through them. Each is named after the object that stands in it. */
export const OBJECTS = ["lamp", "stall", "plant", "journal", "party", "books", "ember", "cake", "shelf", "steps", "radio", "chair", "phone", "letter"] as const;
export type ObjectName = (typeof OBJECTS)[number];

/** name: [colour, roughness, metal, grain, glow] */
type Mat = [string, number, number?, number?, number?];
export const BASE: Record<string, Mat> = {
  ivory: ["#efe2cd", 0.55, 0, 0.3],
  cream: ["#f6e8d2", 0.6, 0, 0.2],
  porcelain: ["#f3e9dc", 0.16],
  blush: ["#e9a9b8", 0.6, 0, 0.3],
  pink: ["#e4573d", 0.4],
  satin: ["#d8432f", 0.3],
  ink: ["#1c2136", 0.5, 0, 0.3],
  navy: ["#182c54", 0.4, 0, 0.3],
  green: ["#2c7050", 0.7, 0, 0.5],
  leaf: ["#4f8f55", 0.42, 0, 0.5],
  stem: ["#7ba35c", 0.55, 0, 0.3],
  clay: ["#a9502f", 0.7, 0, 0.8],
  claydark: ["#8f452c", 0.8, 0, 0.8],
  oak: ["#b98550", 0.5, 0, 0.6],
  oakdark: ["#7c5030", 0.55, 0, 0.6],
  brass: ["#d9a24c", 0.24, 1],
  soil: ["#2c1d17", 0.95, 0, 1],
  ash: ["#6f665f", 0.98, 0, 1],
  coal: ["#15100e", 0.9, 0, 1, 2],
  sponge: ["#eebf74", 0.85, 0, 1],
  jam: ["#b01f3c", 0.25],
  orange: ["#ee8424", 0.42, 0, 0.6],
  lime: ["#9db53c", 0.38, 0, 0.5],
  tomato: ["#cf3427", 0.22],
  paper: ["#f1e6d3", 0.85, 0, 0.15],
  pageside: ["#e0cfb2", 0.9, 0, 0.6],
  amber: ["#d98f2b", 0.55, 0, 0.4],
  glass: ["#ffffff", 0.04],
  bulb: ["#ffe2a6", 0.4, 0, 0, 1],
  kraft: ["#d8b68a", 0.85, 0, 0.5],
  page: ["#f6ecdb", 0.85],
  cherry: ["#a30f2b", 0.1],
  enamel: ["#c23a22", 0.2],
  shadein: ["#fff0d8", 0.6, 0, 0, 1],
  lead: ["#2a2a2e", 0.5],
  bake: ["#191315", 0.18],
  rubber: ["#e8d9c6", 0.8],
};

export type Room = {
  /** The one colour of the floor and the walls. */
  room: string;
  /** The light: colour, strength, where it hangs, where it points, how wide (degrees). */
  key: { c: string; i: number; from: V3; to: V3; cone: [number, number]; soft: number };
  /** Strength of the light on the wall, the general fill, and the edge light. */
  back: number;
  fill: number;
  rim: number;
  glow?: { c: string; i: number; at: V3; halo: number };
  /** Materials that change in this room, so the object belongs to it. */
  mats?: Record<string, Mat>;
  gloss?: number;
  /** No wall at the back: this room and the next are one. */
  open?: boolean;
  /** Light through the doorway from the room beyond, and its colour when it isn't simply that room's. */
  door?: number;
};

const key = (o: Partial<Room["key"]> = {}): Room["key"] => ({ c: "#ffdcae", i: 1, from: [-2.6, 4.3, 2.7], to: [0, 0.35, 0], cone: [27, 5], soft: 0.5, ...o });

export const ROOMS: Record<ObjectName, Room> = {
  lamp: {
    room: "#7d1f17",
    key: key({ c: "#ffc27a", i: 0.95, from: [0.15, 1.05, 0.15], to: [0.15, 0, -0.02], cone: [75, 20], soft: 1.4 }),
    back: 0.5, fill: 0.5, rim: 0.7,
    glow: { c: "#ffb35e", i: 0.32, at: [0.15, 1.05, 0.17], halo: 1.5 },
    mats: { enamel: ["#b8301d", 0.18], pink: ["#e8a33c", 0.4], paper: ["#d9b896", 0.85] },
  },
  stall: {
    room: "#1d5a41",
    key: key({ from: [-3, 4.4, 3] }),
    back: 0.7, fill: 0.6, rim: 0.9,
    glow: { c: "#ffc777", i: 0.35, at: [0, 1.15, 0.75], halo: 0 },
    mats: { green: ["#1f7a52", 0.6, 0, 0.5], cream: ["#ead9b8", 0.6, 0, 0.3], oak: ["#a9773f", 0.45, 0, 0.6], pink: ["#e8973a", 0.35] },
  },
  plant: {
    room: "#175058",
    key: key({ from: [-2.4, 4.5, 2.9] }),
    back: 0.7, fill: 0.6, rim: 0.9,
    mats: { navy: ["#12636b", 0.22], leaf: ["#5d9a58", 0.36, 0, 0.5] },
  },
  journal: {
    room: "#1c3a73",
    key: key({ from: [-2.8, 4.2, 2], c: "#ffe2bd" }),
    back: 0.65, fill: 0.62, rim: 0.9,
    mats: { navy: ["#16315f", 0.3], satin: ["#e0a24a", 0.3] },
  },
  party: {
    room: "#5a2350",
    key: key(),
    back: 0.7, fill: 0.6, rim: 0.9,
    mats: { blush: ["#c8679a", 0.45, 0, 0.2], satin: ["#8b1f52", 0.22], pink: ["#a42a63", 0.4], cream: ["#f0dccb", 0.55, 0, 0.2] },
  },
  books: {
    room: "#6e1d31",
    key: key({ from: [-2.7, 4.2, 2.8] }),
    back: 0.65, fill: 0.6, rim: 0.9,
    mats: { ink: ["#3a1420", 0.4], amber: ["#c98a3a", 0.45, 0, 0.3], pink: ["#b4263e", 0.35], ivory: ["#e6cfb4", 0.5, 0, 0.3] },
  },
  ember: {
    room: "#6b2a16",
    key: key({ i: 0.42, c: "#ffb988", from: [-3, 4, 1.8] }),
    back: 0.3, fill: 0.36, rim: 0.7,
    glow: { c: "#ff7a2c", i: 0.55, at: [0, 0.8, 0], halo: 1.1 },
    mats: { clay: ["#8a3d22", 0.55, 0, 0.8], pink: ["#e4573d", 0.4], ivory: ["#d9b99a", 0.5, 0, 0.4] },
  },
  cake: {
    room: "#a8652a",
    key: key({ from: [-2.6, 4.6, 2.8] }),
    back: 0.6, fill: 0.55, rim: 0.8,
    mats: { cream: ["#fbead0", 0.5, 0, 0.12], porcelain: ["#b06a2c", 0.12] },
  },
  shelf: {
    room: "#17484a",
    key: key({ from: [-2.4, 3.4, 3.4], to: [0, 0.8, 0], cone: [27, 5], i: 0.95 }),
    back: 0.6, fill: 0.6, rim: 0.9,
    glow: { c: "#ffc98a", i: 0.3, at: [0, 1.2, 0.35], halo: 0 },
    mats: { oak: ["#b27b45", 0.45, 0, 0.6], oakdark: ["#6d4327", 0.55, 0, 0.6], pink: ["#dc4a34", 0.35], cream: ["#f0dfc4", 0.5, 0, 0.2], bake: ["#1b1a20", 0.2], shadein: ["#fbeedb", 0.5, 0, 0, 0.8], navy: ["#25486b", 0.4], green: ["#3f8a5c", 0.45], jam: ["#c4552f", 0.4] },
  },
  steps: {
    room: "#4a2a5e",
    key: key({ from: [-2.5, 3.7, 3.2], to: [0, 0.6, 0], cone: [28, 6], c: "#ffe0b8" }),
    back: 0.7, fill: 0.6, rim: 0.9,
    mats: { enamel: ["#5a3272", 0.4], paper: ["#f6ecdc", 0.8, 0, 0.1], ivory: ["#e6d3bb", 0.8, 0, 0.1], ink: ["#33203f", 0.6] },
  },
  radio: {
    room: "#8a5718",
    key: key({ from: [-2.4, 4, 3], to: [0, 0.8, 0] }),
    back: 0.6, fill: 0.55, rim: 0.8,
    glow: { c: "#ffbe6a", i: 0.16, at: [0.21, 1, 0.45], halo: 0 },
    mats: { enamel: ["#17524c", 0.2], oak: ["#9a5f2c", 0.42, 0, 0.6], amber: ["#c79a55", 0.75, 0, 0.7], cream: ["#ecd9b8", 0.5], shadein: ["#ffe9bd", 0.5, 0, 0, 1.4], pink: ["#d8402a", 0.35] },
  },
  chair: {
    room: "#1d3a63",
    key: key({ from: [-2.7, 4, 2.8], to: [0, 0.6, 0], c: "#ffe0b8" }),
    back: 0.65, fill: 0.62, rim: 0.9,
    mats: { enamel: ["#2a5488", 0.24], oak: ["#c08a4e", 0.45, 0, 0.6], pink: ["#e0573a", 0.6, 0, 0.4], amber: ["#d79a3c", 0.7, 0, 0.3], cream: ["#ecd9bb", 0.7, 0, 0.3] },
  },
  phone: {
    room: "#7d1f17",
    key: key({ from: [-2.5, 4, 2.9], c: "#ffd3a0" }),
    back: 0.4, fill: 0.55, rim: 1, open: true,
    mats: { enamel: ["#b22a18", 0.14] },
  },
  letter: {
    room: "#7d1f17",
    key: key({ from: [-2.2, 4, 2.4], to: [0, 0.5, 0], c: "#ffd9a8" }),
    back: 0.6, fill: 0.55, rim: 0.9, door: 1.5,
    mats: { oak: ["#a56a35", 0.42, 0, 0.6], oakdark: ["#6d4024", 0.5, 0, 0.6], cream: ["#f3e2c8", 0.75, 0, 0.1], ivory: ["#e7d2b3", 0.75, 0, 0.1], pink: ["#b4281c", 0.3], bake: ["#1b1214", 0.15] },
  },
};

/**
 * How an object stands in its room: seen from this many degrees to its side,
 * this big, and which part of it is its middle. On a tall screen the objects
 * take turns, one on each side of the way through; on a wide one they all keep
 * to the right, clear of the words.
 */
export type Seat = { side: 1 | -1; az: number; size: number; mid: number };
const seat = (side: 1 | -1, az: number, size: number, mid = 0): Seat => ({ side, az, size, mid });

export const SEATS: Record<ObjectName, Seat> = {
  lamp: seat(1, 12, 0.92, -0.27),
  stall: seat(-1, -24, 0.86),
  plant: seat(1, -16, 1.02, 0.32),
  journal: seat(-1, -14, 0.92),
  party: seat(1, -18, 0.98, 0.14),
  books: seat(-1, -20, 1.08, 0.28),
  ember: seat(1, -12, 1.1, 0.16),
  cake: seat(-1, -14, 0.92, 0.26),
  shelf: seat(1, -16, 0.87),
  steps: seat(1, 14, 0.86),
  radio: seat(-1, -14, 1, 0.05),
  chair: seat(1, 8, 0.96),
  phone: seat(-1, -18, 1.12, -0.02),
  letter: seat(1, 10, 1),
};
