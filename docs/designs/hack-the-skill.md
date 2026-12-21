# Hack The Skill: Local Cybersecurity Sandbox Platform

* **Author:** User
* **Status:** Proposed
* **Date:** 2026-12-21

--------------------------------------------------------------------------------

## Overview

`hack-the-skill` is a local, single-user cybersecurity practice workbench modeled after hands-on capture-the-flag platforms like Hack The Box, built to run on a personal Arch Linux workstation with Docker and `mise`. It pairs a Nuxt 4 web application (UI plus built-in Nitro server API) with a portable AI agent skill (`create-new-labs`) so a backend engineer can learn offensive and defensive security from level 0 without recurring platform subscriptions.

Labs live on disk as self-contained Docker Compose folders under `labs/<id>/`. The Nuxt workbench discovers those folders, enforces container safety rules before starting any target on `127.0.0.1`, verifies submitted flags server-side, reveals progressive hints and post-solve defense debriefs, and records structured skill progression in `data/progress.csv`. When the user wants a new challenge, any compatible AI coding agent (such as Gemini/Antigravity, OpenCode, Claude Code, or Codex) reads `data/progress.csv` via the `create-new-labs` skill, builds a targeted lab, proves it is exploitable with an automated test, and tears it down so the lab starts from a clean state when launched in the web UI.

## The Problem

A backend engineer who already understands Linux CLI, basic networking, and Docker faces three obstacles when learning cybersecurity through hands-on practice:

1. **Cost and fixed curricula of hosted platforms:** Paid platforms like Hack The Box require recurring subscriptions for solo practice. Free public platforms (OverTheWire, PicoCTF, DVWA, Vulhub) have fixed curricula that do not adapt to individual gaps and scatter tooling, hints, and progress across separate sites.
2. **Unverified ad-hoc AI labs:** Generating vulnerable Docker containers in chat without a schema or test contract often produces broken or unsolvable environments, exposes vulnerable ports on `0.0.0.0`, or prints the exploit in chat before the learner attempts the lab.
3. **Disconnected offensive practice:** Exploiting a vulnerability without tying it to backend root causes and remediation leaves offensive practice disconnected from defensive engineering.

`hack-the-skill` addresses these gaps by decoupling **offline lab generation and verification** (`create-new-labs`) from **local execution, tracking, and defensive debriefs** (the Nuxt workbench).

## Goals

* **Zero-cost, offline-capable local practice:** Run all labs, progress tracking, hints, and debriefs locally on `127.0.0.1` with no cloud accounts, external databases, or subscriptions.
* **Pre-validated AI-generated labs:** Require every lab created by `create-new-labs` to pass schema validation, static Docker security checks, and an automated exploit check (`verify.sh`) via `scripts/verify-lab.mjs` before being marked ready.
* **Host safety by default:** Prevent intentionally vulnerable lab containers from exposing ports on `0.0.0.0`, running privileged, sharing host namespaces, or mounting host paths outside their own lab directory.
* **Adaptive multi-domain progression:** Track progress across five core security domains (Recon & Enumeration, Web Exploitation, Auth & Access Control, In-Container Linux PrivEsc, Network & Services) across Levels 0 to 3 in tabular `data/progress.csv`, enabling AI skills to target weak areas.
* **Host-terminal workflow:** Run standard security tools (`nmap`, `curl`, `ffuf`, `ncat`, `sqlmap`) directly from the host Arch Linux terminal, supported by per-lab Tool Readiness Cards, 3-tier progressive hints, and post-solve defensive debriefs.
* **Portable AI skill contract:** Package `create-new-labs` in standard `SKILL.md` format (Markdown instructions with YAML frontmatter) inside the repo alongside 3 pre-validated starter labs so any compatible agent harness can generate valid labs.
* **Accessible workbench UI:** Provide a dark, WCAG AA-compliant (>= 4.5:1 text contrast) interface with explicit loading, empty, and error states and full keyboard navigation.

## Non-Goals

* **Multi-user auth or remote hosting:** No login system, user accounts, public deployment, or multiplayer leaderboards.
* **Built-in browser terminal (PTY):** Users attack from their own Arch Linux terminal; no WebSocket shell inside Nuxt.
* **Host-level Container Escape labs:** MVP bans `privileged: true`, host mounts, and `/var/run/docker.sock` access. Privilege escalation is strictly scoped to unprivileged-to-root escalation inside a container.
* **Attacker container orchestration / multi-host pivoting UI:** Deferred for MVP. Named Docker bridge networks keep future expansion possible without adding MVP plumbing.
* **Automated package installation from the web UI:** The workbench shows copyable Arch/`mise` install commands and detects whether binaries exist via safe allowlisted `which`, but never runs `pacman` or installs software on the user's behalf.

## Open Questions

* None.

## Critical User Journeys (CUJs)

### CUJ 1: First-Time Launch and Solving a Starter Lab

* **Given:** The user clones the repo on Arch Linux with Docker and `mise` installed, installs dependencies, and starts the Nuxt workbench on `127.0.0.1:3000`. Three pre-validated starter labs exist under `labs/`.
* **When:** The user opens the workbench, selects a Level 0 starter lab, checks the Tool Readiness Card (installing any missing binary in their host terminal), clicks **Start Lab**, attacks the displayed `127.0.0.1:18xxx` target from their terminal, optionally unlocks Tier 1 hint, and submits the extracted `HTS{...}` flag.
* **Then:** Nitro validates the Compose file via the static security linter, starts the container with healthcheck readiness, verifies the submitted flag against `flag_sha256`, updates `data/progress.csv` atomically (`status=solved`, `hints_used`, `attempts`, `solved_at`), unlocks the Post-Solve Defensive Debrief, and lets the user save personal Markdown notes to `data/notes/<lab_id>.md`.

### CUJ 2: Generating a New Targeted Lab via `create-new-labs`

* **Given:** The user has solved or struggled with one or more labs recorded in `data/progress.csv` (for example, solved Web L0 with 0 hints, or used 3 hints on Linux PrivEsc L1).
* **When:** The user invokes the `create-new-labs` skill in Gemini/Antigravity, OpenCode, or another compatible AI agent (either asking for an adaptive next lab or specifying a target topic/domain).
* **Then:** The agent reads `data/progress.csv` and the starter templates, creates a new `labs/<id>/` folder matching `schemas/lab.schema.json`, runs `node scripts/verify-lab.mjs labs/<id>` (which validates the schema and Compose file, builds and starts the container, runs `verify.sh` in an isolated temp directory to prove the exploit extracts a flag matching `flag_sha256`, and tears down the container in a `finally` block), and prints a spoiler-free summary (`lab_id`, domain, level, port, validation pass). Refreshing the Nuxt workbench lists the new lab as ready to start.

### CUJ 3: Switching Labs, Resetting a Broken Target, and Cleaning Up

* **Given:** Lab A is currently running on `127.0.0.1:18001` and the user has modified files or state inside the container during experimentation.
* **When:** The user clicks **Reset Lab** on Lab A, or clicks **Start Lab** on Lab B, or clicks **Stop All Labs** at the end of a study session.
* **Then:** Reset tears down and recreates Lab A's containers and volumes without erasing `data/progress.csv` or `data/notes/<id>.md`. Starting Lab B automatically stops Lab A first so only one lab runs at a time. **Stop All Labs** tears down every Compose project owning containers labeled `hts.managed=true` and leaves zero orphaned lab containers or networks running.

## Technical Plan (Architecture)

### System Architecture & Data Flow

The platform uses the local filesystem as the source of truth for lab definitions and learner progress, and Docker labels as the source of truth for live container state. No external database or separate backend service is required.

```text
+-------------------------------+          +-----------------------------------+
|  AI Agent (Gemini / OpenCode) |          |  User Browser (127.0.0.1:3000)    |
|  reads skills/create-new-labs |          |  Nuxt Dark Lab Workbench UI       |
+---------------+---------------+          +-----------------+-----------------+
                |                                            | HTTP (same-origin)
                | reads progress.csv                         v
                | writes labs/<id>/        +-----------------+-----------------+
                | runs verify-lab.mjs      |  Nuxt Nitro Server (127.0.0.1)    |
                v                          |  - Shared lab schema & linter     |
+---------------+---------------+          |  - Global Docker lifecycle mutex  |
|  Local Filesystem             |<-------->|  - Flag SHA-256 verifier          |
|  - labs/<id>/                 |          |  - Allowlisted `which` checker    |
|  - shared/ (schema + linter)  |          |  - Atomic mutex CSV/notes writer  |
|  - data/progress.csv          |          +-----------------+-----------------+
|  - data/notes/<id>.md         |                            | docker compose
+-------------------------------+                            v
                                           +-----------------+-----------------+
+-------------------------------+          |  Docker Engine (Lab Bridge Net)   |
|  User Arch Host Terminal      |--------->|  Active Lab: hts-<lab_id>         |
|  nmap, curl, ffuf, ssh, etc.  |127.0.0.1 |  Bound strictly to 127.0.0.1:18xxx|
+-------------------------------+ :18xxx   +-----------------------------------+
```

### Repository Layout Contract

```text
hack-the-skill/
  mise.toml                             # Pins Node.js and pnpm versions
  nuxt.config.ts                        # Nuxt 4 config (127.0.0.1 host default)
  shared/
    labContract.ts                      # Canonical Zod schema & TS types (single source of truth)
    composeLinter.ts                    # Canonical allowlist-based static Compose security linter
  schemas/
    lab.schema.json                     # Generated from shared/labContract.ts via z.toJSONSchema()
  scripts/
    validate-lab.mjs                    # CLI: imports shared/ schema + Compose linter + port uniqueness
    verify-lab.mjs                      # Deterministic validation runner (timeout + isolated cwd + finally teardown)
  skills/
    create-new-labs/
      SKILL.md                          # Portable agent skill (spoiler-free + verify-lab.mjs gate)
      references/
        rubric.md                       # Level 0-3 difficulty rubric & domain taxonomy
  labs/
    001-recon-headers-backup/           # Starter 1: Level 0 Recon & Web Enumeration
    002-auth-jwt-idor-api/              # Starter 2: Level 1 Auth & Access Control (multi-service)
    003-linux-privesc-sudo/             # Starter 3: Level 1 In-Container Linux PrivEsc
  app/                                  # Nuxt frontend (pages, components, composables, assets)
  server/                               # Nitro API routes, middleware, and server utils
  data/                                 # Gitignored personal state
    progress.csv                        # Tabular learner metrics (single-writer: Nitro)
    notes/<lab_id>.md                   # Personal Markdown post-solve notes
```

### Data Contracts

#### 1. `labs/<id>/lab.json` (Validated by `shared/labContract.ts`)

Every lab folder must match its `id` (`^[a-z0-9][a-z0-9-]{0,63}$`) and contain `lab.json`, `docker-compose.yml`, and `verify.sh`.

```json
{
  "id": "001-recon-headers-backup",
  "title": "Hidden Backup & Header Leak",
  "domain": "recon-enumeration",
  "level": 0,
  "summary": "Plain-language scenario briefing without spoiling the vulnerability.",
  "objectives": ["Enumerate exposed HTTP headers and hidden routes", "Recover the flag"],
  "targets": [
    {
      "service": "web",
      "label": "Target Web App",
      "protocol": "http",
      "port": 18001,
      "entrypoint": "http://127.0.0.1:18001"
    }
  ],
  "flag_format": "HTS{...}",
  "flag_sha256": "<64-char lowercase hex sha256 of trimmed flag>",
  "hints": [
    { "tier": 1, "label": "Nudge", "text": "..." },
    { "tier": 2, "label": "Direction", "text": "..." },
    { "tier": 3, "label": "Method", "text": "..." }
  ],
  "tools": [
    {
      "name": "curl",
      "binary": "curl",
      "why": "Inspect raw HTTP response headers and endpoints without browser caching.",
      "install_arch": "sudo pacman -S curl"
    }
  ],
  "debrief": {
    "root_cause": "Technical explanation of why the vulnerability existed.",
    "defensive_fix": "Concrete backend/infrastructure fix for production.",
    "references": ["OWASP ..."]
  }
}
```

Allowed `domain` enum values:
`recon-enumeration`, `web-exploitation`, `auth-access-control`, `linux-privesc`, `network-services`.

Allowed `level` values: `0`, `1`, `2`, `3`.

#### 2. `data/progress.csv` and `data/notes/<lab_id>.md`

* `data/progress.csv` is strictly tabular with fixed header (no denormalized free-text `title`, since `lab.json` is authoritative):
  `lab_id,domain,level,status,hints_used,attempts,started_at,solved_at`
* `status` enum: `not_started`, `in_progress`, `solved`, `skipped`.
* **Row lifecycle & state transitions:** Unstarted labs are synthesized in memory as `not_started` by `GET /api/labs` and written to `data/progress.csv` on the first learner interaction (`start`, `hints`, `submit`, or `skip`). Submitting a flag or unlocking a hint while `not_started` creates the row (`started_at` set to current ISO timestamp, `status=in_progress` unless immediately solved). Solving a `skipped` lab transitions it to `solved`. Starting or skipping a `solved` lab preserves `status=solved`.
* `hints_used` is monotonic (`0` to `3`) and survives container `reset`.
* Nitro uses a standard RFC-4180 CSV library (`csv-parse`/`csv-stringify`), serializes all writes through an in-process async mutex, and writes atomically (`data/progress.csv.tmp` followed by `rename`).
* Personal Markdown notes are stored separately in `data/notes/<lab_id>.md` (body capped at 256 KiB, `path.resolve` containment enforced) so payloads, quotes, and multiline commands never corrupt CSV parsing.

### Static Docker Compose Security Linter (`shared/composeLinter.ts`)

Both `scripts/validate-lab.mjs` and Nitro (before every `start` or `reset`) run the same allowlist-based linter on `docker-compose.yml` and fail closed on any violation:

1. **Strict top-level & service key allowlist:** Only permit top-level keys `services`, `networks`, `volumes` (reject `include`, `x-*`, `configs`, `secrets`). Only permit service keys `build`, `image`, `ports`, `environment`, `volumes`, `depends_on`, `networks`, `healthcheck`, `mem_limit`, `pids_limit`, `cpus`, `labels`, `restart`, `command`, `entrypoint`, `working_dir`, `user`. Reject `privileged`, `cap_add`, `devices`, `security_opt`, `sysctls`, `cgroup`, `network_mode`, `pid`, `ipc`, `uts`, `userns_mode`, `extends`, and `deploy`.
2. **No variable interpolation or YAML merges:** Reject any `${...}` interpolation strings, `.env` / `env_file` references, and YAML merge keys (`<<`) so static analysis cannot be bypassed at runtime.
3. **Canonical short-form loopback ports only:** Every `ports` entry must be a short-form string matching `^127\.0\.0\.1:(18[0-9]{3}):[0-9]+(/(tcp|udp))?$`. Long-form object syntax, bare `"8080:80"`, and `0.0.0.0` bindings are rejected. `scripts/validate-lab.mjs` also verifies declared `lab.json` target ports match `docker-compose.yml` and enforces cross-lab port uniqueness across `labs/`.
4. **Strict filesystem containment (`fs.realpathSync`):** Only named volumes or short-form relative bind mounts inside `labs/<id>/` are allowed (reject long-form volume objects, absolute paths, `~`, and `..`). Resolve `fs.realpathSync` on every bind mount source and on `build.context` / `build.dockerfile` (reject `build.additional_contexts`) to guarantee strict containment inside `labs/<id>/` and block symlink escapes.
5. **Resource caps, healthcheck & labels:** Every lab is capped at `<= 3` services and `<= 1024m` aggregate memory. Every service must declare `mem_limit` (`<= 512m`), `pids_limit` (`<= 256`), `cpus` (`<= 1.0`), a `healthcheck`, and management labels `hts.managed: "true"` and `hts.lab_id: "<id>"`.

### Nitro Server API & Lifecycle Management

Nitro binds strictly to `127.0.0.1` (default port `3000`, configurable via `PORT`/`NITRO_PORT`). Middleware on `/api/**` dynamically derives the allowed `Host` and exact `Origin` values from the configured port (`localhost:<port>` and `127.0.0.1:<port>`), rejects mismatched `Host` headers, rejects `Sec-Fetch-Site: cross-site`, and requires `Sec-Fetch-Site: same-origin` (or exact matching `Origin`) on all `POST`, `PUT`, and `DELETE` routes.

All `:id` route parameters are validated against `^[a-z0-9][a-z0-9-]{0,63}$` and verified against discovered `labs/` before any filesystem or Docker action. All Docker CLI calls use `execFile` (no shell interpolation) behind a **single global Docker lifecycle mutex** (preventing cross-lab auto-stop races) with explicit subprocess timeouts (`120s` build, `60s` start/stop/reset, SIGTERM followed by SIGKILL on timeout). Live state is reconciled from `docker ps --filter label=hts.managed=true --format json`, reading `com.docker.compose.project` so `stop` and `stop-all` always invoke `docker compose -p <project> down` (cleanly tearing down both `hts-*` and stray `hts-val-*` projects and their bridge networks).

Structured error responses surface actionable Arch Linux recovery hints for `docker_unavailable`, `docker_permission_denied`, `port_in_use`, `linter_failed` (`400`), and `lifecycle_busy` (`409`).

| Route | Method | Responsibility |
| :--- | :--- | :--- |
| `/api/labs` | `GET` | Discovers `labs/*/lab.json`, merges `progress.csv` and live Docker status (`hts.managed=true`). Omits unrevealed hints and locked debriefs. |
| `/api/labs/:id` | `GET` | Returns full briefing, live target state, unlocked hints (`tier <= hints_used`), debrief (only if `solved` or `skipped`), personal notes, and tool availability via allowlisted `which <binary>` (`^[a-zA-Z0-9._-]+$`). |
| `/api/labs/:id/status` | `GET` | Returns live reconciled Docker state and active lifecycle job state (`idle`, `building`, `starting`, `running`, `stopping`, `error`) plus recent log tail. |
| `/api/labs/:id/start` | `POST` | Runs static Compose linter, acquires global lifecycle mutex, auto-stops any other `hts.managed=true` Compose project, starts `docker compose -p hts-<id> up -d --wait --wait-timeout 60` (`202 Accepted`), sets `in_progress` and `started_at` if not already solved. |
| `/api/labs/:id/stop` | `POST` | Acquires global mutex and runs `docker compose -p <project> down` asynchronously. |
| `/api/labs/:id/reset` | `POST` | Acquires global mutex, runs static Compose linter, then `down -v` and `up -d --wait --wait-timeout 60`. Preserves `progress.csv` and `notes`. |
| `/api/labs/:id/purge` | `POST` | Acquires global mutex and runs `docker compose -p <project> down --rmi local -v` to reclaim disk space for solved labs. |
| `/api/labs/stop-all` | `POST` | Acquires global mutex and runs `docker compose -p <project> down` for every distinct `com.docker.compose.project` owning `hts.managed=true` containers. |
| `/api/labs/:id/hints/:tier` | `POST` | Unlocks hint tier (`1..3`) sequentially, persists monotonic `hints_used` to `progress.csv`, returns unlocked hint text. |
| `/api/labs/:id/submit` | `POST` | Trims input flag, computes SHA-256, increments `attempts`. On match, marks `solved` + `solved_at` and returns unlocked `debrief`. |
| `/api/labs/:id/skip` | `POST` | Marks lab `skipped` (if not already `solved`) and unlocks `debrief` as an escape hatch. |
| `/api/labs/:id/notes` | `PUT` | Validates body size (`<= 256 KiB`) and saves Markdown content to `data/notes/<lab_id>.md`. |

### Portable AI Skill (`skills/create-new-labs/SKILL.md`)

The skill uses standard `SKILL.md` format (Markdown instructions with YAML frontmatter) so Gemini/Antigravity, OpenCode, Claude Code, and Codex can execute it identically:
1. Read `data/progress.csv`, `schemas/lab.schema.json`, `skills/create-new-labs/references/rubric.md`, and existing `labs/` directories to choose the next `lab_id`, unused port in `18000-18999`, domain, and level. Prefer slim/alpine base images (`nginx:alpine`, `python:3.12-slim`, `node:22-alpine`, `debian:bookworm-slim`, `redis:7-alpine`) as an authoring guideline to control disk usage.
2. Author the new `labs/<id>/` folder (`lab.json`, `docker-compose.yml`, vulnerable app/service files, and `verify.sh`).
3. **Mandatory Deterministic Validation Gate (`node scripts/verify-lab.mjs labs/<id>`):**
   * Runs `scripts/validate-lab.mjs labs/<id>` (schema, Compose allowlist linter, port uniqueness, static check rejecting literal `HTS{`, `docker` CLI calls, or `labs/` paths inside `verify.sh`).
   * Starts `docker compose -p hts-val-<id> -f labs/<id>/docker-compose.yml up -d --build --wait --wait-timeout 60` (120s build timeout).
   * Copies `verify.sh` into an isolated temporary working directory (`mkdtemp`) and executes it with a hard 60s timeout using only standard host primitives (`bash`, `curl`, `ssh`, `python3` stdlib, `sha256sum`/`openssl`), passing only `TARGET_HOST=127.0.0.1`, `TARGET_PORT`, and `EXPECTED_FLAG_SHA256`. `verify.sh` must perform the real exploit over loopback, compute SHA-256 of the extracted flag, and match `EXPECTED_FLAG_SHA256` (zero plaintext flags inside `verify.sh`).
   * In a guaranteed `finally` block, runs `docker compose -p hts-val-<id> -f labs/<id>/docker-compose.yml down -v` and deletes the temp directory (leaving the Docker image cached to avoid build latency on UI start).
4. **Spoiler-Free Output Rule:** The agent's final response to the user prints only `lab_id`, `title`, `domain`, `level`, target port/entrypoint, and `Validation: PASS`, never the root cause, exploit payload, or flag.

### Canonical Starter Labs (3 Reference Templates)

1. **`001-recon-headers-backup` (Domain: `recon-enumeration`, Level 0, Port `18001`):** Single-container `node:22-alpine` HTTP server that leaks an internal admin path via custom HTTP headers and exposes an unlinked backup file containing the flag. Teaches `curl -I`, `ffuf`/`gobuster`, and reconnaissance discipline.
2. **`002-auth-jwt-idor-api` (Domain: `auth-access-control`, Level 1, Port `18002`):** Multi-service Docker Compose lab (`api` on `node:22-alpine` + `redis` on `redis:7-alpine` connected over a private Compose bridge, only `api` bound to `127.0.0.1:18002`) with broken object-level authorization (IDOR) chained with weak JWT secret / role claim handling to access an admin-only flag stored in Redis. Serves as the canonical multi-service template for `create-new-labs` and teaches `curl`, `jq`, JWT inspection, and backend auth hardening.
3. **`003-linux-privesc-sudo` (Domain: `linux-privesc`, Level 1, Port `18003`):** Unprivileged `debian:bookworm-slim` container running `openssh-server` on `127.0.0.1:18003` with low-privilege learner credentials (`learner:learner123`) plus a lab-provided SSH keypair (`learner_ed25519`) for non-interactive `verify.sh` login. Both the briefing and `verify.sh` pass `-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null` so container resets never trigger `known_hosts` conflicts. A misconfigured `sudo` entry allows escalating to root inside the container to read `/root/flag.txt`.

### UI Design Direction

* **Identity:** Dark Lab Workbench designed for multi-hour side-by-side use next to an Arch Linux terminal.
* **Palette:** Base canvas `#0F1115`, elevated surface `#161A22`, hairline border `#242B38`, primary text `#E6EAF2`, muted text `#9AA4B2`, primary action/active accent `#E5A93B` (amber), solved status `#3FB97C` (emerald), error state `#E05D5D`. No neon green, glowing borders, or layered glassmorphism. All text pairings meet WCAG AA (>= 4.5:1 contrast).
* **Typography:** Sans-serif (`IBM Plex Sans` / system fallback) for briefings and debriefs; monospace (`IBM Plex Mono` / system fallback) for commands, ports, flags, and file paths.
* **Views & States:**
  * **Workbench Index (`/`):** Persistent active-lab status strip at top (live target address + Stop All), compact 5-domain x L0-L3 progression matrix derived from `progress.csv`, and filterable lab list.
  * **Lab Detail (`/labs/[id]`):** Two-column layout (single column on narrow viewports) pairing briefing, objectives, Tool Readiness Card (with live `which` status + copyable Arch/`mise` commands), and unlocked Post-Solve Defensive Debrief + Markdown notes on the left with Target Lifecycle Controls, Flag Submission form, and 3-tier Progressive Hint Ladder on the right.
  * Every data-driven panel implements explicit **Loading**, **Empty**, and **Error** states, full keyboard navigation (`Tab`, `Enter`, `Escape`), and visible focus rings.

## Non-Functional Requirements

* **Security & Host Isolation:** Zero `0.0.0.0` port bindings, zero privileged containers, zero host mounts outside the lab folder, and localhost-only Nitro API with dynamic `Host` and `Sec-Fetch-Site` checks.
* **Startup Latency:** Because `create-new-labs` builds and caches images during validation, starting a lab in the UI skips image builds and is bounded by container healthcheck readiness (60s max timeout).
* **Disk Hygiene:** Slim/alpine base images plus a per-lab **Purge Image** action (`docker compose down --rmi local -v`) limit local Docker disk usage.
* **Reliability:** A single global Docker lifecycle mutex prevents concurrent start/stop races; Docker labels (`hts.managed=true`, `com.docker.compose.project`) allow UI state to reconcile against live containers after host reboots or manual `docker stop` calls.

## Risks & Mitigations

| Risk / Failure Mode | Impact | Mitigation |
| :--- | :--- | :--- |
| **Container Outbound Egress (LAN/Internet)** | Published `127.0.0.1` containers on a standard Docker bridge still have outbound LAN/internet egress; SSRF/RCE labs could probe LAN hosts. | Accepted local-workstation risk for MVP (single-user offline practice); documented explicitly, with optional host `iptables`/`nftables` `DOCKER-USER` rule to block RFC1918 egress if desired. |
| **AI-Generated Compose Security Bypass** | LLM emits `0.0.0.0` ports, `${VAR}`, symlinks, or host `build.context` to escape or expose host files. | Fail-closed allowlist linter (`shared/composeLinter.ts`) with `fs.realpathSync` containment run by both `verify-lab.mjs` and Nitro before every `start`/`reset`. |
| **Cheating or Hung `verify.sh` Scripts** | AI script reads plaintext flag from `labs/` or hangs, leaking `hts-val-*` containers. | `scripts/verify-lab.mjs` runs `verify.sh` in an isolated `mkdtemp` cwd with 60s timeout, rejects `docker` / `labs/` references statically, and always executes `down -v` in `finally`. |
| **Docker Daemon Stopped / Permission Denied / Port In Use** | Start fails cryptically or UI hangs. | Preflight and error classification return structured codes (`docker_unavailable`, `docker_permission_denied`, `port_in_use`) with Arch Linux recovery commands (`systemctl start docker`, `usermod -aG docker`). |
| **Resource Exhaustion on 14 GiB RAM Host** | Runaway container loop or hung `docker build` freezes workstation or exhausts Docker disk/subnets. | Linter caps `cpus <= 1.0`, `mem_limit <= 512m`, `pids_limit <= 256`, `<= 3` services / `1024m` aggregate per lab; explicit subprocess timeouts (`120s` build / `60s` start/stop); `docker compose down` cleans bridge networks. |
| **CSV Corruption on Concurrent Writes** | Rapid hint unlocks or flag submissions corrupt `data/progress.csv`. | Single-writer Nitro mutex + RFC-4180 CSV library (`csv-parse`/`csv-stringify`) + atomic `tmp` file `rename`; free-text notes isolated in `data/notes/<id>.md`. |

## Alternatives Considered

### Alternative A: Separate Backend Service (Express / Go / FastAPI) Alongside Nuxt

* **Pros:** Clear runtime separation between UI rendering and Docker orchestration; allows writing backend Docker control in Go or Python.
* **Cons:** Introduces a second process to start, a second dependency tree, local CORS configuration, and extra orchestration scripts for a single-user local tool.
* **Reason for Rejection:** Nuxt's built-in Nitro server (`server/api/`) runs directly on Node.js with TypeScript, shares Zod schemas directly with the frontend, and supports single-command startup (`pnpm dev` or `pnpm start`).

### Alternative B: Built-In Web Terminal (WebSocket PTY) Inside Nuxt

* **Pros:** Learner stays inside a single browser tab without switching windows.
* **Cons:** Adds PTY/WebSocket maintenance overhead (terminal resize, ANSI rendering, copy-paste, signal handling) and isolates the learner from host CLI workflows (`tmux`, output redirection, shell scripts).
* **Reason for Rejection:** The target user already works in an Arch Linux terminal. Attacking `127.0.0.1:18xxx` from the host CLI exercises standard terminal workflows and local tooling directly.

### Alternative C: Validate AI-Generated Labs at Runtime When Clicking Start in UI

* **Pros:** Faster initial file generation when invoking `create-new-labs`.
* **Cons:** Shifts slow Docker builds and broken exploit failures to study time, risking hours of frustration on unsolvable labs.
* **Reason for Rejection:** Running `scripts/verify-lab.mjs` inside `create-new-labs` catches broken Dockerfiles and unexploitable bugs upfront while leaving the image cached to avoid build latency on UI start.

### Alternative D: Store Post-Solve Markdown Notes Inside `data/progress.csv`

* **Pros:** Keeps all user state in a single file.
* **Cons:** Multiline Markdown notes containing commas, quotes, shell commands, and exploit payloads complicate CSV escaping and AI skill reads.
* **Reason for Rejection:** Splitting tabular metrics into `data/progress.csv` and free-text notes into `data/notes/<lab_id>.md` preserves the requested CSV progress file while keeping CSV parsing deterministic.

### Alternative E: Allow Multiple Labs Running Concurrently

* **Pros:** Enables side-by-side comparison of two running targets.
* **Cons:** Increases RAM usage on a constrained local workstation (14 GiB RAM), raises port collision risk, and complicates top-bar status and cleanup flows.
* **Reason for Rejection:** A solo learner solves one lab at a time. Auto-stopping any active lab before starting another avoids multi-lab port/resource contention and keeps memory usage predictable.

### Alternative F: Ephemeral Host Ports (`127.0.0.1::port`) Discovered via `docker compose port`

* **Pros:** Avoids port conflicts even if another local process occupies `18000-18999`.
* **Cons:** The target port changes on every restart, requiring dynamic port discovery in `verify.sh` and invalidating saved commands across `reset` cycles.
* **Reason for Rejection:** Fixed per-lab ports in the dedicated `127.0.0.1:18000-18999` range stay clear of common backend dev ports (`3000`, `5432`, `8000`, `8080`), avoid dynamic port discovery in `verify.sh`, and remain stable across resets.

### Alternative G: Static Copyable Tool Readiness Card Without Live `which` Detection

* **Pros:** Zero subprocess execution for tool checks.
* **Cons:** Forces the user to manually check each recommended binary in their terminal before starting a lab.
* **Reason for Rejection:** Running `which` via `execFile` with a strict binary allowlist (`^[a-zA-Z0-9._-]+$`) and no shell interpolation provides immediate installed/missing feedback without shell-injection risk.

## Future Improvements

* **Optional Attacker Container for Multi-Host Pivoting:** Attach an on-demand Kali/Alpine toolbox container to a lab's Docker bridge network for Level 2+ internal pivoting and lateral movement labs.
* **Batch Spoiler-Free Lab Generation:** Support generating 3 labs in one unattended run so the user builds a fresh queue without seeing any individual lab build logs.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

All files below are **Create** targets in the repository root (`./`).

### Target Files to Create

#### A. Project Tooling, Shared Contract & Validation Scripts

1. **`mise.toml`** (Create)
   * **Type / Scope:** Runtime version configuration.
   * **Proposed Changes:** Pin `node` (22 LTS) and `pnpm` so `mise install` provisions the exact toolchain on Arch Linux.
2. **`.gitignore`** (Create)
   * **Type / Scope:** Git hygiene.
   * **Proposed Changes:** Ignore `node_modules/`, `.nuxt/`, `.output/`, `data/progress.csv`, `data/notes/`, and temporary `.tmp` files while tracking `data/.gitkeep`, starter labs, schemas, and skills.
3. **`package.json`** (Create)
   * **Type / Scope:** Package manifest & scripts.
   * **Proposed Changes:** Declare `nuxt`, `vue`, `zod`, `yaml`, `csv-parse`, `csv-stringify`, `vitest`, and scripts (`dev`, `build`, `start`, `test`, `validate:labs`, `schema:generate`). Bind `dev` and `start` defaults to `HOST=127.0.0.1 PORT=3000`.
4. **`nuxt.config.ts`** & **`tsconfig.json`** (Create)
   * **Type / Scope:** Nuxt 4 & TypeScript configuration.
   * **Proposed Changes:** Configure Nuxt 4 directory structure (`app/`, `shared/`, `server/`), global CSS entrypoint `app/assets/css/main.css`, `<html lang="en">` / page `<title>` metadata, dev server host `127.0.0.1`, and strict TypeScript settings.
5. **`shared/labContract.ts`** & **`schemas/lab.schema.json`** (Create)
   * **Type / Scope:** Single-source-of-truth Zod schema, TypeScript types, and generated JSON Schema.
   * **Proposed Changes:** Define `LabDefinitionSchema` in Zod (`id` matching `^[a-z0-9][a-z0-9-]{0,63}$`, 5-value `domain` enum, `level` `0..3`, `targets[]`, `flag_sha256` 64-hex, strict 3-item `hints` tuple, `tools[]` with `binary` matching `^[a-zA-Z0-9._-]+$` and no `check_cmd`, `debrief`) and export `schemas/lab.schema.json` via `z.toJSONSchema()`.
6. **`shared/composeLinter.ts`** (Create)
   * **Type / Scope:** Single-source-of-truth allowlist-based static Docker Compose security linter.
   * **Proposed Changes:** Shared by both Nitro and `scripts/validate-lab.mjs`. Enforces top-level & service key allowlists, rejects `${...}` interpolation/`.env`/`include`/`extends`/YAML merges/long-form `ports`/`volumes`/`deploy`, validates `127.0.0.1:18000-18999` short-form ports, enforces `fs.realpathSync` containment inside `labs/<id>/` for bind mounts and `build.context`/`dockerfile`, enforces `<= 3` services, `<= 1024m` aggregate memory, `mem_limit <= 512m`, `pids_limit <= 256`, `cpus <= 1.0`, `healthcheck`, and `hts.managed`/`hts.lab_id` labels.
7. **`scripts/validate-lab.mjs`** & **`scripts/verify-lab.mjs`** (Create)
   * **Type / Scope:** Shared validation and end-to-end verification CLIs.
   * **Proposed Changes:** `validate-lab.mjs` imports `shared/labContract.ts` and `shared/composeLinter.ts` to validate one or all `labs/<id>/` folders, checks `lab.json` ports match `docker-compose.yml`, enforces cross-lab port uniqueness, and statically rejects literal `HTS{`, `docker` CLI calls, or `labs/` paths inside `verify.sh`. `verify-lab.mjs` runs `validate-lab.mjs`, executes `docker compose -p hts-val-<id> up -d --build --wait --wait-timeout 60` (120s timeout), copies `verify.sh` into an isolated `mkdtemp` directory with a 60s timeout passing `TARGET_HOST`, `TARGET_PORT`, and `EXPECTED_FLAG_SHA256`, and tears down with `down -v` plus temp dir cleanup in a guaranteed `finally` block.

#### B. Nitro Server Utilities & API Routes (`server/`)

8. **`server/middleware/localhostGuard.ts`** (Create)
   * **Type / Scope:** Nitro `/api/**` security middleware.
   * **Proposed Changes:** Dynamically derives allowed `Host` and exact `Origin` from `PORT`/`NITRO_PORT` (default `3000`), rejects mismatched `Host`, rejects `Sec-Fetch-Site: cross-site`, and requires `Sec-Fetch-Site: same-origin` (or exact matching `Origin`) on `POST`, `PUT`, and `DELETE` requests (`403 Forbidden`).
9. **`server/utils/progressStore.ts`** (Create)
   * **Type / Scope:** Single-writer CSV & Markdown notes persistence.
   * **Proposed Changes:** Uses `csv-parse`/`csv-stringify` behind an in-process async mutex for `data/progress.csv` (`lab_id,domain,level,status,hints_used,attempts,started_at,solved_at`), writes atomically (`tmp` + `rename`), synthesizes `not_started` in memory until first interaction, and enforces `path.resolve` containment + 256 KiB cap for `data/notes/<lab_id>.md`.
10. **`server/utils/dockerManager.ts`** (Create)
    * **Type / Scope:** Global-mutex Docker Compose lifecycle & live state controller.
    * **Proposed Changes:** Uses `child_process.execFile` exclusively with explicit timeouts (`120s` build, `60s` start/stop/reset, SIGTERM/SIGKILL). Enforces a **single global Docker lifecycle mutex**, reconciles live containers via `docker ps --filter label=hts.managed=true --format json`, reads `com.docker.compose.project` for clean `docker compose -p <project> down` teardown (including stray `hts-val-*` projects), auto-stops active labs before starting another, and maps daemon/permission/port errors to `docker_unavailable`, `docker_permission_denied`, `port_in_use`, and `lifecycle_busy` (`409`).
11. **`server/utils/labLoader.ts`** & **`server/utils/toolChecker.ts`** (Create)
    * **Type / Scope:** Lab discovery, `:id` route validation, and allowlisted host binary check.
    * **Proposed Changes:** `labLoader.ts` validates `:id` against `^[a-z0-9][a-z0-9-]{0,63}$`, loads and validates `labs/*/lab.json` via `shared/labContract.ts`, and masks unrevealed hints and locked debriefs. `toolChecker.ts` validates `binary` against `^[a-zA-Z0-9._-]+$` and runs `execFile('which', [binary])`.
12. **`server/api/labs/index.get.ts`** & **`server/api/labs/[id]/index.get.ts`** (Create)
    * **Type / Scope:** Read API endpoints.
    * **Proposed Changes:** `GET /api/labs` returns discovered labs merged with `progress.csv` and live Docker status plus domain x level summary counts. `GET /api/labs/:id` returns single lab briefing, live status, unlocked hints, conditional debrief, notes, and live tool availability.
13. **`server/api/labs/[id]/status.get.ts`**, **`start.post.ts`**, **`stop.post.ts`**, **`reset.post.ts`**, **`purge.post.ts`**, & **`server/api/labs/stop-all.post.ts`** (Create)
    * **Type / Scope:** Container lifecycle API endpoints.
    * **Proposed Changes:** Validate `:id`, run `shared/composeLinter.ts` on `start`/`reset` (`400 linter_failed`), invoke `dockerManager` behind the global mutex (`202 Accepted` or `409 lifecycle_busy`), update `started_at`/`in_progress` in `progressStore` on start, and expose live status + log tail on `status.get.ts`.
14. **`server/api/labs/[id]/hints/[tier].post.ts`**, **`submit.post.ts`**, **`skip.post.ts`**, & **`notes.put.ts`** (Create)
    * **Type / Scope:** Learning interaction API endpoints.
    * **Proposed Changes:** Sequential hint unlock (`1..3`, monotonic `hints_used`), server-side SHA-256 flag check (`attempts++`, transitions `not_started`/`in_progress`/`skipped` to `solved` + `solved_at`, returns `debrief`), `skip` escape hatch, and `notes.put.ts` with 256 KiB cap.

#### C. Nuxt Frontend Workbench (`app/`)

15. **`app/assets/css/main.css`** (Create)
    * **Type / Scope:** Design tokens & accessible base stylesheet.
    * **Proposed Changes:** Defines Dark Lab Workbench CSS custom properties (`#0F1115`, `#161A22`, `#242B38`, `#E6EAF2`, `#9AA4B2`, `#E5A93B`, `#3FB97C`, `#E05D5D`), typography rules (sans prose, mono for technical tokens), `cursor: pointer` on enabled controls, `cursor: not-allowed` on disabled controls, visible `:focus-visible` outlines, 44px minimum touch targets on mobile, and `prefers-reduced-motion: reduce` support.
16. **`app/app.vue`** & **`app/components/ActiveLabBar.vue`** (Create)
    * **Type / Scope:** App shell & persistent active-target status bar.
    * **Proposed Changes:** Semantic landmarks (`header`, `nav`, `main`, `footer`), clean wordmark navigation (`Hack The Skill`), and live top bar displaying the currently running lab name, copyable `127.0.0.1:18xxx` target, and working **Stop All Labs** button.
17. **`app/pages/index.vue`** & **`app/components/DomainMatrix.vue`** (Create)
    * **Type / Scope:** Workbench index & progression matrix.
    * **Proposed Changes:** Displays 5-domain x Level 0-3 mastery matrix derived directly from `progress.csv` (no fabricated stats), working domain/status filter controls, and lab rows with level, domain, status, hints used, and direct links. Implements explicit Loading, Empty, and Error states.
18. **`app/pages/labs/[id].vue`** (Create)
    * **Type / Scope:** Lab detail workbench page.
    * **Proposed Changes:** Responsive two-column layout combining scenario briefing, objectives, `ToolReadinessCard`, `TargetControls`, `FlagSubmitForm`, `HintLadder`, and unlocked `DebriefNotesPanel`, with real polling during async container transitions.
19. **`app/components/TargetControls.vue`**, **`ToolReadinessCard.vue`**, **`HintLadder.vue`**, **`FlagSubmitForm.vue`**, & **`DebriefNotesPanel.vue`** (Create)
    * **Type / Scope:** Focused interactive lab components.
    * **Proposed Changes:** Real Start/Stop/Reset/Purge controls with actionable Docker error banners (`docker_unavailable`, `docker_permission_denied`, `port_in_use`) and log disclosure, copy-to-clipboard buttons, live installed/missing tool indicators, sequential 3-tier hint reveal buttons, flag submission with validation feedback, skip confirmation, and Markdown notes editor with save confirmation.

#### D. Portable AI Skill & Starter Labs

20. **`skills/create-new-labs/SKILL.md`** & **`skills/create-new-labs/references/rubric.md`** (Create)
    * **Type / Scope:** Portable cross-agent lab generator skill & difficulty rubric.
    * **Proposed Changes:** Documents exact step-by-step protocol: inspect `data/progress.csv` + existing `labs/`, select next domain/level/unused port (`18000-18999`), prefer slim/alpine base images, author lab matching `schemas/lab.schema.json` and Compose allowlist rules, run `node scripts/verify-lab.mjs labs/<id>`, and emit a strictly spoiler-free summary. `rubric.md` defines concrete Level 0, 1, 2, and 3 archetypes per domain.
21. **`labs/001-recon-headers-backup/`** (`lab.json`, `docker-compose.yml`, `Dockerfile`, `server.mjs`, `verify.sh`) (Create)
    * **Type / Scope:** Starter Lab 1 (`recon-enumeration`, Level 0, `127.0.0.1:18001`).
    * **Proposed Changes:** Minimal Node HTTP server on `node:22-alpine` leaking an internal path via response header (`X-Debug-Route`) and serving an exposed `.bak` configuration file containing the flag.
22. **`labs/002-auth-jwt-idor-api/`** (`lab.json`, `docker-compose.yml`, `Dockerfile`, `server.mjs`, `verify.sh`) (Create)
    * **Type / Scope:** Starter Lab 2 (`auth-access-control`, Level 1, `127.0.0.1:18002`, multi-service reference template).
    * **Proposed Changes:** Two-service Compose stack (`api` on `node:22-alpine` + `redis` on `redis:7-alpine`, both with `healthcheck`, `mem_limit`, `pids_limit`, `cpus`, and `hts.managed` labels; only `api` exposed on `127.0.0.1:18002`) implementing an IDOR endpoint leaking user metadata and a weak HMAC JWT secret enabling forged admin access to `/api/admin/flag` backed by Redis.
23. **`labs/003-linux-privesc-sudo/`** (`lab.json`, `docker-compose.yml`, `Dockerfile`, `entrypoint.sh`, `learner_ed25519`, `verify.sh`) (Create)
    * **Type / Scope:** Starter Lab 3 (`linux-privesc`, Level 1, `127.0.0.1:18003`).
    * **Proposed Changes:** Unprivileged `debian:bookworm-slim` container running `openssh-server` with learner credentials (`learner:learner123`) and a lab SSH keypair (`learner_ed25519`) for non-interactive `verify.sh` login (`ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null`), plus a scoped `sudoers` misconfiguration allowing in-container root escalation to read `/root/flag.txt` (zero `privileged`, zero host mounts).

#### E. Tests & Documentation

24. **`tests/composeLinter.test.ts`**, **`tests/progressStore.test.ts`**, **`tests/localhostGuard.test.ts`**, & **`tests/labContract.test.ts`** (Create)
    * **Type / Scope:** Vitest unit test suite.
    * **Proposed Changes:** Tests allowlist linter against `0.0.0.0` ports, long-form `ports`/`volumes`, `${VAR}` interpolation, `privileged`/`devices`/`security_opt`/`cap_add`, symlink & `build.context` host escapes, CPU/service/memory caps, and missing `healthcheck`/`labels`; tests atomic CSV concurrent writes, state transitions, and notes path containment + 256 KiB cap; tests dynamic `Host`/`Origin`/`Sec-Fetch-Site` middleware; tests valid/invalid `lab.json` payloads.
25. **`README.md`** (Create)
    * **Type / Scope:** Setup and usage guide.
    * **Proposed Changes:** Covers `mise install`, `pnpm install`, `pnpm dev`, running `pnpm validate:labs`, running `node scripts/verify-lab.mjs`, and invoking `skills/create-new-labs/SKILL.md` in Gemini/Antigravity, OpenCode, or other agents.

### Verification Plan

* **Compilation / Build:** `pnpm build` (must exit 0 with zero TypeScript or Nitro errors).
* **Unit Tests:** `pnpm test` (Vitest suite covering `composeLinter`, `progressStore`, `localhostGuard`, and `labContract` must pass 100%).
* **Static Lab & Compose Security Validation:** `pnpm validate:labs` (`node scripts/validate-lab.mjs`) must pass on all 3 starter labs (including cross-lab port uniqueness) and fail on intentionally unsafe fixtures in unit tests.
* **End-to-End Starter Lab Exploit Verification:** Run `node scripts/verify-lab.mjs labs/<id>` for all 3 starter labs (each must exit 0 via real loopback exploit + SHA-256 match and leave zero `hts-val-*` containers or networks behind).
* **UI Accessibility & Interactive Verification:** Run `pnpm dev` on `127.0.0.1:3000`, verify zero console errors, verify WCAG AA contrast (>= 4.5:1) across all text/surface pairs, test desktop + mobile viewports, verify keyboard navigation (`Tab`, `Enter`, `Escape`) and visible focus indicators, and click through every interactive control (filters, Start Lab, Tool Readiness check, Hint unlock, invalid/valid Flag submit, Debrief reveal, Notes save, Reset, Stop All).
