import type { Metadata } from "next";
import Link from "next/link";
import { Beat } from "@/components/Beat";

export const metadata: Metadata = {
  title: "How this site was made",
  description: "Fourteen small rooms modelled in code and joined by doorways, light enough for an ordinary phone.",
};

const notes = [
  { title: "The objects", body: "The lamp, the stall, the cake and the rest are modelled in Python with Blender, which also works out the soft shadow in every corner. Each one is a single file of 10 to 85 KB with almost no picture textures, so the colours stay easy to change." },
  { title: "The light", body: "One small drawing program, written for this site, lights everything: a soft spotlight with real shadows, the room’s colour bouncing back, the light that falls in through the next doorway and a reflection in the floor. It replaces a general 3D library, which keeps the download small." },
  { title: "The start", body: "A still of the first frame is on screen before anything else loads. The live scene is always a crop of the same frame, so when it takes over nothing jumps. The rooms further on arrive while you look at the first, and only the ones you can see through a doorway are drawn." },
  { title: "The words", body: "The text is ordinary HTML and never waits for the 3D. With reduced motion, data saver or a phone that can’t keep up, each part shows a still of the same scene instead." },
];

export default function HowItWorks() {
  return (
    <>
      <Beat at="steps:close" className="beat-hero" label="made" pin step={0.5} still={false}>
        <h1 id="made" className="t-xl">
          How this site was made
        </h1>
        <p className="t-md">Fourteen rooms in a row, one object in each, and no 3D library.</p>
      </Beat>
      <Beat at="steps:read" className="beat-read beat-story" still={false}>
        {notes.map((n) => (
          <div key={n.title} className="read-block">
            <h2 className="t-lg">{n.title}</h2>
            <p className="t-body">{n.body}</p>
          </div>
        ))}
        <p className="acts">
          <Link href="/#contact" className="btn">
            Start a project
          </Link>
        </p>
      </Beat>
    </>
  );
}
