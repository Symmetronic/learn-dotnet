# pantry-app

[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-%23FE5196?logo=conventionalcommits&logoColor=white)](https://conventionalcommits.org)

This application manages the pantry and the shopping of households. Their members track products with quantity and expiry date, share a shopping list and restock the pantry by checking off what they bought.

[CODING_STANDARDS.md](CODING_STANDARDS.md) covers the principles and rules for every change. [docs/glossary.md](docs/glossary.md) defines the terms of the domain.

| Module       | Responsibility                                                 |
| ------------ | -------------------------------------------------------------- |
| `Households` | Households, members, invitations                               |
| `Pantry`     | Products and their batches, each with quantity and expiry date |
| `Shopping`   | Shopping list                                                  |

| Directory   | Content                                                                               |
| ----------- | ------------------------------------------------------------------------------------- |
| `backend/`  | ASP.NET Core Minimal API, PostgreSQL, own analyzers in `tools/`                       |
| `docs/`     | Glossary                                                                              |
| `frontend/` | React, Vite, Tailwind CSS, daisyUI, API client generated from the OpenAPI description |
| `scripts/`  | Git hooks, audits, development server, backup and restore                             |
| `tests/`    | End-to-end tests, tests of the repository's protections                               |

`backend/`, `frontend/` and `tests/` do not depend on each other. Only the OpenAPI description in `backend/openapi/` connects backend and frontend. The three modules are still empty. The only feature is a health check that runs through all layers.

**npm:** `frontend/` and `tests/` are workspaces with a shared lock file, `.npmrc` and `node_modules/` in the root. The root also contains the tools and the basic ESLint and TypeScript configuration for all TypeScript code, including `scripts/`. Install a package for one workspace with `npm install <package> --workspace=frontend`.

**Backend:** each domain is a module, a project of its own under `backend/src/`. Its public class `<Module>Module` offers `Add<Module>(...)` and `Map<Module>(...)`. If other modules need it, it also publishes an interface with its result types, which they use through dependency injection. Entities and implementations stay internal, and so does every `DbContext`. Each adapter for a tool library is a project under `backend/src/Adapters/`. It exposes only the type `<Adapter>` that modules use and `<Adapter>Adapter` with `Add<Adapter>(...)`, hides its packages and references no module. `Host` combines adapters and modules.

**Frontend:** `src/app/` combines features, `src/features/<feature>/` contains one domain each, and all other directories contain shared code. Imports go only from app to features to shared code, never between features.

## Quick start

1. Install Docker, VS Code and the [Dev Containers](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers) extension.
2. Open the repository in VS Code and run **Dev Containers: Reopen in Container**.
3. Log in to Claude Code on first start. The login, installed packages and the database live in Docker volumes and survive rebuilds.
4. Run `npm run dev` and open <http://localhost:5173>.

Run everything inside the Dev Container. Outside it, `npm` fails on purpose.

| Command               | Purpose                                                                     |
| --------------------- | --------------------------------------------------------------------------- |
| `npm run dev`         | Backend and frontend with hot reload                                        |
| `npm run verify`      | OpenAPI description, format, type, lint and license checks, tests and build |
| `npm run fix`         | Auto-fix lint and format issues                                             |
| `npm run generate`    | Regenerate the OpenAPI description and the API client                       |
| `npm test`            | Tests only                                                                  |
| `npm run audit:check` | Known vulnerabilities in dependencies                                       |
| `npm run audit:age`   | NuGet packages younger than 7 days                                          |

If NuGet or npm stops being reachable, their IP addresses have probably changed. `sudo /usr/local/bin/init-firewall.sh` updates the firewall.

## GitHub settings

**General → Pull Requests:** allow only squash merging with **Pull request title and description** as the default commit message, allow auto-merge, automatically delete head branches.

**Rules → Rulesets:** one active ruleset targeting the default branch, without bypass:

- Restrict deletions, block force pushes, require linear history.
- Require a pull request, 0 approvals, squash only. Approvals would block Dependabot auto-merge.
- Require status checks `continuous-integration` and `production`, branches up to date before merging.

**Security:** enable Dependabot security updates, secret scanning and push protection. Enable CodeQL with **Default setup**; it is free for public repositories, private ones need a paid license.

## Updating dependencies

Dependabot PRs are merged automatically once CI passes, unless they add a known vulnerability. Every update waits 7 days after release.

- **.NET SDK.** `backend/global.json`, `.devcontainer/Dockerfile` and `backend/Dockerfile` must name the same version; a test checks this. If Dependabot updates them in separate PRs, combine them by hand.
- **Urgent security updates.** If a NuGet fix is younger than 7 days, enter its version by hand, because `dotnet package update` skips it, and add the package with this exact version to `backend/package-age-exceptions.json`, e.g. `[{ "package": "Example", "version": "1.2.3" }]`. Remove the entry once the version is old enough. For npm, install the exact version with `--min-release-age=0`.

### Fixing a vulnerability

1. **Find the origin.** In `backend/`, `dotnet nuget why App.slnx <package>` shows which dependency brings the package in. For npm, use `npm explain <package>`.
2. **Assess it.** Read the advisory and check whether the application reaches the vulnerable code. This decides how urgent the fix is.
3. **Update.** Raise the version in `backend/Directory.Packages.props`; pin a transitive package there too. Then run `dotnet restore --force-evaluate` in `backend/`. For npm, run `npm run audit:fix`.
4. **If there is no fix,** replace the package or disable the affected feature. Only a human decides on an exception with `NuGetAuditSuppress`; a test rejects every exception that is not approved in it.
5. **Check.** Run `npm run verify` and `npm run audit:check`, then open a pull request.

## Production

`compose.production.yaml` runs the application on a single server with Docker. Only Caddy is reachable from outside: it serves the frontend, terminates TLS and forwards `/api` to the backend.

**Install:**

1. Clone the repository on the server and copy `.env.example` to `.env`. Restrict it with `chmod 600 .env`.
2. Set `POSTGRES_PASSWORD`, e.g. to the output of `openssl rand -hex 32`.
3. Set `SITE_ADDRESS` to the host name and `TLS_ISSUER` as described below.
4. Run `docker compose --file compose.production.yaml up --build --detach --wait`.

**Certificates:**

- **Internal network:** `TLS_ISSUER=internal`. Caddy issues certificates from its own local CA. Browsers trust them once its root certificate is installed on the clients. Export it with `docker compose --file compose.production.yaml cp frontend:/data/caddy/pki/authorities/local/root.crt .`
- **Public domain:** set `SITE_ADDRESS` to the domain and `TLS_ISSUER` to an email address. Caddy then obtains certificates from a public CA. The domain must point to the server, and ports 80 and 443 must be reachable.

**Update:** create a backup, run `git pull`, then repeat step 4. A new major version of PostgreSQL cannot read the old data: back up with the old version, start the new one with an empty volume and restore.

**Back up and restore:**

```sh
sh scripts/backup.sh backup.dump
sh scripts/restore.sh backup.dump
```

Restoring replaces the current data and stops the backend meanwhile. Store backups on another machine and practice restoring them. They contain only the database, not `.env` or the volumes `caddy-data` (certificates and local CA) and `data-protection-keys` (keys that protect e.g. login cookies).

**Migrations:** each module keeps its own internal `DbContext` with its migrations. `Host` is the startup project for `dotnet-ef`, e.g. `dotnet ef migrations add <Name> --project src/Pantry --startup-project src/Host` in `backend/`. Besides its own type, a module registers its context as `DbContext`, because `DatabaseFixture` in `Api.Tests` resolves all of them with `GetServices<DbContext>()` and migrates each test database without touching the internals of modules. With the first migration, add a service to `compose.production.yaml` that applies the migrations once and exits. It waits for `postgres`, and `backend` waits for it with `condition: service_completed_successfully`. The application itself never changes the schema.

### Raspberry Pi

The application is meant to run on a Raspberry Pi in the home network. The steps above apply; this section covers what is different.

**Requirements:** a Raspberry Pi 4 or 5 with a 64-bit operating system (`uname -m` prints `aarch64`) and Docker with the Compose plugin.

**Address:** reserve a fixed IP address for the Pi in the router. Give it a name in the router's DNS as well, e.g. `pantry.home.arpa`, or use the name that Raspberry Pi OS announces itself, e.g. `raspberrypi.local`. Set `SITE_ADDRESS` to this name and `TLS_ISSUER=internal`. A bare IP address does not work: browsers do not send it when they connect, so Caddy cannot choose a certificate.

**Images:** step 4 of the installation also works on the Pi, but building there is slow. Alternatively, build the ARM64 images on a faster computer with Docker, outside the Dev Container, and copy them to the Pi:

```sh
docker buildx build --platform linux/arm64 --load --tag pantry-app-backend backend
docker buildx build --platform linux/arm64 --load --tag pantry-app-frontend --file frontend/Dockerfile .
docker save pantry-app-backend pantry-app-frontend | gzip | ssh <user>@<pi> 'gunzip | docker load'
```

Then start them on the Pi without building. The repository must be checked out there at the same commit:

```sh
docker compose --file compose.production.yaml up --no-build --detach --wait
```

**Certificate on phones:** export `root.crt` as described under **Certificates**, send it to the phone and install it. Never share the private key next to it.

- **iPhone:** open the file and install the profile under **Settings → General → VPN & Device Management**. Then turn on full trust under **Settings → General → About → Certificate Trust Settings**.
- **Android:** search the settings for **CA certificate** and install the file there. The menu differs between manufacturers. Chrome trusts the certificate afterwards; other browsers may keep their own list.

**Backup:** SD cards can fail without warning, so copy a backup to another device regularly. This crontab entry on the Pi does it every night and keeps one backup per weekday. It needs an SSH key that the other device accepts, and the user must be allowed to use Docker:

```crontab
15 3 * * * cd "$HOME/pantry-app" && sh scripts/backup.sh "$HOME/pantry-app.dump" && scp -q "$HOME/pantry-app.dump" <user>@<other-device>:pantry-app-$(date +\%u).dump
```

Check now and then that new files arrive. Keep a copy of the configuration from steps 1 to 3 on the other device too. If the volume `caddy-data` is lost, Caddy creates a new local CA and every phone needs the new certificate.

**No access from the internet:** the application must be reachable only in the home network. Do not forward ports to the Pi, do not share it through a tunnel, and keep the router's firewall on for IPv6. For access on the go, use a VPN into the home network.

## How the environment is protected

Claude Code runs with `bypassPermissions`, so it works without prompts. This is acceptable only because the Dev Container confines it:

| Protection                                                                                                                         | Reason                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Firewall allows outbound traffic only to GitHub, Anthropic, NuGet, npm and VS Code                                                 | Agents cannot send data or download code from anywhere else |
| No general `sudo`, only for the firewall script                                                                                    | Agents cannot disable the firewall                          |
| No Docker socket                                                                                                                   | Agents cannot leave the container                           |
| `.env` files blocked for Read and Bash                                                                                             | Secrets stay out of the model context                       |
| Browser (Chrome DevTools MCP) limited to `localhost`                                                                               | The browser stays inside the container                      |
| Telemetry off for Claude Code, VS Code, .NET, Chrome DevTools and `DO_NOT_TRACK` tools                                             | No usage data leaves the container                          |
| `.npmrc`: exact versions, 7-day release age, no install scripts, no git or tarball deps                                            | Reduces supply-chain attacks                                |
| NuGet: exact versions, lock files, one source, 7-day release age                                                                   | Reduces supply-chain attacks                                |
| `npm` works only with the registry set by the container                                                                            | Dependencies are installed only inside the sandbox          |
| Compiler and analyzer warnings are errors, suppressions are forbidden                                                              | Agents cannot silence a check                               |
| Own analyzers check the interface of every module and adapter, and validation in modules; ESLint checks the layers of the frontend | Boundaries hold without review                              |
| OpenAPI description is regenerated and compared; the API client is generated from it                                               | Backend and frontend cannot drift apart                     |
| Audits fail on every known vulnerability and on incomplete reports                                                                 | A missing result never passes as a clean one                |
| Production publishes only Caddy and has no default password                                                                        | Backend and database stay unreachable from outside          |
| CI runs in the same container image with read-only token and no persisted credentials                                              | Same checks everywhere, minimal privileges                  |

Each protection is covered by a test in `tests/repository/`, so a misconfiguration or a breaking tool update fails CI.
