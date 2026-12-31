# chatroom: a Node WebSocket chat room on Nextweb

## What this demo shows

`app.js` is a Node chat room with no npm packages. It implements the WebSocket handshake and text frames itself. It serves a browser chat page at `/`, a JSON health check at `/healthz`, and WebSockets at `/ws`. Messages and join/leave events are broadcast to every client. Messages are appended to `NEXTWEB_DATA_DIR/history.jsonl`, and each new client receives the last 20. On SIGTERM the app sends close code 1001.

## Package and run

From a Nextweb folder, run `./nextweb start`, copy this directory in as `chatroom/` and `cd` into it:

```sh
node --check app.js
nextweb pkg create example-chatroom 0.1.1      # runs inside this app folder; keep the included .nextwebrc
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-chatroom
nextweb deploy chatroom to chatroom.example.local using example-chatroom
nextweb apply -y
```

The first `pkg create` in a folder without a `.nextwebrc` writes a starter one and exits; edit it and run the command again. In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside the app folder.

Open the URL that `apply` prints in two browser windows and send a message. Then run `nextweb reload chatroom` and refresh: the history should still be there.

To upgrade after changing the app, run `nextweb pkg create example-chatroom <new-version>`, `pkg validate`, `pkg publish`, `nextweb pkg upgrade example-chatroom` and `nextweb apply -y`.

## Measured results

Recorded on Tuesday 2026-12-22 with NextWeb v1.0.0-beta.5.rc.3 (build 187) and Node.js v22.23.4 on Linux x64. These are single-run numbers from one machine.

- Version 0.1.0: 2nd `pkg create` to the end of `apply -y` took **13.30 s**. Package size: **3,601 bytes**.
- The WebSocket handshake returned **101 Switching Protocols** with the expected RFC 6455 accept value.
- Three clients: each opened in **37-43 ms**. Alice received Bob's and Carol's messages **5-6 ms** after they were sent. A late joiner received the earlier messages as history.
- The first version had two bugs in this app, found on reload: clients got close code **1006** because the close frame was encoded incorrectly, and message ids restarted after a restart. Both are fixed in this source.
- Upgrade from 0.1.0 to 0.1.1: **11.73 s** from create to updated; package size **3,633 bytes**. Nextweb kept 0.1.0 for rollback.
- After the upgrade, a reload sent close code **1001**, and the next message ids continued at 4 and 5.
- History survived reloads, the upgrade and a full Nextweb daemon restart. After that restart a reconnecting client received all **6** stored messages, including the earlier duplicate id.

## Known limitations

- No authentication or moderation. Anyone who can reach the site can read and send messages.
- The WebSocket implementation handles simple text frames only; it does not assemble fragmented messages.
- The browser page does not reconnect automatically after a reload.
- History grows without limit, and the file is reread for new clients and for `/healthz`.
