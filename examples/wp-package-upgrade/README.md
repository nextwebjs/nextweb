# wp-package-upgrade: upgrade the WordPress package while a site is live

Example name: example-wp-package-upgrade

## What this demo shows

Upgrade the installed WordPress package and check what happens to an existing live WordPress site and to a newly deployed one. On the recorded build, the existing site kept its own files and content, and only a newly deployed site received the upgraded package's files.

## Set up and run

Use a Nextweb folder that already has an installed WordPress site named `blog`, with an available WordPress package upgrade. A fresh `pkg install wordpress` installs the newest published package, so there may be nothing to upgrade. The recorded run started from a copy of an older installation.

1. Check for available upgrades. Without a package name, this command only lists them:

```sh
./nextweb -q 'pkg upgrade'
```

2. Copy this example into the Nextweb folder as `wp-package-upgrade/`, then add a custom must-use plugin and an uploaded file to the existing site:

```sh
mkdir -p nextweb_server/sites/blog/wordpress/wp-content/mu-plugins nextweb_server/sites/blog/wordpress/wp-content/uploads
cp wp-package-upgrade/nim-upgrade-marker.php nextweb_server/sites/blog/wordpress/wp-content/mu-plugins/
cp wp-package-upgrade/nim-upgrade-marker.txt nextweb_server/sites/blog/wordpress/wp-content/uploads/
```

Publish a post in WordPress before upgrading. The recorded run also appended the HTML comment `<!-- nim core edit marker -->` to the site's core `readme.html`.

3. Set `SITE_URL` to the address printed by Nextweb and record the state before upgrading. Then upgrade only WordPress, apply, reload and check again:

```sh
SITE_URL=http://127.0.29.10:4001/   # replace with your site's address
bash wp-package-upgrade/check.sh blog "$SITE_URL"
./nextweb -q 'pkg upgrade wordpress'
./nextweb -q 'apply -y'
./nextweb -q 'reload blog'
./nextweb -q 'verify blog'
bash wp-package-upgrade/check.sh blog "$SITE_URL"
```

4. Deploy a new site to compare it with the existing one (one free site slot needed):

```sh
./nextweb -q 'deploy wpnew to wpnew.example.local using wordpress'
./nextweb -q 'apply -y'
```

`nextweb-site.json` records the reference configuration of the new site; the deploy command creates it, so you don't need to copy that file. `check.sh` is a simplified version of the checks used in the recorded run.

## Measured results

Recorded on Friday 2027-01-01 with NextWeb v1.0.0-beta.5.rc.3 (build 187). These are single-run numbers from one machine.

- The WordPress package upgraded from **7.1.3 revision 2 to 7.1.3 revision 3** in **7.577 s**, downloading **36.1 MB**. The WordPress release itself remained 7.1.3.
- `apply -y` afterwards reported no configuration changes. `reload blog` took **1.793 s** and kept the same port.
- After the upgrade, apply and reload, the existing posts were still present. The site's configuration, custom must-use plugin, uploaded file and edited core `readme.html` were unchanged byte for byte.
- **52 of 52** polls during the upgrade, apply and reload returned HTTP **200** with both the custom footer and the post. Polling waited 0.25 s between requests; the slowest request took 0.274 s.
- A second `pkg upgrade wordpress` reported that everything was already installed (**1.196 s**).
- Deploying and applying the new site took **1.336 s + 5.053 s = 6.389 s**. The new site contained `wp-includes/build`, `wp-includes/css/dist` and `wp-includes/js/dist`, which were present in the upgraded package and absent from the existing site.

## Known limitations

- Upgrading the package does not update existing deployed WordPress sites. This preserves their files, but existing sites do not receive the new package's files through this command.
- This run tested a change between two revisions of the same WordPress release. It did not test a WordPress core version change or a database migration.
- The targeted command left other available PHP and MariaDB package upgrades in place.
- Polling can miss interruptions shorter than the interval between requests.
- Running the bundled PHP CLI directly failed with a missing `libldap_r-2.4.so.2` until `LD_LIBRARY_PATH` included the runtime's `lib/nextweb-deps`. The steps above use the WordPress admin for posts and don't need the PHP CLI.
