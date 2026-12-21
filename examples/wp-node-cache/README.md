# wp-node-cache: WordPress behind a packaged Node caching proxy on Nextweb

## What this demo shows

A WordPress site and a small Node caching reverse proxy deployed side by side in the same Nextweb folder, so PHP + MariaDB and Node run under one binary on localhost ports.

`app.js` is a Node HTTP reverse proxy with no npm packages (built-in `http` and `url` only). It:

- caches 200 GET/HEAD responses that have no `Set-Cookie` header, in memory, for `CACHE_TTL_MS` (default 30,000 ms);
- bypasses the cache for non-GET/HEAD requests, `/wp-admin`, `/wp-login.php`, `rest_route=`, and requests carrying a `wordpress_logged_in_` or `comment_author_` cookie;
- adds an `X-Cache` header (`HIT`, `MISS`, `BYPASS`, `BYPASS-RES`) and an `X-Upstream-Ms` header;
- serves `GET /healthz`, `GET /_cache/stats` and `POST /_cache/purge`.

Environment:

- `UPSTREAM_URL`: the WordPress origin, for example `http://127.0.0.1:4003`.
- `CACHE_TTL_MS`: cache lifetime in ms (default 30000).
- `NEXTWEB_HOST` / `NEXTWEB_PORT`: set by Nextweb. The app falls back to `127.0.0.1:3000` when run directly.

## Set up and run

In a Nextweb folder:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb deploy wporigin to origin.wpcache.local using wordpress
./nextweb apply -y
# finish the WordPress installer in the browser
```

Copy this directory in as `wp-node-cache/` and `cd` into it:

```sh
node --check app.js
nextweb pkg create example-wp-node-cache 0.1.0   # 1st run writes a starter .nextwebrc and exits
# edit .nextwebrc (the one in this folder already has verify: /healthz)
nextweb pkg create example-wp-node-cache 0.1.0   # 2nd run builds the package
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-wp-node-cache
nextweb deploy wpedge to edge.wpcache.local using example-wp-node-cache
nextweb set wpedge env UPSTREAM_URL http://127.0.0.1:<origin-port>   # space, not =
nextweb set wpedge env CACHE_TTL_MS 30000
nextweb apply -y
```

Use the origin port that `apply` assigned to `wporigin` (run `nextweb status` to see it).

Try it, using the proxy URL that `apply` prints:

```sh
curl -sI http://<proxy-url>/            # X-Cache: MISS
curl -sI http://<proxy-url>/            # X-Cache: HIT
curl -sI http://<proxy-url>/wp-login.php # X-Cache: BYPASS
curl -sI -H 'Cookie: wordpress_logged_in_test=1' http://<proxy-url>/   # X-Cache: BYPASS
curl -s -X POST http://<proxy-url>/_cache/purge
curl -s http://<proxy-url>/_cache/stats
```

## Measured results

Recorded on Saturday 2026-12-19 with NextWeb v1.0.0-beta.5.rc.3 (build 187), Node.js v22.23.4 and WordPress 7.1.3 on Linux x64. Front page size: 69,750 bytes. Single-run numbers from one machine.

- Packaged proxy size: 2,672 bytes.
- Direct WordPress origin, 5 GETs: `[438.3, 190.6, 198.0, 190.5, 197.9]` ms, **avg 243.1 ms** (~194 ms warm; php-cgi ran without opcache).
- Proxy `X-Cache: MISS`, first GET: 200, `x-upstream-ms: 194.0`, total **196.2 ms** (~2.2 ms proxy overhead).
- Proxy `X-Cache: HIT`, 10 GETs: `[0.9, 0.6, 0.5, 0.4, 0.7, 0.5, 0.5, 0.7, 0.5, 0.3]` ms, **avg 0.6 ms** (min 0.3 ms, max 0.9 ms), roughly 320x faster than the warm origin.
- `GET /wp-login.php`: 200, `X-Cache: BYPASS`, `x-cache-bypass-reason: path`, 169.8 ms.
- `GET /` with `Cookie: wordpress_logged_in_test=1`: 200, `X-Cache: BYPASS`, `x-cache-bypass-reason: cookie`, 196.2 ms.
- `POST /_cache/purge`: 200 `{"purged":1}`; the next `GET /` was `X-Cache: MISS`, 196.5 ms.
- Final `/_cache/stats`: `{"hits":10,"misses":2,"bypasses":2,"purges":1,"entries":1,"ttl_ms":30000,"upstream":"<origin>"}`.

## Known limitations

This is a demo proxy, not a production cache. These gaps are in the demo code, not in Nextweb:

- It bypasses the cache only for the `wordpress_logged_in_` and `comment_author_` cookies. It does not bypass on `wp-postpass_` (password-protected posts) or WooCommerce cookies such as `woocommerce_items_in_cart` or `wp_woocommerce_session_`, so those visitors could be served cached pages.
- It ignores `Cache-Control: private` and `Cache-Control: no-store` from the origin.
- `POST /_cache/purge` and `GET /_cache/stats` have no authentication.
- The cache lives in memory only and is lost on restart.

Do not use it in production as-is.

## Things that tripped us up

- `set wpedge env UPSTREAM_URL=http://...` failed with `Usage: set wpedge env NAME value`. Use a space instead of `=`.
- If the folder already has the maximum number of sites your plan allows, `deploy` fails until you `undeploy` one.
