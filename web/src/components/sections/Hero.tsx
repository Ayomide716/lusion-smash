import Link from "next/link";
import { site } from "@/content/site";

/** The opening words. Plain HTML, so they are the first thing on screen; the table loads in behind them. */
export function Hero() {
  const [first, ...rest] = site.name.split(" ");
  return (
    <div className="hero container-page">
      <p className="flex items-center gap-2 text-sm font-medium text-fg/80">
        <span aria-hidden className="size-2 rounded-full bg-accent" />
        {site.availability}
      </p>
      <h1 className="hero-name">
        {first} <span className="text-accent">{rest.join(" ")}</span>
      </h1>
      <p className="hero-pitch">{site.pitch}</p>
      <div className="hero-actions">
        <Link
          href="/#contact"
          className="inline-flex h-12 items-center rounded-full bg-fg px-6 text-sm font-medium text-canvas transition-colors duration-300 hover:bg-accent hover:text-on-accent md:h-14 md:px-7 md:text-base"
        >
          I need a website
        </Link>
        <Link
          href="/cv"
          className="inline-flex h-12 items-center rounded-full border border-fg/20 bg-panel/85 px-6 text-sm font-medium transition-colors duration-300 hover:border-fg/60 md:h-14 md:px-7 md:text-base"
        >
          I&apos;m hiring
        </Link>
      </div>
      <p aria-hidden className="hero-hint">
        Scroll along the table, or drag something to turn it.
      </p>
    </div>
  );
}
