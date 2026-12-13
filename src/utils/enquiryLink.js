// WA-LINK-1 (owner, 2026-12-06): the WhatsApp message a buyer sends from a car page ends with
// "Found on Drevo: <car link>?e=<ref>". The seller then knows where the buyer came from, and
// tapping the link while signed in opens that lead in their CRM and marks it contacted
// (open_enquiry_ref, migration 20261206c). The buyer, or anyone else, just sees the car.
// The ref is random and says nothing about the buyer.
import { SITE_URL } from "../config/site";
import { withDrevoLink } from "./drevoLink";
import { routeForProfile } from "../hooks/useRoleRedirect";
import { isPremiumSalesman, linkedPremiumOptedIn } from "./salesmanPlan";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
export const WA_REF_RE = /^[A-Za-z0-9]{10,24}$/;

export function newWaRef(len = 12) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

// Always the main domain: that is where sellers are signed in (a dealer subdomain has
// its own storage, so a seller would arrive signed out there).
export function enquiryCarLink(car, ref) {
  return `${SITE_URL}/showroom/${car.slug || car.id}${ref ? `?e=${ref}` : ""}`;
}

export function waEnquiryMessage({ name, car, variant, priceText, link }) {
  // No name since the form went (WA-NOFORM, 2026-12-09): never "Hi, I'm ." with a blank.
  const who = String(name || "").trim();
  const head = `${who ? `Hi, I'm ${who}. I'm` : "Hi, I'm"} interested in the ${car.brand} ${car.model}${variant ? ` ${variant}` : ""}${priceText ? ` listed at ${priceText}` : ""}.`;
  return withDrevoLink(head, link);
}

const DASHBOARD_ROLES = ["dealer", "owner", "manager", "admin"];

// Where a seller works this lead. null = not a seller surface (stay on the car).
export function leadPathFor(profile, leadId) {
  if (!profile?.role || !leadId) return null;
  const q = `lead=${encodeURIComponent(leadId)}`;
  if (DASHBOARD_ROLES.includes(profile.role)) return `/dashboard/crm?${q}`;
  if (profile.role !== "salesman") return null;
  const home = profile.dealer_id && linkedPremiumOptedIn() && isPremiumSalesman(profile)
    ? "/salesman-premium"
    : routeForProfile(profile);
  if (home === "/salesman-premium" || home === "/salesman-lite") return `${home}/leads?${q}`;
  if (home === "/salesman") return `/salesman?${q}`;
  return null;
}
