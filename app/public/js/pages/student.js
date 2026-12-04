// Student: work in progress (FR-14, FR-16, UC-18), applications (FR-20, FR-30), recommendations (FR-27).
import { get, post, uploadPhoto } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, modal, modalHead, toast, toastError, busy, jobCard, empty, skeletonCards } from "../ui.js";
import { esc, labels, moneyText, shortDate, dateTime, ago, pill } from "../format.js";

const user = await mount({ roles: ["student"], current: "student.html" });
const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }).format(new Date()));
$("#greet").textContent = `${hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, ${user.display_name.split(" ")[0]}`;
$("#work").innerHTML = skeletonCards(2);

let work = [], apps = [];

async function load() {
  try {
    [{ items: work }, { items: apps }] = await Promise.all([get("student/work"), get("student/applications")]);
  } catch (e) {
    $("#work").innerHTML = empty("ph-cloud-slash", "Your work could not be loaded", esc(e.message));
    return;
  }
  const active = work.filter((w) => !w.payments.length || w.completions[0]?.state !== "confirmed").length;
  const waiting = apps.filter((a) => a.status === "applied").length;
  $("#summary").textContent = `You have ${active} ${active === 1 ? "job" : "jobs"} in progress and ${waiting} ${waiting === 1 ? "application" : "applications"} waiting for a decision.`;
  renderWork();
  renderApps();
}

function steps(c, p) {
  const s = (cls, icon, text) => `<li class="${cls}"><span class="dot">${icon ? `<i class="ph ${icon}"></i>` : ""}</span>${text}</li>`;
  const doneStep = !c ? s("now", "", "Mark as done") : c.state === "rejected" ? s("bad", "ph-x", "Sent back") : s("done", "ph-check", "Marked as done");
  const confirmStep = c?.state === "confirmed" ? s("done", "ph-check", "Employer confirmed") : c?.state === "pending" ? s("now", "", "Employer confirms") : s("", "", "Employer confirms");
  const payStep = p ? s("done", "ph-check", "Payment recorded") : c?.state === "confirmed" ? s("now", "", "Record payment") : s("", "", "Payment recorded");
  return `<ol class="steps">${s("done", "ph-check", "Selected")}${doneStep}${confirmStep}${payStep}</ol>`;
}

function statusPill(c, p) {
  if (p) return p.state === "paid" ? pill("Paid", "ok", "ph-money") : pill("Not paid", "bad", "ph-warning");
  if (!c) return pill("Selected", "ok", "ph-check-circle");
  if (c.state === "pending") return pill("Pending confirmation", "warn", "ph-hourglass-medium");
  if (c.state === "rejected") return pill("Sent back", "bad", "ph-arrow-counter-clockwise");
  return pill("Confirmed", "ok", "ph-seal-check");
}

function completionForm(w, c) {
  return `<form class="stack done-form" data-sel="${w.id}" novalidate>
    ${c?.state === "rejected" ? `<div class="banner bad"><i class="ph ph-chat-centered-text"></i><div><strong>Reason from ${esc(w.job.business.name)}</strong><p>${esc(c.reject_reason)}</p></div></div>` : ""}
    <div class="field"><label for="note-${w.id}">Completion note <span class="muted" style="font-weight:400">(optional)</span></label><textarea class="input" id="note-${w.id}" name="note" maxlength="2000" placeholder="What you did, hours worked, anything the employer should know">${c?.state === "rejected" ? esc(c.note || "") : ""}</textarea></div>
    <label class="drop"><i class="ph ph-image"></i><span><b class="fname">Add a photo</b> (optional)<br><span class="muted" style="font-size:12.5px">JPEG or PNG, up to 2 MB</span></span><input type="file" name="photo" accept="image/jpeg,image/png" class="sr-only"></label>
    <div class="form-error"></div>
    <div><button class="btn btn-primary">${c?.state === "rejected" ? "Submit again" : "Submit as done"}</button></div>
  </form>`;
}

function paymentBlock(w, c, p) {
  if (c?.state !== "confirmed") return "";
  const history = w.payments.length ? `<div class="history"><span>Payment history</span>${w.payments.map((x) => `<span>${dateTime(x.created_at)}. ${esc(x.actor?.display_name || "Someone")} marked this as ${labels.payment[x.state].toLowerCase()}${x.note ? `: ${esc(x.note)}` : ""}.</span>`).join("")}</div>` : "";
  const head = p
    ? `<div class="what"><i class="ph-fill ${p.state === "paid" ? "ph-money" : "ph-warning"}"></i><div><b>${labels.payment[p.state]}</b><div class="muted" style="font-size:12.5px">Marked by ${p.actor?.id === user.id ? "you" : esc(p.actor?.display_name || "the employer")}, ${dateTime(p.created_at)}</div></div></div>`
    : `<div class="what"><i class="ph ph-receipt"></i><div><b>Was the payment made?</b><div class="muted" style="font-size:12.5px">Expected: ${esc(moneyText(w.job))} by ${labels.method[w.job.pay_method]}</div></div></div>`;
  const buttons = `<div class="row">${p?.state !== "paid" ? `<button class="btn btn-secondary btn-sm" data-pay="paid" data-sel="${w.id}">I was paid</button>` : ""}${p?.state !== "not_paid" ? `<button class="btn btn-secondary btn-sm" data-pay="not_paid" data-sel="${w.id}">I was not paid</button>` : ""}</div>`;
  return `<div class="pay-row">${head}${buttons}</div>${history}`;
}

function renderWork() {
  if (!work.length) {
    $("#work").innerHTML = empty("ph-briefcase", "No work yet", "When an employer selects you, the job appears here with their contact details and the next steps.", `<a class="btn btn-primary btn-sm" href="jobs.html">Find work</a>`);
    return;
  }
  $("#work").innerHTML = work.map((w) => {
    const c = w.completions[0], p = w.payments[0];
    const contact = w.contact ? `<div class="banner info"><i class="ph ph-address-book"></i><p>Employer contact, shared after selection: <b>${esc(w.contact.display_name)}</b>${w.contact.phone ? `, ${esc(w.contact.phone)}` : ""}${w.contact.email ? `, ${esc(w.contact.email)}` : ""}. Report the listing if anything differs from what was posted.</p></div>` : "";
    let action = "";
    if (!c || c.state === "rejected") action = completionForm(w, c);
    else if (c.state === "pending") action = `<div class="banner info"><i class="ph ph-hourglass-medium"></i><p><b>Waiting for ${esc(w.job.business.name)} to confirm.</b> Submitted ${ago(c.submitted_at)}. You will get a notification when they decide.</p></div>`;
    return `<article class="surface assign">
      <div class="assign-head">
        <div><h3><a href="job.html?id=${w.job.id}">${esc(w.job.title)}</a></h3><p class="sub">${esc(w.job.business.name)}, seat ${w.seat}, ${esc(moneyText(w.job))}, ${labels.method[w.job.pay_method]}${w.job.schedule ? `, ${esc(w.job.schedule)}` : ""}</p></div>
        ${statusPill(c, p)}
      </div>
      ${steps(c, p)}
      ${contact}
      ${action}
      ${paymentBlock(w, c, p)}
      <div><button class="report-link" data-report="${w.job.id}" data-title="${esc(w.job.title)}"><i class="ph ph-flag"></i>Report a problem with this job</button></div>
    </article>`;
  }).join("");

  $$(".done-form").forEach((form) => {
    const input = form.querySelector("input[type=file]");
    input.addEventListener("change", () => { form.querySelector(".fname").textContent = input.files[0] ? input.files[0].name : "Add a photo"; });
    form.addEventListener("submit", (e) => { e.preventDefault(); submitCompletion(form); });
  });
  $$("[data-pay]").forEach((b) => b.addEventListener("click", () => recordPayment(b.dataset.sel, b.dataset.pay)));
  $$("[data-report]").forEach((b) => b.addEventListener("click", () => openReport(b.dataset.report, b.dataset.title)));
}

async function submitCompletion(form) {
  const selId = form.dataset.sel;
  const btn = form.querySelector("button");
  await busy(btn, async () => {
    try {
      const file = form.querySelector("input[type=file]").files[0];
      let image_path = null;
      if (file) { btn.textContent = "Uploading photo"; image_path = await uploadPhoto(selId, file); }
      await post(`selections/${selId}/completions`, { note: form.note.value, image_path });
      toast("Marked as done. The employer has been notified.");
      await load();
    } catch (err) {
      form.querySelector(".form-error").innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`;
    }
  });
}

function recordPayment(selId, state) {
  const w = work.find((x) => x.id === selId);
  const notPaid = state === "not_paid";
  const m = modal(`${modalHead(notPaid ? "Record that you were not paid" : "Record that you were paid", "This adds a new record. Earlier records stay in the history, and the employer sees the latest one.")}
    <form id="payForm" class="stack" novalidate>
      <div class="field"><label for="pnote">Note <span class="muted" style="font-weight:400">(optional)</span></label><textarea class="input" id="pnote" name="note" maxlength="500" placeholder="${notPaid ? "For example, no bKash transfer received by 15 Dec" : "For example, received in cash on Saturday"}"></textarea></div>
      ${notPaid ? `<label class="check"><input type="checkbox" id="alsoReport" checked><span>Also send a non-payment report to the Gig Hub team</span></label>` : ""}
      <div class="form-error"></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn ${notPaid ? "btn-danger" : "btn-primary"}" id="payGo">${notPaid ? "Record not paid" : "Record paid"}</button></div>
    </form>`);
  $("#payForm").addEventListener("submit", (e) => {
    e.preventDefault();
    busy($("#payGo"), async () => {
      try {
        const res = await post(`selections/${selId}/payment`, { state, note: $("#pnote").value, report: notPaid && $("#alsoReport").checked });
        m.close();
        toast(res.report ? "Recorded as not paid. Your report was sent to our team." : `Recorded as ${notPaid ? "not paid" : "paid"} for ${w.job.title}.`, notPaid ? "ph-flag" : "ph-check-circle");
        await load();
      } catch (err) { $(".form-error", m.root).innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`; }
    });
  });
}

function openReport(jobId, title) {
  const cats = ["non_payment", "unsafe_place", "harassment", "deceptive_listing", "illegal_task", "other"];
  const m = modal(`${modalHead(`Report a problem: ${title}`, "Our team reviews every report. Serious cases can be escalated to the university.")}
    <form id="rForm" class="stack" novalidate>
      <div class="radio-list">${cats.map((c, i) => `<label><input type="radio" name="category" value="${c}" ${i === 0 ? "checked" : ""}>${labels.report[c]}</label>`).join("")}</div>
      <div class="field"><label for="rdesc">Describe what happened</label><textarea class="input" id="rdesc" maxlength="2000"></textarea><span class="error"><i class="ph ph-warning-circle"></i>Please describe the problem in at least 10 characters.</span></div>
      <div class="form-error"></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" id="rGo">Send report</button></div>
    </form>`);
  $("#rForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = $("#rdesc").value.trim();
    if (d.length < 10) { $("#rdesc").closest(".field").classList.add("invalid"); return; }
    busy($("#rGo"), async () => {
      try { await post("reports", { job_id: jobId, category: $("input[name=category]:checked", m.root).value, description: d }); m.close(); toast("Report sent. Our team will review it.", "ph-flag"); }
      catch (err) { $(".form-error", m.root).innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`; }
    });
  });
}

function renderApps() {
  const list = apps.filter((a) => a.status !== "selected");
  $("#apps").innerHTML = list.length ? list.map((a) => `
    <div class="app-row">
      <strong><a href="job.html?id=${a.job?.id}">${esc(a.job?.title || "Removed job")}</a></strong>
      ${pill(labels.application[a.status], a.status === "applied" ? "" : a.status === "not_selected" ? "" : "")}
      <span class="s">${esc(a.job?.business?.name || "")}, ${ago(a.created_at)}${a.status === "applied" && !a.job_open ? ", no longer open" : ""}</span>
      ${a.status === "applied" ? `<button class="btn btn-ghost btn-sm" data-withdraw="${a.id}">Withdraw</button>` : "<span></span>"}
    </div>`).join("") : `<p class="note-text">No open applications. <a class="link" href="jobs.html">Find work</a></p>`;
  $$("[data-withdraw]").forEach((b) => b.addEventListener("click", () => busy(b, async () => {
    try { await post(`applications/${b.dataset.withdraw}/withdraw`); toast("Application withdrawn.", "ph-arrow-u-up-left"); await load(); } catch (e) { toastError(e); }
  })));
}

async function loadRec() {
  $("#rec").innerHTML = skeletonCards(2);
  try {
    const { items, based_on_skills } = await get("student/recommended");
    if (!based_on_skills) $("#recTitle").textContent = "New listings";
    $("#rec").innerHTML = (items.length ? items.slice(0, 3).map((j) => jobCard(j)).join("") : `<p class="note-text">Nothing new right now.</p>`) +
      (based_on_skills ? "" : `<p class="note-text">Add your skills in <a class="link" href="account.html">Account</a> to see matching jobs.</p>`);
  } catch { $("#rec").innerHTML = ""; }
}

load();
loadRec();
