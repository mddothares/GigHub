// Input validation (TRD section 7). The browser repeats some checks for convenience; these are the real ones.
import { z } from "zod";
import { env } from "./env.js";

export const EMPLOYMENT_TYPES = ["part_time", "full_time", "temporary", "internship", "freelance", "contract", "one_time_gig", "seasonal"];
export const PAY_STRUCTURES = ["hourly", "daily", "weekly", "monthly", "fixed"];
export const PAY_METHODS = ["cash", "bkash", "nagad", "bank_transfer", "other"];
export const LOCATION_TYPES = ["business_premises", "other_place", "online", "private_home"];
export const ARRANGEMENTS = ["on_site", "remote", "hybrid"];
export const REPORT_CATEGORIES = ["unsafe_place", "illegal_task", "deceptive_listing", "non_payment", "harassment", "other"];
export const REPORT_STATUSES = ["open", "under_review", "escalated", "closed"];

// Fields whose change sends a verified job back to pending (D-014). Lowering vacancies is checked separately.
export const TERM_FIELDS = ["pay_amount", "pay_structure", "pay_method", "pay_method_note", "location_type", "location_text", "safety_note", "employment_type", "schedule", "start_date", "end_date"];

const blankToNull = (v) => (typeof v === "string" && v.trim() === "" ? null : v);
const trimmed = (min, max) => z.string().trim().min(min).max(max);
const optText = (max) => z.preprocess(blankToNull, z.string().trim().max(max).nullable().optional());
const httpsUrl = z.preprocess(blankToNull, z.string().trim().max(300).url("Enter a full link starting with https://").refine((u) => /^https?:\/\//i.test(u), "Enter a full link starting with https://").nullable().optional());
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");
const optDate = z.preprocess(blankToNull, isoDate.nullable().optional());
const skills = z.preprocess(
  (v) => (typeof v === "string" ? v.split(",") : v ?? []),
  z.array(z.string().trim().max(40)).transform((a) => [...new Set(a.filter(Boolean))].slice(0, 15)),
);
const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);
const password = z.string().min(8, "Use at least 8 characters for the password.").max(72);
const phone = z.preprocess(blankToNull, z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Enter a valid phone number.").nullable().optional());

export const todayDhaka = () => new Intl.DateTimeFormat("en-CA", { timeZone: env.timezone }).format(new Date());

export function isStudentEmail(addr) {
  const domain = addr.split("@")[1] || "";
  return env.studentDomains.some((d) => domain === d || domain.endsWith("." + d));
}

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(72) });

const registerSchemas = [
  z.object({
    portal: z.literal("student"),
    email: email.refine(isStudentEmail, "Use your iub.edu.bd email address."),
    password,
    full_name: trimmed(2, 120),
    department: optText(80),
    phone,
  }),
  z.object({
    portal: z.literal("business"),
    email, password, phone,
    name: trimmed(2, 120),
    area: optText(80),
    address: trimmed(5, 300),
    website: httpsUrl, social_url: httpsUrl, maps_url: httpsUrl,
    registration_no: optText(60),
  }).refine((b) => b.website || b.social_url || b.maps_url || b.registration_no, {
    message: "Add at least one proof: website, business page, Google Maps listing or trade licence number.",
    path: ["proof"],
  }),
  z.object({
    portal: z.literal("company"),
    email, password, phone,
    legal_name: trimmed(2, 200),
    registration_no: trimmed(3, 60),
    name: optText(120),
    area: optText(80),
    address: optText(300),
    website: httpsUrl,
  }),
];
const portalSchema = z.object({ portal: z.enum(["student", "business", "company"], { message: "Choose Student, Business or Company." }) });
// Pick the schema for the chosen portal (a discriminated union cannot hold the business proof refinement).
export const registerSchema = {
  parse(body) {
    const { portal } = portalSchema.parse(body ?? {});
    return registerSchemas[["student", "business", "company"].indexOf(portal)].parse(body);
  },
};

export const passwordChangeSchema = z.object({ current_password: z.string().min(1, "Enter your current password."), new_password: password });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ access_token: z.string().min(10), new_password: password });

export const studentProfileSchema = z.object({
  full_name: trimmed(2, 120),
  department: optText(80),
  skills,
  bio: optText(1000),
  phone,
});

export const businessProfileSchema = z.object({
  name: trimmed(2, 120),
  area: optText(80),
  address: optText(300),
  description: optText(2000),
  website: httpsUrl, social_url: httpsUrl, maps_url: httpsUrl,
  registration_no: optText(60),
  legal_name: optText(200),
  phone,
});

const jobBase = {
  title: trimmed(3, 120),
  description: trimmed(20, 5000),
  employment_type: z.enum(EMPLOYMENT_TYPES),
  category: trimmed(2, 60),
  pay_amount: z.coerce.number({ error: "Enter the pay amount." }).positive("Pay must be more than 0.").max(10_000_000),
  pay_structure: z.enum(PAY_STRUCTURES),
  pay_method: z.enum(PAY_METHODS),
  pay_method_note: optText(120),
  location_type: z.enum(LOCATION_TYPES),
  location_text: trimmed(3, 200),
  area: optText(80),
  work_arrangement: z.preprocess(blankToNull, z.enum(ARRANGEMENTS).nullable().optional()),
  safety_note: optText(1000),
  skills,
  experience: optText(300),
  schedule: optText(200),
  start_date: optDate,
  end_date: optDate,
  deadline: isoDate,
  vacancies: z.coerce.number().int().min(1, "At least 1 seat.").max(100),
};
const datesOk = (j) => !j.start_date || !j.end_date || j.end_date >= j.start_date;

export const jobCreateSchema = z.object(jobBase)
  .refine(datesOk, { message: "The end date must be on or after the start date.", path: ["end_date"] })
  .refine((j) => j.deadline >= todayDhaka(), { message: "The apply-by date cannot be in the past.", path: ["deadline"] });

export const jobUpdateSchema = z.object(jobBase).partial()
  .refine(datesOk, { message: "The end date must be on or after the start date.", path: ["end_date"] });

export const jobQuerySchema = z.object({
  q: optText(100),
  type: z.preprocess(blankToNull, z.string().max(200).nullable().optional()),
  category: optText(60),
  location_type: z.preprocess(blankToNull, z.string().max(200).nullable().optional()),
  arrangement: z.preprocess(blankToNull, z.string().max(100).nullable().optional()),
  pay_structure: z.preprocess(blankToNull, z.enum(PAY_STRUCTURES).nullable().optional()),
  area: optText(80),
  sort: z.enum(["new", "deadline", "pay"]).default("new"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const applySchema = z.object({ message: optText(600) });
export const completionSchema = z.object({ note: optText(2000), image_path: optText(300) });
export const rejectSchema = z.object({ reason: trimmed(5, 500) });
export const paymentSchema = z.object({ state: z.enum(["paid", "not_paid"]), note: optText(500), report: z.boolean().optional() });
export const reportSchema = z.object({ job_id: z.string().uuid(), category: z.enum(REPORT_CATEGORIES), description: trimmed(10, 2000) });
export const adminReportSchema = z.object({ status: z.enum(REPORT_STATUSES), admin_note: optText(2000) });
export const noteSchema = z.object({ note: trimmed(3, 1000) });
export const reportNoteSchema = z.object({ body: trimmed(1, 2000) });
export const vacanciesSchema = z.object({ vacancies: z.coerce.number().int().min(1).max(100) });
export const uploadSchema = z.object({ content_type: z.enum(["image/jpeg", "image/png"], { message: "Only JPEG or PNG images are allowed." }), size: z.number().int().positive().max(2 * 1024 * 1024, "The image must be 2 MB or smaller.") });
export const userStatusSchema = z.object({ status: z.enum(["active", "suspended"]) });
export const readSchema = z.object({ ids: z.array(z.string().uuid()).max(200).optional(), all: z.boolean().optional() });

export const csvList = (v, allowed) => (v ? v.split(",").map((s) => s.trim()).filter((s) => allowed.includes(s)) : []);
