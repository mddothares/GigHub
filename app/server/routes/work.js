// Work after selection: completion with optional photo (FR-14, FR-15, D-007) and payment records (FR-16, D-010).
import { randomUUID } from "node:crypto";
import { db, must } from "../supabase.js";
import { created, notFound, forbidden, rule, fromDb } from "../http.js";
import { completionSchema, rejectSchema, paymentSchema, uploadSchema } from "../validate.js";
import { audit, notify } from "../services.js";
import { ownJob, shapeJob, JOB_COLUMNS } from "./jobs.js";

const BUCKET = "completion-images";

async function loadSelection(id) {
  const sel = must(await db().from("selections").select(`id, job_id, student_id, seat_number, created_at, job:jobs(${JOB_COLUMNS})`).eq("id", id).maybeSingle());
  if (!sel) throw notFound("This assignment does not exist.");
  return sel;
}

function roleIn(sel, user) {
  if (sel.job.business_id === user.id) return "owner";
  if (sel.student_id === user.id) return "student";
  if (user.role === "admin") return "admin";
  throw forbidden();
}

async function history(selectionIds) {
  if (!selectionIds.length) return { completions: {}, payments: {} };
  const comps = must(await db().from("completions").select("id, selection_id, note, image_path, state, reject_reason, submitted_at, decided_at").in("selection_id", selectionIds).order("submitted_at", { ascending: false }));
  const pays = must(await db().from("payment_records").select("id, selection_id, state, note, created_at, actor:profiles(id, display_name, role)").in("selection_id", selectionIds).order("created_at", { ascending: false }));
  const group = (rows) => rows.reduce((m, r) => ((m[r.selection_id] ??= []).push({ ...r, has_image: !!r.image_path, image_path: undefined }), m), {});
  return { completions: group(comps), payments: group(pays) };
}

async function latestCompletion(selectionId) {
  return must(await db().from("completions").select("*").eq("selection_id", selectionId).order("submitted_at", { ascending: false }).limit(1).maybeSingle());
}

export function register(r) {
  // Student view: every seat they hold, with the employer's contact (shared after selection).
  r.get("/api/student/work", { roles: ["student"] }, async (ctx) => {
    const sels = must(await db().from("selections").select(`id, job_id, seat_number, created_at, job:jobs(${JOB_COLUMNS})`).eq("student_id", ctx.user.id).order("created_at", { ascending: false }));
    const owners = [...new Set(sels.map((s) => s.job.business_id))];
    const contacts = owners.length ? must(await db().from("profiles").select("id, display_name, phone, email").in("id", owners)) : [];
    const { completions, payments } = await history(sels.map((s) => s.id));
    return {
      items: sels.map((s) => ({
        id: s.id, seat: s.seat_number, selected_at: s.created_at, job: shapeJob(s.job),
        contact: contacts.find((c) => c.id === s.job.business_id) || null,
        completions: completions[s.id] || [], payments: payments[s.id] || [],
      })),
    };
  });

  // Business view: every filled seat on one job.
  r.get("/api/jobs/:id/work", { roles: ["business", "company"] }, async (ctx) => {
    const job = await ownJob(ctx.params.id, ctx.user);
    const sels = must(await db().from("selections").select("id, seat_number, created_at, student:student_profiles(user_id, full_name, university, department, profile:profiles(phone, email))").eq("job_id", job.id).order("seat_number"));
    const { completions, payments } = await history(sels.map((s) => s.id));
    return {
      job: shapeJob(job),
      items: sels.map((s) => {
        const { profile, ...student } = s.student || {};
        return { id: s.id, seat: s.seat_number, selected_at: s.created_at, student: { ...student, phone: profile?.phone ?? null, email: profile?.email ?? null },
          completions: completions[s.id] || [], payments: payments[s.id] || [] };
      }),
    };
  });

  r.post("/api/selections/:id/upload-url", { roles: ["student"] }, async (ctx) => {
    const sel = await loadSelection(ctx.params.id);
    if (sel.student_id !== ctx.user.id) throw forbidden();
    const { content_type } = uploadSchema.parse(ctx.body);
    const path = `${sel.id}/${randomUUID()}.${content_type === "image/png" ? "png" : "jpg"}`;
    const data = must(await db().storage.from(BUCKET).createSignedUploadUrl(path));
    return { upload_url: data.signedUrl, path };
  });

  r.post("/api/selections/:id/completions", { roles: ["student"] }, async (ctx) => {
    const sel = await loadSelection(ctx.params.id);
    if (sel.student_id !== ctx.user.id) throw forbidden("Only the selected student can mark this work as done.");
    const input = completionSchema.parse(ctx.body);
    const last = await latestCompletion(sel.id);
    if (last && last.state !== "rejected") throw rule(last.state === "pending" ? "You already marked this as done. Wait for the employer to decide." : "This work is already confirmed.");
    if (input.image_path) {
      if (!input.image_path.startsWith(`${sel.id}/`)) throw forbidden();
      const [folder, file] = input.image_path.split("/");
      const listed = must(await db().storage.from(BUCKET).list(folder, { search: file, limit: 1 }));
      if (!listed?.length) throw rule("The photo did not finish uploading. Please attach it again.");
    }
    const data = must(await db().from("completions").insert({ selection_id: sel.id, note: input.note ?? null, image_path: input.image_path ?? null }).select("id, state, note, submitted_at").single());
    await audit(ctx.user.id, "completion.submit", "completion", data.id);
    await notify(sel.job.business_id, { type: "completion.submitted", title: `${ctx.user.display_name} marked ${sel.job.title} as done.`, body: "Confirm the work or send it back with a reason.", link: `business.html?job=${sel.job_id}&tab=work` });
    return created({ completion: data });
  });

  r.post("/api/completions/:id/:decision", { roles: ["business", "company"] }, async (ctx) => {
    const { decision } = ctx.params;
    if (!["confirm", "reject"].includes(decision)) throw notFound("No such API route.");
    const comp = must(await db().from("completions").select("*").eq("id", ctx.params.id).maybeSingle());
    if (!comp) throw notFound("This completion does not exist.");
    const sel = await loadSelection(comp.selection_id);
    if (sel.job.business_id !== ctx.user.id) throw forbidden();
    const last = await latestCompletion(sel.id);
    if (last.id !== comp.id || comp.state !== "pending") throw rule("This completion was already decided.");
    const update = decision === "confirm"
      ? { state: "confirmed", decided_at: new Date().toISOString() }
      : { state: "rejected", reject_reason: rejectSchema.parse(ctx.body).reason, decided_at: new Date().toISOString() };
    const data = must(await db().from("completions").update(update).eq("id", comp.id).select("id, state, reject_reason, decided_at").single());
    await audit(ctx.user.id, `completion.${decision}`, "completion", comp.id);
    await notify(sel.student_id, decision === "confirm"
      ? { type: "completion.confirmed", title: `${sel.job.business_name} confirmed your work on ${sel.job.title}.`, link: "student.html" }
      : { type: "completion.rejected", title: `${sel.job.business_name} sent back your work on ${sel.job.title}.`, body: `Reason: ${update.reject_reason}`, link: "student.html", email: true });
    return { completion: data };
  });

  r.get("/api/completions/:id/image", { auth: "user" }, async (ctx) => {
    const comp = must(await db().from("completions").select("id, selection_id, image_path").eq("id", ctx.params.id).maybeSingle());
    if (!comp?.image_path) throw notFound("No photo was attached.");
    roleIn(await loadSelection(comp.selection_id), ctx.user);
    const data = must(await db().storage.from(BUCKET).createSignedUrl(comp.image_path, 60));
    return { __redirect: data.signedUrl };
  });

  r.post("/api/selections/:id/payment", { roles: ["student", "business", "company"] }, async (ctx) => {
    const sel = await loadSelection(ctx.params.id);
    const who = roleIn(sel, ctx.user);
    if (who === "admin") throw forbidden();
    const input = paymentSchema.parse(ctx.body);
    const last = await latestCompletion(sel.id);
    if (last?.state !== "confirmed") throw rule("Payment can be recorded only after the employer confirms the work.");
    const data = must(await db().from("payment_records").insert({ selection_id: sel.id, state: input.state, actor_id: ctx.user.id, note: input.note ?? null }).select("id, state, note, created_at").single());
    await audit(ctx.user.id, "payment.record", "selection", sel.id, { state: input.state });
    const label = input.state === "paid" ? "paid" : "not paid";
    const other = who === "owner" ? sel.student_id : sel.job.business_id;
    await notify(other, { type: "payment.recorded", title: `${ctx.user.display_name} marked ${sel.job.title} as ${label}.`, link: who === "owner" ? "student.html" : `business.html?job=${sel.job_id}&tab=work` });

    let report = null;
    if (who === "student" && input.state === "not_paid" && input.report) {
      report = must(await db().from("reports").insert({
        job_id: sel.job_id, reporter_id: ctx.user.id, category: "non_payment",
        description: input.note && input.note.length >= 10 ? input.note : `Recorded as not paid for ${sel.job.title}. ${input.note ?? ""}`.trim(),
      }).select("id").single());
      const admins = must(await db().from("profiles").select("id").eq("role", "admin"));
      await Promise.all(admins.map((a) => notify(a.id, { type: "report.new", title: `Non-payment report on ${sel.job.title}.`, link: "admin.html#reports" })));
    }
    return created({ payment: data, report });
  });
}
