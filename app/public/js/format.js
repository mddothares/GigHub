// One label map for the whole app so both sides always see the same words (NFR-31, PRD section 8).
export const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const labels = {
  type: { part_time: "Part-time", full_time: "Full-time", temporary: "Temporary", internship: "Internship", freelance: "Freelance", contract: "Contract", one_time_gig: "One-time gig", seasonal: "Seasonal" },
  structure: { hourly: "/ hour", daily: "/ day", weekly: "/ week", monthly: "/ month", fixed: "fixed" },
  structureName: { hourly: "Hourly", daily: "Daily", weekly: "Weekly", monthly: "Monthly", fixed: "Fixed" },
  method: { cash: "Cash", bkash: "bKash", nagad: "Nagad", bank_transfer: "Bank transfer", other: "Other agreed method" },
  locType: { business_premises: "At the business", other_place: "Other agreed place", online: "Online", private_home: "Private home" },
  locIcon: { business_premises: "ph-storefront", other_place: "ph-map-pin", online: "ph-globe-simple", private_home: "ph-house-line" },
  arrangement: { on_site: "On-site", remote: "Remote", hybrid: "Hybrid" },
  report: { unsafe_place: "Unsafe place", illegal_task: "Illegal task", deceptive_listing: "Misleading listing", non_payment: "Non-payment", harassment: "Harassment", other: "Other" },
  reportStatus: { open: "Open", under_review: "Under review", escalated: "Escalated to IUB", closed: "Closed" },
  application: { applied: "Applied", selected: "Selected", not_selected: "Not selected", withdrawn: "Withdrawn" },
  completion: { pending: "Pending confirmation", confirmed: "Confirmed", rejected: "Sent back" },
  payment: { paid: "Paid", not_paid: "Not paid" },
  verification: { pending: "Pending verification", verified: "Verified", rejected: "Rejected", revoked: "Revoked" },
  role: { student: "Student", business: "Business", company: "Company", admin: "Admin", university: "University" },
};

export const AREAS = ["Bashundhara", "Gulshan", "Banani", "Dhanmondi", "Uttara", "Mirpur", "Mohakhali", "Badda", "Online"];

export const money = (job) => `BDT ${Number(job.pay_amount).toLocaleString("en-IN")}`;
export const moneyHtml = (job) => `<span>${money(job)}</span><small>${labels.structure[job.pay_structure]}</small>`;
export const moneyText = (job) => `${money(job)} ${labels.structure[job.pay_structure]}`;

export function shortDate(iso) {
  if (!iso) return "";
  const d = iso.length === 10 ? new Date(iso + "T00:00:00") : new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
}
export function dateTime(iso) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
export function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return shortDate(iso);
}
export const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";

// Status shown on a job, for owners and admins.
export function jobStatus(job) {
  if (job.verification === "pending") return { text: "Pending verification", cls: "warn" };
  if (job.verification === "rejected") return { text: "Needs changes", cls: "bad" };
  if (job.verification === "revoked") return { text: "Taken down", cls: "bad" };
  if (job.status === "closed") return { text: job.closed_reason === "deadline" ? "Closed, deadline passed" : "Closed", cls: "" };
  if (job.status === "filled") return { text: "Filled", cls: "" };
  return { text: "Open", cls: "ok" };
}
export const pill = (text, cls = "", icon = "") => `<span class="pill ${cls}">${icon ? `<i class="ph-fill ${icon}"></i>` : ""}${esc(text)}</span>`;
