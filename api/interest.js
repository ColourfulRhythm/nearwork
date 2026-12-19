import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";

function registration(body) {
  if (body?.consent !== true) return null;
  const entry = {};
  for (const [key, max] of Object.entries({ name: 80, contact: 120, area: 40, company: 80 })) {
    const raw = key === "company" && body[key] === undefined ? "" : body[key];
    if (typeof raw !== "string" || raw.length > max || /[\x00-\x1f]/.test(raw)) return null;
    entry[key] = raw.trim();
    if (key !== "company" && entry[key].length < 2) return null;
  }

  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.contact);
  const digits = entry.contact.replace(/\D/g, "").length;
  const phone = /^\+?[\d ()-]+$/.test(entry.contact) && digits >= 10 && digits <= 15;
  if (!email && !phone) return null;
  if (!/\p{L}/u.test(entry.area) || /^\d|\b(street|st|road|rd|avenue|ave|close|crescent|way|boulevard)\b/i.test(entry.area)) return null;
  return { ...entry, consent: true, submittedAt: new Date().toISOString() };
}

export function createHandler(save) {
  return async function interest(req, res) {
    res.setHeader("Cache-Control", "no-store");
    if (req.headers.origin === "https://colourfulrhythm.github.io") {
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      if (req.method === "OPTIONS") {
        res.setHeader("Access-Control-Allow-Methods", "POST");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        return res.status(204).end();
      }
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).end();
    }
    if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) {
      return res.status(415).end();
    }
    if (Number(req.headers["content-length"]) > 8000) return res.status(413).end();

    let entry;
    try {
      entry = registration(req.body);
    } catch {
      return res.status(400).end();
    }
    if (!entry) return res.status(400).end();

    // Separate private objects avoid read/modify/write races. Never put PII in URLs.
    const id = randomUUID();
    try {
      await save(`registrations/${id}.json`, JSON.stringify(entry), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: false,
      });
    } catch {
      return res.status(503).json({ ok: false });
    }
    return res.status(201).json({ ok: true, id });
  };
}

export default createHandler(put);
