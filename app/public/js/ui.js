// Small UI helpers: query, toast, modal, reveal-on-scroll, form errors, shared components.
import { esc, labels, moneyHtml, shortDate } from "./format.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(text, icon = "ph-check-circle") {
  let root = $("#toastRoot");
  if (!root) {
    root = document.createElement("div");
    root.id = "toastRoot";
    root.className = "toast-root";
    root.setAttribute("aria-live", "polite");
    document.body.append(root);
  }
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<i class="ph-fill ${icon}"></i><span>${esc(text)}</span>`;
  root.append(el);
  setTimeout(() => el.remove(), 4500);
}
export const toastError = (err) => toast(err?.message || "Something went wrong.", "ph-warning-circle");

// Opens a dialog. Returns { root, close }. Elements with data-close close it.
export function modal(html, { onClose } = {}) {
  let root = $("#modalRoot");
  if (!root) {
    root = document.createElement("div");
    root.id = "modalRoot";
    root.className = "modal-root";
    document.body.append(root);
  }
  const opener = document.activeElement;
  root.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  requestAnimationFrame(() => root.classList.add("open"));
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() {
    root.classList.remove("open");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => { if (!root.classList.contains("open")) root.innerHTML = ""; }, 300);
    opener?.focus?.();
    onClose?.();
  }
  root.onclick = (e) => { if (e.target === root || e.target.closest("[data-close]")) close(); };
  document.addEventListener("keydown", onKey);
  setTimeout(() => root.querySelector("textarea, input, select, button:not([data-close])")?.focus(), 30);
  return { root, close };
}

export const modalHead = (title, sub = "") => `<div class="modal-head"><div><h2>${esc(title)}</h2>${sub ? `<p class="muted" style="margin-top:4px;font-size:14px">${sub}</p>` : ""}</div><button class="icon-btn" data-close aria-label="Close"><i class="ph ph-x"></i></button></div>`;

// Show API validation errors next to their fields: fields are found by name="..." inside the form.
export function showErrors(form, err, fallbackEl) {
  clearErrors(form);
  const details = err?.details || [];
  let shown = false;
  for (const d of details) {
    const field = form.querySelector(`[name="${d.field}"]`)?.closest(".field") || (d.field === "proof" && form.querySelector(".proof"));
    if (!field) continue;
    field.classList.add("invalid");
    let e = field.querySelector(":scope > .perr") || field.querySelector(":scope > .error");
    if (!e) { e = document.createElement("span"); e.className = "error"; field.append(e); }
    e.innerHTML = `<i class="ph ph-warning-circle"></i>${esc(d.message)}`;
    shown = true;
  }
  const first = form.querySelector(".invalid input, .invalid textarea, .invalid select");
  first?.focus();
  if (!shown) {
    const box = fallbackEl || form.querySelector(".form-error");
    if (box) box.innerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${esc(err?.message || "Something went wrong.")}</p></div>`;
    else toast(err?.message || "Something went wrong.", "ph-warning-circle");
  }
}
export function clearErrors(form) {
  form.querySelectorAll(".invalid").forEach((f) => f.classList.remove("invalid"));
  const box = form.querySelector(".form-error");
  if (box) box.innerHTML = "";
}

// Disable a button while an async action runs.
export async function busy(btn, fn) {
  const label = btn.innerHTML;
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  try { return await fn(); } finally { btn.disabled = false; btn.removeAttribute("aria-busy"); btn.innerHTML = label; }
}

export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === "checkbox") out[el.name] = el.checked;
    else if (el.type === "radio") { if (el.checked) out[el.name] = el.value; }
    else out[el.name] = el.value;
  }
  return out;
}

export function initReveal(root = document) {
  const els = $$(".reveal:not(.in)", root);
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) { els.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });
  els.forEach((e) => io.observe(e));
}

/* ---------- Shared components ---------- */
export function seats(vacancies, filled) {
  const pips = Array.from({ length: Math.min(vacancies, 8) }, (_, i) => `<span class="pip ${i < filled ? "on" : ""}"></span>`).join("");
  return `<span class="seats"><span class="pips" aria-hidden="true">${pips}</span>${filled} of ${vacancies} ${vacancies === 1 ? "seat" : "seats"} filled</span>`;
}

export function jobCard(job, { link = true } = {}) {
  const free = job.vacancies - job.seats_filled;
  const tag = link ? "a" : "div";
  return `
  <${tag} class="job-card" ${link ? `href="job.html?id=${esc(job.id)}"` : ""}>
    <div class="jc-top">
      <span class="jc-biz">${esc(job.business?.name || job.business_name || "Your business")}${job.business?.verified ? ' <i class="ph-fill ph-seal-check" style="color:var(--accent)" aria-label="Verified employer"></i>' : ""}</span>
      <span class="tag">${labels.type[job.employment_type] || ""}</span>
    </div>
    <h3>${esc(job.title || "Job title")}</h3>
    <div class="jc-pay">${moneyHtml(job)}</div>
    <div class="jc-meta">
      <span><i class="ph ${labels.locIcon[job.location_type]}"></i>${labels.locType[job.location_type] || ""}${job.area && job.area !== "Online" ? ", " + esc(job.area) : ""}</span>
      ${job.schedule ? `<span><i class="ph ph-clock"></i><span class="clip">${esc(job.schedule)}</span></span>` : ""}
    </div>
    <div class="jc-foot">
      ${job.location_type === "private_home" ? '<span class="jc-warn"><i class="ph-fill ph-warning"></i>Private home</span>' : `<span>${free} ${free === 1 ? "seat" : "seats"} open</span>`}
      <span>Apply by ${shortDate(job.deadline)}</span>
    </div>
  </${tag}>`;
}

export const skeletonCards = (n = 4) => Array.from({ length: n }, () => `<div class="surface pad" style="display:grid;gap:12px" aria-hidden="true"><div class="skeleton" style="height:14px;width:45%"></div><div class="skeleton" style="height:20px;width:75%"></div><div class="skeleton" style="height:18px;width:35%"></div><div class="skeleton" style="height:14px;width:60%"></div></div>`).join("");

export const empty = (icon, title, text, action = "") => `<div class="empty surface"><span class="ic"><i class="ph ${icon}"></i></span><h3>${esc(title)}</h3><p>${text}</p>${action}</div>`;
