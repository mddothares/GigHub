// Full notification list (FR-35).
import { get, post } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, empty, toastError } from "../ui.js";
import { esc, ago } from "../format.js";

await mount({ roles: ["student", "business", "company", "admin", "university"] });

async function load() {
  try {
    const { items } = await get("me/notifications");
    $("#list").innerHTML = items.length ? items.map((n) => `<a class="notif ${n.read_at ? "" : "unread"}" href="${esc(n.link || "#")}" data-id="${n.id}"><span class="ic"><i class="ph ph-bell-simple"></i></span><span><b style="font-weight:600">${esc(n.title)}</b>${n.body ? `<br><span class="muted">${esc(n.body)}</span>` : ""}<time>${ago(n.created_at)}</time></span></a>`).join("")
      : empty("ph-bell", "No notifications yet", "Updates about your applications, listings and reports appear here.");
    $$(".notif.unread").forEach((a) => a.addEventListener("click", () => post("me/notifications/read", { ids: [a.dataset.id] }).catch(() => {})));
  } catch (e) { toastError(e); }
}
$("#markAll").addEventListener("click", async () => {
  try { await post("me/notifications/read", { all: true }); $$(".notif.unread").forEach((n) => n.classList.remove("unread")); $("#bellBtn .count")?.remove(); } catch (e) { toastError(e); }
});
load();
