// Home: live job counts, a slowly rotating stack of real listings, categories and two job columns.
import { get } from "../api.js";
import { mount } from "../layout.js";
import { $, jobCard, skeletonCards, initReveal } from "../ui.js";
import { esc, AREAS } from "../format.js";

const REGULAR = "part_time,full_time,internship,contract,seasonal";
const GIGS = "one_time_gig,freelance,temporary";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

mount();
$("#harea").insertAdjacentHTML("beforeend", AREAS.map((a) => `<option>${a}</option>`).join(""));
$("#stack").innerHTML = `<div class="job-card skeleton-card" data-pos="0"><div class="skeleton" style="height:14px;width:50%"></div><div class="skeleton" style="height:22px;width:80%"></div><div class="skeleton" style="height:18px;width:40%"></div></div>`;
$("#regular").innerHTML = skeletonCards(2);
$("#gigs").innerHTML = skeletonCards(2);

const [all, regular, gigs, cats] = await Promise.all([
  get("jobs?limit=6").catch(() => ({ items: [], total: 0 })),
  get(`jobs?limit=3&type=${REGULAR}`).catch(() => ({ items: [] })),
  get(`jobs?limit=3&type=${GIGS}`).catch(() => ({ items: [] })),
  get("jobs/categories").catch(() => ({ items: [] })),
]);

$("#live").innerHTML = all.total ? `<i class="ph ph-briefcase"></i><span><b>${all.total}</b> checked ${all.total === 1 ? "job is" : "jobs are"} open right now</span>` : "";
const none = (t) => `<p class="note-text">${t}</p>`;
$("#regular").innerHTML = regular.items.length ? regular.items.map((j) => jobCard(j)).join("") : none("No regular listings are open right now.");
$("#gigs").innerHTML = gigs.items.length ? gigs.items.map((j) => jobCard(j)).join("") : none("No short-term gigs are open right now.");
$("#cats").innerHTML = cats.items.slice(0, 8).map((c) => `<a class="chip" href="jobs.html?category=${encodeURIComponent(c.name)}">${esc(c.name)}</a>`).join("");

// The card stack: the front card slides out and moves to the back every few seconds.
const stackJobs = all.items.slice(0, 3);
const stack = $("#stack");
if (!stackJobs.length) {
  stack.hidden = true;
} else {
  stack.innerHTML = stackJobs.map((j) => jobCard(j)).join("");
  const cards = [...stack.children];
  let order = cards.map((_, i) => i);
  const place = () => order.forEach((cardIdx, pos) => (cards[cardIdx].dataset.pos = String(pos)));
  place();
  if (cards.length > 1 && !reduceMotion) {
    let timer = setInterval(rotate, 3800);
    function rotate() {
      const front = cards[order[0]];
      front.dataset.pos = "out";
      setTimeout(() => { order.push(order.shift()); place(); }, 450);
    }
    stack.addEventListener("mouseenter", () => clearInterval(timer));
    stack.addEventListener("focusin", () => clearInterval(timer));
    stack.addEventListener("mouseleave", () => { clearInterval(timer); timer = setInterval(rotate, 3800); });
  }
}

// Seats demo in the employer band fills one seat at a time, then resets.
const pips = [...document.querySelectorAll("#seatDemo span")];
if (reduceMotion) pips.slice(0, 2).forEach((p) => p.classList.add("on"));
else {
  let n = 0;
  setInterval(() => { n = (n + 1) % (pips.length + 2); pips.forEach((p, i) => p.classList.toggle("on", i < n)); }, 1100);
}
initReveal();
