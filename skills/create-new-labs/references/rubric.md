# Difficulty Rubric & Domain Taxonomy (`hack-the-skill`)

Use this rubric when generating labs via `create-new-labs` so challenges stay realistic for a backend engineer and avoid repetitive toy puzzles.

## Domains (Exact Enum Values)

1. `recon-enumeration`: HTTP headers, service fingerprinting, directory/route fuzzing, backup/source leaks, OpenAPI/GraphQL discovery, DNS/vhost enumeration.
2. `web-exploitation`: SQLi (parameterized-query omission), SSRF to internal service, template injection (SSTI), path traversal/LFI, XXE, insecure deserialization, command injection.
3. `auth-access-control`: IDOR / BOLA, broken JWT verification (`alg: none`, weak HMAC secret, `kid` traversal), mass assignment, session fixation, RBAC bypass, OAuth/state flaws.
4. `linux-privesc`: **Strictly in-container unprivileged-to-root escalation** via misconfigured `sudoers`, writable root cron/systemd timers, SUID binaries, PATH hijacking, readable backup credentials, or writable service scripts. Never container escape.
5. `network-services`: Non-HTTP local services (Redis unauthenticated, FTP anonymous/misconfig, SMTP/POP3, custom TCP binary/text protocols, internal service pivoting within a multi-container Compose bridge).
6. `forensics-crypto`: Digital forensics and CTF artifact research served via a local container HTTP evidence portal (ZIP/archive inspection, hidden or orphaned archive entries, PNG/JPEG metadata chunks and file signatures, encoding layers, and hash/manifest verification).

## Difficulty Levels

### Level 0: Foundations (Single Step, Clear Signal)
* Single vulnerability, minimal noise, teaches one core tool or inspection habit (`curl -I`, `ffuf`, `nmap`, `ss`/`netstat`).
* Example: debug header pointing to an exposed backup file; unauthenticated internal health/debug endpoint.

### Level 1: Applied Backend Flaws (2-Step Chain)
* Combines enumeration with a realistic backend bug (e.g., IDOR leaking user/config metadata -> weak JWT secret -> admin flag; SSH access -> `sudo -l` -> GTFOBins/script abuse).
* May use 2 services on a private Compose bridge (e.g., `api` + `redis`).

### Level 2: Realistic Multi-Step Exploitation
* Requires chaining two distinct weaknesses, bypassing a partial defense (e.g., naive SSRF blocklist bypass to reach internal Redis/metadata, blind/boolean SQLi, JWT `kid` path traversal, or cron wildcard/PATH injection).
* No obvious clues in HTTP error messages; requires methodical enumeration.

### Level 3: Hardened Realistic Target
* Multi-service stack with realistic filtering, rate/input constraints, or chained web-to-shell-to-privesc inside the container.
* Mirrors realistic production post-mortems and CVE patterns without relying on obscure CTF steganography.
