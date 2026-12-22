import type { Metadata } from "next";
import Link from "next/link";
import { Beat } from "@/components/Beat";

export const metadata: Metadata = {
  title: "How this site was made",
  description: "Nine objects modelled in code, lit by one lamp, in a scene small enough for an ordinary phone.",
};

const notes = [
  { title: "The objects", body: "The lamp, the stall, the cake and the rest are modelled in Python with Blender, which also works out the soft shadow in every corner. Each one is a single file of 20 to 85 KB with no picture textures, so the colours stay easy to change." },
  { title: "The light", body: "One small drawing program, written for this site, lights everything: a soft spotlight with real shadows, the room’s colour bouncing back, two studio lights for the highlights and a reflection in the table. It replaces a general 3D library, which keeps the download small." },
  { title: "The start", body: "A still of the first frame is on screen before anything else loads. The live scene is always a crop of the same frame, so when it takes over nothing jumps. The other objects arrive while you look at the first." },
  { title: "The words", body: "The text is ordinary HTML and never waits for the 3D. With reduced motion, data saver or a phone that can’t keep up, each part shows a still of the same scene instead." },
];

export default function HowItWorks() {
  return (
    <>
      <Beat at="lamp:desk" className="beat-hero" label="made" pin still={false}>
        <h1 id="made" className="t-xl">
          How this site was made
        </h1>
        <p className="t-md">One table, one lamp, nine objects and no 3D library.</p>
      </Beat>
      <Beat at="lamp:read" className="beat-read" fade={false} still={false}>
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
