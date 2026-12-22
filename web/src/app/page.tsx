import Link from "next/link";
import { projects, services, site, testimonials, workflow } from "@/content/site";
import { Beat } from "@/components/Beat";
import { ContactForm } from "@/components/ContactForm";
import { CopyEmail } from "@/components/CopyEmail";
import { Quotes } from "@/components/Quotes";

export default function Home() {
  return (
    <>
      <Beat at="lamp" className="beat-hero" pin label="hello" still={false}>
        <h1 id="hello" className="t-xl">
          I’m Ayomide. I&nbsp;build websites, shops and apps that bring in customers.
        </h1>
        <p className="acts">
          <Link href="/#contact" className="btn">
            Start a project
          </Link>
          <Link href="/#work" className="link">
            See the work
          </Link>
        </p>
      </Beat>

      <div id="work">
        {projects.map((p) => (
          <Beat key={p.slug} at={p.object} label={`t-${p.slug}`} className="beat-work" pin>
            <h2 id={`t-${p.slug}`} className="t-lg">
              <Link href={`/work/${p.slug}`} className="plain">
                {p.title}
              </Link>
            </h2>
            <p className="t-md">{p.line}</p>
            <p className="acts">
              <Link href={`/work/${p.slug}`} className="link">
                See how it’s made<span className="sr-only">: {p.title}</span>
              </Link>
              {p.live ? (
                <a href={p.live} target="_blank" rel="noreferrer" className="link link-quiet">
                  {p.status === "Sample" ? "Try the sample" : "Open the site"}
                  <span className="sr-only">: {p.title}, in a new tab</span>
                </a>
              ) : (
                <span className="quiet">{p.status}</span>
              )}
            </p>
          </Beat>
        ))}
      </div>

      <Beat at="lamp:desk" id="services" label="services-title" className="beat-desk" pin>
        <h2 id="services-title" className="t-lg">
          What I can make for you
        </h2>
        <ul className="rows">
          {services.map((s) => {
            const proof = projects.find((p) => p.slug === s.proof);
            return (
              <li key={s.title}>
                <Link href={`/work/${s.proof}`}>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  <span className="quiet">Like {proof?.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Beat>

      <Beat at="lamp:read" label="how-title" className="beat-read" still={false} fade={false}>
        <div className="read-block">
          <h2 id="how-title" className="t-lg">
            How we’d work
          </h2>
          <ol className="steps">
            {workflow.map((w) => (
              <li key={w.title}>
                <h3>{w.title}</h3>
                <p>{w.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="read-block">
          <h2 className="t-lg">What clients say</h2>
          <Quotes items={testimonials} />
        </div>
        <div className="read-block" id="about">
          <h2 className="t-lg">One person, start to finish</h2>
          <p className="t-body">
            I’m a developer in Lagos. I handle the design, the build, the payments and the launch, so you talk to one person from the first message to the day your site goes live.
          </p>
          <p className="t-body">I test on ordinary Android phones and slow networks, because that’s how most people will meet your business.</p>
          <p className="acts">
            <Link href="/cv" className="link">
              Hiring? Read my résumé
            </Link>
          </p>
        </div>
      </Beat>

      <Beat at="phone" id="contact" label="contact-title" className="beat-contact" pin>
        <h2 id="contact-title" className="t-xl">
          Tell me what you need.
        </h2>
        <p className="acts">
          <a href={site.whatsapp.href} target="_blank" rel="noreferrer" className="btn">
            Message me on WhatsApp
          </a>
        </p>
        <p className="t-body contact-mail">
          <CopyEmail />
        </p>
      </Beat>

      <Beat at="phone:read" label="form-title" className="beat-read beat-form" fade={false} still={false}>
        <h2 id="form-title" className="t-lg">
          Or write to me here
        </h2>
        <ContactForm />
      </Beat>
    </>
  );
}
