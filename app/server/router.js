// Minimal method + path router with :params. Each route declares who may call it.
export class Router {
  constructor() {
    this.routes = [];
  }

  // opts.auth: "public" (anyone), "optional" (visitor or user), "user" (signed in).
  // opts.roles: array of allowed roles (implies auth "user").
  add(method, pattern, opts, handler) {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")).replace(/\//g, "\\/") + "\\/?$");
    this.routes.push({ method, re, keys, opts: { auth: opts.roles ? "user" : opts.auth || "public", ...opts }, handler });
  }

  get(p, o, h) { this.add("GET", p, o, h); }
  post(p, o, h) { this.add("POST", p, o, h); }
  put(p, o, h) { this.add("PUT", p, o, h); }
  patch(p, o, h) { this.add("PATCH", p, o, h); }
  delete(p, o, h) { this.add("DELETE", p, o, h); }

  match(method, path) {
    let pathMatched = false;
    for (const r of this.routes) {
      const m = r.re.exec(path);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      return { route: r, params };
    }
    return { route: null, pathMatched };
  }
}
