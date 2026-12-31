# wp-debug: WordPress debug logging outside the web root on Nextweb

## What this demo shows

Where WordPress errors go on Nextweb, and how to turn on `WP_DEBUG` with `wp-config-local.php`. Nextweb rewrites the generated `wp-config.php` at every `apply` and leaves `wp-config-local.php` alone. Settings defined in `wp-config-local.php` take precedence.

## Set up and run

In a Nextweb folder:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb deploy wpdebug to debug.example.local using wordpress
./nextweb apply -y
# finish the WordPress installer in the browser
W=nextweb_server/sites/wpdebug/wordpress
```

`nextweb-site.json` is the site configuration Nextweb recorded after `apply`, with an example domain. It is for reference; the `deploy` command above creates it, and you don't need to copy the file. Nextweb generates `wordpress/wp-config.php`, including the database settings.

**Use this only on a test site.** The files in `tests/` deliberately cause PHP errors. Copy this example into your Nextweb folder as `wp-debug/`.

1. Add a plugin that raises a warning, with debugging still off:

```sh
mkdir -p "$W/wp-content/mu-plugins"
cp wp-debug/tests/example-warn.php "$W/wp-content/mu-plugins/"
curl -s -o /dev/null -w '%{http_code}\n' http://<site-url>/
./nextweb service logs wpdebug
```

2. Turn on debugging and send the log outside the web root:

```sh
mkdir -p nextweb_server/sites/wpdebug/home
cp wp-debug/wp-config-local.php "$W/wp-config-local.php"
curl -s -o /dev/null http://<site-url>/
tail nextweb_server/sites/wpdebug/home/wp-debug.log
```

3. Optionally, copy `tests/example-fatal.php` into the mu-plugins folder to see a fatal error.

4. Clean up:

```sh
rm -f "$W/wp-content/mu-plugins/example-warn.php" "$W/wp-content/mu-plugins/example-fatal.php"
cp wp-debug/wp-config-local-off.php "$W/wp-config-local.php"
rm -f "$W/wp-content/debug.log"
./nextweb verify wpdebug
```

## Measured results

Recorded on Tuesday 2026-12-29 with NextWeb v1.0.0-beta.5.rc.3 (build 187). These are single-run numbers from one machine.

- `deploy` to live site: **7.4 s**. `deploy` to installed WordPress: about **11.7 s**.
- With debugging off, `GET /` returned 200 and showed no warning. The warning, with file and line, was already in `service logs wpdebug`.
- With `WP_DEBUG_LOG` set to `true`, warnings moved to `wp-content/debug.log` and stopped appearing in the Nextweb site log. `GET /wp-content/debug.log` returned **200** with the warning in the body.
- After pointing the log at `home/wp-debug.log` beside `wordpress/` and deleting the old log, new warnings went to the new file and `GET /wp-content/debug.log` returned **404**.
- The fatal-error plugin made `/` and `/wp-admin/` return **500**. `verify` failed after **10.704 s**, and the fatal error appeared **11** times in the log.
- `wp-config-local.php` survived `reload wpdebug` (**1.622 s**). After cleanup, `verify` passed in **1.286 s**.

## Known limitations

- Enabling `WP_DEBUG_LOG` moves errors out of the Nextweb site log. Read the file you configured instead.
- The default `wp-content/debug.log` is publicly readable on this setup. Changing the log path does not delete an old log; remove any existing public copy yourself.
- The debug log is not rotated by these settings.
