// Shared UI helpers for the mockup. In the real app these become js/ui.js, js/format.js and js/layout.js.
import { businesses, labels, notifications, roles } from "./data.js";

export const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function money(job) {
  const amount = job.pay.toLocaleString("en-IN");
  return `<span class="mono">BDT ${amount}</span><small>${labels.structure[job.structure]}</small>`;
}
export const moneyText = (job) => `BDT ${job.pay.toLocaleString("en-IN")} ${labels.structure[job.structure]}`;

export function shortDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function seats(vacancies, filled) {
  const pips = Array.from({ length: Math.min(vacancies, 8) }, (_, i) => `<span class="pip ${i < filled ? "on" : ""}"></span>`).join("");
  return `<span class="seats"><span class="pips" aria-hidden="true">${pips}</span>${filled} of ${vacancies} ${vacancies === 1 ? "seat" : "seats"} filled</span>`;
}

export function jobCard(job) {
  const biz = businesses[job.biz];
  const free = job.vacancies - job.filled;
  return `
  <a class="job-card" href="job.html?id=${job.id}">
    <div class="jc-top">
      <span class="jc-biz">${esc(biz.name)}${biz.verified ? ' <i class="ph-fill ph-seal-check" style="color:var(--accent)" aria-label="Verified business"></i>' : ""}</span>
      <span class="tag">${labels.type[job.type]}</span>
    </div>
    <h3>${esc(job.title)}</h3>
    <div class="jc-pay">${money(job)}</div>
    <div class="jc-meta">
      <span><i class="ph ${labels.locIcon[job.locType]}"></i>${labels.locType[job.locType]}${job.area !== "Online" ? ", " + esc(job.area) : ""}</span>
      <span><i class="ph ph-clock"></i><span class="clip">${esc(job.schedule)}</span></span>
    </div>
    <div class="jc-foot">
      ${job.locType === "private_home" ? '<span class="jc-warn"><i class="ph-fill ph-warning"></i>Private home</span>' : `<span>${free} ${free === 1 ? "seat" : "seats"} open</span>`}
      <span>Apply by ${shortDate(job.deadline)}</span>
    </div>
  </a>`;
}

/* ---------- Header and footer ---------- */
const navSets = {
  public: [["jobs.html", "Find work"], ["index.html#safety", "Safety"], ["index.html#employers", "For employers"]],
  student: [["jobs.html", "Find work"], ["student.html", "My work"], ["index.html#safety", "Safety"]],
  business: [["business.html", "Dashboard"], ["post.html", "Post a job"], ["index.html#safety", "Safety"]],
  admin: [["admin.html", "Review"], ["jobs.html", "Public listings"]],
};

export function header(role = "public", current = "") {
  const links = navSets[role].map(([href, text]) => `<a href="${href}" ${current === href ? 'aria-current="page"' : ""}>${text}</a>`).join("");
  const right = role === "public"
    ? `<a class="btn btn-ghost btn-sm" href="login.html">Log in</a><a class="btn btn-secondary btn-sm" href="login.html?mode=register">Create account</a>`
    : `<div style="position:relative">
         <button class="icon-btn" id="bellBtn" aria-label="Notifications" aria-expanded="false"><i class="ph ph-bell"></i><span class="count">${notifications[role].filter((n) => n.unread).length}</span></button>
         <div class="dropdown" id="bellMenu" hidden>
           <div class="dropdown-head">Notifications <button class="btn btn-ghost btn-sm" id="markRead">Mark all read</button></div>
           ${notifications[role].map((n) => `<a class="notif ${n.unread ? "unread" : ""}" href="${n.href}"><span class="ic"><i class="ph ${n.ic}"></i></span><span>${n.text}<time>${n.when}</time></span></a>`).join("")}
         </div>
       </div>
       <span class="avatar" title="${esc(roles[role].name)}">${roles[role].initials}</span>`;
  return `
  <header class="site-header">
    <div class="container">
      <a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true"></span>Gig Hub</a>
      <nav class="nav-links" id="navLinks" aria-label="Main">${links}</nav>
      <div class="header-actions">
        <button class="icon-btn" id="themeBtn" aria-label="Switch colour theme"><i class="ph ph-moon"></i></button>
        ${right}
        <button class="icon-btn menu-toggle" id="menuBtn" aria-label="Open menu"><i class="ph ph-list"></i></button>
      </div>
    </div>
  </header>`;
}

export function footer() {
  return `
  <footer class="site-footer">
    <div class="container">
      <div class="cols">
        <div>
          <a class="brand" href="index.html" style="color:var(--ink)"><span class="brand-mark" aria-hidden="true"></span>Gig Hub</a>
          <p style="margin-top:12px;max-width:34ch">Part-time and short-term work for IUB students, from businesses our team has checked.</p>
        </div>
        <div><h4>Students</h4><ul><li><a href="jobs.html">Find work</a></li><li><a href="student.html">My work</a></li><li><a href="index.html#safety">Safety guidance</a></li></ul></div>
        <div><h4>Employers</h4><ul><li><a href="login.html?portal=business&mode=register">Register a business</a></li><li><a href="login.html?portal=company&mode=register">Register a company</a></li><li><a href="post.html">Post a job</a></li></ul></div>
        <div><h4>Help</h4><ul><li><a href="#">Report a problem</a></li><li><a href="#">How verification works</a></li><li><a href="#">Terms and privacy</a></li></ul></div>
      </div>
      <div class="legal">
        <span>Gig Hub does not hold or send money. Pay is settled between you and the employer.</span>
        <span>IUB supports the escalation path for serious disputes. It does not guarantee pay or employment.</span>
      </div>
    </div>
  </footer>`;
}

/* ---------- Theme ---------- */
function applyThemeIcon() {
  const btn = $("#themeBtn");
  if (!btn) return;
  const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  btn.innerHTML = `<i class="ph ${dark ? "ph-sun" : "ph-moon"}"></i>`;
}
function initTheme() {
  try { const t = localStorage.getItem("gh-theme"); if (t) document.documentElement.dataset.theme = t; } catch {}
  applyThemeIcon();
  $("#themeBtn")?.addEventListener("click", () => {
    const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("gh-theme", next); } catch {}
    applyThemeIcon();
  });
}

/* ---------- Modal and toast ---------- */
export function modal(html) {
  let root = $("#modalRoot");
  if (!root) { root = document.createElement("div"); root.id = "modalRoot"; root.className = "modal-root"; document.body.append(root); }
  root.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  requestAnimationFrame(() => root.classList.add("open"));
  const close = () => root.classList.remove("open");
  root.onclick = (e) => { if (e.target === root || e.target.closest("[data-close]")) close(); };
  document.addEventListener("keydown", function onKey(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } });
  root.querySelector("input, textarea, select, button:not([data-close])")?.focus();
  return { root, close };
}

export function toast(text, icon = "ph-check-circle") {
  let root = $("#toastRoot");
  if (!root) { root = document.createElement("div"); root.id = "toastRoot"; root.className = "toast-root"; root.setAttribute("aria-live", "polite"); document.body.append(root); }
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<i class="ph-fill ${icon}"></i><span>${text}</span>`;
  root.append(el);
  setTimeout(() => el.remove(), 4200);
}

/* ---------- Reveal on scroll ---------- */
function initReveal() {
  const els = $$(".reveal");
  if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });
  els.forEach((e) => io.observe(e));
}

/* ---------- Mockup switcher (not part of the product) ---------- */
function mockSwitcher() {
  const pages = [
    ["index.html", "ph-house", "Home"], ["jobs.html", "ph-magnifying-glass", "Find work"], ["job.html?id=j1", "ph-briefcase", "Job detail"],
    ["job.html?id=j4", "ph-warning", "Job detail, private home"], ["login.html", "ph-sign-in", "Log in / register"],
    ["student.html", "ph-student", "Student: my work"], ["business.html", "ph-storefront", "Business: manage job"],
    ["post.html", "ph-plus-square", "Business: post a job"], ["admin.html", "ph-shield-check", "Admin: review"],
  ];
  const wrap = document.createElement("div");
  wrap.className = "mock-switch";
  wrap.innerHTML = `<button id="mockBtn"><i class="ph ph-squares-four"></i>Mockup screens</button>
    <div class="dropdown" id="mockMenu" hidden><small>Design mockup only</small>${pages.map(([h, i, t]) => `<a href="${h}"><i class="ph ${i}"></i>${t}</a>`).join("")}</div>`;
  document.body.append(wrap);
  $("#mockBtn").onclick = () => { $("#mockMenu").hidden = !$("#mockMenu").hidden; };
}

export function mount({ role = "public", current = "", withFooter = true } = {}) {
  document.body.insertAdjacentHTML("afterbegin", header(role, current));
  if (withFooter) document.body.insertAdjacentHTML("beforeend", footer());
  initTheme();
  $("#menuBtn")?.addEventListener("click", () => $("#navLinks").classList.toggle("open"));
  const bell = $("#bellBtn");
  if (bell) {
    bell.onclick = (e) => { e.stopPropagation(); const m = $("#bellMenu"); m.hidden = !m.hidden; bell.setAttribute("aria-expanded", String(!m.hidden)); };
    document.addEventListener("click", (e) => { if (!e.target.closest("#bellMenu")) $("#bellMenu").hidden = true; });
    $("#markRead").onclick = (e) => { e.stopPropagation(); $$(".notif.unread").forEach((n) => n.classList.remove("unread")); bell.querySelector(".count")?.remove(); };
  }
  mockSwitcher();
  initReveal();
}
