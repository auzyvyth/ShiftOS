// Text people typed (a dealership or person's name) going into an email: as HTML, and as the sender's name.
// Used by invites, create-salesman, send-document and send-signup-reminder.
export const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// The part before <address> in "From", and one-line subjects: no quotes, brackets or line breaks.
export const senderName = (v: unknown, fallback = "Drevo") =>
  String(v ?? "").replace(/[\r\n<>"@,;:\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || fallback;
