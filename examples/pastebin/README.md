# pastebin: a file-backed Node pastebin on Nextweb

## What this demo shows

`app.js` is a Node pastebin with no npm packages. Each paste is saved as a plain text file in `NEXTWEB_DATA_DIR/pastes`.

- `GET /`: form and list of pastes.
- `POST /paste`: save a raw text body and get JSON (201).
- `POST /`: save a form `body` field and redirect with 303.
- `GET /p/<id>`: read a paste as plain text.
- `GET /api`: list pastes. `GET /healthz`: health and paste count.

Empty pastes return 400. Bodies over 65,536 bytes return 413; `MAX_PASTE_BYTES` changes that limit.

## Package and run

From a Nextweb folder, run `./nextweb start`, copy this directory in as `pastebin/` and `cd` into it:

```sh
node --check app.js
nextweb pkg create example-pastebin 0.1.0      # runs inside this app folder; keep the included .nextwebrc
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-pastebin
nextweb deploy pastebin to pastebin.example.local using example-pastebin
nextweb apply -y
```

The first `pkg create` in a folder without a `.nextwebrc` writes a starter one and exits; edit it and run the command again. In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside the app folder.

Try it:

```sh
curl -s -X POST -H 'content-type: text/plain' --data-binary 'hello from nextweb' http://<site-url>/paste
curl -s -i -X POST -d 'body=saved from the form' http://<site-url>/
curl -s http://<site-url>/api
nextweb reload pastebin
curl -s http://<site-url>/api
```

## Measured results

Recorded on Saturday 2026-12-26 with NextWeb v1.0.0-beta.5.rc.3 (build 187) and Node.js v22.23.4. These are single-run numbers from one machine.

- Package size: **2,788 bytes**. 2nd `pkg create` to the end of `apply -y`: **13.77 s**.
- A 48-byte paste returned **201** and read back exactly. A whitespace-only paste returned **400**; a 70,000-byte paste returned **413**; an unknown id returned **404**.
- A form post returned **303 See Other** with the new paste's URL.
- `reload pastebin` took **2.316 s**. The app came back with a new pid, and all **3** pastes were still there.

## Known limitations

- No authentication, delete or expiry. `/api` lists every paste, and anyone who can reach the site can read them.
- Oversized requests return 413 only after the request body has finished.
- Persistence was checked across `reload` only. Upgrades, crashes and a full daemon restart were not tested in this run.
