// University support: read escalated reports and add notes (FR-19, UC-21). No other powers (TBD-7).
import { get, post } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, toast, busy, empty, skeletonCards } from "../ui.js";
import { esc, labels, ago, dateTime, pill } from "../format.js";

await mount({ roles: ["university"], current: "university.html" });

async function load() {
  const box = $("#list");
  box.innerHTML = skeletonCards(2);
  try {
    const { items } = await get("university/reports");
    if (!items.length) { box.innerHTML = empty("ph-buildings", "No escalated reports", "When the Gig Hub team escalates a serious case, it appears here."); return; }
    box.innerHTML = items.map((r) => `
      <article class="surface item" data-id="${r.id}">
        <div class="item-head"><div><h3>${pill(labels.report[r.category], "bad")} ${esc(r.job?.title || "Removed job")}</h3><p class="by">Employer: ${esc(r.job?.business_name || "")}. Reported by ${esc(r.reporter?.display_name)} (${labels.role[r.reporter?.role] || ""}), ${ago(r.created_at)}.</p></div>${pill("Escalated", "solid")}</div>
        <p class="report-text">${esc(r.description)}</p>
        ${r.admin_note ? `<div class="banner info"><i class="ph ph-shield-check"></i><div><strong>Gig Hub team note</strong><p>${esc(r.admin_note)}</p></div></div>` : ""}
        ${r.notes.length ? `<div class="notes">${r.notes.map((n) => `<div class="n"><small>${labels.role[n.author_role]}, ${esc(n.author?.display_name || "")}, ${dateTime(n.created_at)}</small>${esc(n.body)}</div>`).join("")}</div>` : ""}
        <form class="stack" novalidate>
          <div class="field"><label for="n-${r.id}">Add a note</label><textarea class="input" id="n-${r.id}" name="body" maxlength="2000" style="min-height:80px" placeholder="What the university did or decided"></textarea></div>
          <div><button class="btn btn-primary btn-sm">Add note</button></div>
        </form>
      </article>`).join("");
    $$("form", box).forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!f.body.value.trim()) return f.body.focus();
      busy(f.querySelector("button"), async () => {
        try { await post(`university/reports/${f.closest(".item").dataset.id}/notes`, { body: f.body.value }); toast("Note added. The Gig Hub team has been notified."); load(); } catch (err) { toast(err.message, "ph-warning-circle"); }
      });
    }));
  } catch (e) { box.innerHTML = empty("ph-cloud-slash", "Reports could not be loaded", esc(e.message)); }
}
load();
