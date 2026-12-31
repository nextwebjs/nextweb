# wp-muplugin: a hand-installed WordPress must-use plugin on Nextweb

## What this demo shows

A must-use plugin dropped into `wp-content/mu-plugins` on a WordPress site deployed by Nextweb. It adds a line to the page footer. WordPress loads it automatically: no activation and no Nextweb reload.

## Set up and run

In a Nextweb folder:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb deploy wpmu to mu.example.local using wordpress
./nextweb apply -y
# finish the WordPress installer in the browser
W=nextweb_server/sites/wpmu/wordpress
```

`nextweb-site.json` is the site configuration Nextweb recorded after `apply`, with an example domain. It is for reference; the `deploy` command above creates it, and you don't need to copy the file. Nextweb generates `wordpress/wp-config.php`, including the database settings.

This run used stock WordPress with no `wp-config-local.php`. Copy the plugin in from the Nextweb folder, with this example saved alongside as `wp-muplugin/`:

```sh
mkdir -p "$W/wp-content/mu-plugins"
cp wp-muplugin/mu-plugins/example-footer.php "$W/wp-content/mu-plugins/"
curl -s http://<site-url>/ | grep example-mu-footer
```

Check **Plugins > Must-Use** in wp-admin. To remove the plugin, delete the file.

`not-loaded/example-sub.php` is an optional second plugin. In the recorded run a file like it was placed in `wp-content/mu-plugins/extra/`, and WordPress did not load it.

## Measured results

Recorded on Friday 2026-12-25 with NextWeb v1.0.0-beta.5.rc.3 (build 187) and WordPress 7.1.3. These are single-run numbers from one machine.

- `deploy` to live site: about **6.8 s**. `deploy` to finished WordPress installer: about **17.8 s**.
- Before adding the plugin, `GET /` returned 200 in **193.6 ms** with no footer marker. The next request after dropping in the 267-byte plugin returned 200 in **182.4 ms** with the marker.
- The Must-Use tab listed **1** plugin and offered no deactivate link. The plugin in the subdirectory was not listed.
- A deliberately broken mu-plugin made both `/` and `/wp-admin/` return **500**. Deleting that file brought both back to **200**.

## Known limitations

- WordPress does not load mu-plugins placed one folder down in `mu-plugins/`, and it shows no error for them.
- A syntax error in a must-use plugin takes down the whole site, including wp-admin. Recovery means deleting or fixing the file on disk.
- WordPress mail was not sent on the test machine because it had no mail program.
