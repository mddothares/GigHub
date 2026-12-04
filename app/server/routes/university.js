// University support (FR-19, UC-21): read escalated reports and add notes. Nothing else.
import { db, must } from "../supabase.js";
import { created, notFound, rule } from "../http.js";
import { reportNoteSchema } from "../validate.js";
import { audit, notify } from "../services.js";
import { REPORT_COLUMNS } from "./admin.js";

export function register(r) {
  r.get("/api/university/reports", { roles: ["university"] }, async () => {
    const rows = must(await db().from("reports").select(REPORT_COLUMNS).eq("status", "escalated").order("updated_at", { ascending: false }));
    const ids = rows.map((x) => x.id);
    const notes = ids.length ? must(await db().from("report_notes").select("id, report_id, author_role, body, created_at, author:profiles(display_name)").in("report_id", ids).order("created_at")) : [];
    // The university sees the reporter's name and role, not their email.
    return { items: rows.map((x) => ({ ...x, reporter: { display_name: x.reporter?.display_name, role: x.reporter?.role }, notes: notes.filter((n) => n.report_id === x.id) })) };
  });

  r.post("/api/university/reports/:id/notes", { roles: ["university"] }, async (ctx) => {
    const { body } = reportNoteSchema.parse(ctx.body);
    const rep = must(await db().from("reports").select("id, status, job:jobs(title)").eq("id", ctx.params.id).maybeSingle());
    if (!rep) throw notFound("This report does not exist.");
    if (rep.status !== "escalated") throw rule("Notes can only be added to escalated reports.");
    const data = must(await db().from("report_notes").insert({ report_id: rep.id, author_id: ctx.user.id, author_role: "university", body }).select("id, body, created_at").single());
    await audit(ctx.user.id, "report.note", "report", rep.id);
    const admins = must(await db().from("profiles").select("id").eq("role", "admin"));
    await Promise.all(admins.map((a) => notify(a.id, { type: "report.note", title: `The university added a note on ${rep.job?.title}.`, link: "admin.html#reports" })));
    return created({ note: data });
  });
}
