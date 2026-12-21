# forkpool: Node cluster workers and forked helpers on Nextweb

## What this demo shows

`app.js` is a small Node app with no npm packages. The primary process starts `WORKERS` cluster workers (default 2) with `cluster.fork()`. The workers share one HTTP port and the primary restarts any worker that exits. Each worker can start `helper.js` with `child_process.fork()` over an IPC channel.

Endpoints:

- `GET /healthz`: `ok`, version, `workerId`, `pid`, `primaryPid` and `process.execPath`.
- `GET /work`: the `workerId` and `pid` that handled the request, so you can see how requests are split.
- `GET /helper?msg=...`: starts `helper.js` with `child_process.fork()` and returns the helper's pid, its `execPath` and a short SHA-256 digest of `msg`.
- `POST /crash`: the worker that handles it exits with code 1, so you can watch the primary start a replacement.

Environment:

- `WORKERS`: number of cluster workers, 1 to 8 (default 2).
- `NEXTWEB_HOST` / `NEXTWEB_PORT`: set by Nextweb. The app falls back to `127.0.0.1:3000` when run directly.

## Package and run

From a Nextweb folder, copy this directory in as `forkpool/` and `cd` into it:

```sh
./nextweb start
nextweb pkg create example-forkpool 0.1.1      # 1st run writes a starter .nextwebrc and exits
# edit .nextwebrc (the one in this folder already has verify: /healthz)
nextweb pkg create example-forkpool 0.1.1      # 2nd run builds the package
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-forkpool
nextweb deploy forkpool to forkpool.example.local using example-forkpool
nextweb set forkpool env WORKERS 3             # optional; space between NAME and value, not NAME=value
nextweb apply -y
```

In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside `forkpool/`.

Try it, using the URL that `apply` prints:

```sh
curl http://<site-url>/healthz
for i in $(seq 10); do curl -s http://<site-url>/work; echo; done
curl "http://<site-url>/helper?msg=ping"
curl -X POST http://<site-url>/crash
```

Stop with `nextweb stop`.

## Measured results

Recorded on Sunday 2026-12-20 with NextWeb v1.0.0-beta.5.rc.3 (build 187) and Node.js v22.23.4 on Linux x64. These are single-run numbers from one machine.

- Clean build to live: **14.22 s** of command time, from the 2nd `pkg create` through `apply -y`.
- Package size: **3,159 bytes** (2 app files).
- `process.execPath` inside the packaged app was the real Nextweb binary path.
- `cluster.fork()` round-robin: 10 requests to `/work` split **5/5** between worker 1 and worker 2.
- `child_process.fork()`: two `/helper` calls started `helper.js` in **123.2 ms** and **109.3 ms**, both reporting the same real `execPath` and returning valid SHA-256 digests.
- Crash respawn: `POST /crash` killed worker 2 (exit code 1). The primary started **worker 3**, and the next 10 `/work` requests split 5/5 between worker 1 and worker 3.
- `nextweb stop` took **1.33 s** and left **zero** orphan `forkpool` or `helper.js` processes.

## Things that tripped us up

- `pkg create` ignores `--dir` and packages the current directory. Running it from the parent folder bundled 10 MB of neighbouring folders; running it from inside `forkpool/` gave the 3.1 KB package.
- `set forkpool env WORKERS=3` failed with `Usage: set forkpool env NAME value`. Use a space instead of `=`.
