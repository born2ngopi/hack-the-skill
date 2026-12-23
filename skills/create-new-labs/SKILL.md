---
name: create-new-labs
description: Generate and verify a new local Docker cybersecurity sandbox lab tailored to the learner's progress.csv in hack-the-skill.
---

# Create New Labs (`hack-the-skill`)

Use this skill whenever the user asks to create a new cybersecurity practice lab (adaptive next lab or a specific domain/topic).

## Strict Rules

1. **Spoiler-Free Output (MANDATORY):** Never print the flag, root cause, exploit payload, or step-by-step solution in your final response to the user. Print ONLY:
   - `lab_id`
   - `title`
   - `domain`
   - `level`
   - `target` (`127.0.0.1:<port>`)
   - `validation: PASS`
2. **Host Safety (Fail-Closed):**
   - Bind published ports strictly to `127.0.0.1:18000-18999` (short-form string syntax only, e.g. `"127.0.0.1:18004:3000"`).
   - Never use `privileged: true`, `cap_add`, `devices`, `security_opt`, `sysctls`, `cgroup`, `network_mode: host`, `pid: host`, `ipc: host`, `extends`, `include`, `deploy`, or `${...}` variable interpolation.
   - Cap every lab at `<= 3` services, `<= 1024m` aggregate memory, `mem_limit <= 512m`, `pids_limit <= 256`, `cpus <= 1.0`.
   - Every service MUST define a `healthcheck` and labels `hts.managed: "true"` and `hts.lab_id: "<id>"`.
   - Prefer slim/alpine base images (`node:22-alpine`, `python:3.12-slim`, `nginx:alpine`, `debian:bookworm-slim`, `redis:7-alpine`).
   - Privilege escalation labs MUST be strictly **in-container Linux PrivEsc** (never container escape).
3. **Zero Plaintext Flag in `verify.sh`:**
   - Compute the lowercase SHA-256 hex of the trimmed flag (`HTS{...}`) and store only `flag_sha256` in `lab.json`.
   - `verify.sh` MUST perform the real exploit over `127.0.0.1:$TARGET_PORT`, compute SHA-256 of the extracted flag, and compare it against `$EXPECTED_FLAG_SHA256`.
   - `verify.sh` MUST use only standard host primitives (`bash`, `curl`, `ssh`, `python3` stdlib, `sha256sum`/`openssl`) and MUST NOT invoke `docker` or contain literal `HTS{`.

## Step-by-Step Workflow

1. **Inspect Learner Progress & Existing Labs:**
   - Read `data/progress.csv` (if it exists) to see solved labs, domains, levels, `hints_used`, and `attempts`.
   - Read `skills/create-new-labs/references/rubric.md` for Level 0 to 3 archetypes.
   - Scan `labs/` to determine the next sequential kebab-case `lab_id` (e.g. `004-<domain>-<slug>`). Because host ports are allocated dynamically at runtime starting from `127.0.0.1:18000` (auto-incrementing if a port is occupied), new labs can simply declare default `127.0.0.1:18000:<container_port>` in `docker-compose.yml` and `port: 18000` in `lab.json` without worrying about cross-lab port collisions. Avoid hardcoding a specific port number in `summary` prose; refer to the target shown in the UI instead.
   - Choose the target domain/level: reinforce domains where `hints_used >= 2` or `attempts >= 3`, or advance unexplored domains at Level 0/1 before moving to Level 2/3. Honor explicit user topic requests when given.
2. **Author the Lab Folder (`labs/<id>/`):**
   - Inspect `schemas/lab.schema.json` and the 3 canonical starter labs (`001-recon-headers-backup`, `002-auth-jwt-idor-api`, `003-linux-privesc-sudo`) for exact structure.
   - Create `lab.json`, `docker-compose.yml`, `Dockerfile` + app files, and `verify.sh`.
   - Ensure `hints` has exactly 3 sequential tiers: `1 (Nudge)`, `2 (Direction)`, `3 (Method)`.
   - Ensure `tools[]` lists real Arch Linux install commands (`install_arch`) and valid `binary` names (`^[a-zA-Z0-9._-]+$`).
   - Ensure `debrief` explains the backend `root_cause` and concrete production `defensive_fix`.
   - Include an `i18n.id` Bahasa Indonesia translation block (`title`, `summary`, `objectives`, `target_labels`, `hints`, `tool_whys`, `debrief`) in `lab.json` so learners can practice in either English or Bahasa Indonesia.
   - For SSH-based labs, include a low-privilege `learner_ed25519` keypair so `verify-lab.ts` automatically copies it into the isolated test directory as `$SSH_KEY_PATH` (`0600`).
   - For `forensics-crypto` labs, serve downloadable evidence artifacts (`.zip`, `.png`, hash manifests, diagnostic dumps) from a lightweight local HTTP service on `127.0.0.1:18xxx` and declare standard host analysis utilities (`unzip`, `file`, `exiftool`, `strings`, `sha256sum`, `python3`) in `tools[]`.
3. **Mandatory Validation Gate:**
   - Run `pnpm validate:labs` to confirm schema, Compose allowlist, and cross-lab port uniqueness.
   - Run `pnpm verify:lab labs/<id>` (which builds, waits for healthcheck, runs `verify.sh` in an isolated `mkdtemp` directory, and tears down with `down -v` in `finally`).
   - If validation fails, fix the lab and re-run until `pnpm verify:lab labs/<id>` exits 0.
4. **Report Spoiler-Free Summary:**
   - Reply to the user with ONLY the spoiler-free summary card (`lab_id`, `title`, `domain`, `level`, `target`, `validation: PASS`) and remind them to refresh the workbench UI to start it.
