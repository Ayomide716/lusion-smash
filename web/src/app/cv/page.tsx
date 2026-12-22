import type { Metadata } from "next";
import { experience, projects, site, skills } from "@/content/site";
import Link from "next/link";
import { Beat } from "@/components/Beat";
import { Files } from "@/components/Files";

export const metadata: Metadata = {
  title: "Résumé",
  description: `Résumé of ${site.name}, ${site.role}.`,
};

const pages = [
  {
    name: "Experience",
    page: experience.map((job) => (
      <div key={job.company}>
        <h2>
          {job.role}, {job.company}
        </h2>
        <p className="quiet">{job.period}</p>
        <p>{job.summary}</p>
      </div>
    )),
  },
  {
    name: "Projects",
    page: (
      <ul>
        {projects.map((p) => (
          <li key={p.slug}>
            <Link href={`/work/${p.slug}`}>{p.title}</Link>
            <p>{p.tagline}</p>
          </li>
        ))}
      </ul>
    ),
  },
  {
    name: "Skills",
    page: (
      <dl>
        {skills.map((s) => (
          <div key={s.group}>
            <dt>{s.group}</dt>
            <dd>{s.items.join(", ")}</dd>
          </div>
        ))}
      </dl>
    ),
  },
];

/** The résumé is a drawer with three folders. The paper version underneath is what prints. */
export default function CV() {
  return (
    <>
      <Beat at="chair:file" className="beat-cv" label="cv" still={false}>
        <h1 id="cv" className="t-lg">
          {site.name}
        </h1>
        <p className="t-md">
          {site.role}
          <br />
          {site.location}
        </p>
        <p className="acts">
          <a href="/ayomide-famoyegun-resume.pdf" download className="btn">
            Download the PDF
          </a>
          <a href={`mailto:${site.email}`} className="link">
            Email me
          </a>
        </p>
        <Files items={pages} />
      </Beat>
      <div className="paper">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-black/10 pb-8">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight">{site.name}</h1>
            <p className="mt-1 text-lg text-black/60">{site.role}</p>
          </div>
          <div className="text-right text-sm text-black/70">
            <p>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </p>
            <p>{site.location}</p>
            <p>
              <a href={site.url}>{site.url.replace(/^https?:\/\//, "")}</a>
            </p>
          </div>
        </header>

        <section className="mt-8">
          <h2 className="text-base font-semibold text-black/60">Summary</h2>
          <p className="mt-3">{site.pitch}</p>
        </section>

        <section className="mt-8">
          <h2 className="text-base font-semibold text-black/60">Experience</h2>
          <ul className="mt-4 space-y-5">
            {experience.map((job) => (
              <li key={job.company}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">
                    {job.role}, {job.company}
                  </h3>
                  <span className="text-sm text-black/60">{job.period}</span>
                </div>
                <p className="mt-1 text-black/75">{job.summary}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="text-base font-semibold text-black/60">Selected projects</h2>
          <ul className="mt-4 space-y-3">
            {projects.map((p) => (
              <li key={p.slug}>
                <span className="font-semibold">{p.title}</span>: {p.tagline}{" "}
                <span className="text-black/55">
                  ({p.metrics[0].value} {p.metrics[0].label})
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="text-base font-semibold text-black/60">Skills</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {skills.map((s) => (
              <div key={s.group}>
                <dt className="font-semibold">{s.group}</dt>
                <dd className="text-black/75">{s.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
