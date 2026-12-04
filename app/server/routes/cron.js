// Daily job: close listings whose apply-by date passed and tell the business (FR-34, D-018).
import { db } from "../supabase.js";
import { env } from "../env.js";
import { AppError } from "../http.js";
import { todayDhaka } from "../validate.js";
import { audit, notify } from "../services.js";

export function register(r) {
  r.get("/api/cron/close-expired", {}, async (ctx) => {
    const expected = env.cronSecret ? `Bearer ${env.cronSecret}` : null;
    if (!expected || ctx.req.headers.authorization !== expected) throw new AppError(401, "UNAUTHENTICATED", "Cron secret required.");
    const { data, error } = await db().rpc("close_expired_jobs", { p_today: todayDhaka() });
    if (error) throw error;
    for (const job of data || []) {
      await audit(null, "job.close_deadline", "job", job.id);
      await notify(job.business_id, {
        type: "job.deadline_closed",
        title: `"${job.title}" closed because its apply-by date passed.`,
        body: "Students can no longer apply. To reopen it, edit the listing and set a new apply-by date. It will go back for a quick review.",
        link: `business.html?job=${job.id}`,
        email: true,
      });
    }
    return { closed: (data || []).length, date: todayDhaka() };
  });
}
