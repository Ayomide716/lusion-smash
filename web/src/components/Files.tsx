"use client";

import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { tellRoom } from "@/world/tell";

/** The drawer's folders: press one and it lifts out of the drawer, with its page underneath. */
export function Files({ items }: { items: { name: string; page: ReactNode }[] }) {
  const id = useId();
  const [on, setOn] = useState(0);
  useEffect(() => {
    tellRoom({ file: on });
  }, [on]);
  const key = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const n = (on + d + items.length) % items.length;
    setOn(n);
    document.getElementById(`${id}-${n}`)?.focus();
  };
  return (
    <div className="files">
      <div role="tablist" aria-label="Résumé" className="tabs" onKeyDown={key}>
        {items.map((f, i) => (
          <button key={f.name} id={`${id}-${i}`} role="tab" type="button" aria-selected={on === i} aria-controls={`${id}-p${i}`} tabIndex={on === i ? 0 : -1} onClick={() => setOn(i)}>
            {f.name}
          </button>
        ))}
      </div>
      {items.map((f, i) => (
        <div key={f.name} id={`${id}-p${i}`} role="tabpanel" aria-labelledby={`${id}-${i}`} hidden={on !== i} className="file">
          {f.page}
        </div>
      ))}
    </div>
  );
}

