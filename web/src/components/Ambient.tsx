"use client";

import { useEffect } from "react";
import { startMood } from "@/lib/mood";

/** Asks for Lagos weather only when the footer that shows it is close. */
export function Ambient() {
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        startMood();
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(footer);
    return () => io.disconnect();
  }, []);
  return null;
}
