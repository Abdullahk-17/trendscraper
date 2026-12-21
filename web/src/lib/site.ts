// Edit these before showing the site to clients.
export const site = {
  name: "Trendrail",
  contactEmail: "", // e.g. "hello@yourdomain.com" — the sample-report buttons use it
  whatsapp: "",     // e.g. "923001234567" (country code, no +)
};

export function contactHref(subject = "Trendrail sample report") {
  if (site.whatsapp) return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(subject)}`;
  if (site.contactEmail) return `mailto:${site.contactEmail}?subject=${encodeURIComponent(subject)}`;
  return "/dashboard";
}
