// Header, footer, theme and the role guard. Every page calls mount() first.
import { get, post } from "./api.js";
import { esc, ago, initials, labels } from "./format.js";
import { $, $$, initReveal } from "./ui.js";

const homes = { student: "student.html", business: "business.html", company: "business.html", admin: "admin.html", university: "university.html" };
export const homeFor = (role) => homes[role] || "index.html";

const navSets = {
  public: [["jobs.html", "Find work"], ["safety.html", "Safety"], ["index.html#employers", "For employers"]],
  student: [["jobs.html", "Find work"], ["student.html", "My work"], ["safety.html", "Safety"]],
  business: [["business.html", "Dashboard"], ["post.html", "Post a job"], ["safety.html", "Safety"]],
  admin: [["admin.html", "Review"], ["jobs.html", "Public listings"]],
  university: [["university.html", "Escalated reports"], ["safety.html", "Safety"]],
};

function header(user, current) {
  const set = user ? navSets[user.role === "company" ? "business" : user.role] : navSets.public;
  const links = set.map(([href, text]) => `<a href="${href}" ${current === href ? 'aria-current="page"' : ""}>${text}</a>`).join("");
  const right = !user
    ? `<a class="btn btn-ghost btn-sm" href="login.html">Log in</a><a class="btn btn-secondary btn-sm" href="login.html?mode=register">Create account</a>`
    : `<div class="menu">
         <button class="icon-btn" id="bellBtn" aria-label="Notifications" aria-expanded="false" aria-haspopup="true"><i class="ph ph-bell"></i>${user.unread ? `<span class="count">${user.unread > 9 ? "9+" : user.unread}</span>` : ""}</button>
         <div class="dropdown" id="bellMenu" hidden style="width:360px;padding:0"></div>
       </div>
       <div class="menu">
         <button class="avatar-btn" id="meBtn" aria-label="Account menu" aria-expanded="false" aria-haspopup="true"><span class="avatar">${esc(initials(user.display_name))}</span></button>
         <div class="dropdown" id="meMenu" hidden>
           <div class="who"><strong>${esc(user.display_name)}</strong>${labels.role[user.role]}</div>
           <a href="${homeFor(user.role)}"><i class="ph ph-squares-four"></i>Dashboard</a>
           <a href="account.html"><i class="ph ph-user-circle"></i>Account</a>
           <a href="notifications.html"><i class="ph ph-bell"></i>Notifications</a>
           <button id="logoutBtn"><i class="ph ph-sign-out"></i>Log out</button>
         </div>
       </div>`;
  return `
  <a class="sr-only" href="#main">Skip to content</a>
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

function footer() {
  return `
  <footer class="site-footer">
    <div class="container">
      <div class="cols">
        <div>
          <a class="brand" href="index.html" style="color:var(--ink)"><span class="brand-mark" aria-hidden="true"></span>Gig Hub</a>
          <p style="margin-top:12px;max-width:34ch">Part-time and short-term work for IUB students, from businesses our team has checked.</p>
        </div>
        <div><h4>Students</h4><ul><li><a href="jobs.html">Find work</a></li><li><a href="student.html">My work</a></li><li><a href="safety.html">Safety guidance</a></li></ul></div>
        <div><h4>Employers</h4><ul><li><a href="login.html?portal=business&mode=register">Register a business</a></li><li><a href="login.html?portal=company&mode=register">Register a company</a></li><li><a href="post.html">Post a job</a></li></ul></div>
        <div><h4>Help</h4><ul><li><a href="safety.html#report">Report a problem</a></li><li><a href="safety.html#verification">How verification works</a></li><li><a href="safety.html#privacy">Privacy</a></li></ul></div>
      </div>
      <div class="legal">
        <span>Gig Hub does not hold or send money. Pay is settled between you and the employer.</span>
        <span>IUB supports the escalation path for serious disputes. It does not guarantee pay or employment.</span>
      </div>
    </div>
  </footer>`;
}

const isDark = () => document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
function initTheme() {
  try { const t = localStorage.getItem("gh-theme"); if (t) document.documentElement.dataset.theme = t; } catch {}
  const btn = $("#themeBtn");
  const icon = () => (btn.innerHTML = `<i class="ph ${isDark() ? "ph-sun" : "ph-moon"}"></i>`);
  icon();
  btn.onclick = () => {
    const next = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("gh-theme", next); } catch {}
    icon();
  };
}

function toggleMenu(btn, menu, onOpen) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = menu.hidden;
    $$(".menu .dropdown").forEach((d) => (d.hidden = true));
    $$(".menu > button").forEach((b) => b.setAttribute("aria-expanded", "false"));
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) onOpen?.();
  });
}

async function loadBell() {
  const menu = $("#bellMenu");
  menu.innerHTML = `<div class="dropdown-head">Notifications</div><div class="notif-empty">Loading</div>`;
  try {
    const { items, unread } = await get("me/notifications");
    const list = items.slice(0, 6);
    menu.innerHTML = `<div class="dropdown-head">Notifications ${unread ? `<button class="btn btn-ghost btn-sm" id="markRead">Mark all read</button>` : ""}</div>
      ${list.length ? list.map((n) => `<a class="notif ${n.read_at ? "" : "unread"}" href="${esc(n.link || "notifications.html")}" data-id="${n.id}"><span class="ic"><i class="ph ph-bell-simple"></i></span><span>${esc(n.title)}<time>${ago(n.created_at)}</time></span></a>`).join("") : `<div class="notif-empty">Nothing new yet.</div>`}
      <a class="dropdown-foot" href="notifications.html">See all notifications</a>`;
    $("#markRead")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      await post("me/notifications/read", { all: true });
      $$(".notif.unread", menu).forEach((n) => n.classList.remove("unread"));
      $("#bellBtn .count")?.remove();
      e.target.remove();
    });
    $$(".notif.unread", menu).forEach((a) => a.addEventListener("click", () => { post("me/notifications/read", { ids: [a.dataset.id] }).catch(() => {}); }));
  } catch {
    menu.innerHTML = `<div class="notif-empty">Notifications could not be loaded.</div>`;
  }
}

// mount({ current, roles, footer }) -> user (or null). Redirects when roles is set and the user does not match.
export async function mount({ current = "", roles = null, withFooter = true } = {}) {
  let user = null;
  try { ({ user } = await get("auth/me")); } catch { user = null; }
  if (roles) {
    if (!user) { location.replace(`login.html?next=${encodeURIComponent(location.pathname.slice(1) + location.search)}`); return new Promise(() => {}); }
    if (!roles.includes(user.role)) { location.replace(homeFor(user.role)); return new Promise(() => {}); }
  }
  document.body.insertAdjacentHTML("afterbegin", header(user, current));
  if (withFooter) document.body.insertAdjacentHTML("beforeend", footer());
  initTheme();
  $("#menuBtn").onclick = () => $("#navLinks").classList.toggle("open");
  if (user) {
    toggleMenu($("#bellBtn"), $("#bellMenu"), loadBell);
    toggleMenu($("#meBtn"), $("#meMenu"));
    document.addEventListener("click", (e) => { if (!e.target.closest(".menu")) $$(".menu .dropdown").forEach((d) => (d.hidden = true)); });
    $("#logoutBtn").onclick = async () => { await post("auth/logout").catch(() => {}); location.href = "index.html"; };
    if (user.status === "suspended") {
      $("main")?.insertAdjacentHTML("afterbegin", `<div class="container" style="padding-top:16px"><div class="banner bad"><i class="ph ph-prohibit"></i><p><b>Your account is suspended.</b> You can still read your history, but you cannot post, apply or change anything. Contact the Gig Hub team.</p></div></div>`);
    }
  }
  initReveal();
  return user;
}
