const http = require("http");
const { URL } = require("url");

const HOST = process.env.NEXTWEB_HOST || "127.0.0.1";
const PORT = parseInt(process.env.NEXTWEB_PORT || "3000", 10);
const UPSTREAM = (process.env.UPSTREAM_URL || "").replace(/\/+$/, "");
const TTL_MS = parseInt(process.env.CACHE_TTL_MS || "30000", 10);

const cache = new Map();
const stats = { hits: 0, misses: 0, bypasses: 0, purges: 0 };

function shouldBypass(req) {
  if (req.method !== "GET" && req.method !== "HEAD") return "method";
  const u = req.url || "/";
  if (u.startsWith("/wp-admin") || u.startsWith("/wp-login.php") || u.includes("rest_route=")) return "path";
  const cookie = req.headers["cookie"] || "";
  if (cookie.includes("wordpress_logged_in_") || cookie.includes("comment_author_")) return "cookie";
  return null;
}

function proxyUpstream(req, res, cacheKey) {
  if (!UPSTREAM) {
    res.writeHead(502, { "Content-Type": "text/plain" });
    return res.end("UPSTREAM_URL not set");
  }
  const target = new URL(req.url || "/", UPSTREAM);
  const t0 = process.hrtime.bigint();
  const fwdHeaders = { ...req.headers, host: target.host, "accept-encoding": "identity" };
  const upReq = http.request(
    { hostname: target.hostname, port: target.port, path: target.pathname + target.search, method: req.method, headers: fwdHeaders },
    (upRes) => {
      const chunks = [];
      upRes.on("data", (c) => chunks.push(c));
      upRes.on("end", () => {
        const body = Buffer.concat(chunks);
        const ms = Number(process.hrtime.bigint() - t0) / 1e6;
        const outHeaders = { ...upRes.headers };
        delete outHeaders["transfer-encoding"];
        outHeaders["content-length"] = String(body.length);
        outHeaders["x-upstream-ms"] = ms.toFixed(1);
        const hasSetCookie = Boolean(upRes.headers["set-cookie"]);
        if (cacheKey && upRes.statusCode === 200 && !hasSetCookie) {
          cache.set(cacheKey, { status: upRes.statusCode, headers: { ...outHeaders }, body, storedAt: Date.now() });
          outHeaders["x-cache"] = "MISS";
        } else {
          outHeaders["x-cache"] = cacheKey ? "BYPASS-RES" : "BYPASS";
        }
        res.writeHead(upRes.statusCode || 502, outHeaders);
        res.end(req.method === "HEAD" ? undefined : body);
      });
    }
  );
  upReq.on("error", (err) => {
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end("upstream error: " + err.message);
  });
  req.pipe(upReq);
}

const server = http.createServer((req, res) => {
  if (req.url === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("ok");
  }
  if (req.url === "/_cache/stats") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ...stats, entries: cache.size, ttl_ms: TTL_MS, upstream: UPSTREAM }));
  }
  if (req.url === "/_cache/purge" && req.method === "POST") {
    const n = cache.size;
    cache.clear();
    stats.purges += 1;
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ purged: n }));
  }
  const bypass = shouldBypass(req);
  if (bypass) {
    stats.bypasses += 1;
    res.setHeader("x-cache-bypass-reason", bypass);
    return proxyUpstream(req, res, null);
  }
  const key = req.url || "/";
  const hit = cache.get(key);
  if (hit && Date.now() - hit.storedAt < TTL_MS) {
    stats.hits += 1;
    const h = { ...hit.headers, "x-cache": "HIT", "x-cache-age-ms": String(Date.now() - hit.storedAt) };
    res.writeHead(hit.status, h);
    return res.end(req.method === "HEAD" ? undefined : hit.body);
  }
  stats.misses += 1;
  return proxyUpstream(req, res, key);
});

server.listen(PORT, HOST, () => {
  console.log("wpcache listening on http://" + HOST + ":" + PORT + " -> " + UPSTREAM);
});
