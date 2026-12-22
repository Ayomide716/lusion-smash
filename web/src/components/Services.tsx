"use client";

import Link from "next/link";
import { tellRoom } from "@/world/tell";

type Row = { title: string; body: string; proof: string; like?: string };

/** What I make. Each row lights its own opening on the shelf. */
export function Services({ items }: { items: Row[] }) {
  return (
    <ul className="rows" onPointerLeave={() => tellRoom({ service: -1 })}>
      {items.map((s, i) => (
        <li key={s.title}>
          <Link href={`/work/${s.proof}`} onPointerEnter={() => tellRoom({ service: i })} onPointerDown={() => tellRoom({ service: i })} onFocus={() => tellRoom({ service: i })}>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
            <span className="sr-only">Like {s.like}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
