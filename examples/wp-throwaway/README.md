# wp-throwaway: disposable WordPress sites on Nextweb

## What this demo shows

The full life cycle of a test WordPress site: deploy it, install it, verify it, purge it completely, and deploy a fresh site under the same name. Plain `undeploy` keeps the site's files and holds its port. `undeploy --purge` removes the database, database user, site folder and port reservation.

## Set up and run

In a Nextweb folder:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb deploy wpscratch to scratch.example.local using wordpress
./nextweb apply -y
# finish the WordPress installer in the browser
W=nextweb_server/sites/wpscratch/wordpress
```

`nextweb-site.json` is the site configuration Nextweb recorded after `apply`, with an example domain. It is for reference; the `deploy` command above creates it, and you don't need to copy the file. Nextweb generates `wordpress/wp-config.php`, including the database settings.

This run used stock WordPress with no `wp-config-local.php` or mu-plugin. Mark the site and verify it:

```sh
echo 'marker from the first life' > "$W/wp-content/uploads-marker.txt"
./nextweb verify wpscratch
```

**The next command permanently deletes the test site and its database.** Save anything you need first.

```sh
./nextweb undeploy wpscratch --purge -y
./nextweb deploy wpscratch to scratch.example.local using wordpress
./nextweb apply -y
test ! -e "$W/wp-content/uploads-marker.txt" && echo marker gone
```

Open the URL that `apply` prints: WordPress should show its installer again.

## Measured results

Recorded on Sunday 2026-12-27 with NextWeb v1.0.0-beta.5.rc.3 (build 187) and WordPress 7.1.3. These are single-run numbers from one machine.

- `deploy` to live site: **7.7 s**. `deploy` to installed WordPress: about **12.1 s**.
- `verify wpscratch`: all checks passed in **1.224 s**.
- `undeploy wpscratch --purge -y`: **1.923 s**. Nextweb reported the port released, the database and database user dropped, and the site folder removed. The old URL refused connections.
- From the start of the purge to a brand-new live site: **8.4 s**. WordPress redirected to `/wp-admin/install.php`, and the marker file was gone.
- Whole cycle, from the first deploy to the end of the second install: about **26.6 s**.

## Known limitations

- Purging cannot be undone through `undeploy`.
- A redeployed site is a fresh WordPress install and needs the installer again.
- The evidence that the database was removed was Nextweb's own purge output together with the fresh installer after redeploying. The database itself was not queried.
- WordPress mail was not sent on the test machine because it had no mail program.
