"use client";

import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { ChatIcon } from "@/components/ChatIcon";
import { useOnline } from "@/components/ReplyTime";

/**
 * Phones only: a WhatsApp button that slides in once you scroll past the hero,
 * and steps aside when the Contact section (which has its own) is on screen.
 */
export function WhatsAppFloat() {
  const [show, setShow] = useState(false);
  const online = useOnline();

  useEffect(() => {
    let pastHero = false;
    let atContact = false;
    const update = () => setShow(pastHero && !atContact);
    const onScroll = () => {
      // Never over the work table, where the project cards sit at the bottom of the screen.
      const table = document.getElementById("table");
      pastHero = table ? table.getBoundingClientRect().bottom < window.innerHeight * 0.4 : window.scrollY > window.innerHeight * 0.6;
      update();
    };
    const contact = document.getElementById("contact");
    const io = contact
      ? new IntersectionObserver(([e]) => {
          atContact = e.isIntersecting;
          update();
        })
      : null;
    if (contact) io?.observe(contact);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  return (
    <a
      href={site.whatsapp.href}
      target="_blank"
      rel="noreferrer"
      aria-hidden={!show}
      tabIndex={show ? undefined : -1}
      className={`fixed right-4 bottom-4 z-40 inline-flex size-13 items-center justify-center rounded-full bg-accent text-on-accent transition-[translate,opacity] duration-500 ease-out-expo md:hidden print:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-24 opacity-0"
      }`}
    >
      <span className="relative">
        <ChatIcon />
        {online && (
          <span aria-label="Online now" className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-400 ring-2 ring-accent" />
        )}
      </span>
      <span className="sr-only">Chat on WhatsApp</span>
    </a>
  );
}
