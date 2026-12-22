import { site } from "@/content/site";
import { ContactForm } from "@/components/ContactForm";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { ChatIcon } from "@/components/ChatIcon";
import { CopyEmail } from "@/components/CopyEmail";
import { ReplyTime } from "@/components/ReplyTime";


export function Contact() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="relative isolate scroll-mt-24 overflow-x-clip"
    >
      <div className="bg-accent py-24 text-on-accent md:py-40">
      <div className="container-page relative grid gap-12 lg:grid-cols-2">
        <div>
          <SectionHeading id="contact-title" title="Tell me what you need." italic="Let's talk." inverse />
          <Reveal>
            <p className="mt-6 max-w-md text-lg opacity-80">
              I&apos;m available for freelance projects and open to full-time roles. The fastest way to reach me is
              WhatsApp, or use the form or email.
            </p>
            <div className="mt-8">
              <a
                href={site.whatsapp.href}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex h-14 items-center gap-3 rounded-full bg-canvas px-7 font-medium text-fg transition-colors duration-300 hover:bg-fg hover:text-canvas"
              >
                <span className="text-accent">
                  <ChatIcon />
                </span>
                Chat on WhatsApp
                <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  ↗
                </span>
              </a>
            </div>
            <ReplyTime className="mt-4 opacity-85" />
            <dl className="mt-10 space-y-5 text-sm">
              <div>
                <dt className="text-sm opacity-80">Email</dt>
                <dd className="mt-1 text-lg">
                  <CopyEmail />
                </dd>
              </div>
              <div>
                <dt className="text-sm opacity-80">WhatsApp</dt>
                <dd className="mt-1 text-lg">
                  <a href={site.whatsapp.href} target="_blank" rel="noreferrer" className="underline decoration-current/40 underline-offset-4 hover:decoration-current">
                    {site.whatsapp.display}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-sm opacity-80">Based in</dt>
                <dd className="mt-1 text-lg">{site.location}</dd>
              </div>
            </dl>
          </Reveal>
        </div>
        <Reveal className="relative rounded-3xl bg-panel/90 p-6 text-fg shadow-[0_40px_120px_-40px_rgb(80_7_36/0.55)] backdrop-blur-xl md:p-8">
          <ContactForm />
        </Reveal>
      </div>
      </div>
    </section>
  );
}
