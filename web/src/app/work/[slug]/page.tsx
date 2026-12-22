import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { projects, site, testimonials } from "@/content/site";
import { Reveal } from "@/components/Reveal";
import { CountUp } from "@/components/motion/CountUp";
import { ProjectVisual } from "@/components/ProjectVisual";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.tagline,
    openGraph: { type: "article", title: `${project.title}, ${site.name}`, description: project.tagline },
  };
}

export default async function CaseStudy({ params }: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const index = projects.findIndex((p) => p.slug === slug);
  if (index === -1) notFound();
  const project = projects[index];
  const next = projects[(index + 1) % projects.length];
  const quote = testimonials.find((t) => t.project === project.slug);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.tagline,
    url: `${site.url}/work/${project.slug}`,
    dateCreated: project.year,
    creator: { "@type": "Person", "@id": `${site.url}/#person`, name: site.name },
    keywords: project.stack.join(", "),
    ...(project.image && { image: `${site.url}${project.image.src}` }),
    ...(project.live && { sameAs: project.live }),
  };

  return (
    <article className="container-page pt-36 pb-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div>
        <Reveal>
          <Link href="/#work" className="text-sm text-muted hover:text-fg">
            ← All work
          </Link>
          <div className="mt-6 grid items-center gap-4 md:mt-2 md:grid-cols-2 md:gap-8">
            <div>
              <p className="inline-flex rounded-full border border-line px-3 py-1 text-sm font-medium text-fg/80">{project.status}</p>
              <h1 className="mt-5 text-[clamp(2.75rem,11vw,6rem)] leading-[0.95] font-bold tracking-[-0.05em] text-balance md:text-[clamp(3rem,6.4vw,6rem)]">
                {project.title}
              </h1>
              <p className="mt-5 max-w-2xl text-xl text-balance text-fg/80 md:text-2xl">{project.tagline}</p>
            </div>
            {/* The project's object from the table on the home page. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/table/${project.object}.webp`} alt="" width={900} height={760} className="table-art -order-1 w-full md:order-none" />
          </div>
        </Reveal>

        <Reveal className="border border-line bg-panel mt-8 grid gap-6 rounded-3xl p-6 sm:grid-cols-3 md:p-8">
          <div>
            <p className="text-sm text-muted">Role</p>
            <p className="mt-2">{project.role}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Year</p>
            <p className="mt-2">{project.year}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Stack</p>
            <p className="mt-2">{project.stack.join(", ")}</p>
          </div>
        </Reveal>
      </div>

      <div className="mt-24 grid gap-16 md:grid-cols-12">
        {(project.image || project.live) && (
          // Stays in view beside the story while you read it.
          <div className="md:col-span-4 md:col-start-1">
            <Reveal className="md:sticky md:top-28">
              <div className={project.image ? "mx-auto w-[70%] max-w-[20rem] md:w-full" : ""}>
                <ProjectVisual project={project} size="hero" />
              </div>
            </Reveal>
          </div>
        )}
        <div className="space-y-16 md:col-span-7 md:col-start-6">
          <Reveal>
            <h2 className="text-lg font-semibold text-accent">The problem</h2>
            <p className="mt-4 text-2xl leading-snug text-fg/90">{project.problem}</p>
          </Reveal>
          <Reveal>
            <h2 className="text-lg font-semibold text-accent">Approach</h2>
            <ol className="mt-4 space-y-4 text-lg text-fg/80">
              {project.approach.map((step, i) => (
                <li key={step} className="flex gap-4">
                  <span className="font-mono text-sm text-muted">0{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal>
            <h2 className="text-lg font-semibold text-accent">Key decisions</h2>
            <div className="mt-4 space-y-4">
              {project.decisions.map((d) => (
                <div key={d.title} className="border border-line bg-panel rounded-3xl p-6">
                  <h3 className="text-lg font-semibold">{d.title}</h3>
                  <p className="mt-2 text-fg/70">{d.body}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>

      <div className="mt-24">
        <Reveal>
          <h2 className="text-lg font-semibold text-accent">Outcome</h2>
          <p className="mt-4 max-w-3xl text-3xl leading-tight font-semibold tracking-tight text-balance md:text-4xl">
            {project.outcome}
          </p>
          {project.links.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-3">
              {project.links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex h-12 items-center gap-2 rounded-full bg-fg px-6 text-sm font-medium text-canvas transition-colors duration-300 hover:bg-accent"
                >
                  {l.label}
                  <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    ↗
                  </span>
                </a>
              ))}
            </div>
          )}
        </Reveal>
        {quote && (
          <Reveal className="mt-12">
            <figure className="border border-line bg-panel relative overflow-hidden rounded-3xl p-8 md:p-10">
              <span aria-hidden className="pointer-events-none absolute top-6 left-6 font-display text-[7rem] leading-[0.75] text-accent/25 select-none">
                “
              </span>
              <blockquote className="relative mt-14 max-w-3xl font-display text-xl leading-snug font-medium tracking-tight text-balance md:text-3xl">
                {quote.quote}
              </blockquote>
              <figcaption className="relative mt-6 text-sm">
                <span className="font-semibold">{quote.name}</span>
                <span className="text-muted"> · {quote.context}</span>
              </figcaption>
            </figure>
          </Reveal>
        )}
        <ul className="mt-12 grid gap-5 sm:grid-cols-3">
          {project.metrics.map((m, i) => (
            <li key={m.label}>
              <Reveal delay={i * 0.06} className="border border-line bg-panel h-full rounded-3xl p-6">
                <CountUp value={m.value} className="block font-display text-5xl font-bold text-accent" />
                <p className="mt-2 text-fg/70">{m.label}</p>
              </Reveal>
            </li>
          ))}
        </ul>

        <Link
          href={`/work/${next.slug}`}
          className="group mt-24 flex items-end justify-between gap-6 border-t border-line pt-10"
        >
          <span>
            <span className="text-sm text-muted">Next project</span>
            <span className="mt-3 block text-4xl font-semibold tracking-tight transition-colors group-hover:text-accent md:text-6xl">
              {next.title}
            </span>
          </span>
          <span aria-hidden className="text-4xl transition-transform duration-500 ease-out-expo group-hover:translate-x-2">
            →
          </span>
        </Link>
      </div>
    </article>
  );
}
