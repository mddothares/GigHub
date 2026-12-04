// Job detail: full terms before Apply (FR-09, NFR-10), apply/withdraw (FR-10, FR-30), report (FR-17).
import { get, post } from "../api.js";
import { mount } from "../layout.js";
import { $, modal, modalHead, toast, toastError, seats, busy, empty } from "../ui.js";
import { esc, labels, moneyHtml, shortDate, ago, initials, jobStatus, pill } from "../format.js";

const user = await mount();
const id = new URLSearchParams(location.search).get("id");
const page = $("#page");

let data;
try {
  if (!id) throw Object.assign(new Error("No job was selected."), { status: 404 });
  data = await get(`jobs/${encodeURIComponent(id)}`);
} catch (e) {
  page.innerHTML = `<div style="padding:64px 0">${empty("ph-briefcase", "Job not found", e.status === 404 ? "This job does not exist, was closed by our team, or is still waiting for review." : esc(e.message), `<a class="btn btn-primary btn-sm" href="jobs.html">Browse jobs</a>`)}</div>`;
  throw e;
}

const { job, viewer } = data;
document.title = `${job.title} at ${job.business.name}`;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
const canReport = user && ["student", "business", "company"].includes(user.role) && !viewer.is_owner;

function applyArea() {
  if (viewer.is_owner) {
    const st = jobStatus(job);
    return `<div class="banner info"><i class="ph ph-storefront"></i><p>This is your listing. Status: <b>${esc(st.text)}</b>.</p></div><a class="btn btn-primary btn-block" href="business.html?job=${job.id}">Manage this job</a>`;
  }
  if (viewer.application) {
    const a = viewer.application;
    const st = { applied: ["Application sent", "ok", "ph-check-circle"], selected: ["You were selected", "ok", "ph-seal-check"], not_selected: ["Not selected this time", "", "ph-info"], withdrawn: ["You withdrew this application", "", "ph-arrow-u-up-left"] }[a.status];
    const withdraw = a.status === "applied" ? `<button class="btn btn-ghost btn-sm" id="withdrawBtn">Withdraw application</button>` : "";
    const open = job.verification === "verified" && job.status === "open" && job.deadline >= today && job.seats_filled < job.vacancies;
    const reapply = a.status === "withdrawn" && open ?`<button class="btn btn-primary btn-block" id="applyBtn">Apply again</button>` : "";
    return `<div class="banner ${st[1] || "info"}"><i class="ph-fill ${st[2]}"></i><div><strong>${st[0]}</strong>Sent ${ago(a.created_at)}. Follow it in <a class="link" href="student.html">My work</a>.</div></div>${withdraw}${reapply}`;
  }
  if (job.status === "closed" || job.verification !== "verified" || job.deadline < today) return `<div class="banner info"><i class="ph ph-lock-simple"></i><p>This job is no longer accepting applications.</p></div>`;
  if (job.status === "filled" || job.seats_filled >= job.vacancies) return `<div class="banner info"><i class="ph ph-users-three"></i><p>All seats for this job are filled.</p></div>`;
  if (!user) return `<a class="btn btn-primary btn-lg btn-block" href="login.html?next=${encodeURIComponent(`job.html?id=${job.id}`)}">Log in to apply</a>`;
  if (user.role === "student") return `<button class="btn btn-primary btn-lg btn-block" id="applyBtn">Apply</button>`;
  return `<div class="banner info"><i class="ph ph-info"></i><p>Only student accounts can apply.</p></div>`;
}

function render() {
  const biz = job.business;
  page.innerHTML = `
    <a class="back" href="jobs.html"><i class="ph ph-arrow-left"></i>All jobs</a>
    <header class="job-head">
      <div class="biz"><span class="avatar">${esc(initials(biz.name))}</span>${esc(biz.name)}${biz.verified ? `<span class="verified"><i class="ph-fill ph-seal-check"></i>Verified ${biz.kind === "company" ? "company" : "business"}</span>` : ""}</div>
      <h1>${esc(job.title)}</h1>
      <div class="tags"><span class="tag">${labels.type[job.employment_type]}</span><span class="tag">${esc(job.category)}</span>${job.work_arrangement ? `<span class="tag">${labels.arrangement[job.work_arrangement]}</span>` : ""}<span class="tag">Posted ${ago(job.created_at)}</span>${viewer.is_owner ? pill(jobStatus(job).text, jobStatus(job).cls) : ""}</div>
    </header>
    <div class="grid">
      <div class="body">
        <section><h2>About the work</h2><p>${esc(job.description)}</p></section>
        <section>
          <h2>Schedule and requirements</h2>
          <dl class="facts">
            <div><dt><i class="ph ph-clock"></i>Schedule</dt><dd>${esc(job.schedule || "Agreed with the employer")}</dd></div>
            <div><dt><i class="ph ph-calendar-blank"></i>Dates</dt><dd>${job.start_date ? shortDate(job.start_date) + (job.end_date && job.end_date !== job.start_date ? " to " + shortDate(job.end_date) : "") : "Flexible"}</dd></div>
            <div><dt><i class="ph ph-sparkle"></i>Skills</dt><dd>${job.skills?.length ? job.skills.map(esc).join(", ") : "No special skills needed"}</dd></div>
            <div><dt><i class="ph ph-student"></i>Experience</dt><dd>${esc(job.experience || "None needed")}</dd></div>
          </dl>
        </section>
        <section><h2>About ${esc(biz.name)}</h2><p>${biz.kind === "company" ? "Registered company" : "Local business"}${biz.area ? ` in ${esc(biz.area)}` : ""}. ${biz.verified ? "Our team checked this employer's details." : "This employer's account is still being checked. This listing itself was reviewed by our team."}</p></section>
        <section><div class="banner info"><i class="ph ph-info"></i><p>Gig Hub does not hold or send money. The pay is settled between you and the employer using the method shown. If something goes wrong, report it and our team will review it. Read our <a class="link" href="safety.html">safety guidance</a>.</p></div></section>
      </div>
      <aside class="terms" aria-label="Terms of this job">
        ${job.is_private_home ? `<div class="banner warn"><i class="ph-fill ph-warning"></i><div><strong>This job is in a private home</strong><p>Tell someone where you are going, ask who else will be present, and use a first session to decide. You can decline at any time.</p></div></div>` : ""}
        <div class="pay">${moneyHtml(job)}</div>
        <dl>
          <div class="trow"><i class="ph ph-wallet"></i><div><dt>Paid by</dt><dd>${labels.method[job.pay_method]}${job.pay_method_note ? `, ${esc(job.pay_method_note)}` : ""}</dd></div></div>
          <div class="trow"><i class="ph ${labels.locIcon[job.location_type]}"></i><div><dt>${labels.locType[job.location_type]}</dt><dd>${esc(job.location_text)}</dd></div></div>
          <div class="trow safety"><i class="ph ph-shield-check"></i><div><dt>Safety note from the employer</dt><dd>${esc(job.safety_note || "The employer did not add a safety note. Read our safety guidance before you travel.")}</dd></div></div>
        </dl>
        <div class="foot"><span>${seats(job.vacancies, job.seats_filled)}</span><span>Apply by ${shortDate(job.deadline)}</span></div>
        <div id="applyArea" class="stack">${applyArea()}</div>
        <p class="note">Applying does not reserve the job. The employer reads every application and chooses.</p>
        ${canReport ? `<button class="report-link" id="reportBtn"><i class="ph ph-flag"></i>Report this listing</button>` : !user ? `<a class="report-link" href="login.html?next=${encodeURIComponent(`job.html?id=${job.id}`)}"><i class="ph ph-flag"></i>Log in to report this listing</a>` : ""}
      </aside>
    </div>`;
  wire();
}

function wire() {
  $("#applyBtn")?.addEventListener("click", openApply);
  $("#withdrawBtn")?.addEventListener("click", (e) => busy(e.currentTarget, async () => {
    try {
      await post(`applications/${viewer.application.id}/withdraw`);
      viewer.application.status = "withdrawn";
      viewer.can_apply = false;
      toast("Application withdrawn.", "ph-arrow-u-up-left");
      render();
    } catch (err) { toastError(err); }
  }));
  $("#reportBtn")?.addEventListener("click", openReport);
}

function openApply() {
  const m = modal(`${modalHead(`Apply to ${job.title}`, `${esc(job.business.name)} sees your name, university, skills and this message. Your phone number is shared only if you are selected.`)}
    <form id="applyForm" novalidate>
      <div class="field"><label for="msg">Message to the employer <span class="muted" style="font-weight:400">(optional)</span></label><textarea class="input" id="msg" name="message" maxlength="600" placeholder="Why you fit, and when you are free"></textarea><span class="help">Up to 600 characters. Update your skills in <a class="link" href="account.html">Account</a>.</span></div>
      <div class="form-error"></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="sendApp">Send application</button></div>
    </form>`);
  $("#applyForm").addEventListener("submit", (e) => {
    e.preventDefault();
    busy($("#sendApp"), async () => {
      try {
        const { application } = await post(`jobs/${job.id}/applications`, { message: $("#msg").value });
        viewer.application = application;
        m.close();
        toast(`Application sent to ${job.business.name}.`);
        render();
      } catch (err) {
        $(".form-error", m.root).innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`;
      }
    });
  });
}

function openReport() {
  const cats = user.role === "student" ? ["unsafe_place", "illegal_task", "deceptive_listing", "non_payment", "harassment", "other"] : ["illegal_task", "deceptive_listing", "harassment", "other"];
  const m = modal(`${modalHead("Report this listing", "Our team reviews every report. A report does not remove the listing by itself.")}
    <form id="reportForm" novalidate>
      <div class="field"><span class="label">What is wrong?</span><div class="radio-list">${cats.map((c, i) => `<label><input type="radio" name="category" value="${c}" ${i === 0 ? "checked" : ""}>${labels.report[c]}</label>`).join("")}</div></div>
      <div class="field" style="margin-top:16px"><label for="desc">Describe what happened</label><textarea class="input" id="desc" name="description" maxlength="2000" placeholder="What did you see or experience?"></textarea><span class="error"><i class="ph ph-warning-circle"></i>Please describe the problem in at least 10 characters.</span></div>
      <div class="form-error"></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" id="sendReport">Send report</button></div>
    </form>`);
  $("#reportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const desc = $("#desc").value.trim();
    if (desc.length < 10) { $("#desc").closest(".field").classList.add("invalid"); $("#desc").focus(); return; }
    busy($("#sendReport"), async () => {
      try {
        await post("reports", { job_id: job.id, category: $("input[name=category]:checked").value, description: desc });
        m.close();
        toast("Report sent. Our team will review it.", "ph-flag");
      } catch (err) {
        $(".form-error", m.root).innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`;
      }
    });
  });
}

render();
