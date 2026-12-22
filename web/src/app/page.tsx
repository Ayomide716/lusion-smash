import Link from "next/link";
import { projects, services, site, testimonials, workflow } from "@/content/site";
import { Beat } from "@/components/Beat";
import { ContactForm } from "@/components/ContactForm";
import { CopyEmail } from "@/components/CopyEmail";
import { Quotes } from "@/components/Quotes";
import { Services } from "@/components/Services";

export default function Home() {
  return (
    <>
      <Beat at="lamp" className="beat-hero" pin step={0.5} label="hello" still={false}>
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
          <Beat key={p.slug} at={p.object} label={`t-${p.slug}`} className="beat-work" pin step={0.56}>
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

      <Beat at="shelf" id="services" label="services-title" className="beat-rows" pin step={0.66}>
        <h2 id="services-title" className="t-lg">
          What I can make for you
        </h2>
        <Services items={services.map((s) => ({ ...s, like: projects.find((p) => p.slug === s.proof)?.title }))} />
      </Beat>

      <Beat at="steps" label="how-title" pin step={0.66}>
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
      </Beat>

      <Beat at="radio" label="said-title" pin step={0.66}>
        <h2 id="said-title" className="t-lg">
          What clients say
        </h2>
        <Quotes items={testimonials} />
      </Beat>

      <Beat at="chair" id="about" label="about-title" pin step={0.62}>
        <h2 id="about-title" className="t-lg">
          One person, start to finish
        </h2>
        <p className="t-body">
          I’m a developer in Lagos. I handle the design, the build, the payments and the launch, so you talk to one person from the first message to the day your site goes live.
        </p>
        <p className="acts">
          <Link href="/cv" className="link">
            Hiring? Open my résumé
          </Link>
        </p>
      </Beat>

      <Beat at="phone" id="contact" label="contact-title" pin step={0.62}>
        <h2 id="contact-title" className="t-xl">
          Tell me what you need.
        </h2>
        <p className="acts">
          <a href={site.whatsapp.href} target="_blank" rel="noreferrer" className="btn">
            Message me on WhatsApp
          </a>
          <Link href="/#write" className="link">
            Write to me here
          </Link>
        </p>
        <p className="t-body contact-mail">
          <CopyEmail />
        </p>
      </Beat>

      <Beat at="letter" id="write" label="form-title" className="beat-form">
        <h2 id="form-title" className="sr-only">
          Write to me
        </h2>
        <ContactForm />
      </Beat>
    </>
  );
}
