# wp-shared-theme: one WordPress theme for two separate WordPress sites

## What this demo shows

Two independent WordPress sites, each with its own port and database, use the same theme. One master copy of the theme is copied into each site. Each site sets its own label through `wp-config-local.php`.

## Set up and run

In a Nextweb folder with two free site slots:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb -q 'deploy wpthemea to wpthemea.example.local using wordpress'
./nextweb -q 'apply -y'
./nextweb -q 'deploy wpthemeb to wpthemeb.example.local using wordpress'
./nextweb -q 'apply -y'
# open the addresses printed by apply and finish both WordPress installers
```

Copy this example into the Nextweb folder as `wp-shared-theme/`. `nextweb-site.json` records the reference configuration of the two sites; the deploy commands create it, so you don't need to copy that file.

1. Set a different label on each site:

```sh
cp wp-shared-theme/wp-config-local-north.php nextweb_server/sites/wpthemea/wordpress/wp-config-local.php
cp wp-shared-theme/wp-config-local-south.php nextweb_server/sites/wpthemeb/wordpress/wp-config-local.php
```

2. Copy the theme into both sites:

```sh
bash wp-shared-theme/sync-theme.sh wpthemea wpthemeb
```

3. In each site's WordPress admin, open Appearance > Themes and activate **Nim Shared**.

4. Check both the page and its stylesheet:

```sh
curl -s -o /dev/null -w '%{http_code}\n' http://<site-url>/
curl -s -o /dev/null -w '%{http_code}\n' http://<site-url>/wp-content/themes/nim-shared/style.css
```

5. Edit `wp-shared-theme/nim-shared/` and run the sync command again for whichever sites should get the change. To keep one site on its current version, leave it out.

The recorded run copied the files directly with `cp`; `sync-theme.sh` is a small convenience wrapper around those copies, added for this example.

## Measured results

Recorded on Thursday 2026-12-31 with NextWeb v1.0.0-beta.5.rc.3 (build 187) and WordPress 7.1.3. These are single-run numbers from one machine.

- First `deploy` to two installed WordPress sites: **23.57 s**, with WordPress packages already installed.
- Activating the theme on both sites through the admin took **2.876 s**.
- With both sites symlinked to one shared theme directory, both home pages returned **200** and rendered the theme, but `/wp-content/themes/nim-shared/style.css` returned **404** on both.
- Replacing one site's symlink with a copy made its CSS return 200, but its page kept rendering the shared theme until `./nextweb reload wpthemeb` (**1.712 s**).
- With a real copy in each site, both pages and both stylesheets returned **200**. Copying an update to both sites changed both without a reload; copying the next update to one site left the other on the previous version.
- Each site's REST API returned only its own posts.

## Known limitations

- Don't use directory symlinks for theme distribution on this build: PHP renders the theme, but static files in the symlinked theme return 404. `verify` still reports that all checks passed in that state.
- After replacing a symlinked theme with a real directory, run `./nextweb reload <site>`.
- The copied-theme approach needs an explicit copy after every change and overwrites edits made inside a site's copy.
- Syncing covers theme files only, not database content or WordPress settings.
- WordPress mail is not sent unless the machine has a mail program or WordPress is configured with SMTP.
