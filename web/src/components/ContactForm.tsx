"use client";

import { useActionState, useEffect, type FormEvent } from "react";
import { sendMessage, type ContactState } from "@/app/actions/contact";
import { tellRoom } from "@/world/tell";

const initial: ContactState = { status: "idle" };

/** The letter in the room fills up as you write, and leaves when you send. */
const write = (e: FormEvent<HTMLFormElement>) => {
  const d = new FormData(e.currentTarget), n = (k: string) => String(d.get(k) ?? "").trim().length;
  tellRoom({ writing: Math.min(1, (n("name") ? 0.12 : 0) + (n("email") ? 0.1 : 0) + Math.min(0.78, n("message") / 110)) });
};

const away = () => tellRoom({ sent: true, writing: 1 });

export function ContactForm() {
  const [state, action, pending] = useActionState(sendMessage, initial);
  useEffect(() => {
    if (state.status === "success") tellRoom({ sent: true, writing: 1 });
    if (state.status === "ready") tellRoom({ writing: 1 });
    return () => void tellRoom({ sent: false, writing: 0 });
  }, [state.status]);
  const fields = state.status === "error" ? state.fields : undefined;
  const typed = state.status === "error" ? state.typed : undefined;

  if (state.status === "success")
    return (
      <div role="status" className="form sent">
        <h3 className="t-md">Message sent.</h3>
        <p className="t-body">Thanks for reaching out. I’ll reply within two working days.</p>
      </div>
    );

  if (state.status === "ready")
    return (
      <div role="status" className="form sent">
        <h3 className="t-md">Your message is written.</h3>
        <p className="t-body">One more tap sends it. Pick what suits you.</p>
        <p className="acts">
          <a href={state.whatsapp} onClick={away} target="_blank" rel="noreferrer" className="btn">
            Send on WhatsApp
          </a>
          <a href={state.mail} onClick={away} className="link">
            Send by email
          </a>
        </p>
      </div>
    );

  const bad = (k: "name" | "email" | "message") => ({ "aria-invalid": !!fields?.[k], "aria-describedby": fields?.[k] ? `${k}-error` : undefined });
  const why = (k: "name" | "email" | "message") => fields?.[k] && <span id={`${k}-error`} className="wrong">{fields[k]}</span>;

  return (
    <form action={action} onInput={write} noValidate className="form" aria-label="Send a message">
      <label>
        <span>Name</span>
        <input name="name" autoComplete="name" defaultValue={typed?.name} required {...bad("name")} />
        {why("name")}
      </label>
      <label>
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" defaultValue={typed?.email} required {...bad("email")} />
        {why("email")}
      </label>
      <label>
        <span>What do you need?</span>
        <textarea name="message" rows={3} defaultValue={typed?.message} required {...bad("message")} />
        {why("message")}
      </label>
      <div aria-hidden className="trap">
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p role="alert" className="wrong">
        {state.status === "error" ? state.message : ""}
      </p>
      <button type="submit" disabled={pending} className="btn btn-line">
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
