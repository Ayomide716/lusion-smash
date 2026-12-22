"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";

/** The email address, plus a button that copies it. */
export function CopyEmail() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
    } catch {
      return; // clipboard blocked: the mailto link still works
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <span className="mail">
      <a href={`mailto:${site.email}`}>{site.email}</a>
      <button type="button" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Email address copied" : ""}
      </span>
    </span>
  );
}
