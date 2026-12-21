const cluster = require("cluster");
const http = require("http");
const path = require("path");
const { fork } = require("child_process");

const host = process.env.NEXTWEB_HOST || "127.0.0.1";
const port = Number(process.env.NEXTWEB_PORT || 3000);
const desiredWorkers = Math.max(1, Math.min(8, Number(process.env.WORKERS || 2)));
const version = "0.1.0";

if (cluster.isPrimary) {
  let respawns = 0;
  let shuttingDown = false;
  console.log(`[primary] forkpool ${version} pid=${process.pid} execPath=${process.execPath} workers=${desiredWorkers}`);

  function spawnWorker() {
    const w = cluster.fork({ PRIMARY_PID: String(process.pid) });
    w.on("online", () => console.log(`[primary] worker ${w.id} online pid=${w.process.pid}`));
    return w;
  }

  for (let i = 0; i < desiredWorkers; i++) spawnWorker();

  cluster.on("exit", (worker, code, signal) => {
    console.log(`[primary] worker ${worker.id} pid=${worker.process.pid} exited code=${code} signal=${signal}`);
    if (!shuttingDown) {
      respawns++;
      spawnWorker();
    }
  });

  function shutdown(sig) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[primary] ${sig}: shutting down workers`);
    for (const id of Object.keys(cluster.workers)) {
      const w = cluster.workers[id];
      if (w) w.process.kill("SIGTERM");
    }
    setTimeout(() => process.exit(0), 1500).unref();
  }
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
} else {
  let handled = 0;
  const helperPath = path.join(__dirname, "helper.js");
  let helper = null;
  let pending = new Map();
  let reqSeq = 0;

  function ensureHelper() {
    if (helper && helper.connected) return helper;
    helper = fork(helperPath, [], { stdio: ["ignore", "pipe", "pipe", "ipc"] });
    helper.on("message", (msg) => {
      const p = pending.get(msg.id);
      if (p) {
        pending.delete(msg.id);
        p.resolve(msg);
      }
    });
    helper.on("exit", (code) => {
      for (const [, p] of pending) p.reject(new Error(`helper exited ${code}`));
      pending.clear();
      helper = null;
    });
    return helper;
  }

  function callHelper(text) {
    return new Promise((resolve, reject) => {
      const h = ensureHelper();
      const id = ++reqSeq;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("helper timeout"));
      }, 3000);
      pending.set(id, {
        resolve: (m) => { clearTimeout(timer); resolve(m); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      h.send({ id, text });
    });
  }

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, `http://${host}:${port}`);
    const json = (code, obj) => {
      const body = JSON.stringify(obj);
      res.writeHead(code, { "Content-Type": "application/json", "Connection": "close" });
      res.end(body);
    };

    if (u.pathname === "/healthz") {
      return json(200, {
        ok: true,
        version,
        workerId: cluster.worker.id,
        pid: process.pid,
        primaryPid: Number(process.env.PRIMARY_PID || 0),
        execPath: process.execPath,
      });
    }

    if (u.pathname === "/work") {
      handled++;
      return json(200, {
        workerId: cluster.worker.id,
        pid: process.pid,
        primaryPid: Number(process.env.PRIMARY_PID || 0),
        handled,
      });
    }

    if (u.pathname === "/helper") {
      const text = u.searchParams.get("msg") || "ping";
      try {
        const reply = await callHelper(text);
        return json(200, {
          workerId: cluster.worker.id,
          workerPid: process.pid,
          helperPid: reply.pid,
          helperExecPath: reply.execPath,
          digest: reply.digest,
        });
      } catch (err) {
        return json(500, { error: String(err && err.message || err) });
      }
    }

    if (u.pathname === "/crash" && req.method === "POST") {
      json(200, { crashingWorkerId: cluster.worker.id, pid: process.pid });
      setTimeout(() => process.exit(1), 20);
      return;
    }

    return json(404, { error: "not found" });
  });

  server.listen(port, host, () => {
    console.log(`[worker ${cluster.worker.id}] listening on ${host}:${port} pid=${process.pid}`);
  });

  process.on("SIGTERM", () => {
    if (helper && helper.connected) helper.kill("SIGTERM");
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
  });
}
