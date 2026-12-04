// Business dashboard: own jobs, applicants and selection (FR-11, FR-12, FR-13, FR-26), work and payment (FR-15, FR-16).
import { get, post } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, modal, modalHead, toast, toastError, busy, seats, empty, skeletonCards } from "../ui.js";
import { esc, labels, moneyText, shortDate, dateTime, ago, initials, jobStatus, pill } from "../format.js";

const user = await mount({ roles: ["business", "company"], current: "business.html" });
const params = new URLSearchParams(location.search);
let jobs = [];
let current = null;
let tab = params.get("tab") || "applicants";

function accountBanner() {
  const b = user.business || {};
  const kind = user.role === "company" ? "company" : "business";
  if (b.verification === "verified") return `<div class="banner ok small"><i class="ph-fill ph-seal-check"></i><div><strong>Verified ${kind}</strong>Your listings show the verified badge.</div></div>`;
  if (b.verification === "revoked") return `<div class="banner bad small"><i class="ph ph-seal-warning"></i><div><strong>Verification removed</strong>${esc(b.verification_note || "Contact the Gig Hub team.")}</div></div>`;
  return `<div class="banner warn small"><i class="ph ph-hourglass-medium"></i><div><strong>Account pending verification</strong>${b.verification_note ? `Our team asked: ${esc(b.verification_note)} ` : "Our team is checking your details. "}<a class="link" href="account.html">Update details</a></div></div>`;
}

async function loadJobs() {
  $("#acct").innerHTML = accountBanner();
  try {
    ({ items: jobs } = await get("business/jobs"));
  } catch (e) {
    $("#manage").innerHTML = empty("ph-cloud-slash", "Your jobs could not be loaded", esc(e.message));
    return;
  }
  if (!jobs.length) {
    $("#jobList").innerHTML = `<p class="note-text">No jobs yet.</p>`;
    $("#manage").innerHTML = `<div class="stack" style="padding-top:8px">${$("#acct").innerHTML ? `<div class="mobile-jobs">${accountBanner()}</div>` : ""}${empty("ph-briefcase", "Post your first job", "Describe the work, the pay and the place. Our team reviews it, then students can apply.", `<a class="btn btn-primary btn-sm" href="post.html">Post a job</a>`)}</div>`;
    return;
  }
  const wanted = params.get("job");
  current = jobs.find((j) => j.id === wanted) || current && jobs.find((j) => j.id === current.id) || jobs[0];
  renderList();
  renderManage();
}

function renderList() {
  $("#jobList").innerHTML = jobs.map((j) => {
    const st = jobStatus(j);
    return `<a class="job-item" href="?job=${j.id}" data-id="${j.id}" ${j.id === current.id ? 'aria-current="true"' : ""}><strong>${esc(j.title)}</strong><span class="meta">${pill(st.text, st.cls)}${j.counts.total} ${j.counts.total === 1 ? "applicant" : "applicants"}</span></a>`;
  }).join("");
  $$(".job-item").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); select(a.dataset.id); }));
}

function select(id) {
  current = jobs.find((j) => j.id === id);
  tab = "applicants";
  history.replaceState(null, "", `?job=${id}`);
  renderList();
  renderManage();
}

function jobBanner(j) {
  if (j.verification === "pending") return `<div class="banner warn"><i class="ph ph-hourglass-medium"></i><p><b>Waiting for review.</b> Students cannot see this listing yet. Our team usually reviews within one working day.</p></div>`;
  if (j.verification === "rejected") return `<div class="banner bad"><i class="ph ph-pencil-simple"></i><div><strong>Our team asked for changes</strong><p>${esc(j.verification_note || "")} <a class="link" href="post.html?id=${j.id}">Edit and resubmit</a></p></div></div>`;
  if (j.verification === "revoked") return `<div class="banner bad"><i class="ph ph-prohibit"></i><div><strong>This listing was taken down</strong><p>${esc(j.verification_note || "")}</p></div></div>`;
  if (j.status === "closed" && j.closed_reason === "deadline") return `<div class="banner info"><i class="ph ph-calendar-x"></i><p><b>Closed because the apply-by date passed.</b> To reopen it, <a class="link" href="post.html?id=${j.id}">edit the listing</a> and set a new date. It goes back for a quick review.</p></div>`;
  if (j.status === "filled") return `<div class="banner ok"><i class="ph-fill ph-check-circle"></i><p><b>All seats are filled.</b> The listing no longer accepts applications. Raise the number of seats in Edit to hire more.</p></div>`;
  return "";
}

function renderManage() {
  const j = current;
  const st = jobStatus(j);
  $("#manage").innerHTML = `
    <div class="mobile-jobs field"><label for="jobPick">Job</label><select class="input" id="jobPick">${jobs.map((x) => `<option value="${x.id}" ${x.id === j.id ? "selected" : ""}>${esc(x.title)} (${esc(jobStatus(x).text)})</option>`).join("")}</select></div>
    <div class="mobile-jobs">${accountBanner()}</div>
    <header class="manage-head">
      <div class="top">
        <h1><a href="job.html?id=${j.id}">${esc(j.title)}</a></h1>
        <div class="row"><a class="btn btn-secondary btn-sm" href="post.html?id=${j.id}"><i class="ph ph-pencil-simple"></i>Edit</a>${j.status !== "closed" ? `<button class="btn btn-ghost btn-sm" id="closeJob"><i class="ph ph-lock-simple"></i>Close listing</button>` : ""}</div>
      </div>
      <div class="pills">${pill(st.text, st.cls)}${j.verification === "verified" && j.status === "open" ? pill("Live", "ok", "ph-broadcast") : ""}<span class="pill">${labels.type[j.employment_type]}</span></div>
      <div class="sub">${seats(j.vacancies, j.seats_filled)}<span>Apply by ${shortDate(j.deadline)}</span><span>${esc(moneyText(j))}, ${labels.method[j.pay_method]}</span></div>
      ${jobBanner(j)}
    </header>
    <div class="tabs" role="tablist">
      <button role="tab" data-tab="applicants" aria-selected="${tab === "applicants"}">Applicants <span class="n">${j.counts.total}</span></button>
      <button role="tab" data-tab="work" aria-selected="${tab === "work"}">Work and payment <span class="n">${j.seats_filled}</span></button>
      <button role="tab" data-tab="details" aria-selected="${tab === "details"}">Listing details</button>
    </div>
    <div class="panel" id="panel"></div>`;
  $("#jobPick").addEventListener("change", (e) => select(e.target.value));
  $$(".tabs button").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; $$(".tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === b))); renderTab(); }));
  $("#closeJob")?.addEventListener("click", closeJob);
  renderTab();
}

function renderTab() {
  if (tab === "applicants") return renderApplicants();
  if (tab === "work") return renderWork();
  return renderDetails();
}

async function renderApplicants() {
  const panel = $("#panel");
  panel.innerHTML = skeletonCards(2);
  let items;
  try { ({ items } = await get(`jobs/${current.id}/applications`)); } catch (e) { panel.innerHTML = empty("ph-cloud-slash", "Applicants could not be loaded", esc(e.message)); return; }
  if (!items.length) {
    panel.innerHTML = empty("ph-users", "No applicants yet", current.verification === "verified" ? "Students who apply appear here. You will get a notification for each one." : "Students can apply once our team has reviewed the listing.");
    return;
  }
  const full = current.seats_filled >= current.vacancies;
  panel.innerHTML = items.map((a) => {
    const s = a.student || {};
    const sel = a.status === "selected", no = a.status === "not_selected";
    let acts;
    if (sel) acts = pill(`Selected, seat ${a.seat}`, "ok", "ph-check-circle");
    else if (no) acts = pill("Not selected");
    else if (full || current.status === "closed") acts = pill("Applied");
    else acts = `<button class="btn btn-ghost btn-sm" data-no="${a.id}">Not selected</button><button class="btn btn-primary btn-sm" data-sel="${a.id}" data-name="${esc(s.full_name)}">Select</button>`;
    return `<div class="applicant ${no ? "dim" : ""}">
      <span class="avatar lg">${esc(initials(s.full_name))}</span>
      <div>
        <div class="who"><strong>${esc(s.full_name)}</strong><span class="uni">${esc(s.university || "")}${s.department ? `, ${esc(s.department)}` : ""}</span><span class="uni">Applied ${ago(a.created_at)}</span></div>
        ${a.message ? `<p class="msg">${esc(a.message)}</p>` : `<p class="msg muted">No message.</p>`}
        ${s.skills?.length ? `<div class="skills">${s.skills.map((k) => `<span class="tag">${esc(k)}</span>`).join("")}</div>` : ""}
        ${sel && (s.phone || s.email) ? `<span class="contact">${s.phone ? `<span><i class="ph ph-phone"></i> ${esc(s.phone)}</span>` : ""}${s.email ? `<span><i class="ph ph-envelope-simple"></i> ${esc(s.email)}</span>` : ""}</span>` : ""}
      </div>
      <div class="acts">${acts}</div>
    </div>`;
  }).join("");
  $$("[data-sel]", panel).forEach((b) => b.addEventListener("click", () => confirmSelect(b.dataset.sel, b.dataset.name)));
  $$("[data-no]", panel).forEach((b) => b.addEventListener("click", () => busy(b, async () => {
    try { await post(`applications/${b.dataset.no}/decline`); toast("Marked as not selected.", "ph-info"); await refresh(); } catch (e) { toastError(e); }
  })));
}

function confirmSelect(appId, name) {
  const seat = current.seats_filled + 1;
  const last = seat >= current.vacancies;
  const m = modal(`${modalHead(`Select ${name}?`, `This fills seat ${seat} of ${current.vacancies}.${last ? " It is the last seat, so the listing stops accepting applications." : ""} ${esc(name.split(" ")[0])} gets a notification, and you both see each other's contact details.`)}
    <div class="modal-foot"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="doSel">Select for seat ${seat}</button></div>`);
  $("#doSel").addEventListener("click", (e) => busy(e.currentTarget, async () => {
    try { await post(`applications/${appId}/select`); m.close(); toast(`${name} selected for seat ${seat}.`); await refresh(); } catch (err) { m.close(); toastError(err); await refresh(); }
  }));
}

async function renderWork() {
  const panel = $("#panel");
  panel.innerHTML = skeletonCards(1);
  let items;
  try { ({ items } = await get(`jobs/${current.id}/work`)); } catch (e) { panel.innerHTML = empty("ph-cloud-slash", "Work could not be loaded", esc(e.message)); return; }
  if (!items.length) { panel.innerHTML = empty("ph-hand-pointing", "Nobody selected yet", "Select applicants in the Applicants tab. Their work and payment records appear here."); return; }
  panel.innerHTML = items.map((w) => {
    const c = w.completions[0], p = w.payments[0];
    let body;
    if (!c) body = `<p class="note-text">Waiting for ${esc(w.student.full_name.split(" ")[0])} to mark the work as done.</p>`;
    else if (c.state === "pending") body = `
      <p class="note-text">Marked as done ${ago(c.submitted_at)}</p>
      ${c.note ? `<p class="comp-note">${esc(c.note)}</p>` : ""}
      ${c.has_image ? `<a href="/api/completions/${c.id}/image" target="_blank" rel="noopener" class="link small"><i class="ph ph-image"></i> View attached photo</a>` : ""}
      <div class="row"><button class="btn btn-primary" data-confirm="${c.id}"><i class="ph ph-check"></i>Confirm work</button><button class="btn btn-secondary" data-reject="${c.id}">Send back</button></div>`;
    else if (c.state === "rejected") body = `<div class="banner bad"><i class="ph ph-arrow-counter-clockwise"></i><div><strong>You sent this back</strong><p>${esc(c.reject_reason)}. Waiting for the student to submit again.</p></div></div>`;
    else body = `
      <div class="pay-row">
        <div class="what"><i class="ph-fill ${p ? (p.state === "paid" ? "ph-money" : "ph-warning") : "ph-receipt"}"></i><div><b>${p ? labels.payment[p.state] : "Payment not recorded"}</b><div class="muted" style="font-size:12.5px">${p ? `Marked by ${p.actor?.id === user.id ? "you" : esc(p.actor?.display_name || "the student")}, ${dateTime(p.created_at)}` : `Did you pay ${esc(moneyText(current))} by ${labels.method[current.pay_method]}?`}</div></div></div>
        <div class="row">${p?.state !== "paid" ? `<button class="btn btn-primary btn-sm" data-pay="paid" data-sel="${w.id}">Mark as paid</button>` : ""}${p?.state !== "not_paid" ? `<button class="btn btn-secondary btn-sm" data-pay="not_paid" data-sel="${w.id}">Mark as not paid</button>` : ""}</div>
      </div>
      ${w.payments.length ? `<div class="history"><span>Payment history</span>${w.payments.map((x) => `<span>${dateTime(x.created_at)}. ${esc(x.actor?.display_name || "")} marked ${labels.payment[x.state].toLowerCase()}${x.note ? `: ${esc(x.note)}` : ""}.</span>`).join("")}</div>` : ""}`;
    const cs = !c ? pill("Selected", "ok") : c.state === "pending" ? pill("Waiting for you", "warn", "ph-hourglass-medium") : c.state === "rejected" ? pill("Sent back", "bad") : pill("Confirmed", "ok", "ph-seal-check");
    return `<article class="surface seat-card">
      <div class="row" style="justify-content:space-between;align-items:start">
        <div><h3 style="font-size:var(--fs-md)">${esc(w.student.full_name)}, seat ${w.seat}</h3><p class="note-text" style="margin-top:4px">${[w.student.phone, w.student.email].filter(Boolean).map(esc).join(", ")}</p></div>
        ${cs}
      </div>
      ${body}
    </article>`;
  }).join("");

  $$("[data-confirm]", panel).forEach((b) => b.addEventListener("click", () => busy(b, async () => {
    try { await post(`completions/${b.dataset.confirm}/confirm`); toast("Work confirmed. You can now record the payment."); await refresh(); } catch (e) { toastError(e); }
  })));
  $$("[data-reject]", panel).forEach((b) => b.addEventListener("click", () => sendBack(b.dataset.reject)));
  $$("[data-pay]", panel).forEach((b) => b.addEventListener("click", () => busy(b, async () => {
    try { await post(`selections/${b.dataset.sel}/payment`, { state: b.dataset.pay }); toast(`Recorded as ${b.dataset.pay === "paid" ? "paid" : "not paid"}.`); await refresh(); } catch (e) { toastError(e); }
  })));
}

function sendBack(compId) {
  const m = modal(`${modalHead("Send the work back", "The student sees your reason and can submit again.")}
    <form id="rbForm" novalidate>
      <div class="field"><label for="reason">What is missing?</label><textarea class="input" id="reason" maxlength="500" placeholder="Tell the student what to fix"></textarea><span class="error"><i class="ph ph-warning-circle"></i>A reason of at least 5 characters is required.</span></div>
      <div class="form-error"></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" id="rbGo">Send back</button></div>
    </form>`);
  $("#rbForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const reason = $("#reason").value.trim();
    if (reason.length < 5) { $("#reason").closest(".field").classList.add("invalid"); return; }
    busy($("#rbGo"), async () => {
      try { await post(`completions/${compId}/reject`, { reason }); m.close(); toast("Sent back with your reason.", "ph-arrow-counter-clockwise"); await refresh(); }
      catch (err) { $(".form-error", m.root).innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`; }
    });
  });
}

function renderDetails() {
  const j = current;
  $("#panel").innerHTML = `
    <div class="banner info" style="margin-bottom:20px"><i class="ph ph-info"></i><p>Changing the pay, place, safety note, employment type or schedule sends the listing back for review. Fixing the title, description or skills does not.</p></div>
    <dl class="terms-grid">
      <div><dt>Pay</dt><dd>${esc(moneyText(j))}</dd></div><div><dt>Paid by</dt><dd>${labels.method[j.pay_method]}</dd></div><div><dt>Place</dt><dd>${labels.locType[j.location_type]}</dd></div>
      <div><dt>Location</dt><dd>${esc(j.location_text)}</dd></div><div><dt>Schedule</dt><dd>${esc(j.schedule || "Not set")}</dd></div><div><dt>Seats</dt><dd>${j.vacancies}</dd></div>
      <div><dt>Dates</dt><dd>${j.start_date ? shortDate(j.start_date) : "Flexible"}${j.end_date ? ` to ${shortDate(j.end_date)}` : ""}</dd></div><div><dt>Apply by</dt><dd>${shortDate(j.deadline)}</dd></div><div><dt>Category</dt><dd>${esc(j.category)}</dd></div>
      <div style="grid-column:1/-1"><dt>Safety note</dt><dd>${esc(j.safety_note || "None")}</dd></div>
    </dl>
    <div class="row" style="margin-top:24px"><a class="btn btn-secondary" href="post.html?id=${j.id}"><i class="ph ph-pencil-simple"></i>Edit listing</a><a class="btn btn-ghost" href="job.html?id=${j.id}">See it as students do</a></div>`;
}

function closeJob() {
  const m = modal(`${modalHead("Close this listing?", "Students can no longer apply. Selected students and their work records stay as they are.")}<div class="modal-foot"><button class="btn btn-ghost" data-close>Keep open</button><button class="btn btn-danger" id="doClose">Close listing</button></div>`);
  $("#doClose").addEventListener("click", (e) => busy(e.currentTarget, async () => {
    try { await post(`jobs/${current.id}/close`); m.close(); toast("Listing closed.", "ph-lock-simple"); await refresh(); } catch (err) { m.close(); toastError(err); }
  }));
}

async function refresh() {
  const keepTab = tab;
  ({ items: jobs } = await get("business/jobs"));
  current = jobs.find((j) => j.id === current.id) || jobs[0];
  tab = keepTab;
  renderList();
  renderManage();
}

loadJobs();
