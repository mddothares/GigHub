// HTTP helpers shared by every route: errors, JSON responses, body parsing, cookies.
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new AppError(400, "VALIDATION", msg, details);
export const unauthorized = (msg = "Please log in first.") => new AppError(401, "UNAUTHENTICATED", msg);
export const forbidden = (msg = "You do not have permission to do that.") => new AppError(403, "FORBIDDEN", msg);
export const notFound = (msg = "Not found.") => new AppError(404, "NOT_FOUND", msg);
export const conflict = (msg) => new AppError(409, "CONFLICT", msg);
export const rule = (msg) => new AppError(422, "RULE", msg);
export const tooMany = () => new AppError(429, "RATE_LIMITED", "Too many attempts. Please wait a minute and try again.");

export const created = (body) => ({ __status: 201, body });

export function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(body === undefined ? "" : JSON.stringify(body));
}

export function sendError(res, err, requestId) {
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return send(res, 400, { error: { code: "VALIDATION", message: details[0]?.message || "Invalid input.", details, requestId } });
  }
  if (err instanceof AppError) {
    return send(res, err.status, { error: { code: err.code, message: err.message, details: err.details, requestId } });
  }
  console.error(`[${requestId}]`, err);
  return send(res, 500, { error: { code: "SERVER", message: "Something went wrong on our side. Please try again.", requestId } });
}

// Map a Postgres / PostgREST error raised by our SQL functions to an AppError.
export function fromDb(error) {
  const msg = error?.message || "";
  const [prefix, ...rest] = msg.split(": ");
  const text = rest.join(": ") || msg;
  if (prefix === "NOT_FOUND") return notFound(cap(text) + " not found.");
  if (prefix === "FORBIDDEN") return forbidden();
  if (prefix === "CONFLICT") return conflict(cap(text) + ".");
  if (prefix === "RULE") return rule(cap(text) + ".");
  if (error?.code === "23505") return conflict("That already exists.");
  if (error?.code === "23514") return rule("Some details are missing or not allowed. Check the form and try again.");
  if (error?.code === "22P02") return badRequest("One of the values is not in a valid format.");
  return error instanceof Error ? error : new Error(msg || "Database error");
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export async function readJson(req) {
  // Vercel may have parsed the body already.
  try {
    if (req.body !== undefined && req.body !== null && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === "string") return req.body ? JSON.parse(req.body) : {};
  } catch {
    throw badRequest("The request body is not valid JSON.");
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 1_000_000) throw badRequest("Request body is too large.");
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw badRequest("The request body is not valid JSON.");
  }
}

export function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookie(name, value, { maxAge, secure, httpOnly = true } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax"];
  if (httpOnly) parts.push("HttpOnly");
  if (secure) parts.push("Secure");
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

export function clientIp(req) {
  return (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
}
