// Log in and register through three portals (FR-01, FR-02, FR-21, FR-22, FR-31, FR-33).
import { post } from "../api.js";
import { mount, homeFor } from "../layout.js";
import { $, $$, showErrors, clearErrors, formData, busy } from "../ui.js";
import { esc } from "../format.js";

const user = await mount({ withFooter: false });
const params = new URLSearchParams(location.search);
const next = params.get("next");
const safeNext = next && /^[a-z0-9_-]+\.html(\?[^\s]*)?$/i.test(next) ? next : null;
if (user) location.replace(safeNext || homeFor(user.role));

const state = { portal: ["student", "business", "company"].includes(params.get("portal")) ? params.get("portal") : "student", mode: params.get("mode") === "register" ? "register" : "login" };

const side = {
  student: ["Pay, place and safety notes, before you apply.", ["Only listings our team has checked", "Apply without racing a timer", "Your phone stays private until you are selected"]],
  business: ["Post a job, read every application, choose who you hire.", ["For shops, cafes, tutors and small businesses", "Hire one student or fill several seats", "Show proof once and get a verified badge"]],
  company: ["Fill internships and part-time roles with IUB students.", ["For registered companies and organizations", "Listings reviewed within one working day", "Verified company badge on every listing"]],
};

// DEMO MODE, for the course presentation: one-click logins. Matches server/demo.js.
// Set DEMO_LOGINS to [] after the demo to hide the panel.
const DEMO_LOGINS = [
  ["Admin", "admin@gighub.local", "Admin@12345"],
  ["University", "university@gighub.local", "Univ@12345"],
  ["Student: Tasnim", "tasnim@iub.edu.bd", "Student@123"],
  ["Student: Farhan", "farhan@iub.edu.bd", "Student@123"],
  ["Student: Arif", "arif@iub.edu.bd", "Student@123"],
  ["Student: Nusrat", "nusrat@iub.edu.bd", "Student@123"],
  ["Business: Cafe", "cafe@gighub.local", "Business@123"],
  ["Business: Tutoring", "tutoring@gighub.local", "Business@123"],
  ["Business: Fitness (pending)", "fitness@gighub.local", "Business@123"],
  ["Company: Pixelbari", "studio@gighub.local", "Company@123"],
  ["Company: Shapla Events", "events@gighub.local", "Company@123"],
  ["Company: Nodi Software", "hr@gighub.local", "Company@123"],
  ["Company: Bayside (pending)", "bayside@gighub.local", "Company@123"],
];
const demoPanel = () => !DEMO_LOGINS.length ? "" : `
    <div class="field" style="border:1px solid var(--line, #ddd);border-radius:12px;padding:14px">
      <strong>Demo accounts</strong><span class="help">Click one to log in.</span>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">
        ${DEMO_LOGINS.map(([label, email], i) => `<button type="button" class="btn btn-secondary btn-sm" data-demo="${i}" title="${email}">${label}</button>`).join("")}
      </div>
    </div>`;

const field = (name, label, { type = "text", help = "", placeholder = "", auto = "", required = true } = {}) => `
  <div class="field"><label for="f-${name}">${label}</label>
  <input class="input" id="f-${name}" name="${name}" type="${type}" ${placeholder ? `placeholder="${placeholder}"` : ""} ${auto ? `autocomplete="${auto}"` : ""} ${required ? "required" : ""}>
  ${help ? `<span class="help">${help}</span>` : ""}<span class="error"></span></div>`;

function render() {
  const reg = state.mode === "register";
  const p = state.portal;
  const title = reg ? { student: "Create a student account", business: "Register your business", company: "Register your company" }[p] : { student: "Student log in", business: "Business log in", company: "Company log in" }[p];
  const sub = reg ? (p === "student" ? "Only iub.edu.bd addresses can register as students. We send a confirmation link to your inbox." : "Your account starts as pending. You can post jobs right away, and they go live after our team reviews them.") : "Welcome back.";
  let fields = "";
  if (!reg) {
    fields = field("email", "Email", { type: "email", auto: "email" }) + field("password", "Password", { type: "password", auto: "current-password" });
  } else if (p === "student") {
    fields = field("full_name", "Full name", { auto: "name" }) + field("email", "IUB email", { type: "email", auto: "email", placeholder: "2310968@iub.edu.bd" }) +
      `<div class="form-grid">${field("department", "Department", { required: false, placeholder: "CSE, BBA, ..." })}${field("phone", "Phone", { type: "tel", auto: "tel", required: false, help: "Shared only with employers who select you." })}</div>` +
      field("password", "Password", { type: "password", auto: "new-password", help: "At least 8 characters." });
  } else if (p === "business") {
    fields = field("name", "Business name", { help: "Shown on your job listings." }) + field("email", "Email", { type: "email", auto: "email" }) +
      `<div class="form-grid">${field("phone", "Phone", { type: "tel", auto: "tel", required: false })}${field("area", "Area", { required: false, placeholder: "Bashundhara" })}</div>` +
      field("address", "Business address", { auto: "street-address" }) +
      `<div class="proof field"><div class="head"><strong>Show us the business is real</strong><span>Add at least one. Our team checks it before your account is verified.</span></div>
        ${field("website", "Website", { type: "url", placeholder: "https://", required: false })}
        ${field("social_url", "Facebook, Instagram or LinkedIn page", { type: "url", placeholder: "https://facebook.com/...", required: false })}
        ${field("maps_url", "Google Maps listing", { type: "url", placeholder: "https://maps.app.goo.gl/...", required: false })}
        ${field("registration_no", "Trade licence number", { required: false })}
        <span class="perr"><i class="ph ph-warning-circle"></i>Add at least one of these so we can check your business.</span></div>` +
      field("password", "Password", { type: "password", auto: "new-password", help: "At least 8 characters." });
  } else {
    fields = field("legal_name", "Registered organization name", { help: "As written on your registration." }) + field("registration_no", "Registration or trade licence number") +
      field("name", "Name shown to students", { required: false, help: "Leave empty to use the registered name." }) + field("email", "Company email", { type: "email", auto: "email" }) +
      `<div class="form-grid">${field("phone", "Phone", { type: "tel", auto: "tel", required: false })}${field("website", "Website", { type: "url", placeholder: "https://", required: false })}</div>` +
      field("password", "Password", { type: "password", auto: "new-password", help: "At least 8 characters." });
  }
  const banner = params.get("confirmed") ? `<div class="banner ok"><i class="ph-fill ph-check-circle"></i><p>Your email is confirmed. You can log in now.</p></div>` : "";

  $("#inner").innerHTML = `
    <div class="segmented" role="group" aria-label="Account type">
      <button type="button" data-portal="student" aria-pressed="${p === "student"}"><i class="ph ph-student"></i>Student</button>
      <button type="button" data-portal="business" aria-pressed="${p === "business"}"><i class="ph ph-storefront"></i>Business</button>
      <button type="button" data-portal="company" aria-pressed="${p === "company"}"><i class="ph ph-buildings"></i>Company</button>
    </div>
    ${banner}
    <div><h1>${title}</h1><p class="sub">${sub}</p></div>
    <form id="form" novalidate>
      ${fields}
      <div class="form-error"></div>
      <button class="btn btn-primary btn-lg btn-block" id="submitBtn">${reg ? "Create account" : "Log in"}</button>
      ${reg ? "" : `<a href="forgot.html" class="link small" style="text-align:center">Forgot your password?</a>`}
    </form>
    ${reg ? "" : demoPanel()}
    <p class="switch">${reg ? `Already have an account? <a class="link" href="#" data-mode="login">Log in</a>` : `New to Gig Hub? <a class="link" href="#" data-mode="register">Create an account</a>`}</p>`;
  $("#sideCopy").innerHTML = `<h2>${side[p][0]}</h2><ul>${side[p][1].map((t) => `<li><i class="ph ph-check-circle"></i>${t}</li>`).join("")}</ul>`;

  $$("[data-portal]").forEach((b) => b.addEventListener("click", () => { state.portal = b.dataset.portal; sync(); render(); }));
  $$("[data-mode]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); state.mode = a.dataset.mode; sync(); render(); }));
  $("#form").addEventListener("submit", submit);
  $$("[data-demo]").forEach((b) => b.addEventListener("click", () => {
    const [, email, password] = DEMO_LOGINS[b.dataset.demo];
    $("#f-email").value = email;
    $("#f-password").value = password;
    $("#form").requestSubmit();
  }));
}

function sync() {
  const p = new URLSearchParams(location.search);
  p.set("portal", state.portal);
  p.set("mode", state.mode);
  p.delete("confirmed");
  history.replaceState(null, "", `?${p}`);
}

function localCheck(form, body) {
  const errs = [];
  if (state.mode === "register") {
    if (state.portal === "student" && !/@(.+\.)?iub\.edu\.bd$/i.test(body.email || "")) errs.push({ field: "email", message: "Use your iub.edu.bd email address." });
    if (state.portal === "business" && !["website", "social_url", "maps_url", "registration_no"].some((k) => body[k]?.trim())) errs.push({ field: "proof", message: "Add at least one of these so we can check your business." });
    if ((body.password || "").length < 8) errs.push({ field: "password", message: "Use at least 8 characters for the password." });
  }
  if (errs.length) { showErrors(form, { details: errs }); return false; }
  return true;
}

async function submit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  clearErrors(form);
  const body = formData(form);
  if (!localCheck(form, body)) return;
  await busy($("#submitBtn"), async () => {
    try {
      if (state.mode === "login") {
        const { user } = await post("auth/login", body);
        location.href = safeNext || homeFor(user.role);
        return;
      }
      const res = await post("auth/register", { ...body, portal: state.portal });
      if (!res.needs_confirmation) { location.href = homeFor(res.role); return; }
      $("#inner").innerHTML = `<div class="done-state"><span class="ic"><i class="ph ph-envelope-simple-open"></i></span><h1>Check your inbox</h1>
        <p class="muted">We sent a confirmation link to <b>${esc(body.email)}</b>. Open it to finish creating your account, then log in.</p>
        ${state.portal !== "student" ? `<p class="muted">After that, our team checks your details, usually within one working day. You can post jobs in the meantime.</p>` : ""}
        <a class="btn btn-secondary" href="login.html?portal=${state.portal}">Back to log in</a></div>`;
    } catch (err) {
      showErrors(form, err);
    }
  });
}

render();
