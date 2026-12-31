# wiki: a small Node Markdown wiki on Nextweb

## What this demo shows

`app.js` is a Node wiki with no npm packages. Pages are stored as `<slug>.md` files in `NEXTWEB_DATA_DIR/pages`. It renders headings, bold text, inline and fenced code, lists, HTTP links and `[[Wiki Links]]`, escaping HTML first. A wiki link to a missing page opens that page's edit form.

- `GET /`: page list and a box to create a page.
- `GET /w/<slug>`, `/w/<slug>/edit`, `/w/<slug>/raw`: rendered page, edit form and Markdown source.
- `POST /w/<slug>`: save a page. Form posts redirect with 303; other content types return JSON.
- `GET /api`: list pages. `GET /healthz`: health and page count.

## Package and run

From a Nextweb folder, run `./nextweb start`, copy this directory in as `wiki/` and `cd` into it:

```sh
node --check app.js
nextweb pkg create example-wiki 0.1.0      # runs inside this app folder; keep the included .nextwebrc
nextweb pkg validate
nextweb pkg publish
nextweb pkg install example-wiki
nextweb deploy wiki to wiki.example.local using example-wiki
nextweb apply -y
```

The first `pkg create` in a folder without a `.nextwebrc` writes a starter one and exits; edit it and run the command again. In the recorded run the Nextweb binary was in the parent folder, so the commands were run as `../nextweb --root .. pkg create ...` from inside the app folder.

Try it:

```sh
curl -s -X POST -H 'content-type: text/markdown' --data-binary '# Home

See [[Setup Notes]].' http://<site-url>/w/home
curl -s http://<site-url>/w/home
curl -s -i -X POST --data-urlencode 'body=Setup notes for [[Home]].' http://<site-url>/w/setup-notes
curl -s http://<site-url>/w/home/raw
nextweb reload wiki
```

## Measured results

Recorded on Monday 2026-12-28 with NextWeb v1.0.0-beta.5.rc.3 (build 187). These are single-run numbers from one machine.

- Package size: **3,544 bytes**. 2nd `pkg create` to the end of `apply -y`: **14.33 s**.
- Creating a page with raw Markdown returned **201**; the rendered page showed both wiki links as missing, and `/raw` returned the saved source byte for byte.
- Creating a page through a form returned **303**. Links to that page then became normal wiki links.
- Overwriting a page returned **200**. An empty page returned **400**, a 70,000-byte page **413**, and an invalid page name **400**.
- `reload wiki` took **2.221 s**. Both pages were unchanged afterwards, under a new pid.

## Known limitations

- No authentication, edit history or delete. Anyone who can reach the site can overwrite any page; the last write wins.
- Only a small subset of Markdown is supported: no tables, italics or nested lists.
- Persistence was checked across `reload` only. Upgrades, crashes and a full daemon restart were not tested in this run.

## Things that tripped us up

- curl's default POST content type is `application/x-www-form-urlencoded`, so this app reads a raw body sent that way as a form and returns 400 `empty page`. Send `-H 'content-type: text/markdown'` for raw Markdown.
