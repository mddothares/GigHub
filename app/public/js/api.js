// Fetch wrapper for our own /api. Cookies carry the session; the browser never talks to the database.
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || [];
  }
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const opts = { method, credentials: "same-origin", headers: { Accept: "application/json" }, signal };
  if (method !== "GET") {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body ?? {});
  }
  let res;
  try {
    res = await fetch(`/api/${path.replace(/^\//, "")}`, opts);
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK", "We could not reach Gig Hub. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data.error || {};
    throw new ApiError(res.status, err.code || "ERROR", err.message || "Something went wrong.", err.details);
  }
  return data;
}

export const get = (p, o) => api(p, o);
export const post = (p, body) => api(p, { method: "POST", body });
export const put = (p, body) => api(p, { method: "PUT", body });
export const patch = (p, body) => api(p, { method: "PATCH", body });

// Upload a completion photo straight to storage through a one-time signed URL from our API (D-007).
export async function uploadPhoto(selectionId, file) {
  if (!["image/jpeg", "image/png"].includes(file.type)) throw new ApiError(400, "VALIDATION", "Only JPEG or PNG images are allowed.");
  if (file.size > 2 * 1024 * 1024) throw new ApiError(400, "VALIDATION", "The image must be 2 MB or smaller.");
  const { upload_url, path } = await post(`selections/${selectionId}/upload-url`, { content_type: file.type, size: file.size });
  const res = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": file.type, "x-upsert": "false" }, body: file });
  if (!res.ok) throw new ApiError(res.status, "UPLOAD", "The photo could not be uploaded. Try again or submit without it.");
  return path;
}
