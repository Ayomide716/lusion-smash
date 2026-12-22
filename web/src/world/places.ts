import { projects } from "@/content/site";
import type { ObjectName } from "./rooms";

/** The dark end of each room's colour: what the page is painted while the light is elsewhere. */
const TONES: Record<ObjectName, string> = {
  lamp: "#2b0906", stall: "#08200f", plant: "#061c1f", journal: "#070f2c", party: "#1f0b1e", books: "#260a12", ember: "#1f0b05", cake: "#4a210b", shelf: "#06191b", steps: "#190d22", radio: "#331c06", chair: "#08152a", phone: "#2b0706", letter: "#2b0706",
};
export const roomTone = (place: string) => TONES[place.split(":")[0] as ObjectName] ?? TONES.lamp;

/** Where the camera starts on each page. */
export function firstPlace(path: string): string {
  const slug = path.match(/^\/work\/([^/]+)/)?.[1];
  const p = slug && projects.find((x) => x.slug === slug);
  if (p) return `${p.object}:close`;
  if (path === "/how-it-works") return "steps:close";
  if (path === "/cv") return "chair:file";
  return "lamp";
}
