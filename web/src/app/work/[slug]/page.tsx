import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { projects, site, testimonials } from "@/content/site";
import { Beat } from "@/components/Beat";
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
    openGraph: { type: "article", title: `${project.title}, ${site.name}`, description: project.tagline, images: [{ url: `/og/${slug}.jpg`, width: 1200, height: 630, alt: `${project.title}: ${project.tagline}` }] },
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
    <article key={project.slug}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Beat at={`${project.object}:close`} className="beat-hero beat-case" label="case" pin still={false}>
        <h1 id="case" className="t-xl curtain">
          <span>{project.title}</span>
        </h1>
        <p className="t-md curtain curtain-2">
          <span>{project.tagline}</span>
        </p>
        <p className="acts curtain curtain-3">
          <span>
            {project.live ? (
              <a href={project.live} target="_blank" rel="noreferrer" className="btn">
                {project.status === "Sample" ? "Try the sample" : "Open the site"}
              </a>
            ) : (
              <span className="quiet">{project.status}</span>
            )}
          </span>
        </p>
      </Beat>

      <Beat at={`${project.object}:read`} className="beat-read beat-story" fade={false} still={false}>
        <div className="story">
          <div className="story-shot">{project.image && <ProjectVisual project={project} />}</div>
          <div className="story-words">
            <div className="read-block">
              <h2 className="t-lg">The problem</h2>
              <p className="t-body">{project.problem}</p>
            </div>
            <div className="read-block">
              <h2 className="t-lg">What I did</h2>
              <ul className="plain-list">
                {project.approach.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
            <div className="read-block">
              <h2 className="t-lg">Choices that mattered</h2>
              <dl className="choices">
                {project.decisions.map((d) => (
                  <div key={d.title}>
                    <dt>{d.title}</dt>
                    <dd>{d.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="read-block">
              <h2 className="t-lg">Where it stands</h2>
              <p className="t-body">{project.outcome}</p>
              {quote && (
                <figure className="said">
                  <blockquote>{quote.quote}</blockquote>
                  <figcaption>{quote.name}</figcaption>
                </figure>
              )}
              <p className="acts">
                {project.links.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="link">
                    {l.label}
                  </a>
                ))}
              </p>
              <p className="quiet made-with">
                {project.role}, {project.year}. Made with {project.stack.join(", ")}.
              </p>
            </div>
          </div>
        </div>
      </Beat>

      <Beat at={`${next.object}:next`} className="beat-last" label="next" fade={false}>
        <p className="quiet">Next</p>
        <h2 id="next" className="t-lg">
          <Link href={`/work/${next.slug}`} className="plain">
            {next.title}
          </Link>
        </h2>
        <p className="t-md">{next.line}</p>
        <p className="acts">
          <Link href={`/work/${next.slug}`} className="link">
            See how it’s made<span className="sr-only">: {next.title}</span>
          </Link>
          <Link href="/#work" className="link link-quiet">
            All work
          </Link>
        </p>
      </Beat>
    </article>
  );
}
