import Link from "next/link";
import { principles, site, skills } from "@/content/site";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="container-page scroll-mt-20 py-20 md:py-32">
      <div className="grid gap-10 md:grid-cols-12 md:gap-14">
        <div className="md:col-span-5">
          <SectionHeading id="about-title" title="One person," italic="start to finish." />
        </div>
        <Reveal className="space-y-5 text-lg text-fg/80 md:col-span-7 md:pt-2">
          <p>
            I&apos;m {site.shortName}, a developer in Lagos. I handle the design, the build, the payments and the
            launch, so you talk to one person from the first message to the day your site goes live.
          </p>
          <p>
            I test on ordinary Android phones and slow networks, because that is how most people will meet your
            business.
          </p>
        </Reveal>
      </div>

      <Reveal className="mt-14 md:mt-20">
        <ul className="grid gap-8 border-t border-line pt-8 md:grid-cols-3 md:gap-10">
          {principles.map((p) => (
            <li key={p.title}>
              <h3 className="text-xl font-semibold tracking-tight">{p.title}</h3>
              <p className="mt-2 text-fg/75">{p.body}</p>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal className="mt-14 rounded-3xl border border-line bg-surface p-6 md:mt-20 md:p-9">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-xl font-semibold tracking-tight">Hiring? Here is what I work with.</h3>
          <Link href="/cv" className="inline-flex h-11 items-center rounded-full bg-fg px-5 text-sm font-medium text-canvas transition-colors duration-300 hover:bg-accent hover:text-on-accent">
            View my résumé
          </Link>
        </div>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {skills.map((s) => (
            <div key={s.group}>
              <h4 className="text-sm text-muted">{s.group}</h4>
              <ul className="mt-3 space-y-1.5 text-fg/90">
                {s.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
