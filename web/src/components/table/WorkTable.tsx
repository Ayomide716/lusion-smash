"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { getTheme, subscribeTheme } from "@/lib/theme";
import type { Project } from "@/content/site";
import type { Table } from "./scene";

/**
 * The opening view and the work, on one long table.
 *
 * The words are ordinary HTML in the normal page flow and never wait for the 3D.
 * The canvas is pinned behind them, and the scroll position moves its camera.
 * Without WebGL, on a data saver, with reduced motion or on a device that can't
 * keep up, each stop shows a still picture of the same object instead.
 */
export function WorkTable({ projects, children }: { projects: Project[]; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const set = (state: "on" | "off") => (el.dataset.table = state);

    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const forced = new URLSearchParams(location.search).has("3d");
    if (
      !forced &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        net?.saveData ||
        /(^|-)2g$/.test(net?.effectiveType ?? "") ||
        typeof DecompressionStream === "undefined")
    ) {
      set("off");
      return;
    }

    let table: Table | null = null;
    let gone = false;
    let queued = 0;
    const stops = [...el.querySelectorAll<HTMLElement>("[data-stop]")];

    // Each stop is "reached" when its middle is in the middle of the screen.
    const progress = () => {
      const mid = window.innerHeight / 2;
      const at = stops.map((s) => {
        const r = s.getBoundingClientRect();
        return r.top + r.height / 2 - mid;
      });
      if (at[0] >= 0) return 0;
      for (let i = 1; i < at.length; i++) if (at[i] > 0) return i - 1 + -at[i - 1] / (at[i] - at[i - 1]);
      return stops.length - 1 + Math.min(0.4, -at[at.length - 1] / window.innerHeight);
    };
    const sync = () => {
      queued = 0;
      table?.setProgress(progress());
    };
    const onScroll = () => {
      if (!queued) queued = requestAnimationFrame(sync);
    };

    const start = async () => {
      try {
        const { createTable } = await import("./scene");
        if (gone) return;
        table = createTable({
          canvas: cv,
          dark: getTheme() === "dark",
          coarse: window.matchMedia("(pointer: coarse)").matches,
          onReady: () => set("on"),
          onGiveUp: () => {
            set("off");
            table?.dispose();
            table = null;
          },
          onOpen: (i) => router.push(`/work/${projects[i].slug}`),
        });
        if (forced) (window as Window & { __table?: Table }).__table = table;
        sync();
      } catch {
        set("off");
      }
    };
    // After the page has settled, so the 3D never competes with the text for the network or the processor.
    let idle = 0;
    const arm = () => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 300);
    };
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const offTheme = subscribeTheme(() => table?.setDark(getTheme() === "dark"));
    return () => {
      gone = true;
      window.removeEventListener("load", arm);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cancelAnimationFrame(queued);
      offTheme();
      table?.dispose();
    };
  }, [projects, router]);

  return (
    <section ref={root} id="table" className="wt relative" aria-label="Introduction and selected work">
      <noscript>
        <style>{`.wt-still{display:block!important}.wt-stage{position:absolute!important}`}</style>
      </noscript>
      <div className="wt-stage" aria-hidden>
        <picture className="wt-poster">
          <source media="(min-aspect-ratio: 21/20)" srcSet="/table/hero-wide.webp" />
          <img src="/table/hero-tall.webp" alt="" decoding="async" />
        </picture>
        <canvas ref={canvas} className="wt-canvas" />
      </div>

      <div className="wt-flow">
        <div data-stop className="wt-hero">{children}</div>
        <div id="work" className="wt-work">
          {projects.map((p, i) => (
            <article key={p.slug} data-stop className="wt-stop" aria-labelledby={`t-${p.slug}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="wt-still" src={`/table/${p.object}.webp`} alt="" width={900} height={760} loading="lazy" decoding="async" />
              <div className="wt-card">
                <p className="flex items-center gap-3 text-sm text-muted">
                  <span className="tabular-nums">
                    {i + 1} of {projects.length}
                  </span>
                  <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-fg/80">{p.status}</span>
                </p>
                <h2 id={`t-${p.slug}`} className="wt-title">
                  {p.title}
                </h2>
                <p className="mt-3 text-base text-fg/85 md:text-lg">{p.tagline}</p>
                <p className="wt-gain mt-2 text-base text-muted">{p.gain}</p>
                <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium">
                  <Link href={`/work/${p.slug}`} className="inline-flex h-11 items-center rounded-full bg-fg px-5 text-canvas transition-colors duration-300 hover:bg-accent hover:text-on-accent">
                    See how it was made<span className="sr-only">: {p.title}</span>
                  </Link>
                  {p.live && (
                    <a href={p.live} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-1.5 underline decoration-accent/50 decoration-2 underline-offset-[6px] hover:decoration-accent">
                      {p.status === "Sample" ? "Try the sample" : "Open the site"}
                      <span className="sr-only">: {p.title}, in a new tab</span>
                      <span aria-hidden>↗</span>
                    </a>
                  )}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
