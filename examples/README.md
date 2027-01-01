# Nextweb examples

Small apps with no npm packages and WordPress setups, run with [Nextweb](https://www.nextwebjs.com) on a real test machine. App folders have the app source and a `.nextwebrc`; WordPress folders have the configuration used in the run. Each has a README with the steps and the numbers measured during the run.

| Example | What it shows |
| --- | --- |
| [forkpool](forkpool/) | A Node app using `cluster.fork()` workers plus `child_process.fork()` helper processes, running as one packaged app. Covers load split across workers, helper IPC, crash respawn and clean shutdown. |
| [wp-node-cache](wp-node-cache/) | A packaged Node caching reverse proxy in front of a WordPress site deployed in the same Nextweb folder, so PHP and Node run side by side. |
| [wp-headless-node](wp-headless-node/) | A packaged Node frontend that renders WordPress posts from the WordPress REST API, deployed beside the WordPress site. |
| [chatroom](chatroom/) | A packaged Node WebSocket chat room that broadcasts messages and keeps chat history across reloads. |
| [wp-woocommerce](wp-woocommerce/) | WordPress with WooCommerce, checked through the store pages and the WooCommerce Store API. |
| [statuspage](statuspage/) | A packaged Node uptime checker that compares HTTP status with response body checks and survives app crashes. |
| [wp-muplugin](wp-muplugin/) | A WordPress must-use plugin dropped into `wp-content/mu-plugins`, live without activation or a reload. |
| [pastebin](pastebin/) | A packaged Node pastebin that stores pastes as files in the site's data directory. |
| [wp-throwaway](wp-throwaway/) | Deploying, purging and redeploying a disposable WordPress site under the same name. |
| [wiki](wiki/) | A packaged Node Markdown wiki with wiki links that point to an edit form when a page is missing. |
| [wp-debug](wp-debug/) | WordPress debug logging configured through `wp-config-local.php`, with the log kept outside the web root. |
| [shortener](shortener/) | A packaged Node URL shortener that keeps links and hit counts across reloads and app crashes. |
| [wp-package-upgrade](wp-package-upgrade/) | Upgrading the WordPress package while a site is live, comparing the existing site with a newly deployed one. |

## Common notes

- Run `pkg create` from inside the app folder. It packages the current working directory and ignores `--dir`.
- The first `pkg create` for a new package writes a starter `.nextwebrc` and exits; edit it, then run `pkg create` again.
- `set <site> env NAME value` takes a space between the name and the value, not `=`.
- Apps should listen on `process.env.NEXTWEB_HOST` and `process.env.NEXTWEB_PORT`; Nextweb assigns the port.
- The Node apps use only Node built-in modules, so no `package.json` or `npm install` is needed.
- WordPress custom settings go in `wp-config-local.php`, beside the `wp-config.php` that Nextweb generates.
