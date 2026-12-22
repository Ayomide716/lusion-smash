"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Testimonial } from "@/content/site";

/** What clients said, one at a time. Swipe, or press a name. */
export function Quotes({ items }: { items: Testimonial[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [on, setOn] = useState(0);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const read = () => setOn(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, []);

  const show = (i: number) => {
    const el = row.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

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
          <button key={t.name} type="button" aria-pressed={on === i} onClick={() => show(i)}>
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}
