# wp-headless-node: WordPress with a separate Node frontend on Nextweb

## What this demo shows

A WordPress site and a small Node frontend deployed side by side in the same Nextweb folder. `app.js` uses only Node's built-in `http` and `url` modules and renders WordPress posts on the server by reading `/index.php?rest_route=/wp/v2/posts`. Responses are sent with `Cache-Control: no-store`, so a newly published post appears without rebuilding the frontend.

- `GET /`: HTML list of posts.
- `GET /post/<id>`: one post. A missing WordPress post gives a 404 page.
- `GET /api/posts`: JSON summary with the upstream status, size and time.
- `GET /healthz`: `ok`.
- `WP_ORIGIN`: the WordPress origin, for example `http://127.0.0.1:4006`. Nextweb sets `NEXTWEB_HOST` and `NEXTWEB_PORT`; the app falls back to `127.0.0.1:3000`.

## Set up and run

In a Nextweb folder:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb deploy wpheadless to cms.example.local using wordpress
./nextweb apply -y
# finish the WordPress installer in the browser
W=nextweb_server/sites/wpheadless/wordpress
```

`nextweb-site.json` is the site configuration Nextweb recorded after `apply`, with an example domain. It is for reference; the `deploy` command above creates it, and you don't need to copy the file. Nextweb generates `wordpress/wp-config.php`, including the database settings.

This run used stock WordPress with no `wp-config-local.php` or mu-plugin. Publish a post in wp-admin, then copy this directory in as `wp-headless-node/` and `cd` into it.

```sh
node --check app.js
nextweb pkg create example-wp-headless-node 0.1.0      # runs inside this app folder; keep the included .nextwebrc
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-wp-headless-node
nextweb deploy wpfront to front.example.local using example-wp-headless-node
nextweb set wpfront env WP_ORIGIN http://127.0.0.1:<wordpress-port>   # space, not =
nextweb apply -y
```

The first `pkg create` in a folder without a `.nextwebrc` writes a starter one and exits; edit it and run the command again. In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside the app folder.

Use the WordPress port that `apply` assigned (`nextweb status` shows it). Try it with the frontend URL:

```sh
curl -s http://<frontend-url>/
curl -s http://<frontend-url>/api/posts
curl -s http://<frontend-url>/post/1
```

## Measured results

Recorded on Monday 2026-12-21 with NextWeb v1.0.0-beta.5.rc.3 (build 187), Node.js v22.23.4 and WordPress 7.1.3 on Linux x64. These are single-run numbers from one machine.

- WordPress `apply -y`: **5.34 s**; frontend `apply -y`: **5.40 s**.
- Frontend package: **3,479 bytes** (1 app file).
- Direct WordPress `/wp-json/wp/v2/posts`: 5 GETs, avg **197.6 ms**. `/index.php?rest_route=/wp/v2/posts`: 5 GETs, avg **172.1 ms**. Both returned 200 with byte-identical 4,025-byte bodies.
- Frontend `GET /`: 6 requests, all 200, avg **166.8 ms** (min 160.4 ms, max 174.3 ms), roughly 1-2 ms over the WordPress REST call.
- `/post/9` and `/post/1`: 200. `/post/99999`: **404**.
- Publishing a new post changed the frontend from 2 articles to 3 on the very next request, with no rebuild and the same frontend process.
- In a standalone smoke test with WordPress unreachable, the content routes returned **502** while `/healthz` stayed 200.

## Known limitations

- No caching: every content request calls WordPress.
- The list shows only the default first page of WordPress posts; there is no pagination.
- The frontend inserts the rendered HTML it receives from WordPress, so point it only at a WordPress site you trust.
- `/healthz` reports on the frontend only, not on WordPress.
- This setup uses two sites.

## Things that tripped us up

- `/wp-json/` also works on this build, so `rest_route` is a portable choice here rather than a requirement.
