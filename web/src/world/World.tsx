"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { projects } from "@/content/site";
import { createWorld, type News, type World as Engine } from "./engine";
import { firstPlace, roomTone } from "./places";
import { OBJECTS, type ObjectName } from "./rooms";

declare global {
  interface Window {
    __world?: Engine;
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Remembers, for this visit only, that this device has no graphics to draw with. */
const note = (none: boolean) => {
  try {
    if (none) sessionStorage.stills = "1";
    else delete sessionStorage.stills;
  } catch {}
};

/** Changes to the stills' layout, which is taller, without moving the visitor to another part of the page. */
function toStills(place: string) {
  const root = document.documentElement;
  if (root.dataset.world === "off") return;
  const kind = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  const loading = document.readyState !== "complete";
  const asked = !place && location.hash ? document.getElementById(location.hash.slice(1)) : null;
  const beat = asked ? null : document.querySelector<HTMLElement>(`[data-beat="${place}"]`);
  const old = beat?.getBoundingClientRect();
  root.dataset.world = "off";
  window.dispatchEvent(new Event("resize"));
  if (beat && old && scrollY > 0) {
    // Same place, and as far into it as before.
    const r = beat.getBoundingClientRect(), into = place.endsWith(":read") ? clamp01(-old.top / old.height) * r.height : 0;
    scrollTo(0, r.top + scrollY + into);
  }
  if (!asked || kind === "reload" || kind === "back_forward") return;
  asked.scrollIntoView({ block: "start" });
  if (!loading) return;
  // Once more when everything is in, unless the visitor has set off already.
  const stop = new AbortController();
  for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(e, () => stop.abort(), { signal: stop.signal, passive: true });
  addEventListener("load", () => { asked.scrollIntoView({ block: "start" }); stop.abort(); }, { signal: stop.signal });
}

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
  // Goes up when the phone took the graphics away (it does, behind other apps) and the rooms are built again.
  const [run, setRun] = useState(0);
  // The still behind the page while the live picture is on its way: it follows where you are.
  const [spot, setSpot] = useState("");

  // Start once, straight away.
  useEffect(() => {
    const root = document.documentElement;
    const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const force = new URLSearchParams(location.search).has("3d");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!force && (calm || net?.saveData || typeof DecompressionStream === "undefined")) {
      toStills(seen.current);
      return;
    }
    let again = 0;
    const off = (why: string) => {
      if (why === "lost" && run < 5) {
        root.dataset.world = "wait";
        engine.current?.dispose();
        engine.current = null;
        again = window.setTimeout(() => setRun(run + 1), 500);
        return;
      }
      root.dataset.why = why;
      toStills(seen.current);
      if (force) console.warn("world off:", why);
      engine.current?.dispose(true);
      engine.current = null;
    };
    const el = canvas.current;
    if (!el) return;
    try {
      const w = createWorld(el, {
        first: seen.current || firstPlace(location.pathname),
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
        else if (name === "chair" && location.pathname === "/") router.push("/cv");
        else if (name === "radio") dispatchEvent(new Event("radio"));
        else if (name === "letter") document.querySelector<HTMLInputElement>("input[name=name]")?.focus();
        else {
          const p = projects.find((x) => x.object === name);
          if (p && location.pathname === "/") router.push(`/work/${p.slug}`);
        }
      };
      window.dispatchEvent(new Event("resize"));
      note(false);
    } catch (e) {
      if (/no webgl2|software/.test(String(e))) note(true);
      off("start");
    }
    return () => {
      clearTimeout(again);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [router, run]);

  // Follow the page: which place is on screen, and how far to the next.
  useEffect(() => {
    const beats = [...document.querySelectorAll<HTMLElement>("[data-beat]")];
    const places = beats.length ? beats.map((b) => b.dataset.beat!) : [firstPlace(path)];
    const root = document.documentElement;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    let queued = 0;
    let tone = "";
    let start = true;
    // Where on the page each place is reached, and where you start leaving it.
    let reach: number[] = [], leave: number[] = [];
    const measure = () => {
      const h = innerHeight, y = scrollY, off = root.dataset.world === "off";
      const tops = beats.map((b) => b.getBoundingClientRect().top + y);
      const flow = beats.map((b) => off || !("pin" in b.dataset));
      const end = Math.max(1, root.scrollHeight - h);
      reach = tops.map((t, i) => (i ? Math.min(end, Math.max(1, flow[i] ? t - h * (beats[i].dataset.beat!.includes(":") ? 0.3 : 0) : t)) : 0));
      leave = reach.map((r, i) => {
        const next = reach[i + 1];
        if (next === undefined) return Infinity;
        return flow[i + 1] ? Math.max(r, tops[i + 1] - h) : r + (next - r) * 0.26;
      });
    };
    const at = (y: number) => {
      let i = 0;
      reach.forEach((r, k) => { if (y >= r) i = k; });
      const end = reach[i + 1];
      return end === undefined || y <= leave[i] ? i : Math.min(i + 1, i + (y - leave[i]) / Math.max(1, end - leave[i]));
    };
    const read = () => {
      queued = 0;
      const y = scrollY, h = innerHeight, p = at(y), now = Math.round(p);
      const jump = start && seen.current !== "";
      if (start) engine.current?.route(places);
      engine.current?.go(p, jump);
      start = false;
      seen.current = places[now];
      if (root.dataset.world === "wait" && !seen.current.endsWith(":read")) setSpot(seen.current.replace(":next", ""));
      root.dataset.place = places[now].split(":")[0];
      const page = beats[now]?.dataset.beat?.endsWith(":read") ? beats[now] : null;
      // Past the last place the picture moves up with the page.
      const tail = reach.length - 1;
      engine.current?.tell({ lift: !page && beats[tail] && !("pin" in beats[tail].dataset) ? Math.max(0, (y - reach[tail]) / h) : 0 });
      if (page) { const r = page.getBoundingClientRect(); engine.current?.tell({ reading: clamp01((h - r.top) / (h + r.height)) }); }
      const next = roomTone(seen.current);
      if (next !== tone) {
        tone = next;
        root.style.setProperty("--room", tone);
        theme?.setAttribute("content", tone);
      }
      // Words stand still. They leave as you set off, and the next ones come as you arrive.
      beats.forEach((b, k) => {
        if (!("pin" in b.dataset)) return;
        const d = p - k, o = root.dataset.world === "off" ? 1 : clamp01(1 - (Math.abs(d) - (d < 0 ? 0.1 : 0.04)) / 0.22);
        if (b.dataset.o === o.toFixed(2)) return;
        b.dataset.o = o.toFixed(2);
        b.style.setProperty("--o", o.toFixed(3));
        b.style.setProperty("--y", `${(d < 0 ? (1 - o) * 14 : (o - 1) * 14).toFixed(1)}px`);
        b.toggleAttribute("data-gone", o < 0.05);
      });
    };
    const ask = () => { queued ||= requestAnimationFrame(read); };
    const again = () => { measure(); ask(); };
    measure();
    // Let the browser put the scroll back first, so going back returns straight to the same object.
    if (seen.current) queued = requestAnimationFrame(() => { queued = requestAnimationFrame(() => { measure(); read(); }); });
    else read();
    // Tabbing to words that are still waiting in the dark walks the camera over to them.
    const focus = (e: FocusEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-pin]");
      if (b && Number(b.dataset.o ?? 1) < 0.9 && (e.target as HTMLElement).matches(":focus-visible")) b.scrollIntoView({ block: "start" });
    };
    addEventListener("focusin", focus);
    // Links to a part of this same page go there directly, also when the address carries a ?query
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
    const heard = (e: Event) => engine.current?.tell((e as CustomEvent<News>).detail);
    const tall = new ResizeObserver(again);
    const main = document.querySelector("main");
    if (main) tall.observe(main);
    document.addEventListener("click", hop, true);
    addEventListener("room", heard);
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", again);
    return () => {
      tall.disconnect();
      removeEventListener("focusin", focus);
      document.removeEventListener("click", hop, true);
      removeEventListener("room", heard);
      removeEventListener("scroll", ask);
      removeEventListener("resize", again);
      cancelAnimationFrame(queued);
    };
  }, [path, run]);

  const still = (spot || first).replace(":", "-");
  // Ask for the first object with the page itself, not after the scripts have run.
  const [object] = useState(() => first.split(":")[0]);
  // …and the one you can see through its doorway.
  const early = [`${object}.bin`, `${OBJECTS[OBJECTS.indexOf(object as ObjectName) + 1]}.bin`, "contact.webp", ...(object === "lamp" ? ["sketch.webp"] : object === "journal" || object === "plant" ? ["pages.webp"] : [])];
  return (
    <div className="world" aria-hidden>
      {early.map((f) => (
        <link key={f} rel="preload" as="fetch" crossOrigin="anonymous" href={`/world/${f}`} media="(prefers-reduced-motion: no-preference)" />
      ))}
      <picture key={still}>
        <source media="(min-aspect-ratio: 1/1)" srcSet={`/world/still/${still}-wide.webp`} />
        <img src={`/world/still/${still}-tall.webp`} alt="" fetchPriority="high" decoding="sync" />
      </picture>
      <canvas key={run} ref={canvas} />
    </div>
  );
}
