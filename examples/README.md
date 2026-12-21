# Nextweb examples

Small apps with no npm packages that were packaged and run with [Nextweb](https://www.nextwebjs.com) on a real test machine. Each folder has the app source, a `.nextwebrc`, and a README with the packaging steps and the numbers measured during the run.

| Example | What it shows |
| --- | --- |
| [forkpool](forkpool/) | A Node app using `cluster.fork()` workers plus `child_process.fork()` helper processes, running as one packaged app. Covers load split across workers, helper IPC, crash respawn and clean shutdown. |
| [wp-node-cache](wp-node-cache/) | A packaged Node caching reverse proxy in front of a WordPress site deployed in the same Nextweb folder, so PHP and Node run side by side. |

## Common notes

- Run `pkg create` from inside the app folder. It packages the current working directory and ignores `--dir`.
- The first `pkg create` for a new package writes a starter `.nextwebrc` and exits; edit it, then run `pkg create` again.
- `set <site> env NAME value` takes a space between the name and the value, not `=`.
- Apps should listen on `process.env.NEXTWEB_HOST` and `process.env.NEXTWEB_PORT`; Nextweb assigns the port.
- Both demos use only Node built-in modules, so no `package.json` or `npm install` is needed.
