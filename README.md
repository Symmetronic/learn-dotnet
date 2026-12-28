# dotnet-template

[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-%23FE5196?logo=conventionalcommits&logoColor=white)](https://conventionalcommits.org)

A GitHub template for fullstack applications with .NET and React, built with AI agents. It pursues three equal goals:

- **Security.** Agents work autonomously, so the environment, not the agent, limits what can go wrong.
- **Verifiable quality.** Every change, human or AI-generated, is checked by machines. Fast automated review enables fast development.
- **Shift-left.** Errors surface as early as possible: in the editor, on commit, before the agent stops, in CI. At build time rather than at runtime.

[CODING_STANDARDS.md](CODING_STANDARDS.md) covers the principles and rules that follow from these goals.

| Directory   | Content                                                                               |
| ----------- | ------------------------------------------------------------------------------------- |
| `backend/`  | ASP.NET Core Minimal API, PostgreSQL, own analyzers in `tools/`                       |
| `frontend/` | React, Vite, Tailwind CSS, daisyUI, API client generated from the OpenAPI description |
| `scripts/`  | Git hooks, audits, development server, backup and restore                             |
| `tests/`    | End-to-end tests, tests of the repository's protections                               |

`backend/`, `frontend/` and `tests/` do not depend on each other. Only the OpenAPI description in `backend/openapi/` connects backend and frontend. The only feature is a health check that runs through all layers. It shows how the parts connect.

**npm:** `frontend/` and `tests/` are workspaces with a shared lock file, `.npmrc` and `node_modules/` in the root. The root also contains the tools and the basic ESLint and TypeScript configuration for all TypeScript code, including `scripts/`. Install a package for one workspace with `npm install <package> --workspace=frontend`.

**Backend:** each domain is a module, a project of its own under `backend/src/`. Its only public class `<Module>Module` offers `Add<Module>(...)` and `Map<Module>(...)`. Each adapter for a tool library is a project under `backend/src/Adapters/`. It exposes only the type `<Adapter>` that modules use and `<Adapter>Adapter` with `Add<Adapter>(...)`, hides its packages and references no module. `Host` combines adapters and modules.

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

## After creating a repository from this template

This template is a starting point. Adjust tools, rules and settings to your project's needs; the checklist covers only what every project must change.

- [ ] `package.json`, `frontend/package.json`, `tests/package.json`: set `author` and `version`, and `name` in the root file. Run `npm install` to update the lock file.
- [ ] `LICENSE`: must match `license` and `author`; a test checks this.
- [ ] `README.md`: update title and description, remove what does not apply.
- [ ] `frontend/index.html`: set the `title`, and `lang` if the interface is not English. Replace `frontend/public/favicon.svg`.
- [ ] `compose.production.yaml`: set `name`. If the subnet `172.31.250.0/28` is already in use on the server, change it together with `ip_range`, the frontend's address and `ReverseProxy__Address`.
- [ ] `.devcontainer/scripts/init-firewall.sh`: add hosts the app needs to `ALLOWLISTED_HOSTS`.
- [ ] `allowed-licenses.json`: extend `licenses` and `packageExceptions` only after legal review.
- [ ] GitHub: apply the settings below. A repository created from a template does not inherit them.

## GitHub settings

**General:** mark this repository as **Template repository**. Repositories created from it leave this off.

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

**Migrations:** the template contains no EF Core packages, because nothing uses them yet. Once the project has a database schema, add them to `backend/Directory.Packages.props` and `dotnet-ef` to `backend/.config/dotnet-tools.json`. Then add a service to `compose.production.yaml` that applies the migrations once and exits. It waits for `postgres`, and `backend` waits for it with `condition: service_completed_successfully`. The application itself never changes the schema.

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
