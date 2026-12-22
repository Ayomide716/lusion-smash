import type { ReactNode } from "react";

/**
 * One screen of the page and the place in the room that goes with it.
 * Pinned words hold still while the room moves, and give way to the next ones.
 * The still inside only shows where the live scene can't run.
 */
export function Beat({ at, id, label, children, className = "", fade = true, pin = false, still = true }: { at: string; id?: string; label?: string; children: ReactNode; className?: string; fade?: boolean; pin?: boolean; still?: boolean }) {
  const file = at.replace(":next", "").replace(":", "-");
  return (
    <section id={id} aria-labelledby={label} data-beat={at} {...(fade ? { "data-fade": "" } : {})} {...(pin ? { "data-pin": "" } : {})} className={`beat ${className}`}>
      {still && (
        <picture className="beat-still">
          <source media="(min-aspect-ratio: 1/1)" srcSet={`/world/still/${file}-wide.webp`} />
          <img src={`/world/still/${file}-tall.webp`} alt="" loading="lazy" decoding="async" />
        </picture>
      )}
      <div className="words">{children}</div>
    </section>
  );
}
