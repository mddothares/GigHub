// Reports from students and employers (FR-17, UC-17, UC-18, NFR-12).
import { db, must } from "../supabase.js";
import { created, notFound, fromDb } from "../http.js";
import { reportSchema } from "../validate.js";
import { audit, notify, rateLimit } from "../services.js";

export function register(r) {
  r.post("/api/reports", { roles: ["student", "business", "company"] }, async (ctx) => {
    await rateLimit(`report:${ctx.user.id}`, 10, 3600);
    const input = reportSchema.parse(ctx.body);
    const job = must(await db().from("jobs").select("id, title").eq("id", input.job_id).maybeSingle());
    if (!job) throw notFound("This job does not exist.");
    const { data, error } = await db().from("reports").insert({ ...input, reporter_id: ctx.user.id }).select("id, status, category, created_at").single();
    if (error) throw fromDb(error);
    await audit(ctx.user.id, "report.create", "report", data.id, { job_id: job.id, category: input.category });
    const admins = must(await db().from("profiles").select("id").eq("role", "admin"));
    await Promise.all(admins.map((a) => notify(a.id, { type: "report.new", title: `New report on ${job.title}.`, link: "admin.html#reports" })));
    return created({ report: data });
  });

  r.get("/api/me/reports", { roles: ["student", "business", "company"] }, async (ctx) => {
    const items = must(await db().from("reports").select("id, category, description, status, created_at, updated_at, job:jobs(id, title, business_name)").eq("reporter_id", ctx.user.id).order("created_at", { ascending: false }));
    return { items };
  });
}
