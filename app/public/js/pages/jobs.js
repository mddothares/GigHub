// Find work: filters, search, sort and paging over GET /api/jobs (FR-07, FR-08).
import { get } from "../api.js";
import { mount } from "../layout.js";
import { $, $$, jobCard, skeletonCards, empty } from "../ui.js";
import { labels, esc, AREAS } from "../format.js";

await mount({ current: "jobs.html" });

const params = new URLSearchParams(location.search);
const state = {
  q: params.get("q") || "",
  type: new Set((params.get("type") || "").split(",").filter(Boolean)),
  location_type: new Set((params.get("location_type") || "").split(",").filter(Boolean)),
  arrangement: new Set((params.get("arrangement") || "").split(",").filter(Boolean)),
  category: params.get("category") || "",
  pay_structure: params.get("pay_structure") || "",
  area: params.get("area") || "",
  sort: params.get("sort") || "new",
  page: 1,
};
const sources = { type: labels.type, location_type: labels.locType, arrangement: labels.arrangement };

for (const el of $$("[data-filter]")) {
  const key = el.dataset.filter;
  el.innerHTML = Object.entries(sources[key]).map(([v, t]) => `<button class="chip" type="button" data-v="${v}" aria-pressed="${state[key].has(v)}">${t}</button>`).join("");
  el.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    state[key].has(b.dataset.v) ? state[key].delete(b.dataset.v) : state[key].add(b.dataset.v);
    b.setAttribute("aria-pressed", String(state[key].has(b.dataset.v)));
    load();
  });
}
const { items: cats } = await get("jobs/categories").catch(() => ({ items: [] }));
const catNames = new Set(cats.map((c) => c.name));
if (state.category) catNames.add(state.category);
$("#category").insertAdjacentHTML("beforeend", [...catNames].map((c) => `<option>${esc(c)}</option>`).join(""));
$("#area").insertAdjacentHTML("beforeend", AREAS.map((a) => `<option>${a}</option>`).join(""));
for (const id of ["q", "category", "pay_structure", "area", "sort"]) $("#" + id).value = state[id];

let t;
$("#q").addEventListener("input", (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(load, 300); });
for (const id of ["category", "pay_structure", "area", "sort"]) $("#" + id).addEventListener("change", (e) => { state[id] = e.target.value; load(); });
$("#clear").addEventListener("click", () => {
  Object.assign(state, { q: "", category: "", pay_structure: "", area: "" });
  ["type", "location_type", "arrangement"].forEach((k) => state[k].clear());
  $$(".filters .chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
  for (const id of ["q", "category", "pay_structure", "area"]) $("#" + id).value = "";
  load();
});
$("#filterToggle").addEventListener("click", (e) => {
  const open = $("#filters").classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});

function query(page) {
  const p = new URLSearchParams();
  if (state.q.trim()) p.set("q", state.q.trim());
  for (const k of ["type", "location_type", "arrangement"]) if (state[k].size) p.set(k, [...state[k]].join(","));
  for (const k of ["category", "pay_structure", "area"]) if (state[k]) p.set(k, state[k]);
  if (state.sort !== "new") p.set("sort", state.sort);
  history.replaceState(null, "", p.toString() ? `?${p}` : location.pathname);
  p.set("page", page);
  return p.toString();
}

let controller;
async function load(page = 1) {
  controller?.abort();
  controller = new AbortController();
  if (page === 1) $("#results").innerHTML = skeletonCards(4);
  $("#more").innerHTML = "";
  try {
    const data = await get(`jobs?${query(page)}`, { signal: controller.signal });
    $("#count").textContent = `${data.total} ${data.total === 1 ? "job" : "jobs"} open`;
    const html = data.items.map((j) => jobCard(j)).join("");
    if (page === 1) {
      $("#results").innerHTML = html || empty("ph-binoculars", "No jobs match these filters", "Try removing a filter or searching a broader word. New listings appear here after our team checks them.", `<button class="btn btn-secondary btn-sm" id="clear2">Clear filters</button>`);
      $("#clear2")?.addEventListener("click", () => $("#clear").click());
    } else $("#results").insertAdjacentHTML("beforeend", html);
    if (data.page * data.limit < data.total) {
      $("#more").innerHTML = `<button class="btn btn-secondary">Show more jobs</button>`;
      $("#more button").addEventListener("click", () => load(page + 1));
    }
  } catch (e) {
    if (e.name === "AbortError") return;
    $("#results").innerHTML = empty("ph-cloud-slash", "Jobs could not be loaded", esc(e.message), `<button class="btn btn-secondary btn-sm" id="retry">Try again</button>`);
    $("#retry")?.addEventListener("click", () => load());
  }
}
load();
