# statuspage: comparing HTTP status and response body checks on Nextweb

## What this demo shows

`app.js` is a Node uptime checker with no npm packages. Every 5 seconds it checks two endpoints of its own: `/healthz`, which is healthy, and `/liar`, which returns HTTP 200 with `{"ok":false,"db":"down"}`. For each target it records a status-only verdict and a verdict based on the body in `NEXTWEB_DATA_DIR/checks.jsonl`. `GET /` shows a table and `GET /api` returns JSON.

Edit the `targets` list in `app.js` to check other HTTP endpoints. `CHECK_EVERY_MS` changes the interval.

## Package and run

From a Nextweb folder, run `./nextweb start`, copy this directory in as `statuspage/` and `cd` into it:

```sh
node --check app.js
nextweb pkg create example-statuspage 0.1.0      # runs inside this app folder; keep the included .nextwebrc
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-statuspage
nextweb deploy statuspage to statuspage.example.local using example-statuspage
nextweb apply -y
```

The first `pkg create` in a folder without a `.nextwebrc` writes a starter one and exits; edit it and run the command again. In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside the app folder.

Try it:

```sh
curl -s http://<site-url>/api
curl -s http://<site-url>/liar
curl -s http://<site-url>/healthz
```

## Measured results

Recorded on Thursday 2026-12-24 with NextWeb v1.0.0-beta.5.rc.3 (build 187) on Linux x64. These are single-run numbers from one machine.

- Package size: **2,413 bytes**. The app logged `started` **9.5 s** after the 2nd `pkg create` began.
- `/liar`: status 200, `byStatus` **UP**, `byBody` **DOWN**. The app's own `/healthz`: **UP** on both.
- After a first `kill -9` of the app process, it was back with a new pid in **5,208 ms**. A second kill: **5,178 ms**. The service status showed 2 restarts.
- `checks.jsonl` survived both kills (**26 lines**).

## Known limitations

- The starter verify check in this `.nextwebrc` only checks that `/` returns status 200. An endpoint that returns 200 with an unhealthy body would pass it. Adding a body match was not tried in this run.
- About 5 seconds of downtime per crash, from two samples. Backoff and repeated crash loops were not tested.
- The checker runs on the same machine as the endpoints it checks by default. If that machine goes down, the status page goes down with it.
- The check log has no rotation.
