import Link from "next/link";
import { Beat } from "@/components/Beat";

export default function NotFound() {
  return (
    <Beat at="lamp" className="beat-hero" label="lost" pin still={false}>
      <h1 id="lost" className="t-xl">
        There’s no room behind this door.
      </h1>
      <p className="acts">
        <Link href="/" className="btn">
          Back to the start
        </Link>
      </p>
    </Beat>
  );
}
