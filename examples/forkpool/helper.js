const crypto = require("crypto");

process.on("message", (msg) => {
  const digest = crypto.createHash("sha256").update(String(msg.text || "")).digest("hex").slice(0, 16);
  process.send({
    id: msg.id,
    pid: process.pid,
    execPath: process.execPath,
    digest,
  });
});
