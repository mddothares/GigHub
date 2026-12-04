// Admin review: job queue (FR-25), employers (FR-23), reports (FR-18, NFR-14), users and export (FR-29).
import { get, post, patch } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, modal, modalHead, toast, toastError, busy, empty, skeletonCards } from "../ui.js";
import { esc, labels, moneyText, shortDate, ago, pill, dateTime } from "../format.js";

await mount({ roles: ["admin"], current: "admin.html" });
const tabs = ["jobs", "employers", "reports", "users"];
let tab = tabs.includes(location.hash.slice(1)) ? location.hash.slice(1) : "jobs";

async function loadStats() {
  try {
    const s = await get("admin/stats");
    $("#stats").innerHTML = [["Jobs waiting", s.jobsPending, true], ["Employers waiting", s.employersPending, true], ["Open reports", s.reportsOpen, true], ["Live listings", s.liveJobs], ["Students", s.students]]
      .map(([l, v, attn]) => `<div><span>${l}</span><strong class="${attn && v ? "attn" : ""}">${v}</strong></div>`).join("");
    $("#n-jobs").textContent = s.jobsPending;
    $("#n-employers").textContent = s.employersPending;
    $("#n-reports").textContent = s.reportsOpen;
  } catch (e) { $("#stats").innerHTML = ""; toastError(e); }
}

function show(t) {
  tab = t;
  history.replaceState(null, "", `#${t}`);
  $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
  tabs.forEach((x) => ($(`#tab-${x}`).hidden = x !== t));
  ({ jobs: loadJobs, employers: loadEmployers, reports: loadReports, users: loadUsers })[t]();
}
$$(".tabs button").forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));

function askNote(title, sub, label, onSend) {
  const m = modal(`${modalHead(title, sub)}
    <form id="nForm" novalidate>
      <div class="field"><label for="ntext">${label}</label><textarea class="input" id="ntext" maxlength="1000"></textarea><span class="error"><i class="ph ph-warning-circle"></i>Write a note of at least 3 characters.</span></div>
      <div class="form-error"></div>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="nGo">Send note</button></div>
    </form>`);
  $("#nForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const note = $("#ntext").value.trim();
    if (note.length < 3) { $("#ntext").closest(".field").classList.add("invalid"); return; }
    busy($("#nGo"), async () => {
      try { await onSend(note); m.close(); } catch (err) { $(".form-error", m.root).innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err.message)}</p></div>`; }
    });
  });
}

const fieldNames = { pay_amount: "Pay", pay_structure: "Pay per", pay_method: "Paid by", pay_method_note: "Payment note", location_type: "Place", location_text: "Location", safety_note: "Safety note", employment_type: "Type", schedule: "Schedule", start_date: "Start", end_date: "End", vacancies: "Seats", deadline: "Apply by" };
const fmt = (k, v) => (v === null || v === undefined || v === "" ? "empty" : k === "pay_method" ? labels.method[v] : k === "location_type" ? labels.locType[v] : k === "employment_type" ? labels.type[v] : k === "pay_structure" ? labels.structureName[v] : String(v));

async function loadJobs() {
  const box = $("#tab-jobs");
  box.innerHTML = skeletonCards(2);
  try {
    const { items } = await get("admin/jobs?verification=pending");
    if (!items.length) { box.innerHTML = empty("ph-check-circle", "Nothing to review", "New and edited listings appear here."); return; }
    box.innerHTML = items.map((j) => `
      <article class="surface item" data-id="${j.id}">
        <div class="item-head"><div><h3>${esc(j.title)}</h3><p class="by">${esc(j.business.name)}, ${j.business.kind === "company" ? "company" : "business"} ${j.business_verification === "verified" ? "(verified)" : "<b>(employer not verified yet)</b>"}. ${j.review_changes ? "Edited" : "New listing"}, ${ago(j.updated_at)}.</p></div>${pill("Pending", "warn")}</div>
        ${j.review_changes ? `<div class="changed"><i class="ph ph-pencil-simple"></i><span>Changed: ${Object.entries(j.review_changes).map(([k, c]) => `${fieldNames[k] || k} from ${esc(fmt(k, c.from))} to ${esc(fmt(k, c.to))}`).join("; ")}</span></div>` : ""}
        <dl class="kv">
          <div><dt>Pay</dt><dd>${esc(moneyText(j))}</dd></div><div><dt>Paid by</dt><dd>${labels.method[j.pay_method]}</dd></div><div><dt>Type</dt><dd>${labels.type[j.employment_type]}</dd></div><div><dt>Seats, apply by</dt><dd>${j.vacancies}, ${shortDate(j.deadline)}</dd></div>
          <div class="wide"><dt>Location</dt><dd>${j.is_private_home ? pill("Private home", "warn", "ph-warning") + " " : ""}${labels.locType[j.location_type]}, ${esc(j.location_text)}</dd></div>
          <div class="wide"><dt>Safety note</dt><dd>${esc(j.safety_note || "None")}</dd></div>
          <div class="wide" style="grid-column:1/-1"><dt>Description</dt><dd style="font-weight:400">${esc(j.description)}</dd></div>
        </dl>
        <div class="row"><button class="btn btn-primary btn-sm" data-verify>Verify and publish</button><button class="btn btn-secondary btn-sm" data-reject>Reject with note</button><a class="btn btn-ghost btn-sm" href="job.html?id=${j.id}" target="_blank" rel="noopener">Open listing</a></div>
      </article>`).join("");
    $$("[data-verify]", box).forEach((b) => b.addEventListener("click", () => busy(b, async () => {
      try { await post(`admin/jobs/${b.closest(".item").dataset.id}/verify`); toast("Verified. The employer has been notified."); loadJobs(); loadStats(); } catch (e) { toastError(e); }
    })));
    $$("[data-reject]", box).forEach((b) => b.addEventListener("click", () => askNote("Reject this listing", "The employer sees your note and can edit and resubmit.", "What needs to change?", async (note) => {
      await post(`admin/jobs/${b.closest(".item").dataset.id}/reject`, { note }); toast("Note sent to the employer.", "ph-paper-plane-tilt"); loadJobs(); loadStats();
    })));
  } catch (e) { box.innerHTML = empty("ph-cloud-slash", "Queue could not be loaded", esc(e.message)); }
}

async function loadEmployers() {
  const box = $("#tab-employers");
  box.innerHTML = `<div class="row"><label class="small">Show <select class="input" id="bFilter" style="width:auto;height:36px"><option value="pending">Waiting for verification</option><option value="verified">Verified</option><option value="revoked">Revoked</option><option value="">All</option></select></label></div><div id="bList" class="stack">${skeletonCards(2)}</div>`;
  const filter = $("#bFilter");
  filter.value = box.dataset.filter ?? "pending";
  filter.addEventListener("change", () => { box.dataset.filter = filter.value; loadEmployers(); });
  try {
    const { items } = await get(`admin/businesses${filter.value ? `?verification=${filter.value}` : ""}`);
    const list = $("#bList");
    if (!items.length) { list.innerHTML = empty("ph-storefront", "No employers here", "Employers appear here when they register or change their proof."); return; }
    const link = (u, icon, text) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><i class="ph ${icon}"></i>${esc(text || u.replace(/^https?:\/\//, ""))}</a>` : "");
    list.innerHTML = items.map((b) => `
      <article class="surface item" data-id="${b.user_id}">
        <div class="item-head"><div><h3>${esc(b.name)}</h3><p class="by">${b.kind === "company" ? `Registered company. Legal name: ${esc(b.legal_name)}. Registration no. ${esc(b.registration_no)}.` : "Individual business."} ${esc(b.address || "")}${b.area ? `, ${esc(b.area)}` : ""}. Joined ${ago(b.profile?.created_at)}. ${esc(b.profile?.email || "")}${b.profile?.phone ? `, ${esc(b.profile.phone)}` : ""}</p></div>${pill(labels.verification[b.verification], b.verification === "verified" ? "ok" : b.verification === "pending" ? "warn" : "bad")}</div>
        <div class="proofs">${link(b.website, "ph-globe-simple")}${link(b.social_url, "ph-users-three")}${link(b.maps_url, "ph-map-trifold", "Google Maps listing")}${b.kind !== "company" && b.registration_no ? `<span><i class="ph ph-identification-card"></i>Trade licence ${esc(b.registration_no)}</span>` : ""}</div>
        ${b.verification_note ? `<p class="note-text">Last note: ${esc(b.verification_note)}</p>` : ""}
        <div class="row">${b.verification !== "verified" ? `<button class="btn btn-primary btn-sm" data-act="verify">Verify ${b.kind === "company" ? "company" : "business"}</button>` : ""}${b.verification === "pending" ? `<button class="btn btn-secondary btn-sm" data-act="request-info">Ask for more proof</button>` : ""}${b.verification === "verified" ? `<button class="btn btn-danger btn-sm" data-act="revoke">Revoke verification</button>` : ""}</div>
      </article>`).join("");
    $$("[data-act]", list).forEach((b) => b.addEventListener("click", () => {
      const id = b.closest(".item").dataset.id;
      const act = b.dataset.act;
      if (act === "verify") return busy(b, async () => { try { await post(`admin/businesses/${id}/verify`); toast("Verified. The employer has been notified."); loadEmployers(); loadStats(); } catch (e) { toastError(e); } });
      askNote(act === "revoke" ? "Revoke verification" : "Ask for more proof", "The employer gets this note by email and in the app.", act === "revoke" ? "Why is verification removed?" : "What else should they send?", async (note) => {
        await post(`admin/businesses/${id}/${act}`, { note }); toast("Note sent to the employer.", "ph-paper-plane-tilt"); loadEmployers(); loadStats();
      });
    }));
  } catch (e) { $("#bList").innerHTML = empty("ph-cloud-slash", "Employers could not be loaded", esc(e.message)); }
}

async function loadReports() {
  const box = $("#tab-reports");
  box.innerHTML = skeletonCards(2);
  try {
    const { items } = await get("admin/reports");
    if (!items.length) { box.innerHTML = empty("ph-flag", "No reports", "Reports from students and employers appear here."); return; }
    box.innerHTML = items.map((r) => `
      <article class="surface item" data-id="${r.id}">
        <div class="item-head"><div><h3>${pill(labels.report[r.category], "bad")} <a class="link" href="job.html?id=${r.job?.id}" target="_blank" rel="noopener">${esc(r.job?.title || "Removed job")}</a></h3><p class="by">Reported by ${esc(r.reporter?.display_name)} (${labels.role[r.reporter?.role] || ""}, ${esc(r.reporter?.email || "")}), ${ago(r.created_at)}. Against ${esc(r.job?.business_name || "")}.</p></div>${pill(labels.reportStatus[r.status], r.status === "escalated" ? "solid" : r.status === "closed" ? "" : "warn")}</div>
        <p class="report-text">${esc(r.description)}</p>
        ${r.notes.length ? `<div class="notes">${r.notes.map((n) => `<div class="n"><small>${labels.role[n.author_role]} note, ${esc(n.author?.display_name || "")}, ${dateTime(n.created_at)}</small>${esc(n.body)}</div>`).join("")}</div>` : ""}
        <form class="note-row" novalidate>
          <div class="field"><label for="st-${r.id}">Status</label><select class="input" id="st-${r.id}" name="status">${Object.entries(labels.reportStatus).map(([v, t]) => `<option value="${v}" ${v === r.status ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div class="field"><label for="nt-${r.id}">Admin note</label><input class="input" id="nt-${r.id}" name="admin_note" maxlength="2000" value="${esc(r.admin_note || "")}" placeholder="Visible to admins and, if escalated, to IUB"></div>
          <button class="btn btn-primary">Save</button>
        </form>
      </article>`).join("");
    $$(".note-row", box).forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      busy(f.querySelector("button"), async () => {
        try { await patch(`admin/reports/${f.closest(".item").dataset.id}`, { status: f.status.value, admin_note: f.admin_note.value }); toast(f.status.value === "escalated" ? "Escalated. The university has been notified." : "Report updated."); loadReports(); loadStats(); } catch (err) { toastError(err); }
      });
    }));
  } catch (e) { box.innerHTML = empty("ph-cloud-slash", "Reports could not be loaded", esc(e.message)); }
}

async function loadUsers(q = "") {
  const box = $("#tab-users");
  if (!$("#uSearch")) {
    box.innerHTML = `<div class="row" style="align-items:end"><div class="field" style="flex:1;max-width:360px"><label for="uSearch">Search users</label><div class="input-icon"><i class="ph ph-magnifying-glass"></i><input class="input" id="uSearch" type="search" placeholder="Name or email"></div></div>
      <a class="btn btn-secondary btn-sm" href="/api/admin/export/users.csv" download><i class="ph ph-download-simple"></i>Users CSV</a><a class="btn btn-secondary btn-sm" href="/api/admin/export/jobs.csv" download>Jobs CSV</a><a class="btn btn-secondary btn-sm" href="/api/admin/export/reports.csv" download>Reports CSV</a></div><div class="surface tbl-wrap" id="uTable"></div>`;
    let t;
    $("#uSearch").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => loadUsers(e.target.value), 300); });
  }
  try {
    const { items } = await get(`admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    $("#uTable").innerHTML = `<table><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Joined</th><th>Status</th><th></th></tr></thead><tbody>${items.map((u) => `
      <tr><td>${esc(u.display_name)}</td><td>${labels.role[u.role]}</td><td>${esc(u.email)}</td><td>${shortDate(u.created_at)}</td><td>${pill(u.status === "active" ? "Active" : "Suspended", u.status === "active" ? "ok" : "bad")}</td>
      <td>${u.role === "admin" ? "" : `<button class="btn btn-ghost btn-sm" data-user="${u.id}" data-status="${u.status === "active" ? "suspended" : "active"}">${u.status === "active" ? "Suspend" : "Restore"}</button>`}</td></tr>`).join("")}</tbody></table>`;
    $$("[data-user]").forEach((b) => b.addEventListener("click", () => busy(b, async () => {
      try { await patch(`admin/users/${b.dataset.user}`, { status: b.dataset.status }); toast(b.dataset.status === "active" ? "User restored." : "User suspended."); loadUsers($("#uSearch").value); } catch (e) { toastError(e); }
    })));
  } catch (e) { $("#uTable").innerHTML = `<p class="note-text" style="padding:16px">${esc(e.message)}</p>`; }
}

loadStats();
show(tab);
