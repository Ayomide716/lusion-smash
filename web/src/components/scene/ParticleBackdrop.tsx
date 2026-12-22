"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { markIntroDone } from "@/lib/scene-store";
import { SceneRoot } from "./SceneRoot";

/** The particle field, for the two pages that are about it: "How this site works" and the 404 game. */
export function ParticleBackdrop() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  useEffect(() => markIntroDone(), []);
  // On <body>, because a transformed ancestor would stop it covering the screen.
  return mounted ? createPortal(<SceneRoot />, document.body) : null;
}
