/** A section's title: the first half in ink, the second in the site's pink. */
export function SectionHeading({ id, title, italic, inverse = false }: { id: string; title: string; italic?: string; inverse?: boolean }) {
  const accent = inverse ? "underline decoration-current/35 decoration-[0.08em] underline-offset-[0.12em]" : "text-accent";
  return (
    <h2 id={id} className="max-w-3xl text-4xl leading-[1.02] font-bold tracking-[-0.04em] text-balance md:text-6xl">
      {title}
      {italic && <span className={accent}> {italic}</span>}
    </h2>
  );
}
