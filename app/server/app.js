// The single API entry point. Order: route match -> CSRF/origin -> session -> role guard -> body -> handler.
import { randomUUID } from "node:crypto";
import { Router } from "./router.js";
import { env, assertEnv } from "./env.js";
import { AppError, notFound, unauthorized, forbidden, readJson, send, sendError, clientIp } from "./http.js";
import { resolveSession } from "./session.js";
import * as auth from "./routes/auth.js";
import * as profile from "./routes/profile.js";
import * as jobs from "./routes/jobs.js";
import * as applications from "./routes/applications.js";
import * as work from "./routes/work.js";
import * as reports from "./routes/reports.js";
import * as notifications from "./routes/notifications.js";
import * as admin from "./routes/admin.js";
import * as university from "./routes/university.js";
import * as cron from "./routes/cron.js";

const router = new Router();
router.get("/api/health", {}, () => ({ ok: true }));
for (const m of [auth, profile, jobs, applications, work, reports, notifications, admin, university, cron]) m.register(router);

const WRITE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function allowedOrigins() {
  const set = new Set([env.appOrigin]);
  if (process.env.VERCEL_URL) set.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) set.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  if (env.appOrigin.includes("127.0.0.1")) set.add(env.appOrigin.replace("127.0.0.1", "localhost"));
  if (env.appOrigin.includes("localhost")) set.add(env.appOrigin.replace("localhost", "127.0.0.1"));
  return set;
}

// CSRF protection (D-006): writes must come from our own origin with a JSON body.
function checkCsrf(req) {
  const allowed = allowedOrigins();
  const origin = req.headers.origin;
  const referer = req.headers.referer || "";
  const ok = origin ? allowed.has(origin) : [...allowed].some((o) => referer.startsWith(o + "/"));
  if (!ok) throw new AppError(403, "CSRF", "This request did not come from Gig Hub.");
  if (!(req.headers["content-type"] || "").includes("application/json")) throw new AppError(415, "CONTENT_TYPE", "Send the request as JSON.");
}

export async function handle(req, res) {
  const requestId = randomUUID().slice(0, 8);
  let setCookies = [];
  try {
    assertEnv();
    const url = new URL(req.url, "http://localhost");
    // Vercel rewrites /api/(.*) to /api?__path=$1 so one function serves every route (D-001).
    const rewritten = url.searchParams.get("__path");
    const path = rewritten !== null ? `/api/${rewritten}`.replace(/\/+$/, "") : url.pathname.replace(/\/+$/, "");
    url.searchParams.delete("__path");

    const { route, params, pathMatched } = router.match(req.method, path);
    if (!route) throw pathMatched ? new AppError(405, "METHOD", "Method not allowed.") : notFound("No such API route.");
    if (WRITE.has(req.method) && !route.opts.noCsrf) checkCsrf(req);

    let user = null;
    if (route.opts.auth !== "public") {
      const s = await resolveSession(req);
      user = s.user;
      setCookies = s.setCookies;
    }
    if (route.opts.auth === "user" && !user) throw unauthorized();
    if (route.opts.roles && !route.opts.roles.includes(user.role)) throw forbidden();
    if (user?.status === "suspended" && WRITE.has(req.method) && !route.opts.allowSuspended) {
      throw forbidden("Your account is suspended. Contact the Gig Hub team.");
    }

    const body = WRITE.has(req.method) ? await readJson(req) : {};
    const ctx = { req, res, method: req.method, path, query: Object.fromEntries(url.searchParams), params, body, user, ip: clientIp(req), setCookies, requestId };
    const result = await route.handler(ctx);

    const headers = ctx.setCookies.length ? { "Set-Cookie": ctx.setCookies } : {};
    if (result?.__redirect) {
      res.statusCode = 302;
      res.setHeader("Location", result.__redirect);
      res.setHeader("Cache-Control", "no-store");
      return res.end();
    }
    if (result?.__raw) {
      res.statusCode = 200;
      res.setHeader("Content-Type", result.__raw.contentType);
      res.setHeader("Cache-Control", "no-store");
      if (result.__raw.filename) res.setHeader("Content-Disposition", `attachment; filename="${result.__raw.filename}"`);
      return res.end(result.__raw.body);
    }
    if (result?.__status) return send(res, result.__status, result.body, headers);
    return send(res, 200, result ?? { ok: true }, headers);
  } catch (err) {
    if (setCookies.length) res.setHeader("Set-Cookie", setCookies);
    return sendError(res, err, requestId);
  }
}

