"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { projects } from "@/content/site";
import { createWorld, type Where, type World as Engine } from "./engine";
import { firstPlace, roomTone } from "./places";

declare global {
  interface Window {
    __world?: Engine;
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The room behind every page. It lives in the layout, so going from page to
 * page never rebuilds it: the camera just walks to the next place.
 *
 * Elements marked data-beat="place" say where the camera should be while they
 * are on screen. Until the live picture is ready, and wherever it can't run,
 * a still of the same frame stands in its place.
 */
export function World() {
  const path = usePathname();
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const seen = useRef("");
  const first = firstPlace(path);

  // Start once, straight away.
  useEffect(() => {
    const root = document.documentElement;
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const force = new URLSearchParams(location.search).has("3d");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!force && (calm || net?.saveData || /(^|-)2g$/.test(net?.effectiveType ?? "") || typeof DecompressionStream === "undefined")) {
      root.dataset.world = "off";
      window.dispatchEvent(new Event("scroll"));
      return;
    }
    const off = (why: string) => {
      root.dataset.world = "off";
      window.dispatchEvent(new Event("scroll"));
      if (force) console.warn("world off:", why);
      engine.current?.dispose(true);
      engine.current = null;
    };
    const el = canvas.current;
    if (!el) return;
    try {
      const w = createWorld(el, {
        first: firstPlace(location.pathname).split(":")[0] as never,
        coarse: matchMedia("(pointer: coarse)").matches,
        force,
        onReady: () => {
          performance.mark("world-live");
          root.dataset.world = "on";
        },
        onFail: off,
      });
      engine.current = w;
      if (force) window.__world = w;
      let on = true;
      w.onTap = (name) => {
        if (name === "lamp") w.lampOn((on = !on));
        else {
          const p = projects.find((x) => x.object === name);
          if (p && location.pathname === "/") router.push(`/work/${p.slug}`);
        }
      };
      w.go({ a: seen.current, b: seen.current, t: 0 });
      window.dispatchEvent(new Event("scroll"));
    } catch {
      off("start");
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [router]);

  // Follow the page: which beat is on screen, and how far to the next.
  useEffect(() => {
    const beats = [...document.querySelectorAll<HTMLElement>("[data-beat]")];
    const root = document.documentElement;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    let queued = 0;
    let tone = "";
    let start = true;
    const read = () => {
      queued = 0;
      const h = window.innerHeight;
      let i = 0;
      const tops = beats.map((b) => b.getBoundingClientRect());
      tops.forEach((r, k) => { if (r.top < h) i = k; });
      const place = (k: number) => beats[k]?.dataset.beat ?? firstPlace(path);
      const t = i ? Math.min(1, (h - tops[i].top) / (h * 0.92)) : 0;
      const w: Where = i ? { a: place(i - 1), b: place(i), t } : { a: place(0), b: place(0), t: 0 };
      const jump = start && seen.current !== "" && seen.current !== w.a;
      engine.current?.go(w, jump);
      start = false;
      seen.current = t > 0.5 ? w.b : w.a;
      const next = roomTone(seen.current);
      if (next !== tone) {
        tone = next;
        root.style.setProperty("--room", tone);
        theme?.setAttribute("content", tone);
      }
      // Words leave as the light goes down, so they never cross the next object.
      beats.forEach((b, k) => {
        const r = tops[k];
        if (r.bottom < -h || r.top > h * 1.5 || !("fade" in b.dataset)) return;
        const pin = "pin" in b.dataset;
        const out = clamp01(pin ? (-r.top / h - 0.36) / 0.24 : -r.top / (h * 0.42));
        const come = clamp01(pin ? (r.top / h - (innerWidth > h ? 0.16 : 0.28)) / 0.24 : (r.top / h - 0.12) / 0.4);
        const o = root.dataset.world === "off" ? 1 : 1 - Math.max(out, come);
        b.style.setProperty("--o", o.toFixed(3));
        b.style.setProperty("--y", `${(o === 1 ? 0 : come * 26 - out * 18).toFixed(1)}px`);
        b.toggleAttribute("data-gone", o < 0.1);
      });
    };
    const ask = () => { queued ||= requestAnimationFrame(read); };
    // Let the browser put the scroll back first, so going back returns straight to the same object.
    if (seen.current) queued = requestAnimationFrame(() => { queued = requestAnimationFrame(read); });
    else read();
    // Tabbing to words that are still waiting in the dark walks the camera over to them.
    const focus = (e: FocusEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-fade]");
      if (b && Number(b.style.getPropertyValue("--o") || 1) < 0.9 && (e.target as HTMLElement).matches(":focus-visible")) b.scrollIntoView({ block: "start" });
    };
    addEventListener("focusin", focus);
    // Links to a part of this same page scroll there directly, also when the address carries a ?query
    // (as links opened from WhatsApp or Facebook do), where the router would leave the page still.
    const hop = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[href*='#']");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button || a.target || a.origin !== location.origin || a.pathname !== location.pathname) return;
      const part = document.getElementById(a.hash.slice(1));
      if (!part) return;
      e.preventDefault();
      history.pushState(null, "", a.pathname + a.hash);
      part.scrollIntoView({ block: "start" });
    };
    document.addEventListener("click", hop, true);
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => {
      removeEventListener("focusin", focus);
      document.removeEventListener("click", hop, true);
      removeEventListener("scroll", ask);
      removeEventListener("resize", ask);
      cancelAnimationFrame(queued);
    };
  }, [path]);

  const still = first.replace(":", "-");
  // Ask for the first object with the page itself, not after the scripts have run.
  const [object] = useState(() => first.split(":")[0]);
  const early = [`${object}.bin`, "contact.webp", ...(object === "lamp" ? ["sketch.webp"] : object === "journal" ? ["pages.webp"] : [])];
  return (
    <div className="world" aria-hidden>
      {early.map((f) => (
        <link key={f} rel="preload" as="fetch" crossOrigin="anonymous" href={`/world/${f}`} media="(prefers-reduced-motion: no-preference)" />
      ))}
      <picture key={still}>
        <source media="(min-aspect-ratio: 1/1)" srcSet={`/world/still/${still}-wide.webp`} />
        <img src={`/world/still/${still}-tall.webp`} alt="" fetchPriority="high" decoding="sync" />
      </picture>
      <canvas ref={canvas} />
    </div>
  );
}
