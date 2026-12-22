"use server";

import { headers } from "next/headers";
import { site } from "@/content/site";

export type ContactState =
  | { status: "idle" }
  | { status: "success" }
  /** The message couldn't be sent from here, so it is handed over written out, one tap from sent. */
  | { status: "ready"; whatsapp: string; mail: string }
  /** `typed` gives back what was written, because the form empties itself after every answer. */
  | { status: "error"; message: string; typed: Record<"name" | "email" | "message", string>; fields?: Partial<Record<"name" | "email" | "message", string>> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;

// Best-effort per-instance limiter. Serverless instances don't share memory,
// so this blunts bursts rather than guaranteeing a global limit.
const hits = new Map<string, number[]>();

function rateLimited(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function sendMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  // Honeypot: real users never see or fill this field.
  if (String(form.get("company") ?? "").length > 0) return { status: "success" };

  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const message = String(form.get("message") ?? "").trim();

  const typed = { name, email, message };
  const fields: NonNullable<Extract<ContactState, { status: "error" }>["fields"]> = {};
  if (name.length < 2 || name.length > 100) fields.name = "Please enter your name.";
  if (!EMAIL.test(email) || email.length > 200) fields.email = "Please enter a valid email address.";
  if (message.length < 10 || message.length > 5000) fields.message = "Please write at least a sentence (10+ characters).";
  if (Object.keys(fields).length > 0) {
    return { status: "error", message: "A couple of fields need another look.", typed, fields };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) {
    return { status: "error", message: "Too many messages. Please try again in a few minutes.", typed };
  }

  const to = process.env.CONTACT_TO_EMAIL ?? site.email;
  if (await deliver(to, name, email, message)) return { status: "success" };

  // Never claim a message was sent when it wasn't, and never lose one: hand it back written out.
  const text = `Hi ${site.shortName}, I'm ${name}. ${message}\n\nMy email: ${email}`;
  return {
    status: "ready",
    whatsapp: `${site.whatsapp.href.split("?")[0]}?text=${encodeURIComponent(text)}`,
    mail: `mailto:${to}?subject=${encodeURIComponent(`New message from ${name}`)}&body=${encodeURIComponent(text)}`,
  };
}

/** Sends the message to the inbox. False when it can't, for any reason. */
async function deliver(to: string, name: string, email: string, message: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL ?? "Portfolio <onboarding@resend.dev>",
        to: [to],
        reply_to: email,
        subject: `New message from ${name.replace(/\s+/g, " ")}`,
        text: `${message}\n\n${name}\n${email}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("[contact] Resend refused", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[contact] Resend not reached", e instanceof Error ? e.name : "unknown");
    return false;
  }
}
