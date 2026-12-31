const http = require("http");
const { URL } = require("url");

const HOST = process.env.NEXTWEB_HOST || "127.0.0.1";
const PORT = parseInt(process.env.NEXTWEB_PORT || "3000", 10);
const WP_ORIGIN = (process.env.WP_ORIGIN || "").replace(/\/+$/, "");

function restUrl(route) {
  return WP_ORIGIN + "/index.php?rest_route=" + route;
}

function fetchWp(route) {
  return new Promise((resolve, reject) => {
    if (!WP_ORIGIN) return reject(new Error("WP_ORIGIN not set"));
    const target = new URL(restUrl(route));
    const t0 = process.hrtime.bigint();
    const req = http.request(
      { hostname: target.hostname, port: target.port, path: target.pathname + target.search, method: "GET",
        headers: { accept: "application/json", "accept-encoding": "identity" }, timeout: 15000 },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const ms = Number(process.hrtime.bigint() - t0) / 1e6;
          const body = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try { json = JSON.parse(body); } catch (e) { json = null; }
          resolve({ status: res.statusCode, json, bytes: Buffer.byteLength(body), ms, url: target.href });
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("upstream timeout")));
    req.on("error", reject);
    req.end();
  });
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const STYLE = "body{font-family:system-ui,sans-serif;max-width:760px;margin:2rem auto;padding:0 1rem;line-height:1.5}article{border-bottom:1px solid #ddd;padding:.5rem 0}time,.meta{color:#666;font-size:.9rem}footer{margin-top:2rem;color:#666;font-size:.85rem}";

function page(title, inner, meta) {
  return "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" +
    esc(title) + "</title><style>" + STYLE + "</style></head><body>\n" + inner +
    "\n<footer>Served by example-wp-headless-node, reading WordPress over " + esc(meta) + "</footer>\n</body></html>\n";
}

function send(res, status, type, body) {
  const buf = Buffer.from(body);
  res.writeHead(status, { "Content-Type": type, "Content-Length": buf.length, "Cache-Control": "no-store" });
  res.end(buf);
}

function summary(p) {
  return { id: p.id, slug: p.slug, date: p.date, title: p.title && p.title.rendered, link: p.link,
    excerpt: p.excerpt && p.excerpt.rendered };
}

const server = http.createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "text/plain; charset=utf-8", "method not allowed\n");
  try {
    if (path === "/healthz") return send(res, 200, "text/plain; charset=utf-8", "ok\n");

    if (path === "/" || path === "/api/posts") {
      const up = await fetchWp("/wp/v2/posts");
      if (up.status !== 200 || !Array.isArray(up.json)) {
        return send(res, 502, "text/plain; charset=utf-8", "upstream WordPress returned " + up.status + "\n");
      }
      if (path === "/api/posts") {
        return send(res, 200, "application/json; charset=utf-8", JSON.stringify({
          source: up.url, upstream_status: up.status, upstream_bytes: up.bytes,
          upstream_ms: Math.round(up.ms * 10) / 10, count: up.json.length, posts: up.json.map(summary)
        }, null, 2) + "\n");
      }
      const items = up.json.map((p) =>
        "<article><h2><a href=\"/post/" + p.id + "\">" + (p.title.rendered || "(untitled)") + "</a></h2>" +
        "<div class=\"meta\"><time datetime=\"" + esc(p.date) + "\">" + esc(p.date.replace("T", " ")) + "</time> · post #" + p.id + "</div>" +
        "<div class=\"excerpt\">" + (p.excerpt.rendered || "") + "</div></article>"
      ).join("\n");
      const html = page("HeadlessBench WP · headless frontend",
        "<h1>HeadlessBench WP</h1>\n<p class=\"meta\">" + up.json.length + " posts from WordPress REST (" + esc(up.url.replace(WP_ORIGIN, "")) + "), upstream " + up.ms.toFixed(1) + " ms</p>\n" + items,
        "/index.php?rest_route=");
      res.setHeader("X-Upstream-Ms", up.ms.toFixed(1));
      return send(res, 200, "text/html; charset=utf-8", html);
    }

    const m = path.match(/^\/post\/(\d+)$/);
    if (m) {
      const up = await fetchWp("/wp/v2/posts/" + m[1]);
      if (up.status === 404) {
        return send(res, 404, "text/html; charset=utf-8", page("Not found", "<h1>404</h1><p>WordPress has no post #" + esc(m[1]) + ".</p><p><a href=\"/\">back</a></p>", "/index.php?rest_route="));
      }
      if (up.status !== 200 || !up.json || typeof up.json !== "object") {
        return send(res, 502, "text/plain; charset=utf-8", "upstream WordPress returned " + up.status + "\n");
      }
      const p = up.json;
      const html = page((p.title.rendered || "post") + " · HeadlessBench WP",
        "<p><a href=\"/\">&larr; all posts</a></p>\n<article><h1>" + (p.title.rendered || "(untitled)") + "</h1>" +
        "<div class=\"meta\"><time datetime=\"" + esc(p.date) + "\">" + esc(p.date.replace("T", " ")) + "</time> · post #" + p.id + " · upstream " + up.ms.toFixed(1) + " ms</div>" +
        "<div class=\"content\">" + (p.content.rendered || "") + "</div></article>",
        "/index.php?rest_route=");
      res.setHeader("X-Upstream-Ms", up.ms.toFixed(1));
      return send(res, 200, "text/html; charset=utf-8", html);
    }

    return send(res, 404, "text/plain; charset=utf-8", "not found\n");
  } catch (e) {
    return send(res, 502, "text/plain; charset=utf-8", "upstream WordPress unavailable: " + e.message + "\n");
  }
});

server.listen(PORT, HOST, () => {
  console.log("wpfront listening on " + HOST + ":" + PORT + " wp_origin=" + (WP_ORIGIN || "(unset)"));
});
