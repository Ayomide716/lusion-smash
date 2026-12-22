"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Testimonial } from "@/content/site";
import { tellRoom } from "@/world/tell";

const slide = (el: HTMLElement | null, i: number) => el?.scrollTo({ left: i * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** What clients said, one at a time. Swipe, press a name, or tap the radio: its needle follows. */
export function Quotes({ items }: { items: Testimonial[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [on, setOn] = useState(0);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const read = () => {
      const at = Math.round(el.scrollLeft / el.clientWidth);
      setOn(at);
      tellRoom({ quote: at });
    };
    // A tap on the radio tunes to the next one.
    const next = () => slide(el, (Math.round(el.scrollLeft / el.clientWidth) + 1) % items.length);
    el.addEventListener("scroll", read, { passive: true });
    addEventListener("radio", next);
    return () => {
      el.removeEventListener("scroll", read);
      removeEventListener("radio", next);
    };
  }, [items.length]);

  return (
    <div>
      <ul ref={row} className="quotes" tabIndex={0} aria-label="What clients say">
        {items.map((t) => (
          <li key={t.name}>
            <blockquote>{t.quote}</blockquote>
            <p>
              {t.name},{" "}
              {t.project ? (
                <Link href={`/work/${t.project}`}>{t.context}</Link>
              ) : (
                <a href={t.url} target="_blank" rel="noreferrer">
                  {t.context}
                </a>
              )}
            </p>
          </li>
        ))}
      </ul>
      <div className="quote-names">
        {items.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={on === i} onClick={() => slide(row.current, i)}>
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}
