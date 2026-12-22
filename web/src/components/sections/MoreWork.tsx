import { moreWork, site } from "@/content/site";

export function MoreWork() {
  const github = site.socials.find((s) => s.label === "GitHub")?.href;
  return (
    <section id="more-work" aria-labelledby="more-title" className="container-page pt-20 md:pt-32">
      <h2 id="more-title" className="text-2xl font-bold tracking-[-0.03em] md:text-3xl">
        More sites for clients
      </h2>
      <ul className="mt-6 border-t border-line">
        {moreWork.map((w) => (
          <li key={w.url}>
            <a href={w.url} target="_blank" rel="noreferrer" className="group flex flex-col gap-1 border-b border-line py-6 md:flex-row md:items-baseline md:gap-8 md:py-7">
              <span className="font-display text-2xl font-bold tracking-tight transition-colors duration-300 group-hover:text-accent md:w-1/3 md:text-3xl">{w.title}</span>
              <span className="flex-1 text-fg/75">{w.note}</span>
              <span className="mt-1 text-sm font-medium text-accent md:mt-0">
                {w.url.replace(/^https?:\/\//, "")} <span aria-hidden>↗</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {github && (
        <p className="mt-6 text-fg/75">
          For developers, more code is on{" "}
          <a href={github} target="_blank" rel="noreferrer" className="font-medium text-fg underline decoration-accent/50 decoration-2 underline-offset-4 hover:decoration-accent">
            GitHub
          </a>
          .
        </p>
      )}
    </section>
  );
}
