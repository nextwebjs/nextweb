# shortener: a persistent Node URL shortener on Nextweb

## What this demo shows

`app.js` is a Node URL shortener with no npm packages. It stores links and hit counts in `NEXTWEB_DATA_DIR/links.json`, writing a temporary file and renaming it over the old one on every change.

- `GET /`: list of links and a form. `POST /` with a form redirects to the link's stats page.
- `POST /api/links`: JSON `{"url":"https://...","slug":"optional"}`, returns 201. `GET /api/links`: all links.
- `GET /<slug>`: **302** redirect and one more hit. `GET /<slug>+`: stats.
- `GET /healthz`: health and link count.

## Package and run

From a Nextweb folder, run `./nextweb start`, copy this directory in as `shortener/` and `cd` into it:

```sh
node --check app.js
nextweb pkg create example-shortener 0.1.0      # runs inside this app folder; keep the included .nextwebrc
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-shortener
nextweb deploy short to short.example.local using example-shortener
nextweb apply -y
```

The first `pkg create` in a folder without a `.nextwebrc` writes a starter one and exits; edit it and run the command again. In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside the app folder.

Try it:

```sh
curl -s -X POST -H 'content-type: application/json' -d '{"url":"https://www.nextwebjs.com","slug":"nw"}' http://<site-url>/api/links
curl -s -i http://<site-url>/nw
curl -s http://<site-url>/nw+
nextweb reload short
```

## Measured results

Recorded on Wednesday 2026-12-30 with NextWeb v1.0.0-beta.5.rc.3 (build 187) on Linux x64. These are single-run numbers from one machine.

- Package size: **3,326 bytes**. 2nd `pkg create` to the end of `apply -y`: **14.02 s**.
- Creating links with a custom slug and a random slug returned **201**. A taken slug returned **409**, a non-HTTP URL **400**, and a 9,000-byte body **413**. A form post returned **303**.
- Three requests to `/nw` returned **302** in **0.7-1.2 ms**, and the stats page showed 3 hits.
- `reload short` took **2.253 s**. After it, all 3 links and the hit count remained.
- After `kill -9` of the idle app, `/healthz` answered again after **5.204 s**, with 3 links. The next visit was counted as hit 4, and no temporary files remained.
- In a later repeat of that kill test, the old process was gone immediately and the app restarted with all 3 links.

## Known limitations

- After a host reboot, nothing restarted on its own until `./nextweb start` was run by hand. That start took **5.447 s** and brought the existing sites back.
- The app rewrites the whole JSON file on every hit. Concurrency and load were not tested.
- A crash in the middle of a write was not tested; the recorded kills happened while the app was idle.
- No authentication, delete, expiry or rate limit. Anyone who can reach the site can create links. Like any shortener, it redirects to user-supplied URLs; only http and https targets are accepted.
- When the app was killed, the site log showed the new start but no reason for the previous stop.
