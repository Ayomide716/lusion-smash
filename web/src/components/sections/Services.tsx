import Link from "next/link";
import { projects, services, workflow } from "@/content/site";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";

export function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="container-page scroll-mt-20 py-20 md:py-32">
      <SectionHeading id="services-title" title="What I can" italic="build for you." />

      <ul className="mt-12 grid gap-4 md:grid-cols-2 md:gap-5">
        {services.map((s) => {
          const proof = projects.find((p) => p.slug === s.proof);
          return (
            <li key={s.title}>
              <Reveal className="h-full">
                <div className="flex h-full flex-col rounded-3xl border border-line bg-panel p-6 md:p-8">
                  <h3 className="text-2xl font-bold tracking-tight md:text-3xl">{s.title}</h3>
                  <p className="mt-3 text-fg/75">{s.body}</p>
                  <ul className="mt-6 space-y-1.5 text-fg/90">
                    {s.includes.map((item) => (
                      <li key={item} className="flex gap-2.5">
                        <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  {proof && (
                    <p className="mt-auto pt-8 text-sm text-muted">
                      Made one like it:{" "}
                      <Link
                        href={`/work/${proof.slug}`}
                        className="font-medium text-fg underline decoration-accent/50 decoration-2 underline-offset-4 hover:decoration-accent"
                      >
                        {proof.title}
                      </Link>
                    </p>
                  )}
                </div>
              </Reveal>
            </li>
          );
        })}
      </ul>

      <h3 className="mt-20 text-2xl font-bold tracking-[-0.03em] md:mt-28 md:text-3xl">How we&apos;d work together</h3>
      <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {workflow.map((step, i) => (
          <li key={step.title} className="border-t border-line pt-5">
            <Reveal delay={i * 0.05}>
              <p className="flex items-baseline gap-3 text-xl font-semibold tracking-tight">
                <span className="text-accent tabular-nums">{i + 1}</span>
                {step.title}
              </p>
              <p className="mt-2 text-fg/75">{step.body}</p>
            </Reveal>
          </li>
        ))}
      </ol>

      <div className="mt-14 flex flex-wrap items-center gap-5">
        <Link
          href="/#contact"
          className="inline-flex h-14 items-center rounded-full bg-accent px-7 font-medium text-on-accent transition-colors duration-300 hover:bg-fg hover:text-canvas"
        >
          Start a project
        </Link>
        <p className="max-w-sm text-sm text-muted">Tell me what you need and I&apos;ll reply with a plan and a fixed quote.</p>
      </div>
    </section>
  );
}
