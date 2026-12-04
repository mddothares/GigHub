// Profiles (FR-03, FR-04, D-017). Verified businesses that change their proof go back to pending.
import { db, must } from "../supabase.js";
import { fromDb } from "../http.js";
import { studentProfileSchema, businessProfileSchema } from "../validate.js";
import { audit } from "../services.js";
import { loadMe, notifyAdmins } from "./auth.js";

const PROOF_FIELDS = ["legal_name", "registration_no", "website", "social_url", "maps_url", "address"];

export function register(r) {
  r.get("/api/me/profile", { roles: ["student", "business", "company"] }, async (ctx) => ({ user: await loadMe(ctx.user) }));

  r.put("/api/me/profile", { roles: ["student", "business", "company"] }, async (ctx) => {
    const u = ctx.user;
    if (u.role === "student") {
      const p = studentProfileSchema.parse(ctx.body);
      must(await db().from("student_profiles").update({ full_name: p.full_name, department: p.department ?? null, skills: p.skills, bio: p.bio ?? null }).eq("user_id", u.id));
      must(await db().from("profiles").update({ display_name: p.full_name, phone: p.phone ?? null }).eq("id", u.id));
      await audit(u.id, "profile.update", "profile", u.id);
      return { user: await loadMe({ ...u, display_name: p.full_name, phone: p.phone ?? null }), reverify: false };
    }

    const p = businessProfileSchema.parse(ctx.body);
    const current = must(await db().from("business_profiles").select("*").eq("user_id", u.id).single());
    const next = {
      name: p.name, area: p.area ?? null, address: p.address ?? null, description: p.description ?? null,
      website: p.website ?? null, social_url: p.social_url ?? null, maps_url: p.maps_url ?? null,
      registration_no: p.registration_no ?? current.registration_no,
      legal_name: current.kind === "company" ? p.legal_name ?? current.legal_name : null,
    };
    const proofChanged = PROOF_FIELDS.some((f) => (next[f] ?? null) !== (current[f] ?? null));
    const reverify = proofChanged && current.verification === "verified";
    if (reverify || (proofChanged && current.verification !== "pending")) {
      next.verification = "pending";
      next.verification_note = null;
    }
    const { error } = await db().from("business_profiles").update(next).eq("user_id", u.id);
    if (error) throw fromDb(error);
    must(await db().from("profiles").update({ display_name: p.name, phone: p.phone ?? null }).eq("id", u.id));
    if (p.name !== current.name) must(await db().from("jobs").update({ business_name: p.name }).eq("business_id", u.id));
    await audit(u.id, "profile.update", "business_profile", u.id, { proofChanged });
    if (next.verification === "pending" && current.verification !== "pending") {
      await notifyAdmins({ type: "business.reverify", title: `${p.name} changed its verification details.`, link: "admin.html#employers" });
    }
    return { user: await loadMe({ ...u, display_name: p.name, phone: p.phone ?? null }), reverify: next.verification === "pending" && current.verification !== "pending" };
  });
}
