// Post or edit a job (FR-05, FR-06, FR-24, D-014). The preview shows the exact card students will see.
import { get, post, patch } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, jobCard, showErrors, clearErrors, formData, busy, toast } from "../ui.js";
import { AREAS, esc } from "../format.js";

const user = await mount({ roles: ["business", "company"], current: "post.html" });
const form = $("#form");
const id = new URLSearchParams(location.search).get("id");
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
$("#areas").innerHTML = AREAS.map((a) => `<option>${a}</option>`).join("");
$("#f-deadline").min = today;
let original = null;

if (id) {
  try {
    const { job, viewer } = await get(`jobs/${encodeURIComponent(id)}`);
    if (!viewer.is_owner) throw new Error("You can only edit your own listings.");
    original = job;
    $("#title").textContent = "Edit job";
    $("#intro").textContent = "Changes to the pay, place, safety note, employment type or schedule send the listing back for a quick review. Fixing the title, description or skills does not.";
    $("#submitBtn").textContent = "Save changes";
    for (const el of form.elements) {
      if (!el.name || !(el.name in job)) continue;
      const v = job[el.name];
      el.value = Array.isArray(v) ? v.join(", ") : v ?? "";
    }
    if (job.status === "closed" && job.closed_reason === "deadline") {
      $("#formTop").innerHTML = `<div class="banner info"><i class="ph ph-calendar-x"></i><p>This listing closed because its apply-by date passed. Set a new date to reopen it.</p></div>`;
    }
    if (job.seats_filled) $("#f-vac").min = job.seats_filled;
  } catch (e) {
    $("#formTop").innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(e.message)}</p></div>`;
    $("#submitBtn").disabled = true;
  }
} else {
  const d = new Date(Date.now() + 14 * 86400000);
  $("#f-deadline").value = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);
  if (user.business?.area) $("#f-area").value = user.business.area;
  if (user.business?.address) $("#f-location").value = user.business.address;
}

function update() {
  const v = formData(form);
  $("#preview").innerHTML = jobCard({
    id: "preview", title: v.title, employment_type: v.employment_type, pay_amount: Number(v.pay_amount) || 0, pay_structure: v.pay_structure,
    location_type: v.location_type, area: v.area, schedule: v.schedule, deadline: v.deadline || today, vacancies: Number(v.vacancies) || 1, seats_filled: original?.seats_filled || 0,
    business: { name: user.business?.name || user.display_name, verified: user.business?.verification === "verified" },
  }, { link: false });
  $("#homeWarn").hidden = v.location_type !== "private_home";
  $("#methodNote").hidden = v.pay_method !== "other";
}
$$("input, select, textarea", form).forEach((el) => el.addEventListener("input", update));
update();

form.addEventListener("submit", (e) => {
  e.preventDefault();
  clearErrors(form);
  const v = formData(form);
  const body = { ...v, pay_amount: v.pay_amount.replace(/,/g, ""), vacancies: Number(v.vacancies) };
  busy($("#submitBtn"), async () => {
    try {
      if (original) {
        const res = await patch(`jobs/${original.id}`, body);
        toast(res.sent_for_review ? "Saved. The listing went back for a quick review." : "Changes saved.", res.sent_for_review ? "ph-hourglass-medium" : "ph-check-circle");
        setTimeout(() => (location.href = `business.html?job=${original.id}`), 900);
      } else {
        const { job } = await post("jobs", body);
        toast("Submitted. Your listing is waiting for review.", "ph-hourglass-medium");
        setTimeout(() => (location.href = `business.html?job=${job.id}`), 900);
      }
    } catch (err) {
      showErrors(form, err);
    }
  });
});
