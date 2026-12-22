"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";

const links = [
  { href: "/#work", label: "Work" },
  { href: "/#services", label: "Services" },
  { href: "/#about", label: "About" },
  { href: "/cv", label: "Résumé" },
  { href: "/#contact", label: "Contact" },
];

/** My name and the menu. It steps aside while you read down and comes back when you scroll up. */
export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [was, setWas] = useState(path);
  if (was !== path) {
    setWas(path);
    setOpen(false);
  }

  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      bar.current?.toggleAttribute("data-away", y > last && y > 120);
      bar.current?.toggleAttribute("data-solid", y > 40);
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <>
      <header ref={bar} className="bar" data-open={open || undefined}>
        <Link href="/" className="bar-name" onClick={() => setOpen(false)}>
          {site.name}
        </Link>
        <nav aria-label="Main" className="bar-links">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
        <button ref={button} type="button" className="bar-menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
      </header>
      <div id="menu" className="menu" data-open={open || undefined} inert={!open}>
        <nav aria-label="Menu">
          {links.map((l, i) => (
            <Link key={l.href} href={l.href} style={{ transitionDelay: open ? `${80 + i * 35}ms` : "0ms" }} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
        <p>
          <a href={site.whatsapp.href} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          <a href={`mailto:${site.email}`}>Email</a>
          <a href={site.socials[0].href} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </p>
      </div>
    </>
  );
}
