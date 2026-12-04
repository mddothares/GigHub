// Account: profile (FR-03, FR-04, D-017), password (FR-28), own reports, logout.
import { get, post, put } from "../api.js";
import { mount } from "../layout.js";
import { $, toast, showErrors, clearErrors, formData, busy } from "../ui.js";
import { esc, labels, ago, pill } from "../format.js";

let user = await mount({ roles: ["student", "business", "company", "admin", "university"] });
$("#acctSub").textContent = `${labels.role[user.role]} account, ${user.email}`;

const f = (name, label, value, { type = "text", help = "", textarea = false, max = 200, placeholder = "" } = {}) => `
  <div class="field"><label for="p-${name}">${label}</label>
  ${textarea ? `<textarea class="input" id="p-${name}" name="${name}" maxlength="${max}">${esc(value ?? "")}</textarea>` : `<input class="input" id="p-${name}" name="${name}" type="${type}" maxlength="${max}" value="${esc(Array.isArray(value) ? value.join(", ") : value ?? "")}" ${placeholder ? `placeholder="${placeholder}"` : ""}>`}
  ${help ? `<span class="help">${help}</span>` : ""}<span class="error"></span></div>`;

function verificationBanner(b) {
  if (!b) return "";
  const kind = user.role === "company" ? "company" : "business";
  if (b.verification === "verified") return `<div class="banner ok"><i class="ph-fill ph-seal-check"></i><p><b>Verified ${kind}.</b> Changing your address or proof sends your account back for a quick check.</p></div>`;
  if (b.verification === "revoked") return `<div class="banner bad"><i class="ph ph-seal-warning"></i><p><b>Verification removed.</b> ${esc(b.verification_note || "")}</p></div>`;
  return `<div class="banner warn"><i class="ph ph-hourglass-medium"></i><p><b>Pending verification.</b> ${b.verification_note ? `Our team asked: ${esc(b.verification_note)}` : "Our team is checking the proof you gave us."}</p></div>`;
}

function renderProfile() {
  const box = $("#profileBox");
  if (user.role === "admin" || user.role === "university") { box.innerHTML = `<div class="surface pad"><p class="muted">Staff accounts are managed by the Gig Hub team.</p></div>`; return; }
  let fields = "";
  if (user.role === "student") {
    const s = user.student;
    fields = f("full_name", "Full name", s.full_name) + `<div class="form-grid">${f("department", "Department", s.department, { placeholder: "CSE, BBA, ..." })}${f("phone", "Phone", user.phone, { type: "tel", help: "Shared only with employers who select you." })}</div>` +
      f("skills", "Skills", s.skills, { help: "Separate with commas. Used to show you matching jobs.", placeholder: "Customer service, Excel, Canva" }) + f("bio", "About you", s.bio, { textarea: true, max: 1000 });
  } else {
    const b = user.business;
    fields = verificationBanner(b) + f("name", "Name shown to students", b.name) + `<div class="form-grid">${f("phone", "Phone", user.phone, { type: "tel" })}${f("area", "Area", b.area)}</div>` +
      f("address", "Address", b.address, { max: 300 }) + f("description", "About the business", b.description, { textarea: true, max: 2000 }) +
      (user.role === "company" ? `<div class="form-grid">${f("legal_name", "Registered name", b.legal_name)}${f("registration_no", "Registration no.", b.registration_no)}</div>` : "") +
      `<div class="proof field"><div class="head"><strong>Proof of the business</strong><span>${user.role === "company" ? "Optional for companies." : "Keep at least one."}</span></div>
        ${f("website", "Website", b.website, { type: "url", placeholder: "https://" })}${f("social_url", "Business page", b.social_url, { type: "url", placeholder: "https://facebook.com/..." })}${f("maps_url", "Google Maps listing", b.maps_url, { type: "url", placeholder: "https://maps.app.goo.gl/..." })}
        ${user.role !== "company" ? f("registration_no", "Trade licence number", b.registration_no) : ""}<span class="perr"></span></div>`;
  }
  box.innerHTML = `<div class="surface pad"><h2 class="section-title" style="font-size:var(--fs-md);margin-bottom:16px">Profile</h2><form id="pForm" novalidate>${fields}<div class="form-error"></div><div><button class="btn btn-primary">Save profile</button></div></form></div>`;
  $("#pForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    clearErrors(form);
    busy(form.querySelector("button:last-of-type"), async () => {
      try {
        const res = await put("me/profile", formData(form));
        user = res.user;
        toast(res.reverify ? "Saved. Your account went back for a quick verification check." : "Profile saved.");
        renderProfile();
      } catch (err) { showErrors(form, err); }
    });
  });
}

async function renderReports() {
  if (!["student", "business", "company"].includes(user.role)) return;
  try {
    const { items } = await get("me/reports");
    $("#reportsBox").innerHTML = `<div id="reports"><h2 class="section-title" style="font-size:var(--fs-md);margin-bottom:12px">Your reports</h2>${items.length ? `<div class="surface">${items.map((r) => `<div class="app-row" style="padding:14px 16px"><strong><a href="job.html?id=${r.job?.id}">${esc(r.job?.title || "Removed job")}</a></strong>${pill(labels.reportStatus[r.status], r.status === "closed" ? "" : "warn")}<span class="s">${labels.report[r.category]}, ${ago(r.created_at)}</span><span></span></div>`).join("")}</div>` : `<p class="note-text">You have not reported anything.</p>`}</div>`;
  } catch { $("#reportsBox").innerHTML = ""; }
}

$("#pwForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  clearErrors(form);
  busy(form.querySelector("button"), async () => {
    try { await post("auth/password", formData(form)); form.reset(); toast("Password changed."); } catch (err) { showErrors(form, err); }
  });
});
$("#logout2").addEventListener("click", async () => { await post("auth/logout").catch(() => {}); location.href = "index.html"; });

renderProfile();
renderReports();
