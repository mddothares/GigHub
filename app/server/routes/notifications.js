// In-app notifications (FR-35).
import { db, must } from "../supabase.js";
import { readSchema } from "../validate.js";

export function register(r) {
  r.get("/api/me/notifications", { auth: "user", allowSuspended: true }, async (ctx) => {
    let q = db().from("notifications").select("id, type, title, body, link, read_at, created_at").eq("user_id", ctx.user.id).order("created_at", { ascending: false }).limit(50);
    if (ctx.query.unread === "1") q = q.is("read_at", null);
    const items = must(await q);
    const { count } = await db().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", ctx.user.id).is("read_at", null);
    return { items, unread: count || 0 };
  });

  r.post("/api/me/notifications/read", { auth: "user", allowSuspended: true }, async (ctx) => {
    const { ids, all } = readSchema.parse(ctx.body);
    let q = db().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", ctx.user.id).is("read_at", null);
    if (!all) {
      if (!ids?.length) return { ok: true };
      q = q.in("id", ids);
    }
    must(await q);
    return { ok: true };
  });
}
