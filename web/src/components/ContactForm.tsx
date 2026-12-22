"use client";

import { useActionState } from "react";
import { sendMessage, type ContactState } from "@/app/actions/contact";

const initial: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, action, pending] = useActionState(sendMessage, initial);
  const fields = state.status === "error" ? state.fields : undefined;

  if (state.status === "success")
    return (
      <div role="status" className="form sent">
        <h3 className="t-md">Message sent.</h3>
        <p className="t-body">Thanks for reaching out. I’ll reply within two working days.</p>
      </div>
    );

  const bad = (k: "name" | "email" | "message") => ({ "aria-invalid": !!fields?.[k], "aria-describedby": fields?.[k] ? `${k}-error` : undefined });
  const why = (k: "name" | "email" | "message") => fields?.[k] && <span id={`${k}-error`} className="wrong">{fields[k]}</span>;

  return (
    <form action={action} noValidate className="form" aria-label="Send a message">
      <label>
        <span>Name</span>
        <input name="name" autoComplete="name" required {...bad("name")} />
        {why("name")}
      </label>
      <label>
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" required {...bad("email")} />
        {why("email")}
      </label>
      <label>
        <span>What do you need?</span>
        <textarea name="message" rows={3} required {...bad("message")} />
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
