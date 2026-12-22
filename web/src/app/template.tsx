"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/useReducedMotion";

const mounts = { count: 0 };

/** Moving between pages is a quick, quiet fade. The first page is never hidden. */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [first] = useState(() => mounts.count === 0);
  useEffect(() => {
    mounts.count++;
  }, []);
  return (
    <motion.div initial={first || reduce ? false : { opacity: 0.2 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
