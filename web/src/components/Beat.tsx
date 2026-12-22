import type { CSSProperties, ReactNode } from "react";

/**
 * One place on the walk, and the words that belong to it. Pinned words stand
 * still at the foot of the screen while the room moves, and give way to the
 * next ones; `step` is how much scrolling it takes to walk on, in screens.
 * The still inside only shows where the live scene can't run.
 */
export function Beat({ at, id, label, children, className = "", pin = false, still = true, step }: { at: string; id?: string; label?: string; children: ReactNode; className?: string; pin?: boolean; still?: boolean; step?: number }) {
  const file = at.replace(":next", "").replace(":", "-");
  return (
    <section id={id} aria-labelledby={label} data-beat={at} {...(pin ? { "data-pin": "" } : {})} className={`beat ${className}`} style={step ? ({ "--step": step } as CSSProperties) : undefined}>
      {still && (
        <picture className="beat-still">
          <source media="(min-aspect-ratio: 1/1)" srcSet={`/world/still/${file}-wide.webp`} />
          <img src={`/world/still/${file}-tall.webp`} alt="" loading="lazy" decoding="async" />
        </picture>
      )}
      <div className="words">
        <div className="say">{children}</div>
      </div>
    </section>
  );
}
